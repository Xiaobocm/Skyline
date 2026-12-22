/**
 * dsh-skyline wake service.
 *
 * Keeps one persistent PowerShell worker (`wake.ps1`) that owns a system-wide
 * hotkey (RegisterHotKey) and purely local wake-phrase recognition
 * (Windows System.Speech — no network, no model, no tokens). Recognised events
 * become an incrementing `seq` that the overlay picks up from /skyline/api/state.
 */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MARK = '@@SKYLINE_WAKE@@';
const WORKER = join(dirname(fileURLToPath(import.meta.url)), 'wake.ps1');

const b64text = (value) => {
  if (typeof value !== 'string' || value.length === 0) return '';
  try { return Buffer.from(value, 'base64').toString('utf8'); } catch { return ''; }
};

export class WakeService {
  constructor(options = {}) {
    this.powershell = options.powershell || process.env.SKYLINE_POWERSHELL || 'powershell.exe';
    this.onWake = options.onWake || (() => {});
    this.onChange = options.onChange || (() => {});
    this.proc = null;
    this.ready = false;
    this.disposed = false;
    this.key = null;
    this.state = { hotkeyOk: false, voiceReady: false, voiceError: '', hotkeyError: '', installed: [] };
    this.seq = 0;
    this.last = null;
    this.voice = { active: false, text: '', seq: 0, finalSeq: 0 };
    this.cloudMode = false;
    this.cloudConsumed = false;
    this.localText = '';
  }

  /** Switch dictation to cloud mode: local results are only kept as a fallback until finishVoice/cancelVoice. */
  beginCloud() {
    this.cloudMode = true;
    this.cloudConsumed = false;
    this.localText = '';
  }

  /** Show a listening state (used by the Vosk wake pipeline before any text is available). */
  setListening(text) {
    const t = String(text || '');
    if (this.voice.active && this.voice.text === t) return;
    this.voice = { active: true, text: t, seq: this.voice.seq + 1, finalSeq: this.voice.finalSeq };
    this.onChange();
  }

  /** Publish the final transcript of the current dictation (cloud result or local fallback). */
  finishVoice(text) {
    const t = String(text || '').trim();
    const wasCloud = this.cloudMode;
    this.cloudMode = false;
    if (wasCloud) this.cloudConsumed = true;
    if (!t) {
      this.voice = { active: false, text: '', seq: this.voice.seq + 1, finalSeq: this.voice.finalSeq };
      this.onChange();
      return;
    }
    this.voice = { active: false, text: t, seq: this.voice.seq + 1, finalSeq: this.voice.finalSeq + 1 };
    this.onChange();
  }

  cancelVoice() {
    this.cloudMode = false;
    this.cloudConsumed = false;
    this.voice = { active: false, text: '', seq: this.voice.seq + 1, finalSeq: this.voice.finalSeq };
    this.onChange();
  }

  _join(current, raw) {
    const text = raw.trim();
    if (!text) return current || '';
    const prev = current || '';
    if (!prev) return text;
    const lastCh = prev[prev.length - 1], firstCh = text[0];
    const needSpace = /[A-Za-z0-9]/.test(lastCh) && /[A-Za-z0-9]/.test(firstCh);
    return prev + (needSpace ? ' ' : '') + text;
  }

  _voiceUpdate(patch) {
    this.voice = { ...this.voice, ...patch, seq: this.voice.seq + 1 };
    this.onChange();
  }

  /** Append one dictated phrase; joins Latin words with a space and CJK without. */
  _speech(raw) {
    const text = raw.trim();
    if (!text) return;
    const next = this._join(this.cloudMode ? this.localText : this.voice.text, text);
    if (this.cloudConsumed) return;
    if (this.cloudMode) { this.localText = next; return; }
    this._voiceUpdate({ active: true, text: next });
  }

  get running() { return Boolean(this.proc && this.proc.exitCode === null); }
  /** The config key of the active worker (or null). */
  get config() { return this.key; }

  start(opts = {}) {
    if (this.disposed) return;
    const key = `${opts.hotkey || 'Ctrl+Alt+Space'}|${opts.voice ? 1 : 0}`;
    if (this.running && this.key === key) return;
    this.stop();
    if (this.disposed) return;
    this.key = key;
    this.ready = false;
    this.state = { hotkeyOk: false, voiceReady: false, voiceError: '', hotkeyError: '', installed: [] };
    let proc;
    try {
      proc = spawn(this.powershell, [
        '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Sta', '-File', WORKER,
        '-Hotkey', opts.hotkey || 'Ctrl+Alt+Space', '-Voice', opts.voice ? '1' : '0',
      ], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (error) {
      this.state.hotkeyError = error?.message || String(error);
      this.key = null;
      this.onChange();
      return;
    }
    this.proc = proc;
    let buffer = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buffer += chunk;
      let index;
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index).replace(/\r$/, '');
        buffer = buffer.slice(index + 1);
        this._line(proc, line);
      }
    });
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', () => {});
    proc.stdin.on('error', () => {});
    proc.on('error', () => { if (this.proc === proc) this._gone(proc); });
    proc.on('exit', () => { if (this.proc === proc) this._gone(proc); });
  }

  _line(proc, line) {
    if (this.proc !== proc || !line.startsWith(MARK)) return;
    let msg;
    try { msg = JSON.parse(line.slice(MARK.length)); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ready') { this.ready = true; this.onChange(); return; }
    if (msg.type === 'fatal') { this.state.hotkeyError = b64text(msg.errorB64) || 'wake worker failed'; this.ready = false; this.onChange(); return; }
    if (msg.type === 'status') {
      this.state = {
        hotkeyOk: msg.hotkeyOk === true,
        voiceReady: msg.voiceReady === true,
        voiceError: b64text(msg.voiceErrorB64),
        hotkeyError: b64text(msg.hotkeyErrorB64),
        installed: Array.isArray(msg.installed) ? msg.installed.map(String) : [],
      };
      this.onChange();
      return;
    }
    if (msg.type === 'wake') { this.fire(msg.source === 'voice' ? 'voice' : 'hotkey', b64text(msg.phraseB64)); return; }
    if (msg.type === 'dictation') {
      if (msg.active === true) {
        this.cloudConsumed = false;
        this.localText = '';
        this.voice = { active: true, text: '', seq: this.voice.seq + 1, finalSeq: this.voice.finalSeq };
      } else if (this.cloudMode) {
        // The cloud transcript (or its local fallback) is finalised by the host.
        return;
      } else if (this.cloudConsumed) {
        this.cloudConsumed = false;
        return;
      } else {
        const text = (this.voice.text || '').trim();
        this.voice = { active: false, text: this.voice.text || '', seq: this.voice.seq + 1, finalSeq: text ? this.voice.finalSeq + 1 : this.voice.finalSeq };
      }
      this.onChange();
      return;
    }
    if (msg.type === 'speech') this._speech(b64text(msg.textB64));
  }

  fire(source, phrase) {
    this.seq += 1;
    this.last = { seq: this.seq, at: Date.now(), source, phrase: phrase || '' };
    try { this.onWake(this.last); } catch {}
    this.onChange();
    return this.last;
  }

  _gone(proc) {
    if (this.proc !== proc) return;
    this.proc = null;
    this.ready = false;
    this.key = null;
    this.onChange();
  }

  stop() {
    const proc = this.proc;
    this.proc = null;
    this.ready = false;
    this.key = null;
    if (proc) {
      try { proc.stdin.end(); } catch {}
      try { proc.kill(); } catch {}
    }
  }

  dispose() {
    this.disposed = true;
    this.stop();
  }

  /** Simulate a spoken dictation for diagnostics: wake, show listening, then finalize text. */
  simulateVoice(text) {
    const t = String(text || '').trim() || '测试语音输入';
    this.fire('voice', '');
    this.voice = { active: true, text: t, seq: this.voice.seq + 1, finalSeq: this.voice.finalSeq };
    this.onChange();
    setTimeout(() => {
      this.voice = { active: false, text: t, seq: this.voice.seq + 1, finalSeq: this.voice.finalSeq + 1 };
      this.onChange();
    }, 900);
  }

  info() {
    const s = this.state || {};
    return {
      running: this.running,
      ready: this.ready,
      hotkeyOk: s.hotkeyOk === true,
      voiceReady: s.voiceReady === true,
      voiceError: s.voiceError || '',
      hotkeyError: s.hotkeyError || '',
      installed: Array.isArray(s.installed) ? s.installed : [],
      seq: this.seq,
      at: this.last ? this.last.at : 0,
      source: this.last ? this.last.source : '',
      phrase: this.last ? this.last.phrase : '',
      voice: { active: this.voice.active, text: this.voice.text, seq: this.voice.seq, finalSeq: this.voice.finalSeq },
    };
  }
}
