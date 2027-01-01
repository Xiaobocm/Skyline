# Skyline Developer Guide

This document is for contributors who maintain the `dsh-skyline` plugin for DeepSeek Harness (DSH). It covers the plugin architecture, runtime contracts, data locations, testing and release steps.

- [Repository layout](#repository-layout)
- [Architecture](#architecture)
- [Host plugin (`src/`)](#host-plugin-src)
- [Client plugin (`web/`)](#client-plugin-web)
- [External-library tool groups (`nexa/`)](#external-library-tool-groups-nexa)
- [Preferences and configuration](#preferences-and-configuration)
- [Reasoning modes and agent capacity](#reasoning-modes-and-agent-capacity)
- [Voice input and steering](#voice-input-and-steering)
- [Language packs and i18n](#language-packs-and-i18n)
- [HTTP routes](#http-routes)
- [Release process](#release-process)
- [Testing and quality checks](#testing-and-quality-checks)
- [Security and repository hygiene](#security-and-repository-hygiene)
- [Maintainer notes](#maintainer-notes)

## Repository layout

```text
skyline/
├─ src/
│  ├─ host.js            DSH host plugin: config, routes, tools, prompt, wake/STT, island control
│  ├─ security.js        Security Kernel 1.1.1 (updated 2027-01-01): route, path, locale, URL, prompt, tool-call and desktop guards
│  ├─ computer.js        Node-side desktop driver client (resident PowerShell worker)
│  ├─ worker.ps1         Resident STA PowerShell desktop automation worker
│  ├─ island.ps1         Liquid-glass WPF desktop island
│  ├─ island.js          Node-side island launcher
│  ├─ GlassyEffect.ps    Compiled liquid-glass WPF pixel shader
│  ├─ wake.ps1 / wake.js           Wake-word worker and launcher
│  ├─ mic.ps1 / record.ps1         Microphone capture helpers
│  └─ recognizer.js      Vosk / System.Speech wake recognizer bridge
├─ web/client.js         DSH client plugin (settings section, island bridge, i18n dictionaries)
├─ nexa/
│  ├─ nexa_core.js       Shared executable computer-use runtime (classic + Nexa tool builders)
│  ├─ nexa_lite.js       NexaLite external-library tool group
│  └─ nexa_max.js        NexaMax external-library tool group
├─ language/             Language packs: en.json, zh.json, index.json + downloadable packs
├─ scripts/
│  ├─ build-locales.mjs  Embeds en/zh dictionaries into web/client.js; validates all packs
│  ├─ build-release.mjs  Builds release/ (plugin body, prompt, language packs)
│  ├─ test-security.mjs  Security Kernel policy tests
│  └─ benchmark-agents.mjs  Deterministic agent-pool scaling benchmark
├─ docs/                 This guide and translated READMEs
├─ dev_log/              Development logs and test reports
├─ update_log/           Release notes (one file per release)
├─ release/              Generated installable package (committed)
├─ assets/               Brand assets (placeholder)
├─ package.json          DSH plugin manifest
├─ cordis.patch.yml      DSH bundle patch
├─ LICENSE               Skyline Source-Available License 1.0
└─ THIRD-PARTY-NOTICES.md
```

## Architecture

Skyline is a standard DSH plugin with two halves:

1. **Host plugin** (`src/host.js`, ESM, loaded by DSH) — declares the plugin schema and volatile settings, registers tools and prompt sections, watches DSH sessions, exposes local HTTP routes, runs the desktop island and voice pipeline.
2. **Client plugin** (`web/client.js`, web platform, injected into DSH's web UI) — registers the Skyline settings section in `settings.section`, loads external language packs, and renders the headless island bridge that forwards island clicks and focus requests to DSH sessions.

The generated client is **not bundled**; DSH serves `web/client.js` directly. The `dsh.client` manifest declares the required client services:

```json
"client": {
  "platform": "web",
  "inject": [
    "@deepseek-ai/dsh-client-locale",
    "@deepseek-ai/dsh-client-ui-settings",
    "@deepseek-ai/dsh-client-ui-slots"
  ]
}
```

`engines.dsh` is pinned to `0.3.0-rc.4`. Upgrading DSH requires re-verifying the host services used here (`settings`, `sessionController`, `configForms`, locale, slots, tools, prompt sections).

## Host plugin (`src/`)

- **`Config` schema** — declared with the DSH schema builder. Settings intended to be editable live are `.volatile()`.
- **`DEFAULT_PREFS` / `readPrefs` / `readCurrentPrefs`** — normalise persisted values and fill defaults. `maxAgents` is clamped to `1..128` and defaults to `8`.
- **Reasoning prompt** — a dynamic prompt section is rebuilt when preferences change and injected only into Skyline-enabled Sessions.
- **Tool registration controller** — `syncSkylineTools()` registers only the tools of the active application layer (`skyline_computer`, `nexa_lite_*` or `nexa_max_*`). It is called from `reconcileWake` and on config changes.
- **Session activity bridge** — polls DSH session state to identify active turns (`thinking`, `streaming`, `tools`, `waiting`, `compacting`, `retrying`) and the most recent session.
- **Voice pipeline** — wake → record → transcribe (DeepSeek speech-to-text with local fallback) → `sendPromptToSession`. See [Voice input and steering](#voice-input-and-steering).
- **Island lifecycle** — `island.configure(...)` and start/stop are driven by preferences and run inside `reconcileWake`.
- **HTTP routes** — `ctx.web.register` style route registration returns `{ kind: 'exact' | 'prefix', path, handler }` entries; see [HTTP routes](#http-routes).

Startup/cleanup also removes legacy Nexa *skills* from `<DSH_HOME>/skills/` so older installations do not keep duplicate tool definitions.

### Legacy skill cleanup

`nexa_*` definitions were previously exposed as DSH skills. They are now pure external-library tool groups. On startup the host deletes known legacy skill folders under `<DSH_HOME>/skills/` if present. Do not reintroduce a `skills/` directory in the package `files` list.

## Client plugin (`web/`)

`web/client.js` is a UMD-style module exporting `apply(ctx)` and the `NS` constant.

- **Settings section** — registered via `ctx.configForms.whileServed(...)` and `ctx.slots.register({ name: 'settings.section', ... })`. The form binding comes from `ctx.configForms.get('dsh-skyline')`; `form.set(key, value)` / `form.unset(key)` persist changes through the DSH profile patch.
- **Compact layout** — primary cards (Thinking logic, Shell / Visual-only workflow, Island & sound, Wake Skyline) stay visible. Memory, Observation mode, Model channels and Desktop control are rendered as `<details class="sky-card sky-fold">` and collapsed by default; memory exposes folder actions instead of a large dashboard.
- **Footer** — credits, GitHub button, Check for updates, version (`APP_VERSION = "1.2.0.0"`), build date (`BUILD_DATE = "2027-01-01"`), Security Kernel `1.1.1` updated `2027-01-01` and support email.
- **Language pack manager** — reads `/skyline/api/language-packs`, downloads via `/skyline/api/language-packs/install`, then calls `window.__skylineReloadLocales()` (registered by the language-pack effect) to register newly downloaded packs with DSH's locale service without reloading the app.
- **Built-in language packs** — only `en` and `zh` are included. Optional language downloads are expected under the repository's `language-packs/` directory.
- **Embedded dictionaries** — `zh` and `en` dictionaries are generated by `scripts/build-locales.mjs` between the `/* @skyline-locales:start ... */` and `/* @skyline-locales:end */` markers. **Never hand-edit the generated block**; edit `language/zh.json` and `language/en.json`, then run `npm run build:locales`.

If you add a setting, add it to `Config` (host), the translation keys in `language/*.json`, rebuild the embedded dictionaries, and sync the profile copy of the plugin when testing locally.

## Computer-use tool groups (`nexa/`)

`nexa/nexa_core.js` contains the shared computer-use execution engine. It exports builders used by the layer wrappers:

| File | UI label | Registered tools |
|---|---|---|
| `src/host.js` + `nexa/nexa_core.js` (`createComputerTool`) | 普通 (Normal) | `skyline_computer` |
| `nexa/nexa_lite.js` | NexaLite | `nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory` |
| `nexa/nexa_max.js` | NexaMax | `nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory` |

Design rules:

- Every exported symbol, tool name and file in `nexa/` uses the `nexa_` prefix.
- The active layer is the only layer registered; switching the Application layer triggers `syncSkylineTools()`.
- `observe` supports diff mode by default and a `force` option; `batch` executes an ordered list of actions with a single result summary.
- NexaLite favours speed (JPEG screenshots, reduced input delays); NexaMax favours quality (high-resolution frames, observe diffing, batch actions, extra memory records).
- Computer use must run on a Windows desktop with a real interactive session; the driver starts a resident PowerShell STA worker on first use and reuses it over JSON lines.

## Security Kernel 1.1.1 (updated 2027-01-01)

`src/security.js` exports `SecurityKernel`, the shared `securityKernel` singleton and `fetchJsonLimited` / `readBodyLimited` helpers:

- **Route guard** — every Skyline HTTP handler calls `guardRoute` (wrapping `securityKernel.guardRequest`): strict same-origin `Host`/`Origin` matching (`X-Forwarded-Host` can never override `Host`; a mismatching forwarded host is rejected), cross-site rejection, JSON-only POST/PUT/PATCH/DELETE, an early 413 for declared bodies over 256 KiB, per-bucket rate limits and hardened response headers (`CSP default-src 'none'; frame-ancestors 'none'`, COOP `same-origin`, X-Permitted-Cross-Domain-Policies `none`, nosniff, frame-deny, referrer, CORP, permissions-policy).
- **Secret redaction** — `redactPrefs` masks `sttApiKey` and other secret-like fields (including non-string values) before API responses.
- **Prompt-field sanitization** — `sanitizePromptField` strips control/zero-width/bidi/U+2028/U+2029/soft-hyphen characters plus backticks and quote/bracket framing characters (`「」『』"'`) and caps length; multi-model channel fields/notes and the main channel label pass through it and channel notes are quoted and marked as routing data, not instructions.
- **Memory path guard** — `validateMemoryPath` requires absolute local paths, rejects roots, system/program folders, home root, credential folders (`.ssh`, `.aws`, `.gnupg`, `.config\gcloud`), UNC shares and device namespace paths in both slash forms (`\\server\share` and `//server/share`, `\\?\`, `\\.\`), and trailing dot/space segments.
- **Locale guard & integrity** — `sanitizeLocalePack` accepts string-only dictionaries with count/size caps, rejects `__proto__`, `prototype` and `constructor` keys, strips control/zero-width chars from values/labels and clears self-referencing fallbacks; `localePackDigest(pack)` computes a canonical SHA-256 checked against `language-packs/index.json` during download/install (missing/mismatched digests return HTTP 502).
- **Upstream tool-call guard** — host registers a global `tools/pre-execute` hook calling `guardToolCall(name, args)` for DSH calls. High-confidence malicious patterns (remote download piped to shell/PowerShell, `iex`/`Invoke-Expression` of downloads, encoded/base64 execution, LOLBin remote execution, credential + network exfiltration) return `deny`; ambiguous high-risk actions (PowerShell `EncodedCommand`, destructive disk/system commands, fork bombs, persistence changes, sensitive path commands, sensitive file writes such as `.ssh/authorized_keys`, `.dsh-home` credentials, Startup, `.git/hooks`) return `ask` for DSH approval/island confirmation. Alternate tool names and path argument keys are covered; stats `blockedToolCalls` / `flaggedToolCalls` are exposed in `/skyline/api/state`.
- **Remote fetch guard** — GitHub calls go through `fetchJsonLimited` with HTTPS host allowlists, timeout, 512 KiB cap, default-port enforcement, credential/trailing-dot host rejection and validated redirects; speech-to-text refuses redirects and caps responses at 1 MiB.
- **Base URL guard** — `validateBaseUrl` only allows plain `http://` for loopback/private-network endpoints; public endpoints must use HTTPS so API keys are never sent in clear text.
- **Desktop action guard** — `guardDesktopAction` is invoked by the Nexa runtime before every basic action: rate limit, coordinate/type-size validation, NUL text rejection and blocking of `Win+L`, `Ctrl+Alt+Delete`, `Ctrl+Alt+End` and `Win+Ctrl+Shift+B` while allowing ordinary shortcuts.
- **Island auth** — `IslandService` passes a random per-launch token to `island.ps1`; the loopback socket accepts one authenticated island connection and caps message sizes.

Show current counters/events through `/skyline/api/state` (`security` field). Run `npm run test:security` for policy checks.

## Preferences and configuration

| Key | Default | Notes |
|---|---|---|
| `thinkingLevel` | `short` | `short` / `long` / `max` reasoning effort. |
| `reasoningMode` | `single` | `single` / `multi` / `super`. |
| `maxAgents` | `8` | Multi-thread / Super / multi-model concurrent subagents, `1..128`. |
| `multiModelEnabled` | `false` | Beta multi-model strategy toggle. |
| `multiModelChannels` | `'[]'` | Beta channel list JSON: `{ id, provider, model, effort, note, enabled }`, up to 12, notes up to 120 chars. |
| `appMode` | `nexalite` | `normal` / `nexalite` / `nexamax`. |
| `liquidGlass`, `glassTransparency`, `islandSound` | `true`, `60`, `true` | Island appearance. |
| `captureMode` | `screenshot` | `screenshot` / `watch`. |
| `watchSeconds`, `watchIntervalMs` | `3`, `60` | `watch` defaults (`watchIntervalMs` range `50..2000`, adaptive 50 ms burst while changing). |
| `wakeEnabled`, `voiceWake`, `hotkey`, `wakeEngine`, `micDevice` | `true`, `true`, `Ctrl+Alt+Space`, `auto`, `""` | Wake behaviour. |
| `sttEnabled`, `sttBaseURL`, `sttModel`, `sttApiKey`, `sttLanguage` | `true`, DeepSeek API base, `""`, `""`, `zh` | Speech-to-text. |
| `memoryEnabled` | `true` | Memory v3. |
| `autoPinComputerSessions` | `true` | Auto-pin sessions using desktop tools. |

Runtime data is stored under `<DSH_HOME>/storages/skyline/` (memory files, downloaded language packs in `languages/`). Never commit `<DSH_HOME>`.

## Reasoning modes and agent capacity

1. `maxAgents` is validated by the host schema (`z.number().min(1).max(128).step(1).default(8)`) and by `readPrefs` (`num(value, 1, 128, 8)`).
2. In `multi` and `super` modes the dynamic prompt includes the exact budget: at most `maxAgents` subagents may run concurrently, and larger jobs must be started in waves.
3. `syncSubagentCapacity(prefs)` (host) reads `settings.describe({ redactSecrets: false })`, finds the row with `ns === 'subagent'`, and calls `settings.update('subagent', { maxActiveSubagents: desired })` when the capacity differs. DSH persists this in the profile's `cordis.patch.yml`; failures are ignored gracefully.
4. The client shows the **Max threads** number input only in Multi-thread or Super mode. It commits on blur/Enter and clamps to `1..128`.

Benchmark: `npm run test:agents` runs `scripts/benchmark-agents.mjs`, which executes 64 deterministic SHA-256 task chains × 3 repeats with 1, 8 and 64 workers, verifies every digest, reports wall time / peak concurrency / config clamp checks, and is honest about being a CPU worker-pool benchmark rather than an LLM benchmark.

## Multi-model strategy (Beta, experimental)

> **Beta notice:** this feature is **not merged into mainline updates**, retention is undecided, and users should not rely on it heavily or as their only approach. The UI card, the dynamic prompt and the tests all carry this notice (`MULTI_MODEL_BETA_NOTICE` in `src/host.js`, `multi.betaNote` in the language packs).

- **Channels** — stored in the volatile string pref `multiModelChannels` as a JSON array (max 12): `{ id, provider, model, effort, note, enabled }`. The settings card edits provider/model/effort from the DSH model catalogue and exposes a purpose note with live recognised tags; channels with missing provider/model are shown as incomplete and ignored at runtime.
- **Purpose recognition** — `recognizeChannelUses(note)` in `src/host.js` and `USE_RULES` in `web/client.js` map Chinese/English keywords to tags (coding, research, vision, writing, reasoning, fast/lite, local/private, voice/multimodal). Tags and the original note are injected into the prompt; notes are clipped to 120 characters, stripped of control/bidi/framing characters and marked as routing data, not instructions.
- **Main model** — the active lane (`activeLane` + `fast/deepProvider/Model/Effort`) configured above, sanitized before prompt injection; if unset the prompt falls back to the current DSH default model.
- **Prompt** — when `multiModelEnabled` is true and at least one valid channel exists, `buildReasoningSection` adds `## 多模型策略（Beta · 试验功能）` with the beta notice, main channel, channel list (provider/model/effort/note/recognised uses), a standard Super-Agent collaboration flow (decompose → match → parallel `subagent` / `subagent_fork` with explicit `provider`, `model` and `reasoning_effort` → verify), quality gates, lead-only desktop control and downgrade/fallback rules for missing tools or `MODEL_SELECTION_DISABLED` / `MODEL_ROUTE_NOT_ALLOWED` / unavailable-model errors.
- **DSH authorization** — `syncMultiModelSelection(prefs)` in `src/host.js` updates the `subagent-model-selection-settings` namespace with `settings.mutate` (fallback to `settings.update`): enable → `{ enabled: true, allowedModels: unique provider/model routes }`; disable (only if Skyline previously enabled it) → `{ enabled: false }`. It does not modify `defaultModel`. `syncSubagentCapacity` also activates when multi-model is enabled in single-thread mode.
- **Tests** — `npm run test:multi-model` (runs as part of `npm run check`) validates parsing, recognition, route de-duplication, config normalization, beta notice, prompt sanitization and prompt generation. The editable channels JSON is capped at 32768 characters in `readPrefs`.

## Voice input and steering

- `sessionIsActive(sessionId)` checks the session activity snapshot for an active state.
- `sendPromptToSession(sessionId, text)` calls DSH `sessionController.prompt({ requestId, sessionId, mode, content: [{ type: 'text', text }] }, signal)` where `mode` is `'steer'` when the session is active, otherwise `'queue'`. It returns the mode used.
- Dictation target order:
  1. the Session with an active turn (steer into the running task),
  2. the dedicated computer-control Session (`computerSessionId`),
  3. the bridge's current Session,
  4. the last active Session,
  5. the snapshot's active Session.
- Voice status text is `已插入当前任务` after a steer submission and `已发送到会话` after a queued submission.

When changing the DSH `sessionController.prompt` contract after a DSH upgrade, re-check the `mode` values and `accepted` semantics.

## Language packs and i18n

- `language/zh.json` and `language/en.json` are the **default** packs: the host reads them directly and the script embeds them into `web/client.js`.
- `language/index.json` is the public catalogue fetched by the host from GitHub:

  `https://raw.githubusercontent.com/xiaobocm/skyline/main/language/index.json`

- Additional packs are served from `language/<id>.json` or from downloaded packs in `<DSH_HOME>/storages/skyline/languages/` (downloaded packs take precedence and are marked `downloaded: true`).
- Pack ids must match `^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$`. `en` and `zh` cannot be downloaded (they are built in).
- External packs may be partial; missing keys fall back to English (`fallback: "en"`).
- Adding a language: create `language/<id>.json`, add it to `language/index.json`, run `npm run build:locales` (validates every pack and regenerates the embedded block), then `npm run build:release`.
- The default README language is English; translated READMEs live under `docs/readme/`.

## HTTP routes

| Route | Method | Purpose |
|---|---|---|
| `/skyline/api/state` | GET/POST | Live Skyline state, version, build date, repository and preferences. |
| `/skyline/api/activate` | POST | Focus/activate a DSH session. |
| `/skyline/api/memory` | GET/POST | Memory v3 operations. |
| `/skyline/api/wake` | GET/POST | Wake/voice status and wake test. |
| `/skyline/api/mics` | GET | Enumerate capture devices. |
| `/skyline/api/language-packs` | GET | Remote catalogue from GitHub with local fallback. |
| `/skyline/api/language-packs/install` | POST `{ id }` | Download one pack from GitHub and store it locally. |
| `/skyline/api/update-check` | GET | Compare the current version with the latest GitHub release. |
| `/skyline/locales` | GET | List locally available language packs. |
| `/skyline/locales/<id>` | GET | Return one pack (`id`, `label`, `fallback`, `dictionary`). |

All routes pass through the Security Kernel request guard (same-origin, JSON-only writes, rate limits, hardened headers). Downloaded language packs are validated and sanitized for JSON shape (`dictionary` must be a bounded string-only object) before being written atomically to disk.

## Release process

`npm run build:release` runs `scripts/build-release.mjs` and regenerates:

```text
  release/
├─ skyline/             DSH-installable plugin body (src, web, nexa, manifest and built-in dictionaries)
├─ PROMPT.md            AI install prompt (from docs/INSTALL_PROMPT.md)
├─ RELEASE_NOTES.md     English release notes (from docs/RELEASE_NOTES.md)
├─ language/            built-in en/zh packs + index.json
├─ language-packs/      optional remote pack catalogue and downloads
└─ Skyline-<ver>*.zip   generated publishable archives (git-ignored; built by npm run build:zips)
```

The release plugin body excludes local-only `vendor/`, `models/`, `node_modules/`, `.dsh-home/` and dev-only folders (`release/`, `docs/`, `dev_log/`, `update_log/`, `scripts/`). It keeps `src/`, `web/`, `nexa/`, the built-in `language/` files, `cordis.patch.yml`, `package.json`, `README.md`, `LICENSE`, `THIRD-PARTY-NOTICES.md` and generated `RELEASE_NOTES.md`.

`npm run build:zips` (or `npm run build:release` followed by `npm run build:zips`) runs `scripts/build-zips.mjs` and writes three publishable archives into `release/`:

- `Skyline-<version>.zip` — complete package: `skyline/`, `language/`, `language-packs/`, `PROMPT.md`, `RELEASE_NOTES.md`.
- `Skyline-<version>-plugin.zip` — DSH plugin body only (`skyline/`).
- `Skyline-<version>-language.zip` — built-in `language/` plus optional `language-packs/`.

The `.zip` files are git-ignored (`release/*.zip`) and are meant to be attached to a GitHub Release instead of committed. Do not zip the `release/` directory itself, otherwise the archive contains a nested `release/` folder.

Release checklist:

1. Update `package.json` version (semver) and the displayed version/build date constants in `src/host.js` and `web/client.js`.
2. Update `language/*.json` for any new strings and run `npm run build:locales`.
3. Update `docs/RELEASE_NOTES.md` (English release notes), `docs/INSTALL_PROMPT.md`, `update_log/<version>_<date>_<build>.md` and a `dev_log/` entry if needed.
4. Run `npm run check` (includes memory behavior tests) and `npm run test:agents`.
5. Run `npm run build:release`, then `npm run build:zips`.
6. Scrub secrets and local paths, commit, tag if applicable, and push to `github.com/xiaobocm/skyline`.
7. Create a GitHub Release for the version, paste `release/RELEASE_NOTES.md` as the description, and upload the three `release/Skyline-<version>*.zip` archives as assets.

Version format shown in the UI is `1.2.0.0` (four numeric parts); the npm/package version is `1.2.0`. Update logs use `1_2_0_0_0101_1` (version parts + date + build number). The Security Kernel version is tracked separately in `src/security.js` (`SECURITY_KERNEL_VERSION = '1.1.1'`, `SECURITY_KERNEL_UPDATED = '2027-01-01'`) and mirrored in `web/client.js`.

When testing locally against a DSH profile, remember that the active profile holds its own copy/hardlink of the plugin under `<DSH_HOME>/profiles/<name>/node_modules/dsh-skyline/`. Re-copy `language/`, `nexa/`, `src/`, `web/` (and remove the stale `locales/` folder if it exists) before restarting DSH.

## Testing and quality checks

```powershell
npm run check         # node --check on every JS entry + locale consistency + memory + security tests
npm run test:security # Security Kernel 1.1.1 policy checks
npm run test:multi-model # Multi-model strategy Beta parsing/recognition/prompt checks
npm run test:batch   # NexaMax batch worker transport / wait split / error mapping checks
npm run bench:speed   # local capture/observation timings (add -- --json for JSON)
npm run test:agents   # agent-pool benchmark, prints table or --json
```

Capture pipeline notes: the PowerShell worker captures with `COLORONCOLOR` scaling for speed, reuses the cached frame bitmap as the capture buffer during watch/observe sampling, caches the foreground process name by PID, caches the most recent observation frame for up to 2 seconds so `observe`/`watch` can encode it without a second capture, and `nexa_core.js` uses `watchIntervalMs` 60 ms by default with a 50 ms burst and 100 ms settle check. `nexa_core.js` validates/guards every NexaMax `batch` step up front, sends contiguous non-wait steps to the worker `batch` action in one round-trip, and keeps wait steps in Node so abort/timeout can interrupt them. Keep screenshot and signature capture paths on the same scaling mode or change detection may drift.

Manual verification checklist (browser + DSH):

- Settings → Skyline loads without console errors; footer shows `1.2.0.0`, build date `2027-01-01`, Security Kernel `1.1.1` (updated `2027-01-01`), credits, GitHub and Check for updates.
- The Multi-model strategy card shows the Beta notice (not merged into mainline, retention undecided, do not rely on it heavily).
- Switching to Multi-thread / Super shows **Max threads**; setting `16` persists `maxAgents` and updates `subagent.maxActiveSubagents` in the profile patch.
- Enabling **Multi-model strategy (Beta)** with channels updates `subagent-model-selection-settings` (`enabled`, `allowedModels`) and injects the channel list/recognised purpose tags into the active prompt; disabling turns authorization off.
- Language packs list renders from local fallback when offline; downloaded pack registers in DSH and appears in DSH language settings.
- Active task + voice input uses Steer and does not interrupt the current turn.
- Application layer switching registers only the matching tool names (`skyline_computer` / `nexa_lite_*` / `nexa_max_*`).

## Security and repository hygiene

- Never commit `<DSH_HOME>` (it contains credentials, sessions, profile patches). Keep `.dsh-home/`, `node_modules/`, `vendor/`, `models/` in `.gitignore`.
- Never put tokens, API keys, local user profile paths, test-machine names or DSH login URLs in docs, release files or commit messages. Use placeholders such as `<profile-name>` and `<DSH_HOME>`.
- `release/` must be generated from tracked sources only and must not include user data.
- Do not return secrets from host routes: use `securityKernel.redactPrefs` / never echo `sttApiKey`.
- Keep all local write routes behind `guardRoute` and validate paths/JSON/prompt data with `src/security.js`.
- `src/*.ps1` files must stay ASCII-only; the island and desktop workers are launched with a per-launch token / bounded protocol buffers.
- Report security issues privately to [support@sinoflare.com](mailto:support@sinoflare.com).

PowerShell compatibility notes:

- `src/*.ps1` files must stay ASCII-only for Windows PowerShell 5.1.
- Embedded C# blocks must avoid modern C# syntax unsupported by the .NET Framework compiler used by PowerShell 5.1.
- `src/GlassyEffect.ps` is a compiled shader and must be copied along with `src/` when syncing a profile.

## Maintainer notes

Skyline `1.0.0.0` is the first public release and is still young. The development team currently consists of **Xiaobocm** only, supported by the Sky Project Team and NexaCloud contributors. Contributions, issue reports, translations and maintenance help are welcome — see [dev_log/2026-12-22.md](../dev_log/2026-12-22.md) and contact [support@sinoflare.com](mailto:support@sinoflare.com).

For commercial licensing, redistribution, store/marketplace listing or other authorization requests, contact [support@sinoflare.com](mailto:support@sinoflare.com).
