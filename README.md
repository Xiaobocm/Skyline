# Skyline (dsh-skyline)

**English** | [简体中文](docs/readme/README.zh-CN.md) | [日本語](docs/readme/README.ja.md) | [한국어](docs/readme/README.ko.md) | [Español](docs/readme/README.es.md) | [Français](docs/readme/README.fr.md) | [Deutsch](docs/readme/README.de.md) | [Русский](docs/readme/README.ru.md) | [Português](docs/readme/README.pt.md) | [العربية](docs/readme/README.ar.md)

> A Windows desktop companion for **DeepSeek Harness (DSH)**: a liquid-glass WPF island, real computer use, voice input that steers running tasks, and multi-agent reasoning that scales up to 128 agents.

| | |
|---|---|
| **Version** | `1.2.0.0` |
| **Build date** | 2027-01-01 |
| **Security Kernel** | `1.1.1` (updated 2027-01-01) |
| **Plugin host** | DSH `0.3.0-rc.4` (pinned) |
| **Platform** | Windows 10 / 11 desktop |
| **License** | Source-available, non-commercial ([LICENSE](LICENSE)) |

## Highlights

- **Liquid-glass island** — a system-level WPF island (`src/island.ps1` + compiled `GlassyEffect.ps` pixel shader) with real desktop backdrop capture, adjustable transparency, chime, hide/show and click-through behavior.
- **Computer use** — a resident PowerShell/STA desktop driver with screenshot, click, drag, scroll, type, key and clipboard actions. Three application layers share the same runtime:
  - **普通 (Normal)** — built-in `skyline_computer` tool.
  - **NexaLite** — external-library tool group `nexa_lite_*`: fast JPEG screenshots and actions.
  - **NexaMax** — external-library tool group `nexa_max_*`: high-quality screenshots, `observe` frame diffing, and `batch` action sequences.
- **Voice input with task steering** — say “Hey Skyline” / “你好 Skyline”, or press the global hotkey, then dictate. When a task is currently running, the new instruction is **inserted into the active turn (Steer)** instead of interrupting or waiting; otherwise it is queued. Offline wake uses Vosk when the optional local assets are present and falls back to Windows `System.Speech`.
- **Multi-thread / Super reasoning** — Single, Multi-thread and Super modes. Multi-thread and Super expose **Max threads** from **1 to 128** (default **8**). Skyline writes the value into the reasoning prompt and syncs DSH's `subagent.maxActiveSubagents` capacity. Only the lead agent controls the desktop.
- **Multi-model strategy (Beta)** — keep the active thinking lane above as the **main model / primary channel** and add up to 12 specialist model channels with a **purpose note** (recognised from Chinese/English keywords such as coding, research, vision, writing, reasoning, fast, local or voice). The main model splits work, calls matching channels through DSH `subagent` / `subagent_fork` (`provider` / `model` / `reasoning_effort`), applies quality gates, falls back safely and merges the results in a Super-Agent-style collaboration. Channel routes are synced to DSH's `subagent-model-selection-settings` authorization. **Beta notice: this feature is not merged into mainline updates, retention is undecided — do not rely on it heavily or as your only approach.**
- **Faster desktop actions** — faster COLORONCOLOR desktop readback, reused capture buffer and cached foreground-app lookups in the worker, cached-frame reuse for observe/watch screenshots, batched worker transport for contiguous NexaMax batch steps, 60 ms adaptive watch sampling with 50 ms change bursts and 40-step fixed-action batches. Run `npm run bench:speed` for local timings.
- **Security Kernel 1.1.1** (updated 2027-01-01) — same-origin / JSON-only local API protection, strict Host/Origin matching (X-Forwarded-Host cannot override Host), request rate limits, secret redaction (string and non-string), memory-folder path validation (forward-slash UNC/device bypass, credential folders, trailing dot/space), language-pack sanitization with SHA-256 supply-chain checks, bounded HTTPS fetches (default port, no credentials, no trailing-dot hosts), loopback/private-only plaintext HTTP base URLs, island channel authentication, prompt-data sanitization (control/bidi/framing/U+2028/2029), hardened CSP/COOP headers, an expanded desktop action guard and a **model/provider tool-call guard** that blocks upstream-injected remote code execution and credential exfiltration.
- **Two computer workflows** — Shell (DSH command tools when available plus desktop control) or Visual-only (screenshot + coordinates; command-line tools prohibited by prompt and tool registration).
- **Verified Memory** — successful task routines, rollback on failed attempts, resolution-adaptive coordinates, screenshot revalidation and compact open/change/reset folder controls.
- **Memory v3** — per-display and per-app JSON + Markdown memory files recording coordinates, task routines and action statistics.
- **Two built-in languages** — English and Simplified Chinese, switchable instantly in Skyline settings. Additional translations are optional downloads and are not shipped in the plugin archive.
- **Release downloads** — the complete package includes the installable plugin, two built-in languages and a separate folder of eight optional downloads; plugin-only and language-only archives are available alongside it.
- **Compact settings panel** — a decluttered Skyline page with collapsible advanced sections, language-pack manager, update check, credits and build information in the footer.

## Requirements

- Windows 10 or Windows 11.
- DeepSeek Harness `0.3.0-rc.4` with a working web profile.
- Node.js `>= 22` (only needed for installing/building from source).
- Optional: local Vosk runtime and models for offline wake-word detection (not committed to Git; see [Optional offline voice assets](#optional-offline-voice-assets)).

## Installation

### Install from this repository

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/skyline
```

Replace `<profile-name>` with your DSH profile and `D:/path/to/skyline` with the folder where you cloned or extracted Skyline. Then start DSH and open **Settings → Skyline**.

### Install from the release package

The `release/` folder is ready to ship:

- `release/skyline/` — the DSH-installable plugin body.
- `release/PROMPT.md` — an install prompt that teaches an AI assistant how to install Skyline for a user.
- `release/language/` — Skyline-adapted global language packs, one JSON file per language plus `index.json`.

Point DSH at the plugin body:

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/release/skyline
```

Or give `release/PROMPT.md` to your AI assistant and let it walk through the installation.

### Build from source

```powershell
npm install
npm run check           # syntax + locale consistency checks
npm run build:locales   # regenerate the embedded en/zh dictionaries in web/client.js
npm run test:agents     # run the agent-pool scaling benchmark
npm run build:release   # rebuild release/skyline, release/PROMPT.md and release/language
```

### Optional offline voice assets

Offline wake-word recognition needs the Vosk runtime and models, which are large binary files and are **not** included in the Git repository or in the release package:

- `vendor/vosk/win-x86_64/` — Vosk runtime (`libvosk.dll`, `vosk-win64-*.dll`).
- `models/vosk-model-small-cn-0.22/` and `models/vosk-model-small-en-us-0.15/` — Chinese and English small models.

Copy them into the plugin folder next to `src/`, `web/` and `language/`. Without them Skyline falls back to Windows `System.Speech` offline recognition.

## Quick tour of the Skyline settings

Open **Account menu → Settings → Skyline**.

| Section | What it controls |
|---|---|
| **Thinking logic** | Reasoning effort (Short / Long / Extra-long), reasoning mode (Single-thread / Multi-thread / Super) and **Max threads** (1–128, default 8). |
| **Multi-model strategy (Beta)** | Main model = active thinking lane above. Add specialist channels with provider/model/reasoning effort and a recognised purpose note; the main model delegates matching subtasks like a Super Agent. |
| **Computer workflow** | Shell (DSH command tools when available plus desktop control) or Visual-only (screenshots and coordinate-based mouse/keyboard actions). |
| **Island & sound** | Liquid-glass look, transparency slider, chime. |
| **Wake Skyline** | Wake, local voice wake, hotkey, engine, microphone, dictation and transcription settings. |
| **Memory**, **Observation mode**, **Model channels**, **Desktop control** | Collapsed by default to keep the page compact; expand when needed. |
| **Language packs** | Fetch the catalogue from GitHub and download a pack with one click; packs are sanitized and verified with SHA-256 before being written locally. |
| **Footer** | Credits, **Open project on GitHub**, **Check for updates**, version `1.2.0.0`, build date `2027-01-01`, Security Kernel `1.1.1` (updated `2027-01-01`) and support contact. |

## Voice input during an active task

1. Wake Skyline by voice or hotkey while a task is running.
2. Dictate the new instruction.
3. Skyline submits it with `mode: 'steer'` to the active Session, so the running agent receives the new instruction **without stopping the current turn**. If no Session is active, the instruction is queued normally (`mode: 'queue'`).
4. The voice status shows **“已插入当前任务”** when steering was used.

Dictation targets prefer the Session with an active turn, then the dedicated computer-control Session, then the most recent Session. Voice input works while the DSH window is in the background or closed.

## Multi-agent scaling (up to 128 agents)

- **Single-thread** — one agent completes everything; no subagents.
- **Multi-thread** — independent subtasks are delegated to parallel subagents and merged; the lead agent keeps control of the desktop.
- **Super** — a lead agent splits the goal, briefs multiple subagents with clear deliverables and acceptance criteria, cross-checks their results and synthesizes the answer. Workflows may use staged multi-agent execution.

**Max threads** (default `8`, minimum `1`, maximum `128`):

- The value is injected into the active reasoning prompt of every Skyline-enabled Session, telling the lead agent the exact concurrency budget and to start larger jobs in waves.
- Skyline also updates DSH's `subagent.maxActiveSubagents` setting (with conflict-safe settings updates) whenever Multi-thread or Super mode is selected.
- See [dev_log/2026-12-22-agent-scaling-test-report.md](dev_log/2026-12-22-agent-scaling-test-report.md) for the English scaling test report covering 1 / 8 / 64 agents.

## Language switching and language packs

- **Skyline interface language** — switch English / Simplified Chinese instantly from the Skyline settings page; Skyline also registers additional downloaded packs with DSH.
- **Built-in packs** — English (`en`) and Simplified Chinese (`zh`) are embedded in `web/client.js`.
- **External packs** — optional packs are published under GitHub's `language-packs/` directory. Open **Skyline settings → Language packs → Refresh list**, then click **Download**; the pack is stored under `<DSH_HOME>/storages/skyline/languages/` and registered with DSH immediately, so it appears in DSH's language list without restarting.
- **Offline fallback** — if GitHub is unreachable, Skyline lists the locally available packs.
- **Add a language** — copy `language/en.json` to `language-packs/<id>.json`, translate the `dictionary` entries, and add an entry to `language-packs/index.json`. Do not add optional packs to `language/`, which is reserved for the two built-in packs.

Pack format:

```json
{
  "id": "ja",
  "label": "日本語",
  "fallback": "en",
  "dictionary": { "nav": "Skyline", "title": "Skyline" }
}
```

Missing keys fall back to English.

## Tool groups

| Layer | Tools |
|---|---|
| Normal | `skyline_computer` |
| NexaLite | `nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory` |
| NexaMax | `nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory` |

The Nexa layers live in `nexa/` (`nexa_core.js`, `nexa_lite.js`, `nexa_max.js`) and are self-written external-library tool groups — they are not DSH skills. Only the active layer is registered at runtime; switching layers swaps the registered tools in place.

## Repository layout

```text
skyline/
├─ src/            host plugin, security kernel, computer driver, island, wake and STT runtime
├─ web/            DSH client plugin (settings page, island bridge, i18n)
├─ nexa/           Shared screenshot / coordinate desktop control tools
├─ language/       Built-in language packs (en, zh)
├─ language-packs/ Optional remote catalogue and translations (not part of plugin body)
├─ scripts/        locale builder, release builder, agent scaling benchmark
├─ docs/           developer documentation and translated READMEs
├─ dev_log/        development log and test reports
├─ update_log/     release notes
├─ release/        installable plugin body, AI install prompt, language packs
├─ assets/         brand assets (placeholder)
├─ cordis.patch.yml
├─ package.json
└─ LICENSE
```

Large local-only assets (`vendor/`, `models/`) and DSH runtime data (`.dsh-home/`) are git-ignored.

## Development and release

- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — architecture, plugin APIs, adding tools and language packs, testing and release steps.
- [dev_log/2026-12-22.md](dev_log/2026-12-22.md) — first release development log (简体中文).
- [dev_log/2026-12-22-agent-scaling-test-report.md](dev_log/2026-12-22-agent-scaling-test-report.md) — English agent scaling test report.
- [update_log/1_2_0_0_0101_1.md](update_log/1_2_0_0_0101_1.md) — 1.2.0.0: computer-use speed optimizations, Security Kernel 1.1.1 hardening audit, improved Beta multi-model routing and refreshed language packs.
- [update_log/1_2_0_0_beta_1229_2.md](update_log/1_2_0_0_beta_1229_2.md) — 1.2.0.0Beta: upstream code-injection tool-call guard and language-pack SHA-256 integrity (Security Kernel 1.1.0).
- [update_log/1_2_0_0_beta_1229_1.md](update_log/1_2_0_0_beta_1229_1.md) — 1.2.0.0Beta: multi-model strategy enable/disable switch and Security Kernel 1.1.0.
- [update_log/1_1_0_0_1229_2.md](update_log/1_1_0_0_1229_2.md) — 1.1.0.0 multi-model strategy (Beta): specialist channels, recognised purpose notes and Super-Agent-style collaboration.
- [update_log/1_1_0_0_1229_1.md](update_log/1_1_0_0_1229_1.md) — 1.1.0.0 faster capture pipeline: COLORONCOLOR readback, cached-frame reuse, adaptive 60 ms watch sampling and speed benchmark.
- [update_log/1_1_0_0_1227_1.md](update_log/1_1_0_0_1227_1.md) — 1.1.0.0 stable release with Security Kernel 1.0.0, performance optimizations and bug fixes.
- [update_log/1_1_0_0_beta_1226_1.md](update_log/1_1_0_0_beta_1226_1.md) — 1.1.0.0beta faster desktop-control update.
- [update_log/1_1_0_0_1224_1.md](update_log/1_1_0_0_1224_1.md) — 1.1.0.0 performance and workflow update.
- [update_log/1_0_0_0_1222_1.md](update_log/1_0_0_0_1222_1.md) — original 1.0.0.0 release notes.

## Credits and contact

- **Project** — made by the **Sky Project Team**, formed by some members of the **SinoFlare Core Team**.
- **Third-party plugins** — some third-party plugins are implemented by **NexaCloud** ([github.com/nexacloud-cn](https://github.com/nexacloud-cn)).
- **Contact** — [support@sinoflare.com](mailto:support@sinoflare.com).
- **Repository** — [github.com/xiaobocm/skyline](https://github.com/xiaobocm/skyline).

Third-party notices: liquid-glass shader from `wpf-liquid-glass` (MIT), optional Vosk runtime/models (Apache-2.0), DeepSeek Harness plugin APIs. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## License

Skyline is released under the **Skyline Source-Available License 1.0** (see [LICENSE](LICENSE)):

- Free for personal, educational, research and other **non-commercial** use, and for viewing and modifying the source for those purposes.
- **Commercial use** requires prior written authorization from the Sky Project Team.
- **Redistribution, publishing to any store, marketplace, package registry or distribution site** requires prior written authorization.
- Contact [support@sinoflare.com](mailto:support@sinoflare.com) for commercial licensing, redistribution or store-listing authorization.

This is a source-available license with restrictions; it is not an OSI-approved open-source license.
