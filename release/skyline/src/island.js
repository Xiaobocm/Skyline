/**
 * Skyline system-level island service.
 *
 * Starts `island.ps1` (a borderless topmost WinForms window parked off-screen),
 * talks to it over a loopback TCP socket and forwards wake / dictation events.
 * The window only appears while woken, then hides itself again.
 */
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKER = join(dirname(fileURLToPath(import.meta.url)), 'island.ps1');
const b64 = (text, max = 4000) => Buffer.from(String(text || '').slice(0, max), 'utf8').toString('base64');

export class IslandService {
  constructor(options = {}) {
    this.powershell = options.powershell || process.env.SKYLINE_POWERSHELL || 'powershell.exe';
    this.onClick = options.onClick || (() => {});
    this.onApproval = options.onApproval || (() => {});
    this.server = null;
    this.socket = null;
    this.proc = null;
    this.ready = false;
    this.disposed = false;
    this.failedAt = 0;
    this.starting = false;
    this.token = '';
  }

  get running() { return Boolean(this.proc && this.proc.exitCode === null); }

  start() {
    if (this.disposed || this.running || this.starting) return;
    if (this.failedAt && Date.now() - this.failedAt < 15000) return;
    this.starting = true;
    try {
      const server = createServer((socket) => this._attach(socket));
      server.on('error', () => { this.starting = false; this.failedAt = Date.now(); try { server.close(); } catch {} });
      server.listen(0, '127.0.0.1', () => {
        this.starting = false;
        if (this.disposed) { try { server.close(); } catch {} return; }
        this.server = server;
        const port = server.address().port;
        this.token = randomBytes(16).toString('hex');
        try {
          this.proc = spawn(this.powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Sta', '-File', WORKER, '-Port', String(port)], {
            windowsHide: true,
            stdio: ['ignore', 'ignore', 'pipe'],
            env: { ...process.env, SKYLINE_ISLAND_TOKEN: this.token },
          });
        } catch { this.proc = null; this.token = ''; this.failedAt = Date.now(); return; }
        this.lastError = '';
        this.proc.stderr.setEncoding('utf8');
        this.proc.stderr.on('data', (chunk) => { this.lastError = (this.lastError + String(chunk)).slice(-800); if (process.env.SKYLINE_DEBUG) console.error('[island]', String(chunk).slice(0, 600)); });
        this.proc.on('error', () => this._gone(this.proc));
        this.proc.on('exit', () => this._gone(this.proc));
      });
    } catch { this.starting = false; this.failedAt = Date.now(); }
  }

  _authOk(token) {
    const expected = Buffer.from(String(this.token || ''), 'utf8');
    const actual = Buffer.from(String(token || ''), 'utf8');
    return expected.length > 0 && expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  _attach(socket) {
    // Only one island worker may attach. Reject extra connections instead of
    // letting a local process replace the legitimate socket.
    if (this.socket && this.socket !== socket) { try { socket.destroy(); } catch {} return; }
    this.socket = socket;
    let authed = false;
    let buffer = '';
    const authTimer = setTimeout(() => { if (!authed) { try { socket.destroy(); } catch {} } }, 3000);
    authTimer.unref?.();
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffer += chunk;
      if (buffer.length > 65536) { try { socket.destroy(); } catch {} return; }
      let index;
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index).replace(/\r$/, '');
        buffer = buffer.slice(index + 1);
        if (this.socket !== socket) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (!msg || typeof msg !== 'object') continue;
        if (!authed) {
          if (msg.type === 'auth' && this._authOk(msg.token)) { authed = true; clearTimeout(authTimer); }
          else { try { socket.destroy(); } catch {} return; }
          continue;
        }
        if (msg.type === 'ready') { this.ready = true; this.failedAt = 0; }
        else if (msg.type === 'click') { try { this.onClick(String(msg.action || 'computer')); } catch {} }
        else if (msg.type === 'approval') { try { this.onApproval(msg.decision === 'allow' ? 'allow' : 'reject'); } catch {} }
      }
    });
    socket.on('error', () => {});
    socket.on('close', () => { clearTimeout(authTimer); if (this.socket === socket) { this.socket = null; this.ready = false; } });
  }

  _gone(proc) {
    if (this.proc !== proc) return;
    this.proc = null;
    this.ready = false;
    this.failedAt = Date.now();
    try { if (this.socket) this.socket.destroy(); } catch {}
    this.socket = null;
    try { if (this.server) this.server.close(); } catch {}
    this.server = null;
  }

  _send(line) {
    try { if (this.socket && this.ready && !this.socket.destroyed) this.socket.write(line + '\n'); } catch {}
  }

  /** Apply liquid-glass, wake-chime and glass transparency (0..100). */
  configure(glass, sound, transparency) {
    let t = Math.round(Number(transparency));
    if (!Number.isFinite(t)) t = 60;
    t = Math.max(0, Math.min(100, t));
    this._send(`STYLE|${glass ? '1' : '0'}|${sound ? '1' : '0'}|${t}`);
  }

  /** Test helper: freeze the backdrop capture and stop excluding the island from screen capture. */
  freezeCapture(on) {
    this._send(`DEBUG|${on ? 'freeze' : 'thaw'}`);
  }


  show(source, phrase) {
    const src = source === 'voice' || source === 'test' ? source : 'hotkey';
    this._send(`SHOW|${src}|${b64(phrase, 200)}`);
  }

  update(mode, text) { this._send(`UPDATE|${mode === 'final' ? 'final' : 'listening'}|${b64(text)}`); }

  hide() { this._send('HIDE'); }

  /** Update the live progress island shown below the main island. */
  mini(state, text, title, elapsedMs, detail, task, meta, tasks) {
    let line = `MINI|${String(state || '').slice(0, 24)}|${b64(text, 300)}|${b64(title, 160)}|${Math.max(0, Math.round(Number(elapsedMs) || 0))}`;
    if (detail !== undefined || task !== undefined || meta !== undefined) {
      line += `|${b64(detail, 240)}|${b64(task, 200)}|${b64(meta, 160)}`;
    }
    if (tasks !== undefined) {
      const safeTasks = Array.isArray(tasks) ? tasks.slice(0, 5).map((item) => ({
        state: String(item?.state || '').slice(0, 16),
        text: String(item?.text || '').slice(0, 120),
      })) : [];
      line += `|${b64(JSON.stringify(safeTasks), 1200)}`;
    }
    this._send(line);
  }

  miniHide() { this._send('MINIHIDE'); }

  /** Short step list shown in the expanded island (e.g. 正在听你说 / 转写文字 / 已发送 / 调用工具). */
  steps(list) { this._send('STEPS|' + (Array.isArray(list) ? list : []).slice(0, 4).map((item) => b64(item, 120)).join('|')); }

  /** Ask the island to display a pending authorization request (Space = allow, G = reject). */
  showApproval(tool, desc) { this._send(`APPROVAL|${b64(tool, 100)}|${b64(desc, 500)}`); }
  clearApproval() { this._send('APPROVALCLEAR'); }

  dispose() {
    this.disposed = true;
    this._send('QUIT');
    const proc = this.proc, socket = this.socket, server = this.server;
    this.proc = null; this.socket = null; this.server = null; this.ready = false;
    try { if (socket) socket.end(); } catch {}
    try { if (server) server.close(); } catch {}
    if (proc) {
      const timer = setTimeout(() => { try { proc.kill(); } catch {} }, 600);
      timer.unref?.();
    }
  }
}
