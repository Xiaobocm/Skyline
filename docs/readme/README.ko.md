# Skyline (dsh-skyline)

[English](../../README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | **한국어** | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md) | [Português](README.pt.md) | [العربية](README.ar.md)

> **DeepSeek Harness(DSH)**용 Windows 데스크톱 동반자: 리퀴드 글래스 WPF 아일랜드, 실제 컴퓨터 제어, 실행 중인 작업에 말로 지시를 끼워 넣는 음성 입력, 최대 128개 에이전트까지 확장되는 멀티 에이전트 추론.

| | |
|---|---|
| **버전** | `1.0.0.0` |
| **빌드 날짜** | 2026-12-22 |
| **호스트** | DSH `0.3.0-rc.4` (고정) |
| **플랫폼** | Windows 10 / 11 데스크톱 |
| **라이선스** | 소스 공개 · 비상업용 ([LICENSE](../../LICENSE)) |

## 주요 기능

- **리퀴드 글래스 아일랜드** — 실제 데스크톱 배경 캡처와 `GlassyEffect.ps` 셰이더를 사용하는 시스템 수준 WPF 아일랜드. 투명도, 알림음, 표시/숨김, 클릭 통과 지원.
- **컴퓨터 제어** — 상주 PowerShell/STA 드라이버(스크린샷, 클릭, 드래그, 스크롤, 입력, 키, 클립보드). 세 가지 애플리케이션 계층:
  - **일반(Normal)** — 내장 `skyline_computer`.
  - **NexaLite** — 외부 라이브러리 도구 그룹 `nexa_lite_*` (빠른 JPEG 스크린샷과 동작).
  - **NexaMax** — 외부 라이브러리 도구 그룹 `nexa_max_*` (고화질 스크린샷, `observe` 프레임 비교, `batch` 일괄 동작).
- **음성 입력과 작업 끼워 넣기** — “Hey Skyline”/“你好 Skyline” 또는 전역 단축키로 깨운 뒤 말합니다. 작업이 실행 중이면 새 지시를 **Steer** 모드로 현재 턴에 **직접 삽입**하며 중단하지 않습니다. 실행 중이 아니면 일반 대기열(`queue`)에 들어갑니다. 로컬 Vosk 자산이 있으면 Vosk, 없으면 Windows `System.Speech`를 사용합니다.
- **멀티스레드 / Super 추론** — 단일 스레드, 멀티스레드, Super 모드. 멀티/Super에서 **최대 스레드 수**(1–128, 기본 **8**)를 노출합니다. 값은 추론 프롬프트에 기록되고 DSH의 `subagent.maxActiveSubagents`에도 동기화됩니다. 데스크톱 제어는 리드 에이전트만 수행합니다.
- **Memory 기억** — 디스플레이별·앱별 JSON + Markdown 파일에 좌표, 작업 루틴, 동작 통계를 기록.
- **언어 팩 10종** — English와 简体中文 내장. `language/`에 日本語, 한국어, Español, Français, Deutsch, Русский, Português, العربية 팩이 있으며 Skyline 설정에서 GitHub 저장소로부터 직접 다운로드할 수 있습니다.
- **간결한 설정 화면** — 짧은 문구, 접을 수 있는 고급 섹션, 언어 팩 관리자, 업데이트 확인, 푸터 크레딧과 빌드 정보.

## 요구 사항

- Windows 10 / 11.
- DeepSeek Harness `0.3.0-rc.4`와 정상 동작하는 web 프로필.
- Node.js `>= 22`(소스 설치/빌드 시에만 필요).
- 선택 사항: 로컬 Vosk 런타임과 모델(저장소에 포함되지 않음).

## 설치

### 이 저장소에서 설치

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/skyline
```

`<profile-name>`은 DSH 프로필, `D:/path/to/skyline`은 Skyline 폴더 경로로 바꿉니다. DSH를 시작한 뒤 **설정 → Skyline**을 엽니다.

### 릴리스 패키지에서 설치

- `release/skyline/` — DSH에 설치 가능한 플러그인 본체
- `release/PROMPT.md` — AI 어시스턴트에게 설치 방법을 가르치는 프롬프트
- `release/language/` — Skyline에 맞춘 언어 팩(언어별 JSON 하나 + `index.json`)

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/release/skyline
```

또는 `release/PROMPT.md`를 AI 어시스턴트에게 주고 설치를 맡길 수 있습니다.

### 소스에서 빌드

```powershell
npm install
npm run check
npm run build:locales
npm run test:agents
npm run build:release
```

### 선택적 오프라인 음성 자산

Vosk 런타임과 모델은 용량이 커서 저장소와 릴리스 패키지에 **포함되지 않습니다**. `vendor/vosk/win-x86_64/`, `models/vosk-model-small-cn-0.22/`, `models/vosk-model-small-en-us-0.15/`를 플러그인 폴더에 복사하면 됩니다. 없으면 Windows `System.Speech`로 대체됩니다.

## Skyline 설정 한눈에 보기

**계정 메뉴 → 설정 → Skyline**에서 엽니다.

| 섹션 | 기능 |
|---|---|
| **사고 로직** | 사고 강도(짧게 / 길게 / 아주 길게)와 추론 모드(단일 스레드 / 멀티스레드 / Super). 멀티스레드·Super에서 **최대 스레드 수**(1–128, 기본 8)가 나타납니다. |
| **애플리케이션 계층** | 일반(`skyline_computer`), NexaLite(`nexa_lite_*`), NexaMax(`nexa_max_*`). |
| **다이내믹 아일랜드 및 사운드** | 리퀴드 글래스 외관, 투명도, 소리. |
| **Skyline 깨우기** | 깨우기, 로컬 음성 깨우기, 단축키, 엔진, 마이크, 받아쓰기와 전사. |
| **Memory / 관찰 모드 / 모델 채널 / 데스크톱 제어** | 기본 접힘. 필요할 때 펼침. |
| **언어 팩** | GitHub에서 목록을 받아 클릭 한 번으로 다운로드. |
| **푸터** | 공동 개발 크레딧, GitHub, 업데이트 확인, 버전 `1.0.0.0`, 빌드 날짜 `2026-12-22`, 지원 이메일. |

## 실행 중인 작업에 음성 입력

1. 작업이 실행되는 동안 음성이나 단축키로 Skyline을 깨웁니다.
2. 새 지시를 말합니다.
3. Skyline이 `mode: 'steer'`로 활성 세션에 제출하므로 실행 중인 에이전트가 현재 턴을 중단하지 않고 새 지시를 받습니다. 활성 세션이 없으면 `mode: 'queue'`로 대기열에 넣습니다.
4. 음성 상태에 “已插入当前任务(현재 작업에 삽입됨)”가 표시됩니다.

받아쓰기 대상은 활성 턴이 있는 세션 → 전용 컴퓨터 제어 세션 → 최근 세션 순으로 우선합니다. DSH 창이 백그라운드에 있거나 닫혀 있어도 동작합니다.

## 멀티 에이전트 확장(최대 128개 에이전트)

- **단일 스레드** — 한 에이전트가 모두 처리하며 서브에이전트를 쓰지 않습니다.
- **멀티스레드** — 독립 하위 작업을 병렬 서브에이전트에 맡기고 병합합니다. 데스크톱은 리드만 사용합니다.
- **Super** — 리드가 목표를 나누고 여러 서브에이전트에 역할·산출물·수용 기준을 지시한 뒤 교차 검증하고 종합합니다. 큰 작업은 워크플로로 단계별 실행할 수 있습니다.

**최대 스레드 수**(기본 `8`, 최소 `1`, 최대 `128`)는 Skyline이 활성화된 모든 세션의 추론 프롬프트에 주입되어 동시성 한도와 웨이브 분할을 알려 주며, 멀티스레드/Super 선택 시 DSH의 `subagent.maxActiveSubagents`도 안전하게 동기화됩니다. 1 / 8 / 64 에이전트 영어 테스트 보고서는 [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md)를 참고하세요.

## 언어 전환과 언어 팩

- **인터페이스 언어** — DSH 자체 언어 설정에서 변경하며 Skyline 문자열이 DSH 로케일을 따릅니다.
- **내장 팩** — English (`en`)와 简体中文 (`zh`)는 `web/client.js`에 내장되어 있습니다.
- **외부 팩** — `language/<id>.json`이 Skyline용 언어 팩입니다. **Skyline 설정 → 언어 팩 → 목록 새로고침**으로 GitHub의 `language/index.json`을 읽고 **다운로드**를 누르면 `<DSH_HOME>/storages/skyline/languages/`에 저장되어 DSH에 즉시 등록됩니다(재시작 불필요).
- **오프라인** — GitHub에 연결할 수 없으면 로컬에서 사용 가능한 팩을 보여 줍니다.
- **언어 추가** — `language/en.json`을 `language/<id>.json`으로 복사해 `dictionary`를 번역하고 `language/index.json`에 항목을 추가한 뒤 `npm run build:locales`를 실행하고 릴리스를 다시 빌드합니다. 누락된 키는 영어로 대체됩니다.

## 도구 그룹

| 계층 | 도구 |
|---|---|
| 일반 | `skyline_computer` |
| NexaLite | `nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory` |
| NexaMax | `nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory` |

Nexa 계층은 `nexa/`에 있으며 DSH 스킬이 아닌 자체 작성 외부 라이브러리 도구 그룹입니다. 실행 시 현재 계층의 도구만 등록되고 계층을 바꾸면 즉시 교체됩니다.

## 개발과 릴리스

- 개발자 가이드: [docs/DEVELOPMENT.md](../DEVELOPMENT.md) (영어)
- 개발 로그: [dev_log/2026-12-22.md](../../dev_log/2026-12-22.md) (중국어 간체)
- 테스트 보고서: [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md) (영어)
- 업데이트 로그: [update_log/1_0_0_0_1222_1.md](../../update_log/1_0_0_0_1222_1.md) (영어)

## 크레딧 및 연락처

- 이 프로젝트는 **SinoFlare**와 **NexaCloud**가 공동 개발했으며, **SinoFlare Core Team** 일부 구성원이 결성한 **Sky Project Team**이 제작했습니다.
- 일부 서드파티 플러그인은 **NexaCloud**([github.com/nexacloud-cn](https://github.com/nexacloud-cn))가 구현했습니다.
- 연락처: [support@sinoflare.com](mailto:support@sinoflare.com)
- 저장소: [github.com/xiaobocm/skyline](https://github.com/xiaobocm/skyline)

서드파티 고지: `wpf-liquid-glass` 셰이더(MIT), 선택적 Vosk 런타임/모델(Apache-2.0), DeepSeek Harness 플러그인 API. 자세한 내용은 [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

## 라이선스

**Skyline Source-Available License 1.0**([LICENSE](../../LICENSE)):

- 개인, 교육, 연구 등 **비상업적 용도**는 무료이며 소스 열람과 수정도 가능합니다.
- **상업적 사용**은 Sky Project Team의 사전 서면 승인이 필요합니다.
- **재배포 및 모든 스토어·마켓플레이스·패키지 레지스트리·배포 사이트 게시**는 사전 서면 승인이 필요합니다.
- 상업 라이선스, 재배포, 게시 승인 요청은 [support@sinoflare.com](mailto:support@sinoflare.com)으로 보내 주세요.

이 라이선스는 제한이 있는 소스 공개 라이선스이며 OSI 승인 오픈 소스 라이선스가 아닙니다.
