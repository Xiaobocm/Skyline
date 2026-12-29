/**
 * dsh-skyline desktop driver.
 *
 * A persistent Windows PowerShell worker hosts a tiny C# helper (System.Drawing
 * + user32 P/Invoke) that captures the whole virtual desktop and injects mouse
 * and keyboard input. Requests are serialized; one JSON line per request goes
 * in, one `@@SKYLINE@@`-prefixed JSON line per response comes out.
 */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MARK = '@@SKYLINE@@';
const WORKER = join(dirname(fileURLToPath(import.meta.url)), 'worker.ps1');
const READY_TIMEOUT_MS = 30000;

/** Resolve after `ms`, or reject early when the signal aborts. */
export function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    const timer = setTimeout(() => { signal?.removeEventListener?.('abort', onAbort); resolve(); }, ms);
    const onAbort = () => { clearTimeout(timer); reject(abortError()); };
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

function abortError() {
  const error = new Error('操作已取消（aborted）');
  error.name = 'AbortError';
  return error;
}

export class Computer {
  /**
   * @param {object} [options]
   * @param {string} [options.powershell] - PowerShell executable override.
   * @param {string} [options.worker] - worker script override.
   * @param {number} [options.requestTimeoutMs] - default per-request timeout.
   */
  constructor(options = {}) {
    this.powershell = options.powershell || process.env.SKYLINE_POWERSHELL || 'powershell.exe';
    this.worker = options.worker || WORKER;
    this.requestTimeoutMs = options.requestTimeoutMs || 20000;
    this.proc = null;
    this.ready = false;
    this.pending = new Map();
    this.seq = 0;
    this.queue = Promise.resolve();
    this.stderrTail = '';
    this.disposed = false;
    this.spawnCount = 0;
  }

  /** Whether the worker process is alive and announced itself. */
  get alive() {
    return Boolean(this.proc && this.ready && this.proc.exitCode === null);
  }

  /** Serialize one operation on the worker queue. */
  _enqueue(fn) {
    const run = () => fn();
    const next = this.queue.then(run, run);
    this.queue = next.then(() => undefined, () => undefined);
    return next;
  }

  _spawn() {
    if (this.disposed) return Promise.reject(new Error('桌面驱动已关闭（disposed）'));
    if (this.proc) {
      if (this.ready) return Promise.resolve();
      return this._readyPromise ?? Promise.reject(new Error('桌面驱动正在启动'));
    }
    const args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Sta', '-File', this.worker];
    let proc;
    try {
      proc = spawn(this.powershell, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (error) {
      return Promise.reject(new Error(`无法启动 PowerShell 桌面驱动：${error.message}`));
    }
    this.proc = proc;
    this.ready = false;
    this.stderrTail = '';
    this.spawnCount += 1;
    let stdoutBuffer = '';
    let readySettled = false;
    let readyResolve;
    let readyReject;
    const readyPromise = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
    this._readyPromise = readyPromise;
    // Callers awaiting readiness must not cause unhandled rejections if nobody is waiting yet.
    readyPromise.catch(() => {});

    const readyTimer = setTimeout(() => {
      if (readySettled) return;
      readySettled = true;
      const error = new Error(`PowerShell 桌面驱动启动超时（${Math.round(READY_TIMEOUT_MS / 1000)} 秒内未就绪）`);
      readyReject(error);
      this._killProc(proc);
    }, READY_TIMEOUT_MS);
    readyTimer.unref?.();

    const failReady = (error) => {
      if (readySettled) return;
      readySettled = true;
      clearTimeout(readyTimer);
      readyReject(error);
    };

    const handleMessage = (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'ready') {
        if (readySettled) return;
        readySettled = true;
        clearTimeout(readyTimer);
        if (this.proc === proc) this.ready = true;
        readyResolve();
        return;
      }
      if (msg.type === 'fatal') {
        failReady(new Error(`PowerShell 桌面驱动初始化失败：${msg.error || '未知错误'}`));
        this._killProc(proc);
        return;
      }
      if (msg.type === 'result') {
        const waiter = this.pending.get(msg.id);
        if (!waiter) return;
        this.pending.delete(msg.id);
        clearTimeout(waiter.timer);
        if (msg.ok) waiter.resolve(msg.data ?? {});
        else waiter.reject(new Error(msg.error || '桌面驱动返回未知错误'));
      }
    };

    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk;
      if (stdoutBuffer.length > 32 * 1024 * 1024) {
        for (const [, waiter] of this.pending) {
          clearTimeout(waiter.timer);
          waiter.reject(new Error('桌面驱动响应过大，已中止'));
        }
        this.pending.clear();
        this._killProc(proc);
        return;
      }
      let index;
      while ((index = stdoutBuffer.indexOf('\n')) >= 0) {
        const line = stdoutBuffer.slice(0, index).replace(/\r$/, '');
        stdoutBuffer = stdoutBuffer.slice(index + 1);
        if (!line.startsWith(MARK)) continue;
        try {
          handleMessage(JSON.parse(line.slice(MARK.length)));
        } catch (error) {
          // A malformed line must never take the bridge down silently.
          for (const [, waiter] of this.pending) {
            clearTimeout(waiter.timer);
            waiter.reject(new Error(`桌面驱动响应解析失败：${error.message}`));
          }
          this.pending.clear();
        }
      }
    });
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', (chunk) => {
      this.stderrTail = (this.stderrTail + chunk).slice(-2000);
    });
    proc.stdin.on('error', () => {});
    proc.on('error', (error) => {
      failReady(new Error(`无法启动 PowerShell 桌面驱动：${error.message}`));
      this._onProcGone(proc, `PowerShell 启动失败：${error.message}`);
    });
    proc.on('exit', (code, signal) => {
      const tail = this.stderrTail.trim().split(/\r?\n/).filter(Boolean).slice(-1)[0];
      const detail = tail ? `：${tail}` : '';
      this._onProcGone(proc, `PowerShell 桌面驱动已退出（${code ?? signal ?? '未知'}）${detail}`);
    });
    return readyPromise;
  }

  _onProcGone(proc, reason) {
    if (this.proc !== proc) return;
    this.proc = null;
    this.ready = false;
    this._readyPromise = null;
    const error = new Error(reason);
    for (const [, waiter] of this.pending) {
      clearTimeout(waiter.timer);
      waiter.reject(error);
    }
    this.pending.clear();
  }

  _killProc(proc = this.proc) {
    if (!proc) return;
    try { proc.stdin.end(); } catch {}
    try { proc.kill(); } catch {}
    if (this.proc === proc) {
      this.proc = null;
      this.ready = false;
      this._readyPromise = null;
      for (const [, waiter] of this.pending) {
        clearTimeout(waiter.timer);
        waiter.reject(new Error('桌面驱动已重启'));
      }
      this.pending.clear();
    }
  }

  /** Send one request to an already-ready worker. */
  _send(action, args, timeoutMs, signal) {
    const proc = this.proc;
    if (!proc || !this.ready || proc.exitCode !== null) return Promise.reject(new Error('桌面驱动尚未就绪'));
    if (signal?.aborted) return Promise.reject(abortError());
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const waiter = this.pending.get(id);
        if (!waiter) return;
        this.pending.delete(id);
        reject(new Error(`桌面操作超时（${action}，${timeoutMs} ms）`));
        this._killProc(proc);
      }, timeoutMs);
      timer.unref?.();
      const cleanupAbort = () => { signal?.removeEventListener?.('abort', onAbort); };
      const onAbort = () => {
        const waiter = this.pending.get(id);
        if (!waiter) return;
        // Leave the worker side alone: its response is ignored, the next queued call
        // still reaches the worker after the current action finishes.
        this.pending.delete(id);
        clearTimeout(timer);
        cleanupAbort();
        reject(abortError());
      };
      signal?.addEventListener?.('abort', onAbort, { once: true });
      this.pending.set(id, {
        resolve: (value) => { cleanupAbort(); resolve(value); },
        reject: (error) => { cleanupAbort(); reject(error); },
        timer,
      });
      try {
        proc.stdin.write(`${JSON.stringify({ id, action, args: args ?? {} })}\n`);
      } catch (error) {
        this.pending.delete(id);
        clearTimeout(timer);
        cleanupAbort();
        reject(new Error(`无法向桌面驱动发送请求：${error.message}`));
        this._killProc(proc);
      }
    });
  }

  /**
   * Call one worker action. Calls are serialized; the worker is spawned lazily
   * and respawned after failure.
   * @param {string} action
   * @param {object} [args]
   * @param {{signal?: AbortSignal, timeoutMs?: number}} [options]
   */
  call(action, args = {}, options = {}) {
    const timeoutMs = options.timeoutMs ?? this.requestTimeoutMs;
    return this._enqueue(async () => {
      if (this.disposed) throw new Error('桌面驱动已关闭（disposed）');
      if (options.signal?.aborted) throw abortError();
      await this._spawn();
      return this._send(action, args, timeoutMs, options.signal);
    });
  }

  /**
   * Capture the whole virtual desktop as PNG or JPEG bytes.
   * @param {{maxWidth?: number, maxHeight?: number, maxBytes?: number, format?: 'png'|'jpeg', quality?: number, signal?: AbortSignal, timeoutMs?: number}} [options]
   */
  async screenshot(options = {}) {
    const format = options.format === 'jpeg' ? 'jpeg' : 'png';
    const quality = Number.isFinite(Number(options.quality)) ? Math.max(30, Math.min(100, Math.round(Number(options.quality)))) : 82;
    const data = await this.call('screenshot', {
      maxWidth: options.maxWidth ?? 2560,
      maxHeight: options.maxHeight ?? 1600,
      maxBytes: options.maxBytes ?? 6 * 1024 * 1024,
      format,
      quality,
      reuseLast: options.reuseLast === true,
    }, { signal: options.signal, timeoutMs: options.timeoutMs ?? 20000 });
    const buffer = Buffer.from(String(data.base64 || ''), 'base64');
    const validPng = buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
    const validJpeg = buffer.length >= 4 && buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[buffer.length - 2] === 0xFF && buffer[buffer.length - 1] === 0xD9;
    if (format === 'jpeg' ? !validJpeg : !validPng) {
      throw new Error(format === 'jpeg' ? '桌面截图数据不是有效的 JPEG' : '桌面截图数据不是有效的 PNG');
    }
    let foreground = '';
    if (typeof data.foregroundB64 === 'string' && data.foregroundB64) {
      try { foreground = Buffer.from(data.foregroundB64, 'base64').toString('utf8'); } catch {}
    }
    let foregroundApp = '';
    if (typeof data.foregroundAppB64 === 'string' && data.foregroundAppB64) {
      try { foregroundApp = Buffer.from(data.foregroundAppB64, 'base64').toString('utf8'); } catch {}
    }
    return {
      data: buffer,
      format,
      mediaType: format === 'jpeg' ? 'image/jpeg' : 'image/png',
      width: Number(data.width),
      height: Number(data.height),
      scale: Number(data.scale),
      originalWidth: Number(data.originalWidth),
      originalHeight: Number(data.originalHeight),
      screenX: Number(data.screenX),
      screenY: Number(data.screenY),
      foreground,
      foregroundApp,
      signature: Array.isArray(data.signature) ? data.signature.map(Number) : [],
    };
  }

  /**
   * Read only the 16×9 screen-change signature (no image encoding or transfer).
   * @param {{maxWidth?: number, maxHeight?: number, signal?: AbortSignal, timeoutMs?: number}} [options]
   */
  async signature(options = {}) {
    const data = await this.call('signature', {
      maxWidth: options.maxWidth ?? 1280,
      maxHeight: options.maxHeight ?? 800,
    }, { signal: options.signal, timeoutMs: options.timeoutMs ?? 5000 });
    let foreground = '';
    if (typeof data.foregroundB64 === 'string' && data.foregroundB64) {
      try { foreground = Buffer.from(data.foregroundB64, 'base64').toString('utf8'); } catch {}
    }
    let foregroundApp = '';
    if (typeof data.foregroundAppB64 === 'string' && data.foregroundAppB64) {
      try { foregroundApp = Buffer.from(data.foregroundAppB64, 'base64').toString('utf8'); } catch {}
    }
    return {
      width: Number(data.width),
      height: Number(data.height),
      scale: Number(data.scale),
      originalWidth: Number(data.originalWidth),
      originalHeight: Number(data.originalHeight),
      screenX: Number(data.screenX),
      screenY: Number(data.screenY),
      foreground,
      foregroundApp,
      signature: Array.isArray(data.signature) ? data.signature.map(Number) : [],
    };
  }

  /** Paste text into whatever currently owns keyboard focus. */
  typeText(text, options = {}) {
    return this.call('type', { textB64: Buffer.from(String(text), 'utf8').toString('base64') }, options);
  }

  /** Stop the worker immediately. */
  dispose() {
    this.disposed = true;
    const proc = this.proc;
    if (proc) this._killProc(proc);
  }
}
