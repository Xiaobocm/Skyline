# Skyline 1.1.0.0 — Release Notes

**Release date:** 2026-12-29 (stable build 2026-12-27, capture-pipeline update 2026-12-29)

**Version:** `1.1.0.0` (package `dsh-skyline@1.1.0`)

**Security Kernel:** `1.0.0` (updated 2026-12-27)

**Host:** DeepSeek Harness (DSH) `0.3.0-rc.4`

**Platform:** Windows 10 / 11 desktop

Skyline is a Windows desktop companion for DeepSeek Harness: a liquid-glass WPF island, real computer use, voice input that steers running tasks, and multi-agent reasoning that scales up to 128 agents. Version 1.1.0.0 promotes the beta to the stable release line, adds **Security Kernel 1.0.0**, and is updated with a faster capture/observation pipeline inspired by change-gated screen streaming.

## Highlights

### Multi-model strategy (Beta) (2026-12-29)
- Added a **Multi-model strategy (Beta)** card in **Settings → Skyline**.
- The **main model / primary channel** is the active thinking lane configured above (or DSH's current default model); it plans, splits work, reviews and merges results as the Lead agent.
- Add up to **12 specialist channels** with provider, model, optional reasoning effort and a **purpose note**; Chinese/English note keywords are recognised into use tags (coding, research, vision, writing, reasoning, fast, local, voice).
- The live system prompt directs Super-Agent-style delegation through DSH `subagent` / `subagent_fork` with explicit `provider`, `model` and `reasoning_effort`, while keeping desktop input exclusive to the main agent.
- Channel routes are synchronized into DSH's `subagent-model-selection-settings` authorization (conflict-safe `settings.mutate`); disabling the strategy turns authorization off without touching unrelated DSH defaults.
- Graceful fallback: missing delegation tools or `MODEL_SELECTION_DISABLED` / `MODEL_ROUTE_NOT_ALLOWED` errors tell the main model to finish directly or use default subagents inheriting the main model.
- `npm run test:multi-model` (included in `npm run check`) validates channel parsing, note recognition, route de-duplication, config normalisation and prompt generation.

### Faster capture pipeline (2026-12-29)
- **COLORONCOLOR desktop readback** — roughly 2× faster GDI capture than HALFTONE while keeping the 16×9 signature consistent across screenshot and observation paths.
- **Cached latest frame** — `observe` on changed screens and `watch`'s final screenshot encode the frame already captured for the signature instead of paying for a second full-desktop capture; a 2-second freshness check and automatic fallback to a fresh capture keep it safe.
- **Adaptive watch cadence** — default sampling is now **60 ms** (range `50–2000 ms`, settings options from `50 ms`), switching to a **50 ms burst** while changes are in flight and returning after a **100 ms** stable window (was 180 ms).
- **Faster worker transport** — signature responses are emitted as direct JSON instead of `ConvertTo-Json`, and local VAD end-of-speech now uses **700 ms** trailing silence (was 900 ms).
- **Local benchmark** — added `npm run bench:speed` (`scripts/benchmark-speed.mjs`) with optional `--json` output.
- Local warm-worker measurements on a 2880×1800 desktop:

| Operation | Before (2026-12-27) | After (2026-12-29) |
|---|---:|---:|
| Signature sample 1280×800 | ~114 ms | ~63 ms |
| Signature sample 1024×640 | ~104 ms | ~59 ms |
| Fast JPEG 1280×800 q60 screenshot | ~121 ms | ~73 ms |
| Fast JPEG 1024×640 q54 screenshot | ~119 ms | ~71 ms |
| Signature + cached JPEG 1024×640 | ~104 + 119 ms (two captures) | ~81 ms |
| `observe` unchanged | ~87 ms | ~57 ms |
| `watch` 1 s @ 60 ms | 9 samples in ~1.0 s | 12–15 samples in 0.8–1.0 s |

These numbers cover Skyline's local worker and Nexa observation path only; they exclude model inference, DSH scheduling and network time.

### Stable 1.1.0.0 release
- Promoted `1.1.0.0beta` / `1.1.0-beta` to **`1.1.0.0`** / **`1.1.0`**, initial stable build **2026-12-27**, capture-pipeline update **2026-12-29**.
- Regenerated release packages as `Skyline-1.1.0.0*.zip`.

### Security Kernel 1.0.0 (updated 2026-12-27)
- Shared `src/security.js` kernel covering local HTTP routes, memory paths, language packs, remote fetch, secret redaction and desktop actions.
- Local routes reject cross-origin / cross-site requests, require JSON for writes, enforce request rate limits and return hardened security headers.
- `/skyline/api/state` masks the transcription API key and other secret-like preference fields.
- Custom memory folders must be absolute local paths and cannot target roots, system folders, UNC shares or device paths; relocation only persists after success.
- Language packs must contain bounded, string-only dictionaries; prototype-pollution keys (`__proto__`, `prototype`, `constructor`) are rejected.
- GitHub requests are limited to allowlisted HTTPS hosts with timeouts, 512 KiB response caps and redirect host checks; speech-to-text refuses redirects and caps responses at 1 MiB so API keys cannot leak through redirects.
- Desktop actions are audited and rate limited; NUL input is rejected and high-risk lock / secure-attention key combinations (`Win+L`, `Ctrl+Alt+Delete`) are blocked while normal shortcuts stay available.
- Island loopback channel uses a per-launch token handshake and caps message sizes.
- Update links are restricted to HTTPS GitHub URLs; the settings page validates URLs before opening a tab.

### Performance optimizations
- Session activity event dispatch uses a shared event allowlist instead of allocating a Set per event.
- Transcription credential lookup is cached with TTL and refreshes immediately when the configured key changes.
- Startup worker warm-up shares a single display `info` call; display polling is throttled to 5 seconds and failed polls back off.
- The headless bridge polls `/skyline/api/wake` instead of the full `/skyline/api/state` payload.
- Desktop worker caches JPEG codec lookup and clamps oversized capture/scroll inputs.
- Fast 1280×800 JPEG screenshots, signature-only watch/observe sampling, cached observation frames, adaptive 60 ms watch sampling and 100 ms early settle remain enabled.

### Bug fixes
- Fixed v2 memory migration losing data when `activeProfileId` was missing or invalid.
- Hardened memory profile IDs and app file slugs; Windows reserved device names (for example `CON`) no longer break memory file writes.
- Added a 20-second dictation capture watchdog so a dead capture cannot leave dictation stuck active.
- Language-pack installs are validated and written atomically (temp file + rename fallback); invalid JSON shape returns a clear error.
- Fixed memory-directory request parse errors returning 500 instead of 400/413, and ensured default storage exists before persisting `memory-location.json`.
- Corrected Nexa tool descriptions to match the real 40-step batch limit and 1280×800 fast JPEG profile.
- Removed a hard-coded local developer path from the host schemastery lookup fallback.
- Restored the eight optional language pack JSON files (previous files contained corrupted encoding and failed JSON parsing); all optional packs are now validated by `npm run check`.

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
| `Skyline-1.1.0.0.zip` | Complete package: `skyline/`, built-in `language/`, optional `language-packs/`, `update_log/`, `PROMPT.md`, and `RELEASE_NOTES.md` |
| `Skyline-1.1.0.0-plugin.zip` | DSH plugin body only (`skyline/`) |
| `Skyline-1.1.0.0-language.zip` | Built-in English / Simplified Chinese packs and eight optional packs |

## Installation

1. Extract `Skyline-1.1.0.0.zip` (or `Skyline-1.1.0.0-plugin.zip`).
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
- Security Kernel 1.0.0 is defense-in-depth for Skyline's routes, files and desktop actions; it is not an OS sandbox.
- The bundled agent scaling benchmark measures task-pool scheduling and CPU throughput with deterministic tasks; it is not a measurement of LLM inference speed or answer quality.
- Skyline is source-available under a license with restrictions and is not an OSI-approved open-source license.

## Credits and contact

- Made by the **Sky Project Team**, formed by some members of the **SinoFlare Core Team**.
- Jointly developed by **SinoFlare** and **NexaCloud**; some third-party plugins are implemented by **NexaCloud** (https://github.com/nexacloud-cn).
- Contact: **support@sinoflare.com**
- Repository: **https://github.com/xiaobocm/skyline**
- Third-party notices: see `THIRD-PARTY-NOTICES.md` (liquid-glass shader from `wpf-liquid-glass`, MIT; optional Vosk assets, Apache-2.0; DeepSeek Harness plugin APIs).
