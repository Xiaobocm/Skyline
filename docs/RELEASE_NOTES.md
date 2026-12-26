# Skyline 1.1.0.0beta — Release Notes

**Release date:** 2026-12-26

**Version:** `1.1.0.0beta` (package `dsh-skyline@1.1.0-beta`)

**Host:** DeepSeek Harness (DSH) `0.3.0-rc.4`

**Platform:** Windows 10 / 11 desktop

Skyline is a Windows desktop companion for DeepSeek Harness: a liquid-glass WPF island, real computer use, voice input that steers running tasks, and multi-agent reasoning that scales up to 128 agents. Version 1.1.0.0beta focuses on faster desktop control, practical Memory controls and two explicit computer workflows.

## Highlights

### 1.1.0.0beta performance update
- Shell-mode screenshots moved from full-size 2560×1600 PNG to fast 1280×800 JPEG (quality 60), with PNG fallback when JPEG is unavailable. Visual-mode screenshots and watch frames were also reduced for faster transfer.
- Watch and observe use a lightweight 16×9 signature-only sample when an image is not needed; unchanged observe calls return no image.
- Watch default sampling is now 100 ms; intermediate sampling avoids image encoding and transfer, then returns one fresh final screenshot.
- Text paste uses direct Win32 clipboard access instead of the slower Windows Forms wrapper and restores the previous clipboard text.
- Local warm-worker sample: classic PNG screenshot ~246 ms vs fast JPEG ~89 ms; unchanged observe ~87 ms with no image; click ~3 ms, key ~2 ms and warm text paste ~17–18 ms. These are Skyline worker timings only, not end-to-end model latency.

### Faster desktop control
- Reduced fixed desktop-worker waits for mouse, keyboard, scrolling and paste actions; shortened drag interpolation.
- Faster screen-watch defaults: 100 ms sampling and a 3-second default observation window.
- Lower visual-mode image encoding cost and larger fixed-action batches (up to 40 steps).
- These changes reduce Skyline-side overhead; actual task time still depends on Windows, the target app, DSH tool latency and the selected model.

### Shell and Visual-only workflows
- **Shell** uses Skyline desktop control and may use shell / bash / PowerShell tools exposed by DSH.
- **Visual-only** registers screenshot and coordinate-based mouse/keyboard tools; its active prompt prohibits terminal and command-line use.
- The Visual-only policy does not sandbox unrelated host tools outside Skyline's tool registration surface.

### Liquid-glass desktop island
- System-level WPF island with real desktop backdrop capture and the compiled `GlassyEffect.ps` shader.
- Adjustable transparency, wake chime, hide/show and click-through behavior.

### Computer use
- Resident PowerShell/STA desktop driver: screenshot, click, drag, scroll, type, key and clipboard actions.
- Only the active Shell or Visual-only workflow is registered at runtime; switching modes swaps the tool set in place. Legacy Nexa skills are cleaned from the DSH profile automatically.

### Voice input with task steering
- Say “Hey Skyline” / “你好 Skyline” or press the global hotkey, then dictate.
- When a task is running, the new instruction is submitted in **Steer** mode and inserted directly into the active turn **without interrupting it**. When no task is active, it is queued normally.
- Offline wake uses Vosk when optional local assets are present, and falls back to Windows `System.Speech`.

### Multi-thread / Super reasoning up to 128 agents
- Single-thread, Multi-thread and Super modes.
- New **Max threads** setting for Multi-thread and Super: **1–128**, default **8**.
- The value is injected into the reasoning prompt and synced with DSH's `subagent.maxActiveSubagents` capacity.

### Memory v3
- Per-display and per-app JSON + Markdown memory recording coordinates, task routines and action statistics. Settings now provide compact open-folder, change-folder and reset-to-default actions; files remain local and are not included in the release package.
- Coordinates are stored proportionally to the display dimensions and remapped when the display resolution changes.
- New routines become verified only when the task finishes successfully; failed and interrupted attempts are removed or rolled back.
- Memory prompts treat stored routines as historical hints and require fresh visual validation before acting on coordinates.
- `npm run check` now runs targeted tests for successful-routine verification, failed-attempt rollback, resolution-aware coordinates and memory-folder relocation.

### Two computer workflows
- **Shell** — use Skyline desktop control and DSH-provided shell tools when available.
- **Visual-only** — register screenshot and coordinate-based mouse/keyboard tools; the active system prompt prohibits shell, terminal, scripts and command-line tools. Uses `nexa_max_*` with `observe` frame diffing and `batch` action sequences.

### English / Simplified Chinese and optional language packs
- Only English (`en`) and Simplified Chinese (`zh`) are built into the plugin.
- Other Skyline-adapted packs are optional GitHub downloads and are not included in the plugin archive.
- The Skyline settings page has a compact instant English / Chinese switch; downloaded packs appear in DSH's language list without restarting.

### Compact settings page
- Shorter copy, collapsed advanced sections (Memory, Observation mode, Model channels, Desktop control) and clear primary cards.
- Language-pack manager, **Check for updates**, footer with joint-development credit (SinoFlare × NexaCloud · Sky Project Team), version `1.1.0.0beta`, build date `2026-12-26` and support contact.

### Release, documentation and licensing
- `release/` package: installable plugin body, AI installation prompt and language packs.
- English-default README with a language switcher to 9 translated READMEs, plus a developer guide.
- First development log entry in Simplified Chinese, an English agent scaling test report (1 / 8 / 64 agents), and an English update log.
- New **Skyline Source-Available License 1.0**: free for non-commercial use; commercial use, redistribution and listing on any store or distribution site require prior written authorization from the Sky Project Team.

## Release assets

| Asset | Contents |
|---|---|
| `Skyline-1.1.0.0beta.zip` | Complete package: `skyline/`, built-in `language/`, optional `language-packs/`, `update_log/`, `PROMPT.md`, and `RELEASE_NOTES.md` |
| `Skyline-1.1.0.0beta-plugin.zip` | DSH plugin body only (`skyline/`) |
| `Skyline-1.1.0.0beta-language.zip` | Built-in English / Simplified Chinese packs and eight optional packs |

## Installation

1. Extract `Skyline-1.1.0.0beta.zip` (or `Skyline-1.1.0.0beta-plugin.zip`).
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
- The bundled agent scaling benchmark measures task-pool scheduling and CPU throughput with deterministic tasks; it is not a measurement of LLM inference speed or answer quality.
- Skyline is source-available under a license with restrictions and is not an OSI-approved open-source license.

## Credits and contact

- Made by the **Sky Project Team**, formed by some members of the **SinoFlare Core Team**.
- Jointly developed by **SinoFlare** and **NexaCloud**; some third-party plugins are implemented by **NexaCloud** (https://github.com/nexacloud-cn).
- Contact: **support@sinoflare.com**
- Repository: **https://github.com/xiaobocm/skyline**
- Third-party notices: see `THIRD-PARTY-NOTICES.md` (liquid-glass shader from `wpf-liquid-glass`, MIT; optional Vosk assets, Apache-2.0; DeepSeek Harness plugin APIs).
