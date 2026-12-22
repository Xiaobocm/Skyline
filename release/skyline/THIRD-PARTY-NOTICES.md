# Third-Party Notices

Skyline itself is distributed under the Skyline Source-Available License 1.0 (see `LICENSE`). It uses or adapts the following third-party work, which remains under its own license:

## wpf-liquid-glass — GlassyEffect shader

- Source: https://github.com/Ack-Hunter-Lee/wpf-liquid-glass (`GlassInWindow/Shaders/GlassyEffect.hlsl`, `GlassyEffect.ps`)
- License: MIT, Copyright (c) 2026 XAML Templates contributors
- Usage: `src/GlassyEffect.ps` is redistributed as the compiled WPF pixel shader behind Skyline's liquid-glass dynamic island; `src/island.ps1` provides the WPF `ShaderEffect` wrapper and real-desktop backdrop capture adapted to the same optical model (center see-through, curved-bezel refraction, edge highlight/shadow).
- Full license text: `src/GlassyEffect.NOTICE.txt`

## Vosk offline speech recognition (optional local voice assets)

- Source: https://github.com/alphacep/vosk-api and https://alphacephei.com/vosk/models
- License: Apache License 2.0
- Usage: Skyline optionally loads a local Vosk runtime (`vendor/vosk/`) and small Chinese/English models (`models/vosk-model-*`) for fully offline wake-word detection. These large binary assets are not committed to the Git repository; when absent, Skyline falls back to Windows `System.Speech` offline recognition.

## DeepSeek Harness

- Source: https://github.com/deepseek-ai (DSH `0.3.0-rc.4`)
- Usage: Skyline is a plugin for DeepSeek Harness and integrates with its public plugin APIs (tools, system prompt sections, settings, locale, web routes). DeepSeek Harness itself is not bundled in this repository.
