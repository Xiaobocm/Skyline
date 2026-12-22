# Skyline（dsh-skyline）

[English](../../README.md) | **简体中文** | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md) | [Português](README.pt.md) | [العربية](README.ar.md)

> **DeepSeek Harness（DSH）** 的 Windows 桌面搭档：液态玻璃 WPF 灵动岛、真正的电脑操控、可在任务执行中插话的语音输入，以及最高 128 个智能体的多智能体推理。

| | |
|---|---|
| **版本** | `1.0.0.0` |
| **构建日期** | 2026-12-22 |
| **宿主** | DSH `0.3.0-rc.4`（固定版本） |
| **平台** | Windows 10 / 11 桌面 |
| **许可** | 源码可用、非商用（[LICENSE](../../LICENSE)） |

## 主要特性

- **液态玻璃灵动岛**：系统级 WPF 灵动岛，真实桌面背景采集与 `GlassyEffect.ps` 像素着色器，支持透明度调节、提示音、隐藏/显示与点击穿透。
- **电脑操控**：常驻 PowerShell/STA 桌面驱动，支持截图、点击、拖拽、滚动、输入、按键与剪贴板。同一运行时提供三个应用层：
  - **普通（Normal）**：内置 `skyline_computer`。
  - **NexaLite**：外部库工具组 `nexa_lite_*`，极速 JPEG 截图与操作。
  - **NexaMax**：外部库工具组 `nexa_max_*`，高清截图、`observe` 画面差异对比与 `batch` 批量动作。
- **语音输入与任务插话**：说“Hey Skyline / 你好 Skyline”或按全局快捷键后直接口述。任务正在进行时，新指令以 **Steer** 方式**直接插入当前任务**，不中断当前回合；没有活动任务时正常排队。离线唤醒在本地 Vosk 资源存在时使用 Vosk，否则回退到 Windows `System.Speech`。
- **多线程 / Super 推理**：单线程、多线程、Super 三种模式。多线程与 Super 暴露**最大线程数**（1–128，默认 **8**）；数值同时写入推理提示词并同步到 DSH 的 `subagent.maxActiveSubagents` 容量设置。桌面始终只由主智能体操作。
- **Memory 记忆**：按显示器和应用保存 JSON + Markdown 记忆文件，记录坐标、任务套路与操作统计。
- **10 套语言包**：内置 English 与简体中文；`language/` 另附 8 套语言包（日本語、한국어、Español、Français、Deutsch、Русский、Português、العربية），可在 Skyline 设置中直接从 GitHub 仓库下载。
- **紧凑设置页**：精简文案、可折叠高级分区、语言包管理、检查更新、底部署名与构建信息。

## 环境要求

- Windows 10 / 11。
- DeepSeek Harness `0.3.0-rc.4` 及可用的 web profile。
- Node.js `>= 22`（仅源码安装/构建时需要）。
- 可选：本地 Vosk 运行时与模型（未提交到 Git，见下文“可选的离线语音资源”）。

## 安装

### 从本仓库安装

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/skyline
```

把 `<profile-name>` 换成你的 DSH profile，`D:/path/to/skyline` 换成 Skyline 所在目录。启动 DSH 后打开 **设置 → Skyline**。

### 从发布包安装

`release/` 文件夹可直接分发：

- `release/skyline/`：DSH 可安装的插件本体；
- `release/PROMPT.md`：教 AI 助手如何为用户安装 Skyline 的提示词；
- `release/language/`：Skyline 适配的全局语言包，每门语言一个 JSON 文件，另有 `index.json`。

```powershell
dsh plugin --profile <profile-name> add file:D:/path/to/release/skyline
```

也可以把 `release/PROMPT.md` 交给你的 AI 助手，让它按步骤完成安装。

### 从源码构建

```powershell
npm install
npm run check           # 语法与语言包一致性检查
npm run build:locales   # 重新生成 web/client.js 内嵌的 en/zh 词典
npm run test:agents     # 运行智能体池扩展性基准测试
npm run build:release   # 重新生成 release/skyline、release/PROMPT.md 与 release/language
```

### 可选的离线语音资源

离线唤醒识别需要 Vosk 运行时与模型，这些二进制文件较大，**不包含**在 Git 仓库或发布包中：

- `vendor/vosk/win-x86_64/`：Vosk 运行时；
- `models/vosk-model-small-cn-0.22/` 与 `models/vosk-model-small-en-us-0.15/`：中英文小模型。

将其复制到插件目录（与 `src/`、`web/`、`language/` 同级）即可；缺失时会回退到 Windows `System.Speech`。

## Skyline 设置一览

打开 **账号菜单 → 设置 → Skyline**。

| 分区 | 作用 |
|---|---|
| **思考逻辑** | 思考强度（短 / 长 / 超长）与推理模式（单线程 / 多线程 / Super）。多线程或 Super 模式下出现**最大线程数**（1–128，默认 8）。 |
| **应用层** | 选择桌面工具：普通（`skyline_computer`）、NexaLite（`nexa_lite_*`）或 NexaMax（`nexa_max_*`）。 |
| **灵动岛与音效** | 液态玻璃外观、透明度、提示音。 |
| **唤醒 Skyline** | 唤醒开关、本地语音唤醒、快捷键、引擎、麦克风、听写与转写设置。 |
| **Memory 记忆 / 观测模式 / 模型渠道 / 桌面操控** | 默认折叠，保持页面紧凑，需要时展开。 |
| **语言包** | 从 GitHub 读取列表并一键下载。 |
| **页脚** | 联合开发署名、前往项目 GitHub、检查更新、版本 `1.0.0.0`、构建日期 `2026-12-22`、联系邮箱。 |

## 任务执行中的语音插话

1. 任务运行期间通过语音或快捷键唤醒 Skyline；
2. 口述新的指令；
3. Skyline 以 `mode: 'steer'` 提交到活动会话，运行中的智能体会在不中断当前回合的情况下收到新指令；若没有活动会话，则按普通队列（`mode: 'queue'`）提交；
4. 语音状态显示“已插入当前任务”。

听写目标优先选择有活动回合的会话，其次为专用电脑操控会话，再其次为最近会话。DSH 窗口在后台或关闭时语音输入仍可用。

## 多智能体扩展（最高 128 个智能体）

- **单线程**：单个智能体独立完成，不调用子智能体。
- **多线程**：独立子任务交给并行子智能体处理并汇总，桌面仅主智能体操作。
- **Super**：主智能体拆分目标、为多个子智能体明确职责与验收标准，交叉校验后汇总；较大任务可用工作流分阶段编排。

**最大线程数**（默认 `8`，最小 `1`，最大 `128`）：

- 数值注入每个启用 Skyline 会话的动态推理提示词，明确并发预算，任务更多时按波次分批启动；
- 选择多线程或 Super 模式时，Skyline 通过冲突安全的设置更新同步 DSH 的 `subagent.maxActiveSubagents`；
- 1 / 8 / 64 智能体的英文测试报告见 [dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md)。

## 语言切换与语言包

- **界面语言**：在 DSH 自带的语言设置中切换，Skyline 文案会自动跟随 DSH locale。
- **内置语言包**：English (`en`) 与简体中文 (`zh`) 已内嵌到 `web/client.js`。
- **外部语言包**：`language/<id>.json` 即 Skyline 适配语言包。打开 **Skyline 设置 → 语言包 → 刷新列表** 从 GitHub 读取 `language/index.json`，点击**下载**后语言包保存到 `<DSH_HOME>/storages/skyline/languages/`，并立即注册到 DSH，无需重启即可在 DSH 语言列表中出现。
- **离线回退**：无法连接 GitHub 时显示本地可用语言包。
- **新增语言**：复制 `language/en.json` 为 `language/<id>.json`，翻译 `dictionary`，在 `language/index.json` 中添加条目，运行 `npm run build:locales` 并重新构建发布包。缺失的键会回退到英文。

## 工具组

| 应用层 | 工具 |
|---|---|
| 普通 | `skyline_computer` |
| NexaLite | `nexa_lite_screen`、`nexa_lite_action`、`nexa_lite_memory` |
| NexaMax | `nexa_max_screen`、`nexa_max_action`、`nexa_max_batch`、`nexa_max_memory` |

Nexa 各层位于 `nexa/`，是自写外部库工具组，而非 DSH skills。运行时只注册当前应用层的工具，切换应用层会就地替换。

## 开发与发布

- 开发文档：[docs/DEVELOPMENT.md](../DEVELOPMENT.md)
- 开发日志：[dev_log/2026-12-22.md](../../dev_log/2026-12-22.md)（简体中文）
- 测试报告：[dev_log/2026-12-22-agent-scaling-test-report.md](../../dev_log/2026-12-22-agent-scaling-test-report.md)（English）
- 更新日志：[update_log/1_0_0_0_1222_1.md](../../update_log/1_0_0_0_1222_1.md)

## 致谢与联系

- 本项目由 SinoFlare 与 NexaCloud 联合开发，由 SinoFlare Core Team 部分成员组成的 **Sky 项目组**制作。
- 部分第三方插件由 **NexaCloud**（[github.com/nexacloud-cn](https://github.com/nexacloud-cn)）实现。
- 联系邮箱：[support@sinoflare.com](mailto:support@sinoflare.com)
- 项目仓库：[github.com/xiaobocm/skyline](https://github.com/xiaobocm/skyline)

第三方组件：`wpf-liquid-glass` 着色器（MIT）、可选的 Vosk 运行时/模型（Apache-2.0）、DeepSeek Harness 插件 API，详见 [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md)。

## 许可

Skyline 采用 **Skyline Source-Available License 1.0**（见 [LICENSE](../../LICENSE)）：

- 个人、教育、研究等**非商业用途**可免费使用、查看和修改源码；
- **商业使用**需事先获得 Sky 项目组书面授权；
- **再分发，以及上架任何商店、插件市场、包仓库或分发站点**均需事先获得书面授权；
- 商业授权、再分发或上架申请请联系 [support@sinoflare.com](mailto:support@sinoflare.com)。

本许可属于带限制的源码可用许可，并非 OSI 认证的开源许可。
