# Skyline 1.0.0.0 — Release Notes

**Release date:** 2026-12-22  
**Version:** `1.0.0.0` (package `dsh-skyline@1.0.0`)  
**Host:** DeepSeek Harness (DSH) `0.3.0-rc.4`  
**Platform:** Windows 10 / 11 desktop

Skyline is a Windows desktop companion for DeepSeek Harness: a liquid-glass WPF island, real computer use, voice input that steers running tasks, and multi-agent reasoning that scales up to 128 agents.

## Highlights

### Liquid-glass desktop island
- System-level WPF island with real desktop backdrop capture and the compiled `GlassyEffect.ps` shader.
- Adjustable transparency, wake chime, hide/show and click-through behavior.

### Computer use with three application layers
- Resident PowerShell/STA desktop driver: screenshot, click, drag, scroll, type, key and clipboard actions.
- **Normal** — built-in `skyline_computer` tool.
- **NexaLite** — self-written external-library tool group `nexa_lite_*` for fast JPEG screenshots and actions.
- **NexaMax** — external-library tool group `nexa_max_*` with high-quality screenshots, `observe` frame diffing and `batch` action sequences.
- Only the active layer is registered at runtime; switching layers swaps the tool set in place. Legacy Nexa skills are cleaned from the DSH profile automatically.

### Voice input with task steering
- Say “Hey Skyline” / “你好 Skyline” or press the global hotkey, then dictate.
- When a task is running, the new instruction is submitted in **Steer** mode and inserted directly into the active turn **without interrupting it**. When no task is active, it is queued normally.
- Offline wake uses Vosk when optional local assets are present, and falls back to Windows `System.Speech`.

### Multi-thread / Super reasoning up to 128 agents
- Single-thread, Multi-thread and Super modes.
- New **Max threads** setting for Multi-thread and Super: **1–128**, default **8**.
- The value is injected into the reasoning prompt and synced with DSH's `subagent.maxActiveSubagents` capacity.

### Memory v3
- Per-display and per-app JSON + Markdown memory recording coordinates, task routines and action statistics. Stored locally under the DSH home storage directory; not included in the release package.

### 10 language packs and global language switching
- Built-in English (`en`) and Simplified Chinese (`zh`).
- Downloadable Skyline-adapted packs: 日本語, 한국어, Español, Français, Deutsch, Русский, Português, العربية.
- The new **Language packs** section in Skyline settings reads the catalogue directly from the GitHub repository and downloads packs that appear in DSH's language list immediately, without restarting.

### Compact settings page
- Shorter copy, collapsed advanced sections (Memory, Observation mode, Model channels, Desktop control) and clear primary cards.
- Language-pack manager, **Check for updates**, footer with joint-development credit (SinoFlare × NexaCloud · Sky Project Team), version `1.0.0.0`, build date `2026-12-22` and support contact.

### Release, documentation and licensing
- `release/` package: installable plugin body, AI installation prompt and language packs.
- English-default README with a language switcher to 9 translated READMEs, plus a developer guide.
- First development log entry in Simplified Chinese, an English agent scaling test report (1 / 8 / 64 agents), and an English update log.
- New **Skyline Source-Available License 1.0**: free for non-commercial use; commercial use, redistribution and listing on any store or distribution site require prior written authorization from the Sky Project Team.

## Release assets

| Asset | Contents |
|---|---|
| `Skyline-1.0.0.0.zip` | Complete release package: `skyline/`, `language/`, `PROMPT.md`, `RELEASE_NOTES.md` |
| `Skyline-1.0.0.0-plugin.zip` | DSH plugin body only (`skyline/`) |
| `Skyline-1.0.0.0-language.zip` | Skyline-adapted language packs (`language/`, 10 packs + `index.json`) |

## Installation

1. Extract `Skyline-1.0.0.0.zip` (or `Skyline-1.0.0.0-plugin.zip`).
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

- Skyline `1.0.0.0` is the first public release and is still young; the development team currently consists of Xiaobocm only and community maintenance is warmly welcomed.
- Windows desktop only at this time.
- The bundled agent scaling benchmark measures task-pool scheduling and CPU throughput with deterministic tasks; it is not a measurement of LLM inference speed or answer quality.
- Skyline is source-available under a license with restrictions and is not an OSI-approved open-source license.

## Credits and contact

- Made by the **Sky Project Team**, formed by some members of the **SinoFlare Core Team**.
- Jointly developed by **SinoFlare** and **NexaCloud**; some third-party plugins are implemented by **NexaCloud** (https://github.com/nexacloud-cn).
- Contact: **support@sinoflare.com**
- Repository: **https://github.com/xiaobocm/skyline**
- Third-party notices: see `THIRD-PARTY-NOTICES.md` (liquid-glass shader from `wpf-liquid-glass`, MIT; optional Vosk assets, Apache-2.0; DeepSeek Harness plugin APIs).
