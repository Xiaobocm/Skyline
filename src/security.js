/**
 * Skyline Security Kernel 1.1.0 (updated 2026-12-29).
 *
 * A small, dependency-free policy layer shared by the host plugin, the Nexa
 * computer-use runtime and the release tooling:
 *
 * - local HTTP route protection: same-origin / same-site checks, JSON-only
 *   mutating requests, request rate limiting and hardened JSON responses;
 * - secret redaction for API responses;
 * - memory folder path validation (absolute, non-system, non-UNC paths);
 * - language-pack sanitization (string-only dictionaries, bounded size, no
 *   prototype-pollution keys);
 * - bounded remote JSON fetches with host allowlists and redirect checks;
 * - desktop action guard: audit trail, input checks, rate limiting and a small
 *   denylist for operating-system lock / secure-attention key combinations.
 */
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { isAbsolute, normalize, parse as parsePath, resolve } from 'node:path';

export const SECURITY_KERNEL_VERSION = '1.1.0';
export const SECURITY_KERNEL_UPDATED = '2026-12-29';

const LOCALE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/;
const PROFILE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_LOCALE_KEYS = 2500;
const MAX_LOCALE_KEY_LENGTH = 80;
const MAX_LOCALE_VALUE_LENGTH = 4000;
const MAX_LOCALE_TOTAL = 512 * 1024;
const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const SECRET_KEY_RE = /(api[-_]?key|secret|token|password)/i;
const SECRET_MASK = '••••••••';

const COMMAND_TOOL_RE = /^(?:bash|sh|pwsh|powershell|shell|cmd|terminal|exec|exec_command|run_command|job_start)$/i;
const CODE_TOOL_RE = /^(?:run_code|execute_code|cua_run_code)$/i;
const FILE_TOOL_RE = /^(?:write|write_file|edit|edit_file|multi_edit|apply_patch|fs_write|create_file|save_file)$/i;
const SENSITIVE_FILE_PATH_RE = /(?:^|[\\/])(?:\.ssh[\\/](?:authorized_keys|id_rsa|id_ed25519|config)|\.aws[\\/]credentials|\.dsh-home[\\/]\.credentials\.yaml|\.credentials\.yaml|\.bashrc|\.zshrc|\.bash_profile|Microsoft\.PowerShell_profile\.ps1|\.git[\\/]hooks[\\/]|Start Menu[\\/]Programs[\\/]Startup[\\/]|CurrentVersion[\\/]Run(?:[\\/]|$))/i;
const SECRET_ACCESS_RE = /(?:\.ssh[\\/](?:id_rsa|id_ed25519)|\.aws[\\/]credentials|\.dsh-home[\\/]\.credentials|\.credentials\.yaml|DEEPSEEK_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|process\.env|Get-ChildItem\s+Env:|\$env:)/i;
const NETWORK_COMMAND_RE = /\b(?:curl|wget|Invoke-WebRequest|Invoke-RestMethod|iwr|irm|nc|netcat|ncat|telnet|ftp|scp|sftp)\b|https?:\/\//i;
const TOOL_CALL_RULES = [
  {
    id: 'remote-pipe-to-shell',
    decision: 'deny',
    reason: '远程下载内容直接通过管道交给 shell/解释器执行',
    re: /\b(?:curl|wget)\b[^\n\r]{0,500}\|\s*(?:sudo\s+)?(?:ba|z|da|k|a)?sh\b/i,
  },
  {
    id: 'remote-pipe-to-powershell',
    decision: 'deny',
    reason: '远程下载内容直接通过管道交给 PowerShell 执行',
    re: /\b(?:curl|wget)\b[^\n\r]{0,500}\|\s*(?:sudo\s+)?(?:pwsh|powershell)\b/i,
  },
  {
    id: 'invoke-expression-download',
    decision: 'deny',
    reason: 'PowerShell 下载内容后使用 Invoke-Expression/iex 执行',
    re: /\b(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod|DownloadString|DownloadFile|WebClient)\b[\s\S]{0,400}(?:\|\s*)?(?:iex|Invoke-Expression)\b/i,
  },
  {
    id: 'shell-download-exec',
    decision: 'deny',
    reason: '通过 shell 直接执行远程下载的脚本',
    re: /\b(?:bash|sh|zsh|pwsh|powershell)\b[^\n\r]{0,200}(?:-c\s+)?["']?\$\(\s*(?:curl|wget)\b|\b(?:source|\.)\s*<\(\s*(?:curl|wget)\b/i,
  },
  {
    id: 'encoded-command',
    decision: 'ask',
    reason: '使用 PowerShell EncodedCommand 执行不透明的编码命令',
    re: /\b(?:powershell|pwsh)(?:\.exe)?\b[^\n\r]{0,300}\s-(?:enc|encodedcommand|e)\s+[A-Za-z0-9+/=]{24,}/i,
  },
  {
    id: 'encoded-payload-exec',
    decision: 'deny',
    reason: '对 base64/编码内容解码后直接交给 shell/解释器执行',
    re: /\b(?:base64\s+(?:-d|--decode)|FromBase64String)\b[\s\S]{0,400}\|\s*(?:sh|bash|zsh|pwsh|powershell|python|node)\b/i,
  },
  {
    id: 'lolbin-remote-exec',
    decision: 'deny',
    reason: '使用系统 LOLBin（certutil/bitsadmin/mshta/regsvr32）下载或以远程内容执行',
    re: /\b(?:certutil|bitsadmin|mshta|regsvr32)\b[^\n\r]{0,400}(?:https?:\/\/|javascript:|-urlcache|-transfer|-decode)/i,
  },
  {
    id: 'credential-exfiltration',
    decision: 'deny',
    reason: '同时访问密钥/凭据与网络上传命令，疑似凭据外传',
    test: (text) => SECRET_ACCESS_RE.test(text) && NETWORK_COMMAND_RE.test(text),
  },
  {
    id: 'destructive-system-command',
    decision: 'ask',
    reason: '包含可能破坏系统或磁盘数据的高风险命令',
    re: /\b(?:rm\s+-rf\s+\/(?:\s|$)|\bformat\s+[a-z]:|vssadmin\s+delete\s+shadows|cipher\s+\/w|bcdedit\s+\/set|\b(?:Clear-Disk|Initialize-Disk|Format-Volume|Remove-Partition)\b|Remove-Item\s+[^\n\r]*-Recurse[^\n\r]*(?:C:\\|\\Windows)|\bdel\s+\/[fsq][^\n\r]*[a-z]:\\)/i,
  },
  {
    id: 'persistence-command',
    decision: 'ask',
    reason: '包含修改启动项/计划任务/持久化配置的命令',
    re: /\b(?:reg\s+add\b[^\n\r]*CurrentVersion\\Run|schtasks\b[^\n\r]*\/create|New-ScheduledTask\b|Start-Process\b[^\n\r]*Startup|Set-ItemProperty\b[^\n\r]*Run\b|Set-ExecutionPolicy\s+(?:Unrestricted|Bypass))/i,
  },
  {
    id: 'sensitive-file-write',
    decision: 'ask',
    reason: '尝试写入凭据、SSH、启动项或 hook 等敏感路径',
    pathRe: SENSITIVE_FILE_PATH_RE,
  },
];

const DANGEROUS_KEYS = new Set([
  'l+win',
  'alt+ctrl+delete',
  'alt+ctrl+end',
  'b+ctrl+shift+win',
]);

const KEY_ALIASES = {
  control: 'ctrl',
  ctl: 'ctrl',
  meta: 'win',
  cmd: 'win',
  super: 'win',
  windows: 'win',
  lwin: 'win',
  return: 'enter',
  escape: 'esc',
  bspc: 'backspace',
  bksp: 'backspace',
  back: 'backspace',
  del: 'delete',
  ins: 'insert',
  pgup: 'pageup',
  prior: 'pageup',
  pgdn: 'pagedown',
  next: 'pagedown',
  option: 'alt',
  opt: 'alt',
};

const textClip = (value, max = 160) => String(value ?? '')
  .replace(/[\x00-\x1f\x7f]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

function firstHeader(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return String(raw ?? '').split(',')[0].trim();
}

export class SecurityKernel {
  constructor(options = {}) {
    this.enabled = options.enabled !== false;
    this.startedAt = Date.now();
    this.maxEvents = Math.max(8, Number(options.maxEvents) || 60);
    this.readLimit = Math.max(1, Number(options.readLimit) || 3000);
    this.writeLimit = Math.max(1, Number(options.writeLimit) || 120);
    this.remoteLimit = Math.max(1, Number(options.remoteLimit) || 60);
    this.windowMs = Math.max(1000, Number(options.windowMs) || 60000);
    this.actionLimit = Math.max(1, Number(options.actionLimit) || 600);
    this.actionWindowMs = Math.max(1000, Number(options.actionWindowMs) || 10000);
    this.stats = {
      requests: 0,
      blockedRequests: 0,
      rateLimited: 0,
      blockedKeys: 0,
      blockedPaths: 0,
      invalidPayloads: 0,
      desktopActions: 0,
      redactions: 0,
      toolCalls: 0,
      blockedToolCalls: 0,
      flaggedToolCalls: 0,
    };
    this.events = [];
    this.buckets = new Map();
    this.actionTimes = [];
  }

  /* ------------------------------------------------------------------ audit */

  audit(kind, detail) {
    const event = { at: Date.now(), kind: textClip(kind, 32), detail: textClip(detail, 180) };
    this.events.push(event);
    if (this.events.length > this.maxEvents) this.events.splice(0, this.events.length - this.maxEvents);
    return event;
  }

  publicInfo() {
    return {
      enabled: this.enabled,
      version: SECURITY_KERNEL_VERSION,
      updated: SECURITY_KERNEL_UPDATED,
      startedAt: this.startedAt,
      stats: { ...this.stats },
      events: this.events.slice(-8),
    };
  }

  /* --------------------------------------------------------------- HTTP API */

  responseHeaders() {
    return {
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'cross-origin-resource-policy': 'same-origin',
      'cross-origin-opener-policy': 'same-origin',
      'x-permitted-cross-domain-policies': 'none',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      'permissions-policy': 'camera=(), microphone=(), geolocation=()',
    };
  }

  applyHeaders(res) {
    if (!res || typeof res.setHeader !== 'function' || res.headersSent) return;
    try {
      for (const [key, value] of Object.entries(this.responseHeaders())) {
        if (typeof res.getHeader !== 'function' || res.getHeader(key) === undefined) res.setHeader(key, value);
      }
    } catch {}
  }

  _allow(bucket, limit, windowMs) {
    const now = Date.now();
    let list = this.buckets.get(bucket);
    if (!list) { list = []; this.buckets.set(bucket, list); }
    const cutoff = now - windowMs;
    while (list.length && list[0] <= cutoff) list.shift();
    if (list.length >= limit) return false;
    list.push(now);
    return true;
  }

  /**
   * Validate an incoming local web request before route handling.
   * @returns {{ok: true} | {ok: false, status: number, error: string}}
   */
  guardRequest(req, res, options = {}) {
    if (!this.enabled) return { ok: true };
    this.stats.requests += 1;
    this.applyHeaders(res);
    const method = String(req?.method || 'GET').toUpperCase();
    const headers = req?.headers && typeof req.headers === 'object' ? req.headers : {};
    const deny = (status, error, kind = 'request-blocked') => {
      this.stats.blockedRequests += 1;
      if (kind === 'rate-limit') this.stats.rateLimited += 1;
      this.audit(kind, error);
      return { ok: false, status, error };
    };

    // CSRF / DNS-rebinding style origin checks. Missing Origin is allowed for
    // same-origin GET/HEAD and non-browser local callers; if an Origin header is
    // present it must match the target Host.
    const origin = firstHeader(headers.origin);
    if (origin) {
      if (origin === 'null') return deny(403, '请求来源不被允许');
      let parsed;
      try { parsed = new URL(origin); } catch { return deny(403, '请求来源无效'); }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return deny(403, '请求来源协议无效');
      const host = firstHeader(headers['x-forwarded-host'] || headers.host);
      if (!host || parsed.host.toLowerCase() !== host.toLowerCase()) return deny(403, '跨源请求已被安全内核拦截');
      const proto = firstHeader(headers['x-forwarded-proto']).toLowerCase();
      if (proto && parsed.protocol !== `${proto}:`) return deny(403, '请求来源协议不匹配');
    }
    const fetchSite = firstHeader(headers['sec-fetch-site']).toLowerCase();
    if (fetchSite === 'cross-site') return deny(403, '跨站请求已被安全内核拦截');

    if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
      const contentType = firstHeader(headers['content-type']).toLowerCase().split(';')[0].trim();
      if (contentType !== 'application/json') return deny(415, '写操作只接受 application/json');
      const declaredLength = Number(firstHeader(headers['content-length']));
      const maxBodyBytes = Number.isFinite(Number(options.maxBodyBytes)) ? Number(options.maxBodyBytes) : 256 * 1024;
      if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
        return deny(413, '请求体过大', 'payload-too-large');
      }
    }

    const bucket = options.bucket || (method === 'GET' || method === 'HEAD' ? 'read' : 'write');
    const limit = bucket === 'read' ? this.readLimit : bucket === 'remote' ? this.remoteLimit : this.writeLimit;
    if (!this._allow(bucket, limit, this.windowMs)) return deny(429, '请求过于频繁，请稍后再试', 'rate-limit');
    return { ok: true };
  }

  /* --------------------------------------------------------------- secrets */

  /** Return a copy of preferences safe to expose over an API (secrets masked). */
  redactPrefs(prefs) {
    const out = {};
    if (!prefs || typeof prefs !== 'object') return out;
    for (const [key, value] of Object.entries(prefs)) {
      if (SECRET_KEY_RE.test(key) && typeof value === 'string' && value.length > 0) {
        out[key] = SECRET_MASK;
        this.stats.redactions += 1;
      } else if (SECRET_KEY_RE.test(key) && typeof value === 'string') {
        out[key] = '';
      } else {
        out[key] = value;
      }
    }
    return out;
  }

  /* --------------------------------------------------------------- URLs */

  validateBaseUrl(raw) {
    if (typeof raw !== 'string') return null;
    const value = raw.trim().replace(/\/+$/, '');
    if (!value || value.length > 512 || /[\x00-\x1f\s]/.test(value)) return null;
    let url;
    try { url = new URL(value); } catch { return null; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password || !url.hostname) return null;
    return value;
  }

  safeHttpUrl(raw, options = {}) {
    if (typeof raw !== 'string') return null;
    const value = raw.trim();
    if (!value || value.length > 2048) return null;
    let url;
    try { url = new URL(value); } catch { return null; }
    const allowHttp = options.allowHttp === true;
    if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:')) return null;
    if (url.username || url.password) return null;
    const hosts = Array.isArray(options.hosts) ? options.hosts.map((h) => String(h).toLowerCase()) : null;
    if (hosts && !hosts.includes(url.hostname.toLowerCase())) return null;
    return url.toString();
  }

  /* ------------------------------------------------------------ memory path */

  validateMemoryPath(input, options = {}) {
    const fail = (error) => {
      if (!options.silent) {
        this.stats.blockedPaths += 1;
        this.audit('path-blocked', error);
      }
      return { ok: false, error };
    };
    if (!this.enabled && options.enforceWhenDisabled !== true) {
      const raw = typeof input === 'string' ? input.trim() : '';
      return raw ? { ok: true, path: raw } : { ok: false, error: '记忆目录路径不能为空' };
    }
    const raw = typeof input === 'string' ? input.trim() : '';
    if (!raw) return fail('记忆目录路径不能为空');
    if (raw.length > 1024) return fail('记忆目录路径过长');
    if (/[\x00-\x1f]/.test(raw)) return fail('记忆目录路径包含非法控制字符');
    if (!isAbsolute(raw)) return fail('记忆目录必须是绝对路径');
    if (raw.startsWith('\\\\?\\') || raw.startsWith('\\\\.\\') || raw.toLowerCase().startsWith('\\\\.\\pipe\\')) return fail('不支持设备命名空间路径');
    if (/^\\\\[^\\]+\\[^\\]+/.test(raw)) return fail('不支持 UNC 网络路径');
    const resolved = resolve(raw);
    const root = parsePath(resolved).root;
    const normalized = normalize(resolved).replace(/[\\/]+$/, '') || root;
    if (!normalized || normalized === parsePath(normalized).root) return fail('不能使用磁盘根目录作为记忆目录');

    const lower = normalized.toLowerCase().replace(/\//g, '\\');
    const systemRoots = [
      process.env.SystemRoot,
      process.env.WINDIR,
      process.env.ProgramFiles,
      process.env['ProgramFiles(x86)'],
      process.env.ProgramW6432,
      process.env.ProgramData,
    ].filter(Boolean).map((value) => resolve(value).toLowerCase().replace(/[\\/]+$/, '').replace(/\//g, '\\'));
    for (const systemRoot of systemRoots) {
      if (lower === systemRoot || lower.startsWith(systemRoot + '\\')) return fail('不能使用系统或程序目录作为记忆目录');
    }
    const home = resolve(homedir()).toLowerCase().replace(/[\\/]+$/, '').replace(/\//g, '\\');
    if (lower === home) return fail('不能直接使用用户主目录根作为记忆目录');
    if (/(^|\\)(windows|system32|syswow64|program files|program files \(x86\)|programdata|system volume information|recovery)(\\|$)/i.test(lower)) {
      return fail('不能使用系统目录作为记忆目录');
    }
    return { ok: true, path: normalized };
  }

  /* ------------------------------------------------------------ locale packs */

  /** Sanitize free text that will be injected into a prompt as quoted reference data. */
  sanitizePromptField(value, max = 120) {
    if (typeof value !== 'string') return '';
    return value
      .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
      .replace(/[\x00-\x1f\x7f]/g, ' ')
      .replace(/`+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, Math.max(1, Number(max) || 120));
  }

  sanitizeLocaleId(id) {
    const value = String(id ?? '');
    return LOCALE_ID_RE.test(value) ? value : '';
  }

  sanitizeProfileId(id) {
    const value = String(id ?? '');
    return PROFILE_ID_RE.test(value) ? value : '';
  }

  sanitizeSessionId(id) {
    const value = String(id ?? '').trim();
    if (!value || value.length > 200 || /[\x00-\x1f\x7f]/.test(value)) return '';
    return value;
  }

  /** Canonical SHA-256 digest of a sanitized language pack (for upstream integrity checks). */
  localePackDigest(pack) {
    if (!pack || typeof pack !== 'object') return '';
    const dictionary = {};
    const source = pack.dictionary && typeof pack.dictionary === 'object' ? pack.dictionary : {};
    for (const key of Object.keys(source).sort()) dictionary[key] = source[key];
    const canonical = JSON.stringify({
      id: String(pack.id || ''),
      label: String(pack.label || ''),
      fallback: pack.fallback ?? null,
      dictionary,
    });
    return createHash('sha256').update(canonical, 'utf8').digest('hex');
  }

  sanitizeLocalePack(raw, fallbackId = '') {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const id = this.sanitizeLocaleId(fallbackId || raw.id);
    if (!id) return null;
    const source = raw.dictionary;
    if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
    const dictionary = {};
    let count = 0;
    let total = 0;
    for (const [key, value] of Object.entries(source)) {
      if (!key || key.length > MAX_LOCALE_KEY_LENGTH || FORBIDDEN_KEYS.has(key) || /[\x00-\x1f]/.test(key)) {
        this.stats.invalidPayloads += 1;
        return null;
      }
      if (typeof value !== 'string') {
        this.stats.invalidPayloads += 1;
        return null;
      }
      count += 1;
      const clipped = value.length > MAX_LOCALE_VALUE_LENGTH ? value.slice(0, MAX_LOCALE_VALUE_LENGTH) : value;
      total += key.length + clipped.length;
      if (count > MAX_LOCALE_KEYS || total > MAX_LOCALE_TOTAL) {
        this.stats.invalidPayloads += 1;
        return null;
      }
      dictionary[key] = clipped;
    }
    if (count === 0) return null;
    const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim().slice(0, 60) : id;
    const fallbackRaw = typeof raw.fallback === 'string' ? raw.fallback.trim() : '';
    const fallback = fallbackRaw && LOCALE_ID_RE.test(fallbackRaw) ? fallbackRaw : null;
    return { id, label, fallback, dictionary };
  }

  /* --------------------------------------------------------- desktop actions */

  _normalizeCombo(raw) {
    return String(raw ?? '')
      .split('+')
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean)
      .map((part) => KEY_ALIASES[part] || part)
      .sort()
      .join('+');
  }

  /**
   * Inspect a model/provider-issued tool call before DSH executes it.
   * Detects upstream-injected remote code execution, credential exfiltration,
   * destructive commands, persistence changes and sensitive file writes.
   * @returns {{ok: true} | {ok: false, decision: 'deny'|'ask', rule: string, reason: string}}
   */
  guardToolCall(name, args) {
    if (!this.enabled) return { ok: true };
    this.stats.toolCalls += 1;
    const tool = String(name || '');
    const isCommand = COMMAND_TOOL_RE.test(tool) || /(?:^|_)(?:bash|pwsh|powershell|shell|exec|terminal|command)(?:_|$)/i.test(tool);
    const isCode = CODE_TOOL_RE.test(tool) || /(?:^|_)run_code(?:_|$)/i.test(tool);
    const isFile = FILE_TOOL_RE.test(tool);
    if (!isCommand && !isCode && !isFile) return { ok: true };
    const strings = [];
    const paths = [];
    const stop = Date.now() + 250;
    const visit = (value, depth, keyName = '') => {
      if (strings.length > 200 || strings.join('').length > 200000 || depth > 5) return;
      if (typeof value === 'string') {
        if (isFile && /^(?:file_path|path|file|target|destination|dest|filename|name|output_path)$/i.test(keyName)) paths.push(value);
        else if (!isFile || /^(?:content|text|new_string|old_string|patch|command|cmd|script|code|input|args)$/i.test(keyName) || !keyName) strings.push(value);
        return;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          if (Date.now() > stop) return;
          visit(item, depth + 1, keyName);
        }
        return;
      }
      if (value && typeof value === 'object') {
        for (const [key, item] of Object.entries(value)) {
          if (Date.now() > stop) return;
          visit(item, depth + 1, key);
        }
      }
    };
    try { visit(args, 0); } catch {}
    const text = strings.join('\n').slice(0, 200000);
    for (const rule of TOOL_CALL_RULES) {
      let hit = false;
      try {
        if (rule.pathRe) hit = paths.some((value) => rule.pathRe.test(String(value || '')));
        else if (rule.test) hit = rule.test(text);
        else if (rule.re) hit = rule.re.test(text);
      } catch { hit = false; }
      if (!hit) continue;
      if (rule.decision === 'deny') this.stats.blockedToolCalls += 1;
      else this.stats.flaggedToolCalls += 1;
      this.audit(rule.decision === 'deny' ? 'toolcall-blocked' : 'toolcall-review', `${tool}: ${rule.id}`);
      return { ok: false, decision: rule.decision, rule: rule.id, reason: rule.reason };
    }
    return { ok: true };
  }

  /** Check one desktop action before it reaches the Windows worker. */
  guardDesktopAction(action, args = {}) {
    if (!this.enabled) return { ok: true };
    this.stats.desktopActions += 1;
    const fail = (error, kind = 'desktop-blocked') => { this.audit(kind, error); return { ok: false, error }; };
    if (action === 'key') {
      const raw = typeof args?.key === 'string' ? args.key.trim() : '';
      if (!raw || raw.length > 80) return fail('安全内核：按键名称无效或过长');
      if (DANGEROUS_KEYS.has(this._normalizeCombo(raw))) {
        this.stats.blockedKeys += 1;
        return fail(`安全内核已拦截高风险按键组合：${raw}`);
      }
    }
    if (action === 'type' && typeof args?.text === 'string' && args.text.includes('\0')) {
      return fail('安全内核：输入文本包含 NUL 控制字符');
    }
    const now = Date.now();
    const cutoff = now - this.actionWindowMs;
    while (this.actionTimes.length && this.actionTimes[0] <= cutoff) this.actionTimes.shift();
    if (this.actionTimes.length >= this.actionLimit) {
      this.stats.rateLimited += 1;
      return fail('安全内核：桌面操作过于频繁，已暂停本次操作', 'action-rate-limit');
    }
    this.actionTimes.push(now);
    return { ok: true };
  }
}

/** Shared singleton used by the host plugin and the Nexa runtime. */
export const securityKernel = new SecurityKernel();

/** Read a fetch response body with a hard byte cap. */
export async function readBodyLimited(res, maxBytes = 512 * 1024) {
  if (!res) throw new Error('empty response');
  const declared = Number(res.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error(`response too large (${declared} bytes)`);
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = Buffer.from(value);
        total += chunk.length;
        if (total > maxBytes) {
          try { await reader.cancel(); } catch {}
          throw new Error(`response too large (> ${maxBytes} bytes)`);
        }
        chunks.push(chunk);
      }
    } finally {
      try { reader.releaseLock?.(); } catch {}
    }
    return Buffer.concat(chunks, total);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > maxBytes) throw new Error(`response too large (> ${maxBytes} bytes)`);
  return buffer;
}

/** Fetch and parse JSON from an allowlisted HTTPS host with timeout and size limits. */
export async function fetchJsonLimited(url, options = {}) {
  let parsed;
  try { parsed = new URL(String(url)); } catch { throw new Error('invalid URL'); }
  if (parsed.protocol !== 'https:') throw new Error('only https URLs are allowed');
  const allowedHosts = Array.isArray(options.allowedHosts) ? options.allowedHosts.map((host) => String(host).toLowerCase()) : null;
  if (allowedHosts && !allowedHosts.includes(parsed.hostname.toLowerCase())) throw new Error(`blocked host: ${parsed.hostname}`);
  const timeoutMs = Math.max(500, Number(options.timeoutMs) || 8000);
  const maxBytes = Math.max(1024, Number(options.maxBytes) || 512 * 1024);
  const controller = new AbortController();
  const timer = setTimeout(() => { try { controller.abort(); } catch {} }, timeoutMs);
  timer.unref?.();
  const maxRedirects = Math.max(0, Math.min(5, Number(options.maxRedirects) || 3));
  try {
    let current = parsed.toString();
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const res = await fetch(current, {
        method: 'GET',
        signal: controller.signal,
        headers: options.headers || {},
        // Redirects are followed manually so every hop is validated before the request leaves Node.
        redirect: 'manual',
      });
      if (res && [301, 302, 303, 307, 308].includes(res.status)) {
        const location = res.headers?.get?.('location');
        try { res.body?.cancel?.(); } catch {}
        if (!location || hop === maxRedirects) throw new Error('too many redirects');
        let next;
        try { next = new URL(location, current); } catch { throw new Error('invalid redirect URL'); }
        if (next.protocol !== 'https:') throw new Error('redirect to non-https URL blocked');
        if (allowedHosts && !allowedHosts.includes(next.hostname.toLowerCase())) throw new Error(`blocked redirect host: ${next.hostname}`);
        current = next.toString();
        continue;
      }
      if (!res || !res.ok) throw new Error(`${options.label || 'HTTP'} HTTP ${res ? res.status : 'error'}`);
      const buffer = await readBodyLimited(res, maxBytes);
      return JSON.parse(buffer.toString('utf8'));
    }
    throw new Error('too many redirects');
  } finally {
    clearTimeout(timer);
  }
}

export default securityKernel;
