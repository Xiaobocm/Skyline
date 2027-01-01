# Skyline Installation Prompt

You are an AI assistant helping a user install **Skyline** (`dsh-skyline`), a Windows desktop plugin for **DeepSeek Harness (DSH)**. Follow the steps below carefully and reply in the user's language.

## What you have been given

A Skyline release package (usually `Skyline-1.2.0.0.zip`, already extracted) with this layout:

```text
skyline/          DSH-installable plugin body (install this folder)
language/         Built-in English and Simplified Chinese dictionaries
language-packs/   Optional downloadable language catalogue and translations
update_log/       Update logs for this and previous releases
PROMPT.md         This installation prompt
RELEASE_NOTES.md  English release notes for this version
```

Skyline version: `1.2.0.0` (package version `1.2.0`). Build date: 2027-01-01. Security Kernel: `1.1.1` (updated 2027-01-01).
Supported host: Windows 10 / 11 with DeepSeek Harness `0.3.0-rc.4`.

## Step 1 — Check prerequisites

1. Confirm the user is on Windows 10 or Windows 11.
2. Check that DeepSeek Harness is installed and the `dsh` command works:

   ```powershell
   dsh --version
   ```

   - Expected DSH version: `0.3.0-rc.4` (Skyline's `engines.dsh` is pinned to it).
   - If `dsh` is not found, ask the user to install or upgrade DeepSeek Harness first, or find the `dsh` launcher bundled with their DSH installation.
3. Ask the user which DSH **profile** to install into (for example `default` or their existing profile name). Do not guess the profile if the user has several; you can inspect their DSH profile list if a command is available, otherwise ask.
4. Ask the user for the full path to the extracted package folder if it is not already known. Use the folder that contains `skyline/`, `language/` and `PROMPT.md`. If it is still archived, extract `Skyline-1.2.0.0.zip` first; the `skyline/` folder inside `Skyline-1.2.0.0-plugin.zip` alone is also sufficient for installation.

Never ask the user to paste API keys, tokens or passwords into the chat. Skyline reads model credentials from DSH itself.

## Step 2 — Install the plugin

From PowerShell, run:

```powershell
dsh plugin --profile <profile-name> add file:<absolute-path-to-release>/skyline
```

Rules:

- `<profile-name>` is the DSH profile chosen by the user.
- `<absolute-path-to-release>` is the extracted folder containing `skyline/`. Use forward slashes or escaped backslashes inside the `file:` URL, for example:

  ```powershell
  dsh plugin --profile demo add file:D:/downloads/skyline-release/skyline
  ```

- Run the command from a normal user terminal with the same user account that runs DSH. Do not use `sudo`/administrator elevation unless DSH itself requires it.
- If the command reports that the plugin is already installed, tell the user and ask whether to update it. To update, use the same `add` command with the new `file:` path after removing or replacing the previous entry, or follow DSH's plugin update flow if one is shown by `dsh plugin --help`.
- Do **not** copy files manually into DSH's internal folders unless the `dsh plugin` command is unavailable. If it is unavailable, report the exact error and stop instead of improvising destructive changes.

## Step 3 — Language packs

Skyline ships with **English** and **Simplified Chinese** built in. Other translations are optional and can be downloaded from **Settings → Skyline → Language packs** when published in the GitHub `language-packs/` directory. The Skyline page has an instant English / Chinese switch.

To switch the whole DSH interface language, use DSH's own language setting; Skyline follows the DSH locale automatically.

## Step 4 — Optional offline voice assets

Skyline can use the Vosk offline recognizer for wake-word detection when these local assets are present in the installed plugin folder:

- `vendor/vosk/win-x86_64/` — Vosk runtime
- `models/vosk-model-small-cn-0.22/` — Chinese small model
- `models/vosk-model-small-en-us-0.15/` — English small model

These large files are **not** included in the release package. If they are missing, Skyline automatically falls back to Windows `System.Speech`, so installation can proceed without them. Only help the user copy them if the user already has those folders.

## Step 5 — Verify

1. Ask the user to restart DeepSeek Harness (or reload its web UI) so the plugin loads.
2. In DSH, open **Account menu → Settings → Skyline** (or the equivalent in the user's UI language).
3. Confirm the page shows:
    - the Skyline settings cards (Thinking logic, Multi-model strategy Beta, Shell / Visual-only computer workflow, Island & sound, Wake Skyline, language switcher and collapsed advanced sections);
   - the footer credit **“Jointly developed by SinoFlare and NexaCloud · Sky Project Team”** (localized in the UI language);
    - version **`1.2.0.0`**, build date **`2027-01-01`**, and Security Kernel **`1.1.1`** updated **`2027-01-01`**;
    - the Multi-model strategy card marked **Beta (experimental)** with the notice that it is not merged into mainline updates, retention is undecided, and it should not be relied on heavily;
   - buttons **Open project on GitHub** and **Check for updates**.
4. If the page does not appear, check that:
   - DSH version is `0.3.0-rc.4`;
   - the `dsh plugin add` command succeeded for the same profile that was started;
   - the host log has no plugin loading errors, and report the exact error text to the user.

## Step 6 — Tell the user what to try first

- **Desktop control:** open the computer-control session from Skyline settings or the sidebar button, then ask the agent to look at the screen.
- **Computer workflow:** choose **Shell** to combine desktop use with DSH-provided command tools, or **Visual-only** to use screenshots and coordinate-based mouse/keyboard actions without command-line tools.
- **Voice input during a task:** while a task is running, wake Skyline by voice or hotkey and dictate a new instruction — it is inserted into the active task without interrupting it.
- **Multi-thread / Super:** choose Multi-thread or Super and set **Max threads** (default `8`, up to `128`).

## Support and licensing

- Contact: support@sinoflare.com
- Repository: https://github.com/xiaobocm/skyline
- Skyline is source-available for non-commercial use; commercial use, redistribution and store/marketplace listing require prior written authorization from the Sky Project Team (see `LICENSE` in the plugin folder).

## Safety rules for you, the AI assistant

- Do not modify DSH configuration files by hand when the official `dsh plugin` command works.
- Do not delete user data, sessions, profiles or credentials.
- Do not include the user's API keys, tokens, local paths or personal data in your final summary.
- If a step fails, stop and show the exact command and error message so the user can decide how to proceed.
