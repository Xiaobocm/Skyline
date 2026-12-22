# Skyline（dsh-skyline）

[English](../../README.md) | [简体中文](README.zh-CN.md) | **日本語** | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md) | [Português](README.pt.md) | [العربية](README.ar.md)

> **DeepSeek Harness（DSH）** 向けの Windows デスクトップ相棒：リキッドグラス WPF アイランド、本物のコンピューター操作、実行中のタスクに口述で割り込める音声入力、最大 128 エージェントのマルチエージェント推論。

| | |
|---|---|
| **バージョン** | `1.0.0.0` |
| **ビルド日** | 2026-12-22 |
| **ホスト** | DSH `0.3.0-rc.4`（固定） |
| **対応 OS** | Windows 10 / 11 デスクトップ |
| **ライセンス** | ソース公開・非商用（[LICENSE](../../LICENSE)） |

## 主な機能

- **リキッドグラス・アイランド** — 実デスクトップ背景を取り込む WPF アイランドと `GlassyEffect.ps` シェーダー。透明度、起動音、表示/非表示、クリック透過に対応。
- **コンピューター操作** — 常駐 PowerShell/STA ドライバー（スクリーンショット、クリック、ドラッグ、スクロール、入力、キー、クリップボード）。3 つのアプリケーション層：
  - **通常（Normal）** — 内蔵 `skyline_computer`。
  - **NexaLite** — 外部ライブラリツールグループ `nexa_lite_*`（高速 JPEG スクリーンショットと操作）。
  - **NexaMax** — 外部ライブラリツールグループ `nexa_max_*`（高画質スクリーンショット、`observe` 差分比較、`batch` 一括操作）。
- **音声入力とタスクへの割り込み** — 「Hey Skyline」/「你好 Skyline」またはグローバルホットキーで起動して口述。タスク実行中は新しい指示を **Steer** として実行中のターンへ**直接挿入**し、中断しません。実行中でなければ通常どおりキューに入ります。オフライン起動はローカルの Vosk があれば Vosk、なければ Windows `System.Speech` を使用。
- **マルチスレッド / Super 推論** — シングル / マルチ / Super の 3 モード。マルチと Super では**最大スレッド数**（1〜128、既定 **8**）を表示。値は推論プロンプトに書き込まれ、DSH の `subagent.maxActiveSubagents` にも同期されます。デスクトップ操作はリードエージェントのみ。
- **Memory 記憶** — ディスプレイ別・アプリ別の JSON + Markdown 記憶ファイルに座標、タスク手順、操作統計を保存。
- **10 言語パック** — English と簡体中文を内蔵。`language/` に 8 言語パック（日本語、한국어、Español、Français、Deutsch、Русский、Português、العربية）を同梱し、Skyline 設定から GitHub リポジトリ経由で直接ダウンロード可能。
- **コンパクトな設定画面** — 簡潔な文言、折りたたみ式の詳細セクション、言語パック管理、更新確認、フッターのクレジットとビルド情報。

## 動作環境

- Windows 10 / 11。
- DeepSeek Harness `0.3.0-rc.4`（動作する web プロファイル）。
- Node.js `>= 22`（ソースからのインストール・ビルド時のみ）。
- 任意：ローカルの Vosk ランタイムとモデル（Git には含まれません）。

## インストール

### このリポジトリから

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/skyline
```

`<profile-name>` を DSH プロファイル、`D:/path/to/skyline` を Skyline のフォルダーに置き換えます。DSH を起動し **設定 → Skyline** を開きます。

### リリースパッケージから

- `release/skyline/` — DSH でインストール可能なプラグイン本体
- `release/PROMPT.md` — AI アシスタントにインストール手順を教えるプロンプト
- `release/language/` — Skyline 向け言語パック（1 言語 1 JSON + `index.json`）

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/release/skyline
```

または `release/PROMPT.md` を AI アシスタントに渡してインストールを任せられます。

### ソースからビルド

```powershell
npm install
npm run check
npm run build:locales
npm run test:agents
npm run build:release
```

### オフライン音声リソース（任意）

Vosk ランタイムとモデルは大きいためリポジトリ・リリースに**含まれません**。`vendor/vosk/win-x86_64/`、`models/vosk-model-small-cn-0.22/`、`models/vosk-model-small-en-us-0.15/` をプラグインフォルダーへコピーしてください。ない場合は Windows `System.Speech` にフォールバックします。

## 設定の概要

**アカウントメニュー → 設定 → Skyline** から開きます。

| セクション | 内容 |
|---|---|
| **思考ロジック** | 思考の強さ（短い / 長い / 超長い）と推論モード（シングル / マルチ / Super）。マルチ・Super では**最大スレッド数**（1〜128、既定 8）が表示されます。 |
| **アプリケーションレイヤー** | 通常（`skyline_computer`）、NexaLite（`nexa_lite_*`）、NexaMax（`nexa_max_*`）。 |
| **ダイナミックアイランドとサウンド** | リキッドグラス外観、透明度、起動音。 |
| **Skyline の起動** | 起動、ローカル音声起動、ホットキー、エンジン、マイク、音声入力と文字起こし。 |
| **Memory / 観測モード / モデルチャネル / デスクトップ操作** | 既定で折りたたみ。必要なときに展開。 |
| **言語パック** | GitHub から一覧を取得しワンクリックでダウンロード。 |
| **フッター** | クレジット、GitHub、更新確認、バージョン `1.0.0.0`、ビルド日 `2026-12-22`、サポート窓口。 |

## 実行中のタスクへの音声入力

1. タスク実行中に音声またはホットキーで Skyline を起動します。
2. 新しい指示を口述します。
3. Skyline は `mode: 'steer'` でアクティブなセッションへ送信し、実行中のエージェントは現在のターンを中断せずに新しい指示を受け取ります。アクティブなセッションがなければ `mode: 'queue'` でキューに入ります。
4. 音声ステータスに「已挿入当前任务（現在のタスクに挿入済み）」と表示されます。

口述の送信先は、実行中のセッション → 専用コンピューター操作セッション → 直近のセッションの順に優先されます。DSH ウィンドウがバックグラウンドや閉じていても動作します。

## マルチエージェント拡張（最大 128 エージェント）

- **シングルスレッド** — 1 エージェントがすべてを実行。
- **マルチスレッド** — 独立したサブタスクを並列サブエージェントへ委任し統合。デスクトップはリードのみ。
- **Super** — リードが目標を分割し、複数サブエージェントへ役割・成果物・受入基準を指示し、検証して統合。大きな作業はワークフローで段階的に実行可能。

**最大スレッド数**（既定 `8`、最小 `1`、最大 `128`）は Skyline 有効セッションの推論プロンプトへ注入され、同時実行の上限と波次分割を指示します。マルチ / Super 選択時には DSH の `subagent.maxActiveSubagents` も安全に同期されます。1 / 8 / 64 エージェントの英語テストレポートは [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md) を参照してください。

## 言語の切り替えと言語パック

- **UI 言語** — DSH 標準の言語設定で変更します。Skyline は DSH ロケールに追従します。
- **内蔵パック** — English (`en`) と簡体中文 (`zh`) は `web/client.js` に埋め込み済みです。
- **外部パック** — `language/<id>.json` が Skyline 向け言語パックです。**Skyline 設定 → 言語パック → リストを更新** で GitHub の `language/index.json` を取得し、**ダウンロード** を押すと `<DSH_HOME>/storages/skyline/languages/` に保存され、DSH に即時登録されます（再起動不要）。
- **オフライン時** — GitHub に接続できない場合はローカルの利用可能パックを表示します。
- **言語の追加** — `language/en.json` を `language/<id>.json` にコピーして `dictionary` を翻訳し、`language/index.json` に追加、`npm run build:locales` の後にリリースを再ビルドします。不足キーは英語にフォールバックします。

## ツールグループ

| レイヤー | ツール |
|---|---|
| 通常 | `skyline_computer` |
| NexaLite | `nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory` |
| NexaMax | `nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory` |

Nexa レイヤーは `nexa/` にあり、DSH スキルではなく自作の外部ライブラリツールグループです。実行時は現在のレイヤーのみ登録され、切り替えるとその場で入れ替わります。

## 開発とリリース

- 開発者ガイド：[docs/DEVELOPMENT.md](../DEVELOPMENT.md)（英語）
- 開発ログ：[dev_log/2026-12-22.md](../../dev_log/2026-12-22.md)（簡体中文）
- テストレポート：[dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md)（英語）
- 更新履歴：[update_log/1_0_0_0_1222_1.md](../../update_log/1_0_0_0_1222_1.md)（英語）

## クレジットと連絡先

- 本プロジェクトは **SinoFlare** と **NexaCloud** の共同開発で、**SinoFlare Core Team** の一部メンバーで構成される **Sky Project Team** が制作しました。
- 一部のサードパーティプラグインは **NexaCloud**（[github.com/nexacloud-cn](https://github.com/nexacloud-cn)）が実装しています。
- 連絡先：[support@sinoflare.com](mailto:support@sinoflare.com)
- リポジトリ：[github.com/xiaobocm/skyline](https://github.com/xiaobocm/skyline)

サードパーティ：`wpf-liquid-glass` シェーダー（MIT）、任意の Vosk ランタイム/モデル（Apache-2.0）、DeepSeek Harness プラグイン API。詳細は [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md)。

## ライセンス

**Skyline Source-Available License 1.0**（[LICENSE](../../LICENSE)）:

- 個人・教育・研究などの**非商用利用**は無料で、ソースの閲覧と改変も可能です。
- **商用利用**には Sky Project Team の事前の書面による許可が必要です。
- **再配布、およびあらゆるストア・マーケットプレイス・パッケージレジストリ・配布サイトへの掲載**には事前の書面による許可が必要です。
- 商用ライセンス・再配布・掲載の申請は [support@sinoflare.com](mailto:support@sinoflare.com) まで。

本ライセンスは制限付きのソース公開ライセンスであり、OSI 認証のオープンソースライセンスではありません。
