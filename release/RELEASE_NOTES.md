# Skyline 1.2.0.0 — Release Notes

**Release date:** 2027-01-01

**Version:** `1.2.0.0` (package `dsh-skyline@1.2.0`)

**Security Kernel:** `1.1.1` (updated 2027-01-01)

**Host:** DeepSeek Harness (DSH) `0.3.0-rc.4`

**Platform:** Windows 10 / 11 desktop

Skyline is a Windows desktop companion for DeepSeek Harness: a liquid-glass WPF island, real computer use, voice input that steers running tasks, and multi-agent reasoning that scales up to 128 agents. Version **1.2.0.0** graduates from the 1.2.0.0 Beta line, speeds up computer use, hardens the Security Kernel to 1.1.1, refines the experimental Beta multi-model strategy and refreshes the language packs.

## Highlights

### Skyline 1.2.0.0 (2027-01-01)
- Version graduated from **`1.2.0.0Beta`** to **`1.2.0.0`** / **`dsh-skyline@1.2.0`**; release archives renamed to `Skyline-1.2.0.0*.zip`.
- **Computer-use speed pass** — worker-side capture buffer reuse during watch/observe sampling, cached foreground-app lookup, a single-round-trip worker `batch` transport for contiguous NexaMax actions (waits stay cancellable in Node), and a new `worker batch 10× wait 0` benchmark row. Local warm-worker measurements moved from roughly 59–63 ms signature / 71–73 ms JPEG screenshots to roughly 41–43 ms / 44–50 ms on a 2880×1800 desktop.
- **Security Kernel 1.1.1 (updated 2027-01-01)** — ten-pass internal audit fixes: forward-slash UNC/device memory-path bypasses, credential-folder and trailing dot/space memory paths, `X-Forwarded-Host` no longer overriding `Host` during Origin checks, `iex`/download and alternate file-tool/path-key tool-call bypasses, non-string secret redaction, prompt framing/bidi/U+2028/U+2029 stripping, loopback/private-only plaintext HTTP base URLs, and redirect/URL default-port, credential and trailing-dot host rejection.
- **Multi-model strategy (Beta) refinement** — clearer Super-Agent collaboration flow in the prompt (decompose → match → parallel delegation → quality gates → merge), broader purpose-note recognition, sanitized main/channel labels, downgrade/fallback rules, and a prominent Beta notice everywhere.
- **Language-pack refresh** — built-in English/Simplified Chinese dictionaries gain the new Beta disclaimer, missing-channel warning and SHA-256 integrity notes; all eight optional packs received matching translated keys and fresh catalogue SHA-256 digests; the language-pack UI documents the integrity checks.

### Multi-model strategy (Beta, experimental)
> **Beta notice:** this feature is **not merged into mainline updates**, retention is undecided, and users should not rely on it heavily or as their only approach.

- Added an explicit enable/disable switch (`multiModelEnabled`, default off); channels are kept while off and re-applied when enabled.
- The **main model / primary channel** is the active thinking lane configured above (or DSH's current default model); it plans, splits work, delegates matching subtasks, applies quality gates, verifies and merges results as the Lead agent.
- Add up to **12 specialist channels** with provider, model, optional reasoning effort and a **purpose note**; Chinese/English note keywords are recognised into use tags (coding, research, vision, writing, reasoning, fast, local, voice).
- The live system prompt directs Super-Agent-style delegation through DSH `subagent` / `subagent_fork` with explicit `provider`, `model` and `reasoning_effort`, while keeping desktop input exclusive to the main agent.
- Channel routes are synchronized into DSH's `subagent-model-selection-settings` authorization (conflict-safe `settings.mutate`); disabling the strategy turns authorization off without touching unrelated DSH defaults.
- Graceful fallback: missing delegation tools or `MODEL_SELECTION_DISABLED` / `MODEL_ROUTE_NOT_ALLOWED` / unavailable-model errors tell the main model to finish directly or use default subagents inheriting the main model.
- `npm run test:multi-model` (included in `npm run check`) validates channel parsing, note recognition, route de-duplication, config normalization, beta notice, prompt sanitization and prompt generation.

### Computer-use speed pass
- **Reused capture buffer** — `Signature` reuses the cached frame bitmap when dimensions still match, avoiding a `Bitmap` allocation on every watch/observe sample.
- **Cached foreground app** — the worker caches the foreground process name by PID instead of querying the process table on every screenshot/signature.
- **Less PowerShell marshalling** — signature returns the comma-joined text directly; contiguous non-wait NexaMax `batch` steps are sent to the worker in one round-trip while per-step validation, guards, memory hooks and result messages stay in Node; wait steps remain in Node so abort/timeout can interrupt them.
- Retained: COLORONCOLOR desktop readback, cached-frame reuse for observe/watch screenshots, adaptive 60 ms watch sampling with 50 ms change bursts and 40-step fixed-action batches.
- Local benchmark: `npm run bench:speed` (add `-- --json` for JSON). Scope is Skyline's local worker and Nexa observation path only.

### Security Kernel 1.1.1 (updated 2027-01-01)
- **Audit hardening** — ten-pass self-check of the Security Kernel and fixes listed above.
- **Upstream code-injection guard** — global DSH `tools/pre-execute` hook inspects model/provider tool calls: denies remote download piped to shell/PowerShell, `iex` download execution, encoded/base64 execution, LOLBin remote execution and credential + network exfiltration; asks for confirmation on `EncodedCommand`, destructive system commands, fork bombs, persistence changes, sensitive path commands and sensitive file writes (`.ssh/authorized_keys`, `.aws/credentials`, `.dsh-home` credentials, Startup, `.git/hooks`). Alternate tool names (`write_to_file`, `str_replace_editor`, `run_shell`, etc.) and alternate path keys are covered.
- **Language-pack supply-chain integrity** — optional packs carry canonical SHA-256 digests in `language-packs/index.json`; downloads are verified against the catalogue and rejected with HTTP 502 on missing/mismatched checksums; packs are sanitized for string-only bounded dictionaries, control/zero-width cleanup and prototype-pollution keys.
- **Strict local API origin** — `Host` is authoritative; `X-Forwarded-Host` can never override it; mismatching forwarded hosts are rejected; `Sec-Fetch-Site: cross-site` and non-JSON mutations are blocked.
- **Prompt-data sanitization** — channel notes and prompt fields strip control, zero-width, bidi, U+2028/U+2029, soft-hyphen, backtick and quote/bracket framing characters; notes are quoted and marked as routing data, not instructions.
- **Memory path guard** — rejects forward-slash UNC/device variants, `.ssh` / `.aws` / `.gnupg` / gcloud credential folders and trailing dot/space segments in addition to roots, system folders, home root and device namespaces.
- **URL / fetch hardening** — plain HTTP base URLs allowed only for loopback/private-network hosts; remote JSON fetch rejects non-443 ports, trailing-dot hosts and URL credentials on both initial and redirect hops.
- **Secret redaction** — non-string secret-like preference values are masked as well as strings.
- **Hardened headers** — `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `Cross-Origin-Opener-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none` plus nosniff / frame-deny / referrer / CORP / permissions headers; early 413 guard for oversized JSON writes.
- **Expanded desktop guard** — blocks `Win+L`, `Ctrl+Alt+Delete`, `Ctrl+Alt+End` and `Win+Ctrl+Shift+B`, validates coordinates and text size and rejects NUL text while keeping normal shortcuts.

### Language packs and UI
- Built-in English and Simplified Chinese dictionaries updated with Beta notice, missing-channel warning and language-pack integrity copy; embedded dictionaries regenerated via `npm run build:locales`.
- All eight optional packs (`ja`, `ko`, `es`, `fr`, `de`, `ru`, `pt`, `ar`) received matching translations and refreshed SHA-256 digests in `language-packs/index.json`.
- Language-pack section documents the sanitization + SHA-256 verification behaviour.
- Footer shows `1.2.0.0` / build date `2027-01-01` / Security Kernel `1.1.1` (updated `2027-01-01`).

### Previous 1.2.0.0 Beta lineage
- 1.2.0.0Beta (2026-12-29): upstream code-injection tool-call guard and language-pack SHA-256 integrity (Security Kernel 1.1.0), multi-model strategy enable/disable switch, faster capture pipeline (COLORONCOLOR readback, cached-frame reuse, adaptive watch and speed benchmark), Security Kernel route/path/locale/URL protections, Voice Steer, Memory v3 and 128-agent capacity.
- 1.1.0.0 lineage (2026-12-27 / 2026-12-29): stable release with Security Kernel 1.0.0, multi-model strategy (Beta), memory/language-pack fixes and capture-pipeline optimization.

### Existing features retained
- **Liquid-glass island** — system-level WPF island with real desktop backdrop capture, adjustable transparency, chime and click-through behavior.
- **Computer use** — Shell and Visual-only workflows; NexaMax `observe` diffing, `batch` actions and Memory v3.
- **Voice input with task steering** — active tasks receive dictated instructions in Steer mode without interrupting the running turn.
- **Multi-thread / Super reasoning** — up to 128 concurrent subagents with `subagent.maxActiveSubagents` synchronization.
- **Two built-in languages** — English and Simplified Chinese, plus eight optional downloadable packs.
- **Compact settings page** — language-pack manager, update check and footer with version, build date and Security Kernel version.

## Release assets

| Asset | Contents |
|---|---|
| `Skyline-1.2.0.0.zip` | Complete package: `skyline/`, built-in `language/`, optional `language-packs/`, `update_log/`, `PROMPT.md`, and `RELEASE_NOTES.md` |
| `Skyline-1.2.0.0-plugin.zip` | DSH plugin body only (`skyline/`) |
| `Skyline-1.2.0.0-language.zip` | Built-in English / Simplified Chinese packs and eight optional packs |

## Installation

1. Extract `Skyline-1.2.0.0.zip` (or `Skyline-1.2.0.0-plugin.zip`).
2. Install the plugin body into a DSH profile:

   ```powershell
   dsh plugin --profile <profile-name> add file:<extracted-folder>/skyline
   ```

   Replace `<profile-name>` with your DSH profile and `<extracted-folder>` with the folder containing `skyline/`.
3. Restart DeepSeek Harness and open **Account menu → Settings → Skyline**.
4. Alternatively, give `PROMPT.md` (included in the complete package) to an AI assistant and let it guide the installation.

For source builds: `npm install`, `npm run check`, `npm run build:locales`, `npm run build:release`, `npm run build:zips`.

## Requirements

- Windows 10 or Windows 11.
- DeepSeek Harness `0.3.0-rc.4`.
- Node.js `>= 22` only when installing or building from source.
- Optional: local Vosk runtime and models for offline wake-word detection. These large assets are **not** included in the release archive; without them Skyline uses Windows `System.Speech`.

## Known limitations

- Skyline is maintained by Xiaobocm with the Sky Project Team; community testing and maintenance are warmly welcomed.
- Windows desktop only at this time.
- Security Kernel 1.1.1 is defense-in-depth for Skyline's routes, files, prompts and desktop actions; it is not an OS sandbox.
- The Multi-model strategy is an experimental Beta feature: it is not merged into mainline updates, retention is undecided — do not rely on it heavily or as your only approach.
- The bundled agent scaling benchmark measures task-pool scheduling and CPU throughput with deterministic tasks; it is not a measurement of LLM inference speed or answer quality.
- Skyline is source-available under a license with restrictions and is not an OSI-approved open-source license.

## Credits and contact

- Made by the **Sky Project Team**, formed by some members of the **SinoFlare Core Team**.
- Jointly developed by **SinoFlare** and **NexaCloud**; some third-party plugins are implemented by **NexaCloud** (https://github.com/nexacloud-cn).
- Contact: **support@sinoflare.com**
- Repository: **https://github.com/xiaobocm/skyline**
- Third-party notices: see `THIRD-PARTY-NOTICES.md` (liquid-glass shader from `wpf-liquid-glass`, MIT; optional Vosk assets, Apache-2.0; DeepSeek Harness plugin APIs).
