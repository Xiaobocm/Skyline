# Skyline (dsh-skyline)

[English](../../README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | **Deutsch** | [Русский](README.ru.md) | [Português](README.pt.md) | [العربية](README.ar.md)

> Ein Windows-Desktop-Begleiter für **DeepSeek Harness (DSH)**: WPF-Insel mit Flüssigglas-Optik, echte Computersteuerung, Spracheingabe, die sich in laufende Aufgaben einfügt, und Multi-Agenten-Denken mit bis zu 128 Agenten.

| | |
|---|---|
| **Version** | `1.0.0.0` |
| **Build-Datum** | 2026-12-22 |
| **Host** | DSH `0.3.0-rc.4` (festgelegt) |
| **Plattform** | Windows 10 / 11 Desktop |
| **Lizenz** | Quelloffen verfügbar, nicht kommerziell ([LICENSE](../../LICENSE)) |

## Highlights

- **Flüssigglas-Insel** — systemweite WPF-Insel mit echter Desktop-Hintergrundaufnahme und `GlassyEffect.ps`-Shader; einstellbare Transparenz, Ton, Ein-/Ausblenden und Klick-Durchlässigkeit.
- **Computersteuerung** — dauerhaft laufender PowerShell/STA-Treiber (Screenshot, Klick, Ziehen, Scrollen, Tippen, Tasten, Zwischenablage). Drei Anwendungsebenen:
  - **Normal** — eingebautes `skyline_computer`.
  - **NexaLite** — externe Bibliotheks-Toolgruppe `nexa_lite_*` (schnelle JPEG-Screenshots und Aktionen).
  - **NexaMax** — Toolgruppe `nexa_max_*` (hochauflösende Screenshots, `observe`-Bildvergleich, `batch`-Aktionen).
- **Spracheingabe mit Aufgaben-Steuerung** — „Hey Skyline“ sagen oder globales Tastenkürzel drücken und diktieren. Läuft eine Aufgabe, wird die neue Anweisung im **Steer**-Modus **direkt in den laufenden Zug eingefügt**, ohne ihn zu unterbrechen; sonst wird sie eingereiht. Offline-Aufwecken nutzt Vosk, falls lokale Ressourcen vorhanden sind, sonst Windows `System.Speech`.
- **Mehrthread- / Super-Denken** — Einzelthread, Mehrthread und Super. Mehrthread und Super zeigen **Maximale Threads** (1–128, Standard **8**), das in den Denk-Prompt geschrieben und mit DSHs `subagent.maxActiveSubagents` synchronisiert wird. Nur der Leit-Agent steuert den Desktop.
- **Memory v3** — JSON- + Markdown-Dateien pro Bildschirm und Anwendung mit Koordinaten, Routinen und Statistiken.
- **10 Sprachpakete** — English und 简体中文 integriert; `language/` enthält 8 weitere (日本語, 한국어, Español, Français, Deutsch, Русский, Português, العربية), die in den Skyline-Einstellungen direkt von GitHub geladen werden können.
- **Kompakte Einstellungen** — kurze Texte, einklappbare Profi-Bereiche, Sprachpaket-Verwaltung, Update-Prüfung und Fußzeile mit Credits und Build-Infos.

## Voraussetzungen

- Windows 10 oder 11.
- DeepSeek Harness `0.3.0-rc.4` mit funktionierendem Web-Profil.
- Node.js `>= 22` (nur für Installation/Build aus dem Quellcode).
- Optional: lokale Vosk-Laufzeit und -Modelle (nicht im Git-Repository).

## Installation

### Aus diesem Repository

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/skyline
```

Ersetze `<profile-name>` durch dein DSH-Profil und `D:/path/to/skyline` durch den Skyline-Ordner. Danach DSH starten und **Einstellungen → Skyline** öffnen.

### Aus dem Release-Paket

- `release/skyline/` — in DSH installierbarer Plugin-Körper.
- `release/PROMPT.md` — Installations-Prompt, der einem KI-Assistenten die Installation erklärt.
- `release/language/` — an Skyline angepasste Sprachpakete, eine JSON pro Sprache plus `index.json`.

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/release/skyline
```

Alternativ `release/PROMPT.md` an den KI-Assistenten geben und die Installation begleiten lassen.

### Aus dem Quellcode bauen

```powershell
npm install
npm run check
npm run build:locales
npm run test:agents
npm run build:release
```

### Optionale Offline-Sprachressourcen

Vosk-Laufzeit und -Modelle sind groß und **nicht** im Repository oder Release-Paket enthalten. Kopiere `vendor/vosk/win-x86_64/`, `models/vosk-model-small-cn-0.22/` und `models/vosk-model-small-en-us-0.15/` neben `src/`, `web/` und `language/`. Ohne sie wird Windows `System.Speech` verwendet.

## Überblick über die Skyline-Einstellungen

Öffne **Kontomenü → Einstellungen → Skyline**.

| Bereich | Steuerung |
|---|---|
| **Denklogik** | Denkaufwand (Kurz / Lang / Extra lang) und Modus (Einzelthread / Mehrthread / Super). Bei Mehrthread/Super erscheint **Maximale Threads** (1–128, Standard 8). |
| **Anwendungsebene** | Desktop-Werkzeuge: Normal (`skyline_computer`), NexaLite (`nexa_lite_*`) oder NexaMax (`nexa_max_*`). |
| **Insel & Ton** | Flüssigglas-Optik, Transparenz, Ton. |
| **Skyline wecken** | Wecken, lokales Sprach-Wecken, Hotkey, Engine, Mikrofon, Diktat und Transkription. |
| **Memory / Beobachtungsmodus / Modellkanäle / Desktop-Steuerung** | Standardmäßig eingeklappt; bei Bedarf aufklappen. |
| **Sprachpakete** | Katalog von GitHub laden und per Klick herunterladen. |
| **Fußzeile** | Credits, GitHub, Update-Prüfung, Version `1.0.0.0`, Build-Datum `2026-12-22`, Support. |

## Spracheingabe bei laufender Aufgabe

1. Skyline während einer laufenden Aufgabe per Stimme oder Hotkey wecken.
2. Die neue Anweisung diktieren.
3. Skyline sendet sie mit `mode: 'steer'` an die aktive Sitzung; der laufende Agent erhält die Anweisung **ohne Unterbrechung des aktuellen Zugs**. Ohne aktive Sitzung wird sie normal eingereiht (`mode: 'queue'`).
4. Der Sprachstatus zeigt „已插入当前任务“ (in aktuelle Aufgabe eingefügt).

Diktat-Ziele: bevorzugt die Sitzung mit aktivem Zug, dann die dedizierte Computersteuerungs-Sitzung, dann die letzte Sitzung. Funktioniert auch, wenn das DSH-Fenster im Hintergrund oder geschlossen ist.

## Multi-Agenten-Skalierung (bis zu 128 Agenten)

- **Einzelthread** — ein Agent erledigt alles, keine Subagenten.
- **Mehrthread** — unabhängige Teilaufgaben gehen parallel an Subagenten und werden zusammengeführt; nur der Leit-Agent nutzt den Desktop.
- **Super** — der Leit-Agent zerlegt das Ziel, weist mehreren Subagenten Rollen, Ergebnisse und Abnahmekriterien zu, prüft und fasst zusammen. Große Aufgaben können Workflows stufenweise nutzen.

**Maximale Threads** (Standard `8`, min `1`, max `128`) wird in den Denk-Prompt jeder Skyline-Sitzung geschrieben (Nebenläufigkeitsbudget, Start in Wellen) und bei Mehrthread/Super mit DSHs `subagent.maxActiveSubagents` synchronisiert. Englischer Testbericht mit 1 / 8 / 64 Agenten: [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md).

## Sprache wechseln und Sprachpakete

- **Oberflächensprache** — in den Spracheinstellungen von DSH ändern; Skyline-Texte folgen der DSH-Locale.
- **Integrierte Pakete** — English (`en`) und 简体中文 (`zh`) sind in `web/client.js` eingebettet.
- **Externe Pakete** — jede `language/<id>.json` ist ein Skyline-Paket. Unter **Skyline-Einstellungen → Sprachpakete → Liste aktualisieren** wird `language/index.json` von GitHub geladen; **Herunterladen** speichert das Paket unter `<DSH_HOME>/storages/skyline/languages/` und registriert es sofort in DSH – ohne Neustart.
- **Offline** — ist GitHub nicht erreichbar, werden lokale Pakete angezeigt.
- **Sprache hinzufügen** — `language/en.json` nach `language/<id>.json` kopieren, `dictionary` übersetzen, Eintrag in `language/index.json` ergänzen, `npm run build:locales` ausführen und das Release neu bauen. Fehlende Schlüssel fallen auf Englisch zurück.

## Toolgruppen

| Ebene | Werkzeuge |
|---|---|
| Normal | `skyline_computer` |
| NexaLite | `nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory` |
| NexaMax | `nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory` |

Die Nexa-Ebenen liegen in `nexa/` und sind selbst geschriebene externe Bibliotheks-Toolgruppen – keine DSH-Skills. Zur Laufzeit wird nur die aktive Ebene registriert; ein Ebenenwechsel tauscht die Werkzeuge direkt aus.

## Entwicklung und Release

- Entwicklerhandbuch: [docs/DEVELOPMENT.md](../DEVELOPMENT.md) (Englisch)
- Entwicklertagebuch: [dev_log/2026-12-22.md](../../dev_log/2026-12-22.md) (Chinesisch)
- Testbericht: [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md) (Englisch)
- Versionshinweise: [update_log/1_0_0_0_1222_1.md](../../update_log/1_0_0_0_1222_1.md) (Englisch)

## Credits und Kontakt

- Das Projekt wird gemeinsam von **SinoFlare** und **NexaCloud** entwickelt und vom **Sky Project Team** erstellt, das aus Mitgliedern des **SinoFlare Core Team** besteht.
- Einige Drittanbieter-Plugins stammen von **NexaCloud** ([github.com/nexacloud-cn](https://github.com/nexacloud-cn)).
- Kontakt: [support@sinoflare.com](mailto:support@sinoflare.com)
- Repository: [github.com/xiaobocm/skyline](https://github.com/xiaobocm/skyline)

Drittanbieter-Hinweise: `wpf-liquid-glass`-Shader (MIT), optionale Vosk-Laufzeit/-Modelle (Apache-2.0), DeepSeek-Harness-Plugin-APIs. Siehe [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

## Lizenz

Skyline steht unter der **Skyline Source-Available License 1.0** ([LICENSE](../../LICENSE)):

- Kostenlose **nicht-kommerzielle Nutzung** (privat, Bildung, Forschung) einschließlich Einsicht und Änderung des Quellcodes.
- **Kommerzielle Nutzung** erfordert vorherige schriftliche Genehmigung des Sky Project Teams.
- **Weitergabe sowie Veröffentlichung in jeglichen Stores, Marktplätzen, Paket-Registries oder Vertriebsseiten** erfordern vorherige schriftliche Genehmigung.
- Anfragen an [support@sinoflare.com](mailto:support@sinoflare.com).

Dies ist eine quelloffen verfügbare Lizenz mit Einschränkungen und keine OSI-zertifizierte Open-Source-Lizenz.
