/**
 * Skyline offline wake recognizer (Vosk small model via koffi + shipped libvosk.dll).
 *
 * Streams 16 kHz mono PCM from `mic.ps1`, feeds a local Vosk recognizer and calls
 * `onWake(text)` when the transcript looks like a wake phrase ("hey / 你好 skyline",
 * "斯凯蓝", "sky"...). Fully offline: no network, no cloud, no tokens.
 * If the native library or model is missing, `available` is false and the host
 * falls back to the Windows System.Speech wake worker.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const MARK = '@@SKYLINE_MIC@@';
function RecognizerWavHeader(pcmLength) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcmLength, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcmLength, 40);
  return h;
}
const WAKE_RE = /(sky[\s\-_]*line|skyline|sky[\s\-_]*(lion|light|night|nine|like|lie|ling|la)|sky|斯凯|思凯|斯盖|思盖|司凯|丝凯|斯开|思开|四凯|四块|死开|四盖|司盖|赛凯|塞凯|赛克|塞克|斯柯|斯可|思科|斯凯蓝|斯凯兰|斯凯来|斯凯莱|斯科莱|四块来|斯改|思改|skyl|skai|skyi|天空线)/i;

/** List capture devices via mic.ps1 -List (UTF-8 names). */
export function listMicDevices(powershell = process.env.SKYLINE_POWERSHELL || 'powershell.exe', timeoutMs = 8000) {
  return new Promise((resolve) => {
    let proc;
    try {
      proc = spawn(powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Sta', '-File', join(HERE, 'mic.ps1'), '-List'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch { resolve([]); return; }
    let out = '', done = false;
    const finish = (list) => { if (done) return; done = true; clearTimeout(timer); resolve(list); };
    const timer = setTimeout(() => { try { proc.kill(); } catch {} finish([]); }, timeoutMs);
    timer.unref?.();
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => { out += chunk; });
    proc.stderr.on('data', () => {});
    proc.on('error', () => finish([]));
    proc.on('exit', () => {
      const devices = [];
      for (const raw of out.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line.startsWith(MARK + 'DEV|')) continue;
        const rest = line.slice((MARK + 'DEV|').length);
        const sep = rest.indexOf('|');
        if (sep <= 0) continue;
        const index = Number(rest.slice(0, sep));
        const name = rest.slice(sep + 1).trim();
        if (Number.isFinite(index) && name) devices.push({ index, name });
      }
      finish(devices);
    });
  });
}

/** Locate the bundled Vosk native library and model directory. */
export function voskAssets() {
  const dll = join(ROOT, 'vendor', 'vosk', 'win-x86_64', 'libvosk.dll');
  const models = [];
  if (process.env.SKYLINE_VOSK_MODEL && existsSync(process.env.SKYLINE_VOSK_MODEL)) models.push(process.env.SKYLINE_VOSK_MODEL);
  for (const name of ['vosk-model-small-cn-0.22', 'vosk-model-small-en-us-0.15']) {
    const dir = join(ROOT, 'models', name);
    if (existsSync(dir) && !models.includes(dir)) models.push(dir);
  }
  return { dll, dllExists: existsSync(dll), models, model: models[0] || null };
}

export class LocalRecognizer {
  constructor(options = {}) {
    this.onWake = options.onWake || (() => {});
    this.onChange = options.onChange || (() => {});
    this.powershell = options.powershell || process.env.SKYLINE_POWERSHELL || 'powershell.exe';
    this.assets = voskAssets();
    this.models = this.assets.models;
    this.available = process.platform === 'win32' && this.assets.dllExists && this.models.length > 0;
    this.running = false;
    this.failed = false;
    this.lastError = '';
    this.lastText = '';
    this.lastWakeAt = 0;
    this.proc = null;
    this.recs = [];
    this.modelHandles = [];
    this.api = null;
    this.modelName = this.models.map((p) => p.split(/[\\/]/).pop()).join(' + ');
    this.device = String(options.device ?? '').trim() || '-1';
    this.level = 0;
    this.db = -70;
    this.onCapture = null;
    this.capturing = false;
    this.capChunks = [];
    this.capSpeech = false;
    this.capStart = 0;
    this.capLastVoice = 0;
  }

  /** Start capturing the next spoken utterance from the live mic stream (VAD in software). */
  startCapture() {
    this.capturing = true;
    this.capChunks = [];
    this.capSpeech = false;
    this.capStart = Date.now();
    this.capLastVoice = 0;
  }

  stopCapture() {
    this.capturing = false;
    this.capChunks = [];
  }

  /** Switch capture device (index as string, '-1' = system default); restarts capture when running. */
  setDevice(device) {
    const next = String(device ?? '').trim() || '-1';
    if (next === this.device) return false;
    this.device = next;
    if (this.running) this.stop();
    return true;
  }

  _load() {
    if (this.api) return this.api;
    const require = createRequire(import.meta.url);
    const koffi = require('koffi');
    const lib = koffi.load(this.assets.dll);
    try { lib.func('void vosk_set_log_level(int level)')(-1); } catch {}
    this.api = {
      modelNew: lib.func('void *vosk_model_new(const char *model_path)'),
      modelFree: lib.func('void vosk_model_free(void *model)'),
      recognizerNew: lib.func('void *vosk_recognizer_new(void *model, float sample_rate)'),
      recognizerFree: lib.func('void vosk_recognizer_free(void *rec)'),
      accept: lib.func('int vosk_recognizer_accept_waveform(void *rec, const void *data, int len)'),
      partial: lib.func('str vosk_recognizer_partial_result(void *rec)'),
      result: lib.func('str vosk_recognizer_result(void *rec)'),
      finalResult: lib.func('str vosk_recognizer_final_result(void *rec)'),
      reset: lib.func('void vosk_recognizer_reset(void *rec)'),
      setWords: lib.func('void vosk_recognizer_set_words(void *rec, int words)'),
    };
    return this.api;
  }

  static _wav(pcm) {
    const h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
    h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
    h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    return h;
  }

  start() {
    if (this.running || this.failed || !this.available) return false;
    try {
      const api = this._load();
      if (this.recs.length === 0) {
        for (const dir of this.models) {
          const handle = api.modelNew(dir);
          if (!handle) throw new Error('vosk_model_new failed: ' + dir);
          this.modelHandles.push(handle);
        }
        // Wake streaming uses only ONE model (English) for speed & CPU: it recognises "hey skyline"
        // and Chinese-accented "skyline" too; the Chinese model is used for batch transcription.
        let pick = this.models.findIndex((p) => /en-us|en-|english/i.test(p));
        if (pick < 0) pick = 0;
        const rec = api.recognizerNew(this.modelHandles[pick], 16000);
        if (!rec) throw new Error('vosk_recognizer_new failed');
        try { api.setWords(rec, 1); } catch {}
        this.recs.push(rec);
      }
    } catch (error) {
      this.failed = true;
      this.lastError = error?.message || String(error);
      this.onChange();
      return false;
    }
    let proc;
    try {
      proc = spawn(this.powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Sta', '-File', join(HERE, 'mic.ps1'), '-Device', this.device], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      this.failed = true;
      this.lastError = error?.message || String(error);
      this.onChange();
      return false;
    }
    this.proc = proc;
    this.running = true;
    let buffer = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buffer += chunk;
      let index;
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (!line.startsWith(MARK)) continue;
        const payload = line.slice(MARK.length);
        if (payload.startsWith('ERR:')) {
          this.lastError = payload.slice(4);
          this.failed = true;
          if (this.proc === proc) { try { proc.kill(); } catch {} }
          this.onChange();
          return;
        }
        if (this.proc !== proc) continue;
        try { this._feed(Buffer.from(payload, 'base64')); } catch (error) { this.lastError = error?.message || String(error); }
      }
    });
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', () => {});
    proc.on('error', (error) => { if (this.proc === proc) { this.lastError = error?.message || String(error); this.failed = true; this.running = false; this.onChange(); } });
    proc.on('exit', () => { if (this.proc === proc) { this.proc = null; this.running = false; this.onChange(); } });
    this.onChange();
    return true;
  }

  _feed(pcm) {
    const api = this.api;
    if (!api || !pcm || pcm.length === 0 || this.recs.length === 0) return;
    // Input level meter (dBFS): RMS over signed 16-bit samples with fast attack / slow release.
    try {
      let sum = 0;
      const n = Math.floor(pcm.length / 2);
      for (let i = 0; i + 1 < pcm.length; i += 2) { const s = pcm.readInt16LE(i); sum += s * s; }
      const rms = n > 0 ? Math.sqrt(sum / n) : 0;
      const db = Math.max(-70, Math.min(0, 20 * Math.log10(Math.max(1, rms) / 32768)));
      this.db = Math.round(db);
      const norm = Math.max(0, Math.min(1, (db + 60) / 60));
      this.level = Math.max(norm, (this.level || 0) * 0.82);
    } catch {}
    if (this.capturing) {
      this.capChunks.push(Buffer.from(pcm));
      const now = Date.now();
      if (this.db > -46) { this.capSpeech = true; this.capLastVoice = now; }
      const dur = now - this.capStart;
      if ((this.capSpeech && now - this.capLastVoice > 900) || (!this.capSpeech && dur > 4500) || dur > 14000) {
        const chunks = this.capChunks, speech = this.capSpeech;
        this.capturing = false; this.capChunks = [];
        let wav = null;
        if (speech) { const pcmAll = Buffer.concat(chunks); wav = Buffer.concat([RecognizerWavHeader(pcmAll.length), pcmAll]); }
        const cb = this.onCapture;
        if (typeof cb === 'function') setTimeout(() => { try { cb(wav); } catch {} }, 0);
      }
      return;
    }
    for (const rec of this.recs) {
      const accepted = api.accept(rec, pcm, pcm.length);
      let text = '';
      if (accepted === 1) {
        try { const r = JSON.parse(api.result(rec) || '{}'); text = typeof r.text === 'string' ? r.text : ''; } catch {}
      } else {
        try { const p = JSON.parse(api.partial(rec) || '{}'); text = typeof p.partial === 'string' ? p.partial : ''; } catch {}
      }
      if (text) this.lastText = text;
      this._check(text);
    }
  }

  _check(text) {
    const t = String(text || '').trim();
    if (!t) return;
    const compact = t.replace(/[\s\-_.,!?，。！？、:：;；]/g, '').toLowerCase();
    if (!WAKE_RE.test(t) && !WAKE_RE.test(compact)) return;
    const now = Date.now();
    if (now - this.lastWakeAt < 2500) return;
    this.lastWakeAt = now;
    try { this.onWake(t); } catch {}
    try { if (this.api && this.api.reset) for (const rec of this.recs) this.api.reset(rec); } catch {}
  }

  /** Transcribe a recorded WAV buffer offline with the loaded Vosk models (no microphone, no network). */
  transcribeWav(wavBuffer) {
    if (!wavBuffer || wavBuffer.length <= 44) return '';
    if (this.capturing) return '';
    let api;
    try { api = this._load(); } catch { return ''; }
    // Make sure models are loaded (start() may never have run, e.g. fallback path).
    try {
      if (this.modelHandles.length === 0) {
        for (const dir of this.models) { const h = api.modelNew(dir); if (h) this.modelHandles.push(h); }
      }
    } catch { return ''; }
    const pcm = wavBuffer.subarray(44);
    const results = [];
    for (const handle of this.modelHandles) {
      let rec = null;
      try {
        rec = api.recognizerNew(handle, 16000);
        if (!rec) continue;
        try { api.setWords(rec, 1); } catch {}
        for (let off = 0; off < pcm.length; off += 3200) {
          const chunk = pcm.subarray(off, Math.min(pcm.length, off + 3200));
          api.accept(rec, chunk, chunk.length);
        }
        let text = '', conf = -1;
        try {
          const r = JSON.parse(api.finalResult(rec) || '{}');
          text = typeof r.text === 'string' ? r.text.trim() : '';
          if (Array.isArray(r.result) && r.result.length > 0) {
            let sum = 0, n = 0;
            for (const w of r.result) { if (w && typeof w.conf === 'number') { sum += w.conf; n += 1; } }
            if (n > 0) conf = sum / n;
          }
        } catch {}
        if (text) results.push({ text, conf });
      } catch {} finally { try { if (rec) api.recognizerFree(rec); } catch {} }
    }
    if (results.length === 0) return '';
    const scored = results.filter((r) => r.conf >= 0);
    if (scored.length > 0) {
      scored.sort((a, b) => b.conf - a.conf);
      return scored[0].text.replace(/\s+/g, ' ').trim();
    }
    const cjk = results.find((r) => /[\u4e00-\u9fff]/.test(r.text));
    return (cjk || results[0]).text.replace(/\s+/g, ' ').trim();
  }

  /** Feed raw 16 kHz mono s16le PCM (e.g. from a WAV file) for diagnostics. */
  feedPcm(pcmBuffer) {
    if (typeof pcmBuffer === 'string') return;
    for (let off = 0; off < pcmBuffer.length; off += 3200) this._feed(pcmBuffer.subarray(off, Math.min(pcmBuffer.length, off + 3200)));
  }

  info() {
    return {
      available: this.available, running: this.running, failed: this.failed,
      engine: 'vosk', model: this.modelName, lastError: this.lastError, lastText: this.lastText,
      dll: this.assets.dllExists, modelPath: this.assets.model || '', models: this.models.length,
      level: Math.round((this.level || 0) * 100) / 100, db: this.db ?? -70, device: this.device,
    };
  }

  stop() {
    const proc = this.proc;
    this.proc = null;
    this.running = false;
    this.level = 0;
    this.db = -70;
    if (proc) { try { proc.kill(); } catch {} }
  }

  dispose() {
    this.stop();
    for (const rec of this.recs) { try { this.api.recognizerFree(rec); } catch {} }
    for (const handle of this.modelHandles) { try { this.api.modelFree(handle); } catch {} }
    this.recs = [];
    this.modelHandles = [];
  }
}
