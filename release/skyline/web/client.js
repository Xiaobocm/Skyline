// Skyline — Harness 浏览器半侧：悬浮状态胶囊 + 「设置 › 天际线」页面。
window.__ModuleLoader__.load({
	id: "dsh-skyline",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		const React = require("react");
		const h = React.createElement;
		const { useState, useEffect, useRef, useCallback } = React;

		const css = `
.sky-capsule{--sky-ink:#eef3ff;--sky-muted:rgba(214,224,255,.66);--sky-faint:rgba(214,224,255,.44);--sky-line:rgba(148,170,255,.22);--sky-a:#6ee7f9;--sky-b:#8b8cff;--sky-ok:#34d399;--sky-warn:#fbbf24;--sky-err:#fb7185;position:fixed;z-index:70;box-sizing:border-box;width:min(470px,calc(100vw - 24px));border-radius:24px;color:var(--sky-ink);font:13px/1.35 "Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;color-scheme:dark;background:linear-gradient(140deg,rgba(13,18,38,.93),rgba(17,22,48,.86));border:1px solid var(--sky-line);box-shadow:0 18px 48px rgba(3,7,24,.5),inset 0 1px 0 rgba(255,255,255,.07);backdrop-filter:blur(18px) saturate(135%);-webkit-backdrop-filter:blur(18px) saturate(135%);overflow:hidden;transition:box-shadow .35s ease,width .3s ease,border-radius .3s ease}
.sky-capsule *,.sky-capsule *::before,.sky-capsule *::after{box-sizing:border-box}
.sky-capsule button{font:inherit;color:inherit}
.sky-pos-top-center{top:12px;left:50%;transform:translateX(-50%)}
.sky-pos-top-left{top:12px;left:12px}
.sky-pos-top-right{top:12px;right:12px}
.sky-pos-bottom-center{bottom:14px;left:50%;transform:translateX(-50%)}
.sky-bar{position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,rgba(110,231,249,.55),rgba(139,140,255,.55),transparent)}
.sky-capsule[data-active="true"] .sky-bar{background:linear-gradient(90deg,transparent,#6ee7f9,#8b8cff,transparent);background-size:200% 100%;animation:sky-flow 2s linear infinite;opacity:.95}
.sky-head{display:flex;align-items:center;gap:10px;padding:12px 12px 11px 13px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none}
.sky-dragging{cursor:grabbing;transition:none}
.sky-dragging .sky-head{cursor:grabbing}
.sky-dragging .sky-bar{animation:none;background:linear-gradient(90deg,transparent,#6ee7f9,#8b8cff,transparent)}
.sky-mark{flex:none;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;color:#fff;background:linear-gradient(140deg,#37c8ff,#5b7cff 55%,#8b5cf6);box-shadow:0 4px 14px rgba(70,120,255,.45),inset 0 1px 0 rgba(255,255,255,.35)}
.sky-capsule[data-active="true"] .sky-mark{animation:sky-breathe 2.4s ease-in-out infinite}
.sky-headmain{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}
.sky-statusline{display:flex;align-items:center;gap:6px;min-width:0;font-size:13px;font-weight:600}
.sky-dot{flex:none;width:8px;height:8px;border-radius:50%;background:currentColor;color:#64748b;position:relative}
[data-state="thinking"] .sky-dot,[data-state="streaming"] .sky-dot{color:var(--sky-a);box-shadow:0 0 10px rgba(110,231,249,.8)}
[data-state="tools"] .sky-dot{color:#a78bfa;box-shadow:0 0 10px rgba(167,139,250,.7)}
[data-state="waiting"] .sky-dot{color:var(--sky-warn);box-shadow:0 0 10px rgba(251,191,36,.7)}
[data-state="compacting"] .sky-dot{color:#38bdf8}
[data-state="retrying"] .sky-dot{color:#fb923c}
[data-state="completed"] .sky-dot{color:var(--sky-ok);box-shadow:0 0 8px rgba(52,211,153,.7)}
[data-state="error"] .sky-dot{color:var(--sky-err);box-shadow:0 0 8px rgba(251,113,133,.7)}
[data-state="thinking"] .sky-dot::after,[data-state="streaming"] .sky-dot::after,[data-state="tools"] .sky-dot::after,[data-state="waiting"] .sky-dot::after,[data-state="retrying"] .sky-dot::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:1.5px solid currentColor;animation:sky-ping 1.7s ease-out infinite}
.sky-status{flex:none;white-space:nowrap}
.sky-sep{color:var(--sky-faint)}
.sky-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--sky-muted);font-weight:500}
.sky-elapsed{flex:none;margin-left:auto;font:600 11.5px/1 ui-monospace,"Cascadia Mono",Consolas,monospace;font-variant-numeric:tabular-nums;color:var(--sky-ink);background:rgba(255,255,255,.09);padding:3px 6px;border-radius:6px}
.sky-subline{display:flex;align-items:center;gap:6px;min-width:0;font-size:11.5px;color:var(--sky-muted)}
.sky-sub{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sky-sub--warn{color:var(--sky-warn)}
.sky-sub--err{color:#fda4af}
.sky-actions{flex:none;display:flex;align-items:center;gap:5px;cursor:default}
.sky-lanes{display:inline-flex;padding:2px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);gap:2px}
.sky-lane{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border:0;border-radius:999px;background:transparent;color:var(--sky-muted);font-size:11.5px;font-weight:600;cursor:pointer;transition:background .2s,color .2s;white-space:nowrap}
.sky-lane:hover{color:var(--sky-ink);background:rgba(255,255,255,.08)}
.sky-lane[aria-pressed="true"]{background:linear-gradient(135deg,#67e8f9,#8b8cff);color:#081022;box-shadow:0 2px 10px rgba(110,180,255,.35)}
.sky-lane:disabled{opacity:.6;cursor:default}
.sky-iconbtn{display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:9px;background:transparent;color:var(--sky-muted);cursor:pointer;transition:background .2s,color .2s}
.sky-iconbtn:hover{background:rgba(255,255,255,.09);color:var(--sky-ink)}
.sky-iconbtn:disabled{opacity:.45;cursor:default}
.sky-iconbtn svg,.sky-lane svg{display:block}
.sky-capsule button:focus-visible,.sky-compact:focus-visible{outline:2px solid var(--sky-a);outline-offset:2px}
.sky-panel{border-top:1px solid var(--sky-line);padding:9px 13px 12px;display:flex;flex-direction:column;gap:7px;cursor:default;background:rgba(4,8,22,.22)}
.sky-kv{display:flex;align-items:center;gap:8px;font-size:12px;min-width:0}
.sky-k{flex:none;width:36px;color:var(--sky-muted);font-weight:600}
.sky-v{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sky-on{flex:none;font-size:10.5px;font-weight:700;padding:1px 7px;border-radius:999px;background:rgba(110,231,249,.16);color:var(--sky-a)}
.sky-sess{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:9px;background:rgba(255,255,255,.045);font-size:12px;min-width:0}
.sky-sess-title{min-width:0;flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--sky-muted)}
.sky-sess-state{flex:none;color:var(--sky-faint);font-size:11px}
.sky-hint{font-size:11px;color:var(--sky-faint);line-height:1.5}
.sky-compact{width:auto;border-radius:999px;cursor:pointer}
.sky-compact-body{display:flex;align-items:center;gap:8px;padding:7px 12px 7px 8px;white-space:nowrap}
.sky-compact .sky-mark{width:24px;height:24px;border-radius:8px}
.sky-compact-name{font-size:12px;font-weight:700;letter-spacing:.03em}
.sky-compact-text{font-size:12px;color:var(--sky-muted);font-weight:550}
.sky-compact-lane{font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.08);color:var(--sky-muted)}
.sky-compact-elapsed{font:600 11px/1 ui-monospace,"Cascadia Mono",Consolas,monospace;color:var(--sky-muted)}
.sky-capsule.sky-reduce,.sky-capsule.sky-reduce *,.sky-capsule.sky-reduce *::before,.sky-capsule.sky-reduce *::after{animation:none!important;transition:none!important}
@keyframes sky-ping{0%{transform:scale(.7);opacity:.85}80%,100%{transform:scale(1.9);opacity:0}}
@keyframes sky-flow{0%{background-position:180% 0}100%{background-position:-180% 0}}
@keyframes sky-breathe{0%,100%{box-shadow:0 4px 14px rgba(70,120,255,.45),inset 0 1px 0 rgba(255,255,255,.35)}50%{box-shadow:0 4px 22px rgba(110,200,255,.8),inset 0 1px 0 rgba(255,255,255,.35)}}
`;
		const tagId = "dsh-skyline/overlay.css";
		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css=' + JSON.stringify(tagId) + ']') === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-skyline";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}

		/* @skyline-locales:start — generated from language/*.json by scripts/build-locales.mjs; edit the JSON packs, then run `npm run build:locales`. */
		const zh = {
			"nav": "天际线",
			"title": "Skyline 天际线",
			"intro": "桌面操控、液态玻璃灵动岛与多智能体设置，修改即时生效。",
			"loading": "正在读取设置…",
			"retry": "重试",
			"refresh": "刷新",
			"readOnly": "当前部署为只读，无法保存修改。",
			"saveFailed": "保存失败，已保留原值。",
			"sec.lanes": "思考通道",
			"sec.lanesHint": "从 DSH 当前可用的模型与思考强度中，为「快答」与「深思」两条通道分别选择模型；也可以一键填入 DSH 当前默认模型。切换后即时生效并同步到当前会话。",
			"lane.useDshDefault": "使用 DSH 当前模型",
			"lane.noDshModels": "DSH 暂无可用模型：请先在 DSH 的模型设置中完成配置，列表会自动同步。",
			"sec.capsule": "悬浮胶囊",
			"sec.capsuleHint": "胶囊实时显示任务状态、会话标题、用时与当前模型；支持拖拽停靠并自动吸附。",
			"sec.providers": "模型提供方",
			"sec.providersHint": "内置的官方 DeepSeek 与自定义的 OpenAI / Anthropic / Gemini 兼容端点都在这里配置。密钥只保存在本机凭据库，界面只显示掩码。",
			"sec.computer": "桌面操控",
			"sec.computerDesc": "Shell 和纯视觉模式使用不同的桌面工具。",
			"sec.computerHow": "",
			"sec.computerTip": "仅支持 Windows 桌面会话。",
			"lane.fast": "快答",
			"lane.deep": "深思",
			"lane.fastTag": "短链思考 · 低延迟",
			"lane.deepTag": "长链推理 · 高质量",
			"lane.fastDesc": "优先响应速度，适合日常问答、改写与简单工具调用。",
			"lane.deepDesc": "优先回答质量，适合复杂推理、规划与难题。",
			"lane.pickProvider": "选择提供方…",
			"lane.pickModel": "选择模型…",
			"lane.effortDefault": "思考强度：默认",
			"lane.unset": "尚未设置",
			"lane.provider": "提供方",
			"lane.model": "模型",
			"lane.effort": "思考强度",
			"lane.current": "当前",
			"lane.activate": "设为默认并应用",
			"lane.activating": "正在切换…",
			"lane.needModel": "请先为这个通道选择提供方和模型。",
			"lane.switched": "已切换到",
			"lane.defaultOnly": "已更新新会话默认模型。",
			"lane.sessionFail": "更新当前会话模型失败",
			"lane.activateFailed": "切换失败",
			"lane.laneUnset": "这个通道还没有选择模型，请先到 设置 › 天际线 配置。",
			"capsule.label": "Skyline 状态胶囊",
			"capsule.expand": "展开 Skyline 胶囊",
			"capsule.collapse": "收起 Skyline 胶囊",
			"capsule.settings": "打开设置",
			"capsule.settingsFail": "无法打开设置，请从侧栏进入 设置 › 天际线。",
			"capsule.dragHint": "拖动可重新停靠；单击展开或收起详情",
			"capsule.hint": "胶囊只显示状态与模型名，不显示对话内容。",
			"capsule.computer": "电脑操控专属会话",
			"cua.title": "电脑操控",
			"cua.open": "打开电脑操控专属会话",
			"cua.hint": "「电脑操控」会话与调用过桌面工具的会话会自动置顶。",
			"cua.opened": "已打开专属会话「电脑操控」。",
			"cua.openedNew": "已创建并置顶专属会话「电脑操控」。",
			"cua.failed": "打开电脑操控会话失败",
			"capsule.connecting": "连接中…",
			"capsule.offline": "宿主离线",
			"capsule.noSessions": "还没有会话记录",
			"state.idle": "待命",
			"state.thinking": "思考中",
			"state.streaming": "输出中",
			"state.tools": "调用工具",
			"state.waiting": "等待确认",
			"state.compacting": "整理上下文",
			"state.retrying": "重试中",
			"state.completed": "已完成",
			"state.error": "出错了",
			"state.paused": "已暂停",
			"pref.enabled": "显示悬浮胶囊",
			"pref.enabledHint": "关闭后桌面上不再显示胶囊；设置页仍可使用。",
			"pref.compactIdle": "空闲时收起为小胶囊",
			"pref.compactIdleHint": "任务进行中、刚完成或鼠标悬停时自动展开。",
			"pref.reduceMotion": "减少动态效果",
			"pref.reduceMotionHint": "关闭脉冲、流光与过渡动画。",
			"pref.position": "停靠位置",
			"pref.positionHint": "也可以直接在胶囊上拖动，松手后自动吸附。",
			"pos.top-center": "顶部居中",
			"pos.top-left": "左上角",
			"pos.top-right": "右上角",
			"pos.bottom-center": "底部居中",
			"prov.official": "DeepSeek 官方",
			"prov.officialBadge": "官方直连",
			"prov.active": "已启用",
			"prov.inactive": "未启用",
			"prov.configured": "已配置",
			"prov.notConfigured": "未配置",
			"prov.keyStored": "密钥已保存",
			"prov.keyMissing": "未保存密钥",
			"prov.keyLabel": "API Key",
			"prov.keyStoredDetail": "已保存",
			"prov.keyMissingDetail": "未设置",
			"prov.keyPlaceholderNew": "粘贴 API Key（只保存在本机）",
			"prov.keyPlaceholderKeep": "留空表示不修改",
			"prov.keyHintNew": "密钥写入本机凭据库，界面只显示掩码。",
			"prov.save": "保存",
			"prov.saving": "保存中…",
			"prov.edit": "编辑",
			"prov.configureKey": "配置密钥",
			"prov.delete": "删除",
			"prov.confirmDelete": "确认删除",
			"prov.cancel": "取消",
			"prov.deleting": "删除中…",
			"prov.deleteConfirm": "确认删除提供方",
			"prov.nothingChanged": "没有需要保存的修改。",
			"err.loadFailed": "读取提供方信息失败：",
			"prov.addCustom": "＋ 添加自定义提供方",
			"prov.catalogNote": "使用内置模型目录；只需填写密钥即可启用。",
			"prov.route": "路由 ID",
			"prov.displayName": "显示名称",
			"prov.protocol": "接口协议",
			"prov.baseURL": "Base URL",
			"prov.models": "模型",
			"prov.defaultEndpoint": "默认端点",
			"prov.defaultCatalog": "内置模型目录",
			"prov.protocolDefault": "跟随内置目录",
			"prov.liveRowHint": "由其他插件提供，仅展示。",
			"prov.notWritable": "当前部署只读，无法修改模型提供方。",
			"prov.noNamespace": "未找到 llm-pi-ai 设置命名空间，无法编辑自定义提供方。",
			"prov.other": "其他已注册提供方",
			"official.desc": "使用官方 DeepSeek API。只需填写 API Key；可选填自定义 Base URL（例如代理网关）。",
			"official.basePlaceholder": "留空使用官方端点 https://api.deepseek.com",
			"official.baseHint": "可选的 Base URL 覆盖，仅支持 http/https。",
			"official.modelsReady": "可用模型",
			"official.modelsEmpty": "模型目录尚未加载（保存有效密钥后等待宿主刷新）。",
			"official.saved": "官方 DeepSeek 配置已保存。",
			"official.keyStatus": "当前密钥",
			"editor.new": "添加自定义提供方",
			"editor.edit": "编辑提供方",
			"editor.preset": "快速模板",
			"editor.hint": "填写兼容 OpenAI / Anthropic / Gemini 协议的服务端点。",
			"editor.namePlaceholder": "例如：公司网关、本地 Ollama",
			"editor.routePlaceholder": "小写字母、数字和连字符，如 my-gateway",
			"editor.routeHint": "路由 ID 用作提供方标识与密钥引用前缀，创建后不可更改。",
			"editor.protocolHint": "协议决定请求格式，必须与端点匹配。",
			"editor.basePlaceholder": "https://example.com/v1",
			"editor.modelsTitle": "模型列表",
			"editor.modelsHint": "手写端点至少需要一个模型；思考强度不选则视为不支持深度思考。",
			"editor.customModels": "自定义模型列表（不勾选则使用内置模型目录）",
			"editor.addModel": "＋ 添加模型",
			"editor.noModels": "还没有模型，点击“添加模型”或“从端点获取模型”。",
			"editor.modelId": "模型 ID（必填）",
			"editor.modelName": "显示名称（可选）",
			"editor.contextWindow": "上下文窗口",
			"editor.maxTokens": "最大输出",
			"editor.imageInput": "支持图片输入",
			"editor.efforts": "思考强度",
			"editor.removeModel": "移除这个模型",
			"editor.discover": "从端点获取模型",
			"editor.discovering": "正在获取…",
			"editor.discoveredTitle": "端点返回的模型（点击添加）",
			"editor.discoveredNone": "端点没有返回任何模型。",
			"editor.discoveredAddAll": "全部添加",
			"editor.discoveredAdded": "已添加",
			"editor.cancel": "取消",
			"editor.save": "保存提供方",
			"editor.retryKey": "重试保存密钥",
			"editor.keyStatusExisting": "当前密钥：",
			"editor.keyWillSaveAs": "密钥将保存为 ",
			"editor.committedHint": "提供方已保存，只差写入密钥。修正后点击重试。",
			"editor.conflict": "设置已被其他窗口或后台更新，请重新加载后再编辑。",
			"editor.reload": "重新加载",
			"preset.openai": "OpenAI 兼容",
			"preset.anthropic": "Anthropic 兼容",
			"preset.ollama": "Ollama 本地",
			"preset.custom": "自定义端点",
			"key.required": "该协议需要 API Key。",
			"key.keyChars": "API Key 只能包含可见 ASCII 字符（不能有空格或换行）。",
			"key.keyEnvLine": "看起来像把环境变量赋值粘贴进来了；请只粘贴 Key 本身。",
			"key.keyQuoted": "请不要包含首尾引号。",
			"err.route": "路由 ID 必须以小写字母开头，只能包含小写字母、数字和连字符。",
			"err.routeTaken": "这个路由 ID 已存在，请换一个。",
			"err.protocol": "请选择一个受支持的协议。",
			"err.baseURL": "Base URL 必须是合法的 http:// 或 https:// 地址。",
			"err.baseURLRequired": "手写提供方必须填写 Base URL。",
			"err.modelsEmpty": "至少需要添加一个模型。",
			"err.modelId": "每个模型都需要填写模型 ID。",
			"err.modelDup": "模型 ID 不能重复。",
			"err.modelNumber": "上下文窗口和最大输出必须是正整数（或留空）。",
			"err.conflict": "设置已被其他窗口修改（冲突），请关闭后重新打开再试。",
			"err.saveFailed": "保存失败。",
			"err.keySave": "提供方已保存，但密钥写入失败",
			"err.deleteFailed": "删除失败。",
			"err.discoverFailed": "获取模型失败。",
			"notice.providerSaved": "提供方已保存。",
			"notice.providerAdded": "已添加提供方。",
			"notice.providerRemoved": "提供方已删除。",
			"cua.short": "电脑操控",
			"mode.label": "观测模式",
			"mode.screenshot": "截图",
			"mode.watch": "盯屏",
			"mode.shotHint": "按需截图。",
			"mode.watchHint": "持续采样，仅在画面变化时返回新画面。",
			"mode.watchOn": "已切换到盯屏模式",
			"mode.shotOn": "已切换到截图模式",
			"sec.modes": "观测模式",
			"sec.modesHint": "默认桌面观察方式；screenshot 与 watch 始终可用。",
			"sec.think": "思考逻辑",
			"sec.thinkHint": "选择当前模型的思考强度，切换会同步为默认并应用到当前会话。",
			"think.short": "短思考链",
			"think.long": "长思考",
			"think.max": "超长思考",
			"think.shortHint": "响应最快，适合简单操作。",
			"think.longHint": "速度与质量平衡，适合大多数任务。",
			"think.maxHint": "推理最充分，适合复杂规划与难题。",
			"think.applied": "思考逻辑已切换为",
			"think.applyFailed": "切换思考逻辑失败",
			"reason.label": "多线程推理逻辑",
			"reason.single": "单线程",
			"reason.multi": "多线程",
			"reason.super": "Super 模式",
			"reason.singleHint": "当前智能体独立完成，不调用子智能体，最省 token。",
			"reason.multiHint": "独立子任务并行交给多个子智能体，最后汇总；桌面仅主智能体操作。",
			"reason.superHint": "主智能体拆分并指导多个子智能体，交叉校验后汇总；桌面仅主智能体操作。",
			"sec.app": "电脑操控方式",
			"sec.appHint": "选择使用 Shell 工具还是纯视觉坐标操作。",
			"app.normal": "普通",
			"app.nexalite": "NexaLite",
			"app.applied": "应用层已切换为",
			"app.normalHint": "内置 skyline_computer。",
			"app.nexaliteHint": "外部库 nexa_lite 工具组：极速截图与操作。",
			"sec.island": "灵动岛与音效",
			"sec.islandHint": "灵动岛外观、透明度与提示音。",
			"island.glass": "液态玻璃外观",
			"island.glassHint": "液态玻璃着色器外观。",
			"island.transparency": "玻璃透明度",
			"island.transparencyHint": "0 不透明磨砂 · 100 完全透明。",
			"island.sound": "灵动音效",
			"island.soundHint": "唤醒时播放提示音。",
			"sec.memory": "Memory 记忆",
			"sec.memoryHint": "按显示器和应用分别记录坐标、套路与操作习惯。",
			"mem.path": "记忆文件",
			"mem.total": "操作总数",
			"mem.apps": "常用应用",
			"mem.time": "平均截图",
			"mem.clear": "清空当前记忆",
			"mem.cleared": "当前显示器的记忆已清空。",
			"mem.failed": "操作失败",
			"mem.current": "当前记忆",
			"mem.display": "显示器",
			"mem.available": "记忆可用",
			"mem.unavailable": "当前记忆不可用",
			"mem.newForDisplay": "为当前显示器另建记忆",
			"mem.new": "＋ 新建记忆",
			"mem.created": "已为当前显示器新建记忆。",
			"mem.activeBadge": "当前使用",
			"mem.otherDisplay": "属于其他显示器",
			"mem.switch": "切换",
			"mem.delete": "删除",
			"mem.switched": "已切换记忆。",
			"mem.deleted": "已删除记忆。",
			"mem.routinesCount": "任务套路",
			"mem.routines": "任务套路",
			"mem.coords": "常用坐标",
			"mem.noRoutines": "暂无任务套路。",
			"mem.appFiles": "应用记忆文件",
			"mem.clearApp": "清空此应用",
			"mem.appCleared": "已清空该应用的记忆文件。",
			"mem.displayPrefix": "显示器 ",
			"mem.desktop": "桌面",
			"sec.wake": "唤醒 Skyline",
			"sec.wakeHint": "本地语音唤醒与全局快捷键。",
			"wake.enabled": "启用唤醒",
			"wake.enabledHint": "关闭后停用唤醒与麦克风。",
			"wake.voice": "本地语音唤醒",
			"wake.voiceHint": "本地离线识别唤醒词，不联网。",
			"wake.hotkey": "全局快捷键",
			"wake.hotkeyHint": "按下即弹出灵动岛。",
			"wake.hot": "快捷键",
			"wake.voiceBadge": "语音",
			"wake.ok": "就绪",
			"wake.off": "未就绪",
			"wake.installed": "已安装识别器",
			"wake.test": "测试唤醒",
			"wake.tested": "已触发测试唤醒，灵动岛马上弹出。",
			"wake.failed": "测试失败",
			"wake.here": "我在",
			"wake.by": "由",
			"wake.srcHotkey": "快捷键唤醒",
			"wake.srcVoice": "语音唤醒",
			"wake.srcTest": "测试唤醒",
			"wake.ready": "Skyline 已就绪",
			"wake.title": "Skyline 已唤醒",
			"wake.listening": "正在听…说完会自动发送",
			"wake.sent": "已发送：",
			"wake.filled": "已填入输入框：",
			"wake.copied": "已复制到剪贴板：",
			"sec.channels": "模型渠道（自动导入）",
			"sec.channelsHint": "从 DSH 自动同步，无需重复配置。",
			"ch.ready": "可用",
			"ch.listed": "已注册",
			"ch.pending": "待配置",
			"ch.active": "已启用",
			"ch.noModels": "暂无可用模型，请先在 DSH「设置 › 模型」中完成配置",
			"ch.empty": "尚未检测到可用模型渠道。请先在 DSH「设置 › 模型」中完成配置，Skyline 会自动同步。",
			"ch.manageHint": "模型渠道与密钥由 DSH 统一管理。",
			"ch.credWarn": "部分凭据状态暂未读取，不影响渠道与模型选择。",
			"sec.custom": "体验与自动化",
			"sec.customHint": "按使用习惯微调桌面观测、灵动岛与置顶行为。",
			"pref.watchSeconds": "盯屏默认时长",
			"pref.watchSecondsHint": "watch 未指定时长时使用。",
			"pref.watchInterval": "盯屏采样间隔",
			"pref.watchIntervalHint": "采样间隔，越短越灵敏。",
			"pref.islandDuration": "灵动岛停留时长",
			"pref.islandDurationHint": "唤醒后自动隐藏前的停留时间。",
			"pref.showElapsed": "显示任务用时",
			"pref.showElapsedHint": "在胶囊中展示当前任务的计时。",
			"pref.showSessions": "显示最近会话",
			"pref.showSessionsHint": "在胶囊展开面板中列出最近会话及状态。",
			"pref.autoPin": "自动置顶电脑操控会话",
			"pref.autoPinHint": "自动固定相关会话到侧栏。",
			"mic.label": "麦克风",
			"mic.hint": "唤醒与听写共用的录音设备。",
			"mic.default": "系统默认麦克风",
			"mic.level": "输入音量",
			"mic.heard": "离线识别",
			"mic.none": "等待说话…",
			"mic.tip": "说“Hey Skyline / 你好 Skyline”测试唤醒。",
			"engine.label": "离线唤醒引擎",
			"engine.hint": "Vosk 更灵敏且离线；系统识别兜底。",
			"engine.auto": "自动（Vosk 优先）",
			"engine.vosk": "仅 Vosk 离线",
			"engine.system": "仅系统识别",
			"engine.status": "引擎状态",
			"engine.voskOn": "Vosk 离线唤醒运行中",
			"engine.voskIdle": "Vosk 已就绪",
			"engine.sysFallback": "使用系统离线识别",
			"engine.voskMissing": "未检测到 Vosk 模型或组件，已回退系统识别",
			"stt.enabled": "听写使用 DeepSeek 语音转写",
			"stt.enabledHint": "唤醒后的听写调用 DeepSeek 官方语音转写；失败时本次回退本地。",
			"stt.baseURL": "转写接口 Base URL",
			"stt.model": "转写模型（可选）",
			"stt.modelPlaceholder": "留空则不发送 model",
			"stt.status": "转写状态",
			"stt.keyOk": "已复用 DSH 中的 DEEPSEEK_API_KEY",
			"stt.keyMissing": "未检测到转写 Key，将使用本地识别",
			"stt.lastError": "最近错误",
			"stt.apiKey": "转写 API Key（可选，优先使用）",
			"stt.apiKeyPlaceholder": "留空复用 DEEPSEEK_API_KEY",
			"stt.mixHint": "默认调用 DeepSeek POST /v1/tools/asr；也可改用兼容服务。",
			"app.nexamax": "NexaMax",
			"app.nexamaxHint": "外部库 nexa_max 工具组：高清截图、observe 对比与 batch 批量动作。",
			"reason.maxAgents": "最大线程数",
			"reason.maxAgentsHint": "多线程 / Super 最大并行子智能体数（默认 8，最高 128）",
			"sec.multiModel": "多模型策略",
			"multi.beta": "Beta（试验版）",
			"multi.betaNote": "Beta 功能：尚未并入主线更新，暂时未决定是否保留，请勿过度依赖或将其作为唯一方案。",
			"multi.needChannel": "已启用多模型策略，但还没有可用渠道（需要已启用且提供方与模型完整的渠道）；当前不会生效。",
			"multi.hint": "主模型 = 上方当前启用的思考通道（或 DSH 默认模型）。添加专业渠道并填写用途备注；系统会识别备注用途，由主模型像 Super Agent 一样分工调用与交叉校验。",
			"multi.enabled": "启用多模型策略（Beta）",
			"multi.offHint": "策略未启用；渠道会保留，可随时开启。",
			"multi.main": "主模型 / 主渠道",
			"multi.mainCurrent": "上方当前通道",
			"multi.mainFallback": "DSH 当前 / 默认模型",
			"multi.mainHint": "主模型负责规划，把匹配的子任务交给专业渠道，并核验汇总结果。",
			"multi.channels": "专业渠道",
			"multi.channel": "渠道",
			"multi.add": "+ 添加渠道",
			"multi.remove": "移除渠道",
			"multi.incomplete": "请选择提供方和模型",
			"multi.effortDefault": "思考强度：默认",
			"multi.note": "用途备注（自动识别）",
			"multi.notePlaceholder": "例如：代码审查、资料调研、视觉理解、快速总结",
			"multi.recognized": "识别用途",
			"multi.none": "还没有渠道。添加一个或多个模型用于分工合作。",
			"multi.max": "最多 12 个渠道。",
			"multi.provider": "提供方",
			"multi.model": "模型",
			"multi.effort": "思考强度",
			"use.code": "编程/代码",
			"use.research": "调研/检索",
			"use.vision": "视觉/图像",
			"use.write": "写作/翻译",
			"use.reason": "数学/推理",
			"use.fast": "快速/轻量",
			"use.local": "本地/隐私",
			"use.voice": "语音/多模态",
			"mem.more": "详细信息（套路与 Markdown）",
			"stt.advanced": "听写与语音转写设置",
			"langPacks.title": "语言包",
			"langPacks.hint": "直接从 GitHub 仓库拉取语言包，下载时执行格式清理与 SHA-256 完整性校验，安装后立即出现在 DSH 语言设置中。",
			"langPacks.integrity": "可选语言包均通过目录 SHA-256 校验；校验失败或格式异常不会写入本地。",
			"langPacks.refresh": "刷新列表",
			"langPacks.loading": "正在从 GitHub 读取语言包列表…",
			"langPacks.installed": "已安装",
			"langPacks.builtin": "内置",
			"langPacks.download": "下载",
			"langPacks.redownload": "重新下载",
			"langPacks.downloading": "下载中…",
			"langPacks.downloaded": "语言包已下载并启用。",
			"langPacks.downloadFailed": "语言包下载失败：",
			"langPacks.offline": "无法连接 GitHub，显示本地可用语言包。",
			"langPacks.empty": "暂无可用语言包。",
			"footer.credit": "本项目由 SinoFlare 与 NexaCloud 联合开发 · Sky 项目组",
			"footer.github": "前往项目 GitHub",
			"footer.checkUpdate": "检查更新",
			"footer.checking": "正在检查更新…",
			"footer.upToDate": "已是最新版本",
			"footer.updateFound": "发现新版本：",
			"footer.updateFailed": "检查更新失败：",
			"footer.buildDate": "构建日期",
			"footer.version": "版本信息",
			"footer.securityKernel": "安全内核",
			"footer.updated": "更新于",
			"footer.support": "问题联系：support@sinoflare.com",
			"language.switcher": "Skyline language / 界面语言",
			"computer.shell": "使用 Shell",
			"computer.visual": "纯视觉坐标",
			"computer.shellHint": "可配合 DSH 命令工具，也可操控桌面。",
			"computer.visualHint": "只使用截图、鼠标和键盘坐标；不调用命令行。",
			"mem.openFolder": "打开记忆文件夹",
			"mem.chooseFolder": "更换文件夹",
			"mem.defaultFolder": "恢复默认位置",
			"mem.folderPrompt": "输入记忆文件夹的完整路径",
			"mem.folderChanged": "记忆目录已切换；新目录不会自动搬移旧文件。"
		};
		const en = {
			"nav": "Skyline",
			"title": "Skyline",
			"intro": "Desktop control, liquid-glass island and multi-agent settings — changes apply instantly.",
			"loading": "Loading settings…",
			"retry": "Retry",
			"refresh": "Refresh",
			"readOnly": "This deployment is read-only.",
			"saveFailed": "Could not save; the previous value was kept.",
			"sec.lanes": "Thinking lanes",
			"sec.lanesHint": "Pick a model and reasoning effort for Fast and Deep straight from the models available in DSH, or fill in DSH's current default model with one click. Switching applies instantly and updates the current session.",
			"lane.useDshDefault": "Use current DSH model",
			"lane.noDshModels": "No models available in DSH yet — configure them in DSH model settings; this list syncs automatically.",
			"sec.capsule": "Floating capsule",
			"sec.capsuleHint": "The capsule shows live task status, elapsed time and model. Drag it anywhere; it snaps to the corners or top center.",
			"sec.providers": "Model providers",
			"sec.providersHint": "Configure the built-in official DeepSeek route and custom OpenAI / Anthropic / Gemini compatible endpoints here. Keys are stored in the local credential store and only shown masked.",
			"sec.computer": "Desktop control",
			"sec.computerDesc": "Shell and visual-only modes use different desktop tools.",
			"sec.computerHow": "",
			"sec.computerTip": "Windows desktop session only.",
			"lane.fast": "Fast",
			"lane.deep": "Deep",
			"lane.fastTag": "Short chain · low latency",
			"lane.deepTag": "Long chain · high quality",
			"lane.fastDesc": "Latency first: quick answers, rewrites and simple tool calls.",
			"lane.deepDesc": "Quality first: complex reasoning, planning and hard problems.",
			"lane.pickProvider": "Choose provider…",
			"lane.pickModel": "Choose model…",
			"lane.effortDefault": "Reasoning: default",
			"lane.unset": "Not set",
			"lane.provider": "Provider",
			"lane.model": "Model",
			"lane.effort": "Reasoning effort",
			"lane.current": "Active",
			"lane.activate": "Set default & apply",
			"lane.activating": "Switching…",
			"lane.needModel": "Pick a provider and model for this lane first.",
			"lane.switched": "Switched to",
			"lane.defaultOnly": "Default model for new sessions updated.",
			"lane.sessionFail": "Could not update the current session's model",
			"lane.activateFailed": "Switch failed",
			"lane.laneUnset": "No model selected for this lane yet. Configure it in Settings › Skyline.",
			"capsule.label": "Skyline status capsule",
			"capsule.expand": "Expand Skyline capsule",
			"capsule.collapse": "Collapse Skyline capsule",
			"capsule.settings": "Open settings",
			"capsule.settingsFail": "Couldn't open Settings; use the sidebar: Settings › Skyline.",
			"capsule.dragHint": "Drag to re-dock; click to expand or collapse details",
			"capsule.hint": "The capsule shows status and model names only, never message content.",
			"capsule.computer": "Computer-control session",
			"cua.title": "Computer Control",
			"cua.open": "Open the computer-control session",
			"cua.hint": "The Computer Control session and sessions using desktop tools are pinned automatically.",
			"cua.opened": "Opened the dedicated session.",
			"cua.openedNew": "Created and pinned the dedicated session.",
			"cua.failed": "Could not open the computer-control session",
			"capsule.connecting": "Connecting…",
			"capsule.offline": "Host offline",
			"capsule.noSessions": "No sessions yet",
			"state.idle": "Idle",
			"state.thinking": "Thinking",
			"state.streaming": "Writing",
			"state.tools": "Running tool",
			"state.waiting": "Waiting for you",
			"state.compacting": "Compacting",
			"state.retrying": "Retrying",
			"state.completed": "Done",
			"state.error": "Error",
			"state.paused": "Paused",
			"pref.enabled": "Show floating capsule",
			"pref.enabledHint": "Turn off to hide the capsule; this settings page stays available.",
			"pref.compactIdle": "Collapse to a mini capsule when idle",
			"pref.compactIdleHint": "It expands automatically while a task runs, just finished, or when hovered.",
			"pref.reduceMotion": "Reduce motion",
			"pref.reduceMotionHint": "Turn off pulses, flowing highlights and transitions.",
			"pref.position": "Docking position",
			"pref.positionHint": "You can also drag the capsule directly; it snaps on release.",
			"pos.top-center": "Top center",
			"pos.top-left": "Top left",
			"pos.top-right": "Top right",
			"pos.bottom-center": "Bottom center",
			"prov.official": "DeepSeek official",
			"prov.officialBadge": "Official",
			"prov.active": "Active",
			"prov.inactive": "Inactive",
			"prov.configured": "Configured",
			"prov.notConfigured": "Not configured",
			"prov.keyStored": "Key stored",
			"prov.keyMissing": "No key",
			"prov.keyLabel": "API key",
			"prov.keyStoredDetail": "Stored",
			"prov.keyMissingDetail": "Not set",
			"prov.keyPlaceholderNew": "Paste API key (stored locally only)",
			"prov.keyPlaceholderKeep": "Leave blank to keep current",
			"prov.keyHintNew": "The key goes to the local credential store and is only shown masked.",
			"prov.save": "Save",
			"prov.saving": "Saving…",
			"prov.edit": "Edit",
			"prov.configureKey": "Set up key",
			"prov.delete": "Remove",
			"prov.confirmDelete": "Confirm remove",
			"prov.cancel": "Cancel",
			"prov.deleting": "Removing…",
			"prov.deleteConfirm": "Remove this provider",
			"prov.nothingChanged": "Nothing to save.",
			"err.loadFailed": "Could not load provider information: ",
			"prov.addCustom": "+ Add custom provider",
			"prov.catalogNote": "Uses the built-in model catalog; just add a key to enable it.",
			"prov.route": "Route id",
			"prov.displayName": "Display name",
			"prov.protocol": "Protocol",
			"prov.baseURL": "Base URL",
			"prov.models": "Models",
			"prov.defaultEndpoint": "Default endpoint",
			"prov.defaultCatalog": "Built-in model catalog",
			"prov.protocolDefault": "Follow built-in catalog",
			"prov.liveRowHint": "Provided by another plugin; read-only.",
			"prov.notWritable": "This deployment is read-only; providers cannot be changed.",
			"prov.noNamespace": "The llm-pi-ai settings namespace is missing; custom providers cannot be edited.",
			"prov.other": "Other registered providers",
			"official.desc": "Use the official DeepSeek API. Only an API key is required; an optional Base URL can point at a proxy gateway.",
			"official.basePlaceholder": "Leave blank for the official endpoint https://api.deepseek.com",
			"official.baseHint": "Optional Base URL override; http/https only.",
			"official.modelsReady": "Available models",
			"official.modelsEmpty": "The model catalog has not loaded yet (save a valid key, then wait for the host to refresh).",
			"official.saved": "Official DeepSeek settings saved.",
			"official.keyStatus": "Current key",
			"editor.new": "Add a custom provider",
			"editor.edit": "Edit provider",
			"editor.preset": "Templates",
			"editor.hint": "Point at an endpoint that speaks the OpenAI, Anthropic or Gemini protocol.",
			"editor.namePlaceholder": "e.g. company gateway, local Ollama",
			"editor.routePlaceholder": "lowercase letters, digits and hyphens, e.g. my-gateway",
			"editor.routeHint": "The route id identifies the provider in model pickers and prefixes its key reference; it cannot change after creation.",
			"editor.protocolHint": "The protocol selects the request format and must match the endpoint.",
			"editor.basePlaceholder": "https://example.com/v1",
			"editor.modelsTitle": "Models",
			"editor.modelsHint": "A hand-declared endpoint needs at least one model; leave reasoning levels unselected if the model does not think.",
			"editor.customModels": "Custom model list (unchecked uses the built-in catalog)",
			"editor.addModel": "+ Add model",
			"editor.noModels": "No models yet. Click “Add model” or “Discover from endpoint”.",
			"editor.modelId": "Model id (required)",
			"editor.modelName": "Display name (optional)",
			"editor.contextWindow": "Context window",
			"editor.maxTokens": "Max output",
			"editor.imageInput": "Accepts images",
			"editor.efforts": "Reasoning levels",
			"editor.removeModel": "Remove this model",
			"editor.discover": "Discover from endpoint",
			"editor.discovering": "Discovering…",
			"editor.discoveredTitle": "Models reported by the endpoint (click to add)",
			"editor.discoveredNone": "The endpoint reported no models.",
			"editor.discoveredAddAll": "Add all",
			"editor.discoveredAdded": "Added",
			"editor.cancel": "Cancel",
			"editor.save": "Save provider",
			"editor.retryKey": "Retry key save",
			"editor.keyStatusExisting": "Current key: ",
			"editor.keyWillSaveAs": "The key will be stored as ",
			"editor.committedHint": "The provider is saved; only the key write failed. Fix it and retry.",
			"editor.conflict": "Settings were changed elsewhere. Reload before editing again.",
			"editor.reload": "Reload",
			"preset.openai": "OpenAI compatible",
			"preset.anthropic": "Anthropic compatible",
			"preset.ollama": "Local Ollama",
			"preset.custom": "Custom endpoint",
			"key.required": "This protocol requires an API key.",
			"key.keyChars": "The API key may contain visible ASCII characters only (no spaces or newlines).",
			"key.keyEnvLine": "This looks like an environment-variable assignment; paste only the key itself.",
			"key.keyQuoted": "Do not wrap the key in quotes.",
			"err.route": "A route id starts with a lowercase letter and contains only lowercase letters, digits and hyphens.",
			"err.routeTaken": "That route id already exists; pick another.",
			"err.protocol": "Choose a supported protocol.",
			"err.baseURL": "Base URL must be a valid http:// or https:// address.",
			"err.baseURLRequired": "A hand-declared provider needs a Base URL.",
			"err.modelsEmpty": "Add at least one model.",
			"err.modelId": "Every model needs an id.",
			"err.modelDup": "Model ids must be unique.",
			"err.modelNumber": "Context window and max output must be positive integers (or blank).",
			"err.conflict": "Settings were changed elsewhere (conflict). Close and reopen the editor.",
			"err.saveFailed": "Saving failed.",
			"err.keySave": "The provider was saved but writing the key failed",
			"err.deleteFailed": "Removing failed.",
			"err.discoverFailed": "Model discovery failed.",
			"notice.providerSaved": "Provider saved.",
			"notice.providerAdded": "Provider added.",
			"notice.providerRemoved": "Provider removed.",
			"cua.short": "Computer control",
			"mode.label": "Capture mode",
			"mode.screenshot": "Screenshot",
			"mode.watch": "Watch",
			"mode.shotHint": "Capture on demand.",
			"mode.watchHint": "Sample continuously and return the latest changed frame.",
			"mode.watchOn": "Switched to watch mode",
			"mode.shotOn": "Switched to screenshot mode",
			"sec.modes": "Capture mode",
			"sec.modesHint": "Default desktop observation; screenshot and watch are always available.",
			"sec.think": "Thinking chain",
			"sec.thinkHint": "Reasoning effort for the current model; switching applies to the default and current session.",
			"think.short": "Short chain",
			"think.long": "Long thinking",
			"think.max": "Extra-long thinking",
			"think.shortHint": "Fastest responses for simple actions.",
			"think.longHint": "Balanced speed and quality for most tasks.",
			"think.maxHint": "Deepest reasoning for complex planning and hard problems.",
			"think.applied": "Thinking level applied:",
			"think.applyFailed": "Could not apply thinking level",
			"reason.label": "Multi-thread reasoning",
			"reason.single": "Single-thread",
			"reason.multi": "Multi-thread",
			"reason.super": "Super mode",
			"reason.singleHint": "One agent does everything; no subagents, lowest token cost.",
			"reason.multiHint": "Parallel subagents handle independent subtasks, then merge results; only the lead uses the desktop.",
			"reason.superHint": "Lead agent splits work, directs multiple subagents, verifies and synthesizes; only the lead uses the desktop.",
			"sec.app": "Computer control mode",
			"sec.appHint": "Choose Shell tools or visual-only coordinate control.",
			"app.normal": "Normal",
			"app.nexalite": "NexaLite",
			"app.applied": "Application layer set to",
			"app.normalHint": "Built-in skyline_computer.",
			"app.nexaliteHint": "External library nexa_lite tool group: fast screenshots and actions.",
			"sec.island": "Dynamic island & sound",
			"sec.islandHint": "Island look, transparency and sound.",
			"island.glass": "Liquid glass appearance",
			"island.glassHint": "Liquid-glass shader look.",
			"island.transparency": "Glass transparency",
			"island.transparencyHint": "0 frosted · 100 fully clear.",
			"island.sound": "Island sound",
			"island.soundHint": "Play a chime on wake.",
			"sec.memory": "Memory",
			"sec.memoryHint": "Per-monitor, per-app coordinates, routines and habits.",
			"mem.path": "Memory file",
			"mem.total": "Actions",
			"mem.apps": "Top apps",
			"mem.time": "Avg screenshot",
			"mem.clear": "Clear current memory",
			"mem.cleared": "Current monitor memory cleared.",
			"mem.failed": "Operation failed",
			"mem.current": "Current memory",
			"mem.display": "Display",
			"mem.available": "Memory available",
			"mem.unavailable": "Memory unavailable",
			"mem.newForDisplay": "Create memory for this display",
			"mem.new": "＋ New memory",
			"mem.created": "Created memory for the current display.",
			"mem.activeBadge": "Active",
			"mem.otherDisplay": "Other display",
			"mem.switch": "Switch",
			"mem.delete": "Delete",
			"mem.switched": "Switched memory.",
			"mem.deleted": "Deleted memory.",
			"mem.routinesCount": "Routines",
			"mem.routines": "Task routines",
			"mem.coords": "Frequent coordinates",
			"mem.noRoutines": "No routines yet.",
			"mem.appFiles": "App memory files",
			"mem.clearApp": "Clear this app",
			"mem.appCleared": "Cleared this app's memory files.",
			"mem.displayPrefix": "Display ",
			"mem.desktop": "Desktop",
			"sec.wake": "Wake Skyline",
			"sec.wakeHint": "Local voice wake and global hotkey.",
			"wake.enabled": "Enable wake",
			"wake.enabledHint": "Disables hotkey and microphone wake.",
			"wake.voice": "Local voice wake",
			"wake.voiceHint": "Offline wake-word detection, no network.",
			"wake.hotkey": "Global hotkey",
			"wake.hotkeyHint": "Press anytime to open the island.",
			"wake.hot": "Hotkey",
			"wake.voiceBadge": "Voice",
			"wake.ok": "Ready",
			"wake.off": "Not ready",
			"wake.installed": "Recognizers",
			"wake.test": "Test wake",
			"wake.tested": "Test wake sent — the island should pop up now.",
			"wake.failed": "Test failed",
			"wake.here": "I'm here",
			"wake.by": "via ",
			"wake.srcHotkey": "hotkey",
			"wake.srcVoice": "voice",
			"wake.srcTest": "test",
			"wake.ready": "Skyline ready",
			"wake.title": "Skyline awake",
			"wake.listening": "Listening… speak now",
			"wake.sent": "Sent: ",
			"wake.filled": "Added to input: ",
			"wake.copied": "Copied: ",
			"sec.channels": "Model channels (imported)",
			"sec.channelsHint": "Synced from DSH automatically.",
			"ch.ready": "Ready",
			"ch.listed": "Registered",
			"ch.pending": "Needs setup",
			"ch.active": "Enabled",
			"ch.noModels": "No models yet — finish setup in DSH Settings › Models",
			"ch.empty": "No usable model channels found. Configure one in DSH Settings › Models; Skyline syncs automatically.",
			"ch.manageHint": "Providers and keys are managed by DSH.",
			"ch.credWarn": "Some credential states could not be read; channel selection is unaffected.",
			"sec.custom": "Experience & automation",
			"sec.customHint": "Fine-tune desktop observation, the island and pinning to your taste.",
			"pref.watchSeconds": "Default watch duration",
			"pref.watchSecondsHint": "Used when watch omits seconds.",
			"pref.watchInterval": "Watch sampling interval",
			"pref.watchIntervalHint": "Sampling interval; shorter is more responsive.",
			"pref.islandDuration": "Island stay duration",
			"pref.islandDurationHint": "How long the island stays before hiding.",
			"pref.showElapsed": "Show task timer",
			"pref.showElapsedHint": "Show elapsed time in the capsule.",
			"pref.showSessions": "Show recent sessions",
			"pref.showSessionsHint": "List recent sessions and their states in the capsule panel.",
			"pref.autoPin": "Auto-pin computer-control sessions",
			"pref.autoPinHint": "Pin related sessions automatically.",
			"mic.label": "Microphone",
			"mic.hint": "Capture device shared by wake and dictation.",
			"mic.default": "System default microphone",
			"mic.level": "Input level",
			"mic.heard": "Offline transcript",
			"mic.none": "Waiting for speech…",
			"mic.tip": "Say “Hey Skyline” to test wake.",
			"engine.label": "Offline wake engine",
			"engine.hint": "Vosk is more sensitive and offline; System.Speech is the fallback.",
			"engine.auto": "Auto (Vosk first)",
			"engine.vosk": "Vosk only",
			"engine.system": "System only",
			"engine.status": "Engine status",
			"engine.voskOn": "Vosk offline wake running",
			"engine.voskIdle": "Vosk ready",
			"engine.sysFallback": "Using Windows offline recognition",
			"engine.voskMissing": "Vosk model or library missing; fell back to Windows recognition",
			"stt.enabled": "Use DeepSeek transcription for dictation",
			"stt.enabledHint": "Dictation after wake uses DeepSeek speech-to-text; falls back locally for that utterance on failure.",
			"stt.baseURL": "Transcription Base URL",
			"stt.model": "Transcription model (optional)",
			"stt.modelPlaceholder": "Blank omits model",
			"stt.status": "Transcription status",
			"stt.keyOk": "Using DEEPSEEK_API_KEY from DSH",
			"stt.keyMissing": "No transcription key found; local recognition will be used",
			"stt.lastError": "Last error",
			"stt.apiKey": "Transcription API key (optional, takes priority)",
			"stt.apiKeyPlaceholder": "Blank = reuse DEEPSEEK_API_KEY",
			"stt.mixHint": "Defaults to DeepSeek POST /v1/tools/asr; compatible services can be configured.",
			"app.nexamax": "NexaMax",
			"app.nexamaxHint": "External library nexa_max tool group: high-res screenshots, observe diff and batch actions.",
			"reason.maxAgents": "Max threads",
			"reason.maxAgentsHint": "Maximum concurrent subagents in Multi-thread / Super mode (default 8, max 128)",
			"sec.multiModel": "Multi-model strategy",
			"multi.beta": "Beta (experimental)",
			"multi.betaNote": "Beta feature: not merged into mainline updates; retention is undecided — do not rely on it heavily or as your only approach.",
			"multi.needChannel": "Multi-model strategy is enabled but has no eligible channel (an enabled channel needs both provider and model); it will have no effect.",
			"multi.hint": "Main model = the active thinking lane above (or DSH default model). Add specialist channels with a purpose note; Skyline recognises the note and lets the main model delegate, verify and cross-check like a Super Agent.",
			"multi.enabled": "Enable multi-model strategy (Beta)",
			"multi.offHint": "Strategy is off; channels are kept and can be enabled at any time.",
			"multi.main": "Main model / primary channel",
			"multi.mainCurrent": "Active lane above",
			"multi.mainFallback": "DSH current / default model",
			"multi.mainHint": "The main model plans, delegates matching subtasks to specialist channels, verifies and merges the results.",
			"multi.channels": "Specialist channels",
			"multi.channel": "Channel",
			"multi.add": "+ Add channel",
			"multi.remove": "Remove channel",
			"multi.incomplete": "Choose provider and model",
			"multi.effortDefault": "Reasoning: default",
			"multi.note": "Purpose note (recognised)",
			"multi.notePlaceholder": "e.g. code review, research, vision, fast summaries",
			"multi.recognized": "Recognised uses",
			"multi.none": "No channels yet. Add one or more models to delegate specialised work.",
			"multi.max": "Up to 12 channels.",
			"multi.provider": "Provider",
			"multi.model": "Model",
			"multi.effort": "Reasoning effort",
			"use.code": "Coding",
			"use.research": "Research",
			"use.vision": "Vision",
			"use.write": "Writing",
			"use.reason": "Reasoning",
			"use.fast": "Fast / Lite",
			"use.local": "Local / Private",
			"use.voice": "Voice / Multimodal",
			"mem.more": "Details (routines & Markdown)",
			"stt.advanced": "Dictation & transcription settings",
			"langPacks.title": "Language packs",
			"langPacks.hint": "Language packs are fetched directly from the GitHub repository with format sanitization and SHA-256 integrity checks, and appear in DSH language settings immediately after download.",
			"langPacks.integrity": "Optional packs are verified against the catalogue SHA-256 digests; failed or malformed packs are never written locally.",
			"langPacks.refresh": "Refresh list",
			"langPacks.loading": "Loading language packs from GitHub…",
			"langPacks.installed": "Installed",
			"langPacks.builtin": "Built-in",
			"langPacks.download": "Download",
			"langPacks.redownload": "Re-download",
			"langPacks.downloading": "Downloading…",
			"langPacks.downloaded": "Language pack downloaded and registered.",
			"langPacks.downloadFailed": "Language pack download failed: ",
			"langPacks.offline": "Could not reach GitHub; showing locally available packs.",
			"langPacks.empty": "No language packs available.",
			"footer.credit": "Jointly developed by SinoFlare and NexaCloud · Sky Project Team",
			"footer.github": "Project on GitHub",
			"footer.checkUpdate": "Check for updates",
			"footer.checking": "Checking for updates…",
			"footer.upToDate": "You are up to date",
			"footer.updateFound": "New version available: ",
			"footer.updateFailed": "Update check failed: ",
			"footer.buildDate": "Build date",
			"footer.version": "Version",
			"footer.securityKernel": "Security Kernel",
			"footer.updated": "Updated",
			"footer.support": "Support: support@sinoflare.com",
			"language.switcher": "Skyline language",
			"computer.shell": "Shell workflow",
			"computer.visual": "Visual-only control",
			"computer.shellHint": "Use DSH command tools when available, and control the desktop when needed.",
			"computer.visualHint": "Use screenshots and mouse/keyboard coordinates only; do not use a command line.",
			"mem.openFolder": "Open memory folder",
			"mem.chooseFolder": "Change folder",
			"mem.defaultFolder": "Use default folder",
			"mem.folderPrompt": "Enter the full path to the memory folder",
			"mem.folderChanged": "Memory folder changed. Existing files were not moved."
		};
		/* @skyline-locales:end */

		const ENTRY = "dsh-skyline";
		const NS = "settings.dshSkyline";
		const PI_AI_NS = "llm-pi-ai";
		const APP_VERSION = "1.2.0.0";
		const BUILD_DATE = "2027-01-01";
		const SECURITY_KERNEL_VERSION = "1.1.1";
		const SECURITY_KERNEL_UPDATED = "2027-01-01";
		const REPO_URL = "https://github.com/xiaobocm/skyline";
		const DEFAULTS = { enabled: true, reduceMotion: false, compactIdle: true, position: "top-center", activeLane: "fast", fastProvider: "", fastModel: "", fastEffort: "", deepProvider: "", deepModel: "", deepEffort: "", computerSessionId: "", computerMode: "shell", memoryDir: "", captureMode: "screenshot", memoryEnabled: true, liquidGlass: true, glassTransparency: 60, islandSound: true, thinkingLevel: "short", reasoningMode: "single", maxAgents: 8, multiModelEnabled: false, multiModelChannels: "[]", appMode: "nexamax", wakeEnabled: true, voiceWake: true, hotkey: "Ctrl+Alt+Space", watchSeconds: 3, watchIntervalMs: 60, islandDurationMs: 5600, capsuleShowElapsed: true, capsuleShowSessions: true, autoPinComputerSessions: true, sttEnabled: true, sttBaseURL: "https://api.deepseek.com/v1", sttModel: "", sttApiKey: "", sttLanguage: "zh", wakeEngine: "auto", micDevice: "" };
		const HOTKEYS = ["Ctrl+Alt+Space", "Ctrl+Alt+K", "Ctrl+Shift+Space", "Alt+Space", "Ctrl+Alt+W", "F9"];
		const POSITIONS = ["top-center", "top-left", "top-right", "bottom-center"];
		const ACTIVE_STATES = ["thinking", "streaming", "tools", "waiting", "compacting", "retrying"];
		const PROTOCOLS = ["openai-completions", "openai-responses", "anthropic-messages", "google-generative-ai"];
		const PROTOCOL_LABEL = { "openai-completions": "OpenAI Chat Completions", "openai-responses": "OpenAI Responses", "anthropic-messages": "Anthropic Messages", "google-generative-ai": "Google Generative AI" };
		const ALL_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];
		const GOOGLE_LEVELS = ["minimal", "low", "medium", "high", "xhigh"];
		const ROUTE_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
		const PRESETS = [
			{ id: "openai", nameKey: "preset.openai", route: "openai-compat", displayName: "OpenAI Compatible", protocol: "openai-completions", baseURL: "https://api.openai.com/v1", models: [{ id: "gpt-4o-mini", name: "GPT-4o mini" }], needsKey: true },
			{ id: "anthropic", nameKey: "preset.anthropic", route: "anthropic-compat", displayName: "Anthropic Compatible", protocol: "anthropic-messages", baseURL: "https://api.anthropic.com", models: [{ id: "claude-sonnet-4-5", name: "" }], needsKey: true },
			{ id: "ollama", nameKey: "preset.ollama", route: "ollama", displayName: "Ollama Local", protocol: "openai-completions", baseURL: "http://localhost:11434/v1", models: [{ id: "qwen3:8b", name: "" }], needsKey: false },
			{ id: "custom", nameKey: "preset.custom", route: "", displayName: "", protocol: "openai-completions", baseURL: "", models: [], needsKey: false },
		];

		const cx = (...parts) => parts.filter(Boolean).join(" ");
		const readPath = (obj, path) => { let cur = obj; for (const key of path || []) { if (cur === null || typeof cur !== "object") return undefined; cur = cur[key]; } return cur; };
		const hasPath = (obj, path) => {
			if (!Array.isArray(path) || path.length === 0) return obj !== undefined && obj !== null;
			const parent = readPath(obj, path.slice(0, -1));
			return parent !== null && typeof parent === "object" && Object.prototype.hasOwnProperty.call(parent, path[path.length - 1]);
		};
		const deriveKeyRef = (provider) => provider.toUpperCase().replace(/[^A-Z0-9]+/g, "_") + "_API_KEY";
		const isHttpUrl = (value) => { try { const p = new URL(value).protocol; return p === "http:" || p === "https:"; } catch { return false; } };
		const protocolNeedsKey = (protocol) => protocol === "google-generative-ai";
		const levelsFor = (protocol) => protocol === "google-generative-ai" ? GOOGLE_LEVELS : ALL_LEVELS;
		const apiKeyFailure = (value) => {
			if (typeof value !== "string" || value.length === 0) return null;
			if (/^[A-Z][A-Z0-9_]*=[^=]/.test(value)) return "keyEnvLine";
			if (/^['"].*['"]$/.test(value)) return "keyQuoted";
			if (!/^[\x21-\x7E]+$/.test(value)) return "keyChars";
			return null;
		};
		const fmtElapsed = (ms) => {
			const s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60), r = s % 60;
			return m >= 60 ? Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0") + ":" + String(r).padStart(2, "0") : m + ":" + String(r).padStart(2, "0");
		};
		const stateText = (t, state, tool) => {
			if (state === "tools" && tool) return t("state.tools") + " · " + tool;
			const key = "state." + state, label = t(key);
			return label && label !== key ? label : t("state.idle");
		};
		const uid = () => Math.random().toString(36).slice(2, 9);
		const MULTI_MODEL_MAX = 12;
		const MULTI_MODEL_NOTE_MAX = 120;
		const USE_RULES = [
			["use.code", /(代码|编程|开发|程序|调试|架构|重构|审查|测试|bug|debug|code|coding|program|dev|python|javascript|typescript|java|c\+\+|rust|golang|sql|前端|后端|脚本|api)/i],
			["use.research", /(调研|检索|搜索|研究|资料|文献|查证|事实|research|search|web|investigat|browse|lookup)/i],
			["use.vision", /(视觉|图像|图片|截图|识图|看图|界面|设计|ocr|vision|image|screenshot|picture|ui|ux|diagram)/i],
			["use.write", /(写作|文案|总结|摘要|翻译|润色|文章|文档|报告|write|writing|copy|summar|translat|polish|document|draft)/i],
			["use.reason", /(数学|计算|推理|逻辑|复杂|规划|证明|算法|math|reason|logic|plan|complex|proof|algorithm)/i],
			["use.fast", /(快速|轻量|简单|低成本|分类|抽取|fast|light|quick|cheap|lite|mini|flash|classify|extract)/i],
			["use.local", /(本地|离线|隐私|私有|内网|local|offline|privacy|private|ollama|lmstudio|vllm)/i],
			["use.voice", /(语音|音频|听写|多模态|audio|voice|speech|multimodal|omni)/i],
		];
		const parseMultiChannels = (raw) => {
			let list = raw;
			if (typeof raw === "string") {
				if (!raw.trim()) return [];
				try { list = JSON.parse(raw); } catch { return []; }
			}
			if (!Array.isArray(list)) return [];
			return list.slice(0, MULTI_MODEL_MAX).filter((item) => item && typeof item === "object" && !Array.isArray(item)).map((item, index) => ({
				id: typeof item.id === "string" && item.id ? item.id : "ch-" + index,
				provider: typeof item.provider === "string" ? item.provider.slice(0, 128) : "",
				model: typeof item.model === "string" ? item.model.slice(0, 256) : "",
				effort: typeof item.effort === "string" ? item.effort.slice(0, 64) : "",
				note: typeof item.note === "string" ? item.note.slice(0, MULTI_MODEL_NOTE_MAX) : "",
				enabled: item.enabled !== false,
			}));
		};
		const multiChannelsJson = (list) => JSON.stringify((Array.isArray(list) ? list : []).slice(0, MULTI_MODEL_MAX).map((c) => ({
			id: c.id, provider: c.provider || "", model: c.model || "", effort: c.effort || "",
			note: String(c.note || "").trim().slice(0, MULTI_MODEL_NOTE_MAX), enabled: c.enabled !== false,
		})));
		const recognizeUses = (note, t) => {
			const text = String(note || "");
			if (!text.trim()) return [];
			return USE_RULES.filter(([, re]) => re.test(text)).map(([key]) => t(key));
		};

		function makeApi(ctx) {
			const remote = () => { try { return (ctx.get && ctx.get("remote")) || ctx.remote; } catch { return undefined; } };
			const need = (name) => { const r = remote(); const ns = r && r[name]; if (!ns) throw new Error("远程服务不可用：" + name); return ns; };
			const autoPinned = new Set();
			const getJson = async (url, body) => {
				const res = await fetch(url, { credentials: "same-origin", cache: "no-store", headers: body ? { "content-type": "application/json", accept: "application/json" } : { accept: "application/json" }, ...(body ? { method: "POST", body: JSON.stringify(body) } : {}) });
				const data = await res.json().catch(() => null);
				if (!res.ok || !data || data.ok === false) throw new Error((data && data.error) || ("HTTP " + res.status));
				return data;
			};
			return {
				/** Append dictated text to the current session's composer draft (never auto-sends). */
				appendDraft(text) {
					try {
						const sc = (ctx.get && ctx.get("sessions")) || ctx.sessions;
						const ui = (ctx.get && ctx.get("uiSession")) || ctx.uiSession;
						const conv = (ctx.get && ctx.get("conversation")) || ctx.conversation;
						const sid = this.preferredSession();
						const binding = sid && sc && typeof sc.binding === "function" ? sc.binding(sid) : undefined;
						const input = conv && conv.input;
						if (!binding || !input || typeof input.requestDraftInitialization !== "function") return false;
						return input.requestDraftInitialization(binding, { prompt: String(text), whenDraftExists: "append" }) !== "blocked";
					} catch { return false; }
				},
				/** Put the dictated text into the current session's composer and submit it. */
				sendVoice(text) {
					try {
						const sc = (ctx.get && ctx.get("sessions")) || ctx.sessions;
						const conv = (ctx.get && ctx.get("conversation")) || ctx.conversation;
						const sid = this.preferredSession();
						if (!sid || !sc || !conv || !conv.input) return "failed";
						const value = String(text);
						const resolver = conv.input;
						// The session-scoped input facade (conversation.input.for(actx)) owns setDraft + submit.
						let facade = null;
						try {
							const actx = typeof sc.scope === "function" ? sc.scope(sid) : undefined;
							if (actx && typeof resolver.for === "function") facade = resolver.for(actx) || null;
						} catch {}
						if (facade && typeof facade.setDraft === "function" && typeof facade.submit === "function") {
							facade.setDraft(value);
							window.setTimeout(() => { try { facade.submit("queue", "enter"); } catch {} }, 160);
							return "sent";
						}
						// Fallback: fill the draft through the resolver; submit later if a facade becomes available.
						const binding = typeof sc.binding === "function" ? sc.binding(sid) : undefined;
						if (!binding || typeof resolver.requestDraftInitialization !== "function") return "failed";
						const res = resolver.requestDraftInitialization(binding, { prompt: value, whenDraftExists: "replace" });
						if (res === "blocked") return "failed";
						window.setTimeout(() => {
							try {
								const actx2 = typeof sc.scope === "function" ? sc.scope(sid) : undefined;
								const f2 = actx2 && typeof resolver.for === "function" ? resolver.for(actx2) : null;
								if (f2 && typeof f2.submit === "function") f2.submit("queue", "enter");
							} catch {}
						}, 260);
						return "sent";
					} catch { return "failed"; }
				},
				getMemory: () => getJson("/skyline/api/memory"),
				memoryOp: (op, extra) => getJson("/skyline/api/memory", { op, ...(typeof extra === "string" ? { note: extra } : (extra && typeof extra === "object" ? extra : {})) }),
				memoryDirectory: (op, path) => getJson("/skyline/api/memory/directory", { op, ...(path ? { path } : {}) }),
				getWake: () => getJson("/skyline/api/wake"),
				listMics: () => getJson("/skyline/api/mics"),
				testWake: () => getJson("/skyline/api/wake", { op: "test" }),
				getLanguagePacks: () => getJson("/skyline/api/language-packs"),
				installLanguagePack: (id) => getJson("/skyline/api/language-packs/install", { id }),
				checkUpdate: () => getJson("/skyline/api/update-check"),
				/** Pin a computer-control session once; the user may still unpin it later. */
				autoPin(sessionId) {
					if (typeof sessionId !== "string" || !sessionId || autoPinned.has(sessionId)) return;
					autoPinned.add(sessionId);
					try {
						Promise.resolve(need("workspace").pinSession({ sessionId })).then((res) => {
							if (res && res.ok === false) autoPinned.delete(sessionId);
						}, () => { autoPinned.delete(sessionId); });
					} catch { autoPinned.delete(sessionId); }
				},
				/** Find or create the dedicated computer-control session, pin it and open it. */
				async openComputer(preferredId, title, altTitle) {
					const sc = (ctx.get && ctx.get("sessions")) || ctx.sessions;
					const ui = (ctx.get && ctx.get("uiWorkspace")) || ctx.uiWorkspace;
					const r = remote();
					if (!sc || typeof sc.create !== "function" || !ui || typeof ui.openSession !== "function") throw new Error("会话服务不可用");
					const snap = sc.list && typeof sc.list.getSnapshot === "function" ? sc.list.getSnapshot() : null;
					const byId = (snap && snap.byId) || {};
					const titleOf = (id) => { const row = byId[id]; if (!row) return ""; const pv = row.projectionValues || {}; return String(row.title || pv.title || "").trim(); };
					let wsList = null;
					try { const ws = (ctx.get && ctx.get("workspaces")) || ctx.workspaces; wsList = ws && ws.list && typeof ws.list.getSnapshot === "function" ? ws.list.getSnapshot() : null; } catch {}
					const items = wsList && Array.isArray(wsList.items) ? wsList.items : [];
					const pinnedIds = wsList && Array.isArray(wsList.pinnedSessionIds) ? wsList.pinnedSessionIds : [];
					// A session is visible in the sidebar when it belongs to a workspace or is pinned.
					const visible = (id) => !!id && (pinnedIds.includes(id) || items.some((w) => w && Array.isArray(w.sessionIds) && w.sessionIds.includes(id)));
					const cur = this.preferredSession();
					const owner = cur ? items.find((w) => w && Array.isArray(w.sessionIds) && w.sessionIds.includes(cur)) : null;
					const targetWorkspace = owner || items[0] || null;
					let id = preferredId && byId[preferredId] && visible(preferredId) ? preferredId : "";
					if (!id) id = Object.keys(byId).find((k) => { const tt = titleOf(k); return (tt === title || tt === altTitle) && visible(k); }) || "";
					let created = false;
					if (!id) {
						let workspaceId = targetWorkspace ? targetWorkspace.workspaceId : undefined;
						if (!workspaceId && r && r.workspace && typeof r.workspace.initializeDefault === "function") {
							try { const res = await r.workspace.initializeDefault(); if (res && res.ok && res.value && res.value.workspace) workspaceId = res.value.workspace.workspaceId; } catch {}
						}
						id = await sc.create(workspaceId ? { workspaceId } : {});
						created = true;
					}
					if (created && r && r.session && typeof r.session.rename === "function") {
						try { await r.session.rename({ sessionId: id, title }); } catch {}
					}
					try { await ui.pinSession(id); } catch { try { await need("workspace").pinSession({ sessionId: id }); } catch {} }
					autoPinned.add(id);
					const open = () => { ui.openSession(id); };
					try { open(); } catch { await new Promise((resolve) => setTimeout(resolve, 150)); open(); }
					return { sessionId: id, created };
				},
				describeSettings: () => need("settings").describe(),
				mutateSettings: (ns, ops, expectedRevision) => need("settings").mutate(ns, ops, expectedRevision),
				describeCredentials: (refs) => need("credentials").describe(refs),
				setCredential: (ref, value) => need("credentials").set(ref, value),
				unsetCredential: (ref) => need("credentials").unset(ref),
				listProviders: () => need("llm").listProviders(),
				listConfigurableProviders: () => need("llm").listConfigurableProviders(),
				modelsCatalog: () => need("models").catalog(),
				discoverModels: (settingsNs, request, signal) => need("llm").discoverModels(settingsNs, request, signal),
				selectModel: (request) => need("session").selectModel(request),
				preferredSession() {
					try {
						const ui = (ctx.get && ctx.get("uiSession")) || ctx.uiSession;
						const key = ui && ui.adapter && ui.adapter.current && ui.adapter.current.getSnapshot && ui.adapter.current.getSnapshot().key;
						return typeof key === "string" && key ? key : null;
					} catch { return null; }
				},
				subscribe(events, listener) {
					const r = remote(), offs = [];
					if (!r || typeof r.$on !== "function") return () => {};
					for (const ev of events) { try { const off = r.$on(ev, listener); if (typeof off === "function") offs.push(off); } catch {} }
					return () => { for (const off of offs) { try { off(); } catch {} } };
				},
			};
		}

		function openSettingsUi(ctx) {
			try {
				const sc = (ctx.get && ctx.get("shortcuts")) || ctx.shortcuts;
				if (!sc) return false;
				const catalog = sc.catalog && typeof sc.catalog.getSnapshot === "function" ? sc.catalog.getSnapshot() : [];
				const row = (catalog || []).find((item) => item && item.id === "settings.open");
				const binding = row && row.binding;
				if (!binding || !binding.code) return false;
				const mods = new Set(binding.modifiers || []);
				const mac = /mac/i.test((typeof navigator !== "undefined" && (navigator.platform || navigator.userAgent)) || "");
				const gesture = { code: binding.code, ...(binding.secondCode ? { secondCode: binding.secondCode } : {}), control: mods.has("control") || (mods.has("primary") && !mac), alt: mods.has("alt"), shift: mods.has("shift"), meta: mods.has("meta") || (mods.has("primary") && mac), repeat: false, composing: false, defaultPrevented: false };
				const reg = sc.registry;
				if (reg && typeof reg.dispatch === "function") {
					const res = reg.dispatch(gesture, { source: "menu", region: "page", modal: null, target: document.body }, () => {});
					if (res && res.status === "handled") return true;
				}
				const ev = new KeyboardEvent("keydown", { code: binding.code, key: binding.code === "Comma" ? "," : "", ctrlKey: gesture.control, altKey: gesture.alt, shiftKey: gesture.shift, metaKey: gesture.meta, bubbles: true, cancelable: true });
				(document.activeElement || document.body).dispatchEvent(ev);
				return true;
			} catch { return false; }
		}

		function Icon({ name, size = 15 }) {
			const base = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" };
			if (name === "gear") return h("svg", base, h("circle", { cx: 12, cy: 12, r: 3.4 }), h("path", { d: "M12 2.5v3M12 18.5v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2.5 12h3M18.5 12h3M4.9 19.1L7 17M17 7l2.1-2.1" }));
			if (name === "up") return h("svg", base, h("path", { d: "m6 15 6-6 6 6" }));
			if (name === "down") return h("svg", base, h("path", { d: "m6 9 6 6 6-6" }));
			if (name === "check") return h("svg", base, h("path", { d: "m5 12.5 4.2 4.2L19 7" }));
			if (name === "plus") return h("svg", base, h("path", { d: "M12 5v14M5 12h14" }));
			if (name === "x") return h("svg", base, h("path", { d: "M6 6l12 12M18 6 6 18" }));
			if (name === "trash") return h("svg", base, h("path", { d: "M4 7h16M9 7V5h6v2M6.5 7l1 13h9l1-13" }));
			if (name === "desktop") return h("svg", base, h("rect", { x: 3, y: 4.5, width: 18, height: 12, rx: 2 }), h("path", { d: "M8 20h8M12 16.5V20" }));
			if (name === "bolt") return h("svg", { ...base, fill: "currentColor", stroke: "none" }, h("path", { d: "M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12z" }));
			if (name === "layers") return h("svg", base, h("path", { d: "M12 3 3 8l9 5 9-5-9-5ZM3 13l9 5 9-5" }));
			return null;
		}
		function Mark({ size = 18 }) {
			return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true" },
				h("rect", { x: 3, y: 13.5, width: 4.4, height: 7.5, rx: 1.6, fill: "currentColor", opacity: 0.55 }),
				h("rect", { x: 9.8, y: 9.5, width: 4.4, height: 11.5, rx: 1.6, fill: "currentColor", opacity: 0.8 }),
				h("rect", { x: 16.6, y: 5, width: 4.4, height: 16, rx: 1.6, fill: "currentColor" }),
				h("circle", { cx: 18.8, cy: 4.2, r: 2.2, fill: "#7de3ff" }));
		}

		// ------------------------------------------------------------------ Capsule
		function Capsule(props) {
			const { t, useSkyline, write, api, openSettings, openComputer } = props;
			const snap = useSkyline((v) => v);
			const ready = snap && snap.status === "ready";
			const val = (key) => ready && snap.value && snap.value[key] !== undefined && snap.value[key] !== null ? snap.value[key] : DEFAULTS[key];
			const baseOf = (key) => snap && snap.base && typeof snap.base === "object" && snap.base[key] !== undefined ? snap.base[key] : DEFAULTS[key];
			const posRaw = val("position");
			const position = POSITIONS.includes(posRaw) ? posRaw : "top-center";
			const enabled = val("enabled") !== false;
			const reduceMotion = val("reduceMotion") === true;
			const compactIdle = val("compactIdle") !== false;
			const storedLane = val("activeLane") === "deep" ? "deep" : "fast";
			const storedMode = val("captureMode") === "watch" ? "watch" : "screenshot";

			const [live, setLive] = useState({ loaded: false, ok: false, sessions: [], activeSessionId: null, skew: 0, wake: null });
			const [prefId, setPrefId] = useState(null);
			const [open, setOpen] = useState(false);
			const [hovered, setHovered] = useState(false);
			const [drag, setDrag] = useState(null);
			const [laneHint, setLaneHint] = useState(null);
			const activeLane = laneHint && storedLane !== laneHint ? laneHint : storedLane;
			const [modeHint, setModeHint] = useState(null);
			const shownMode = modeHint && storedMode !== modeHint ? modeHint : storedMode;
			const [island, setIsland] = useState(null);
			const [voiceUI, setVoiceUI] = useState({ active: false, text: "", filled: null });
			const lastWakeRef = useRef(null);
			const lastFinalRef = useRef(null);
			const lastActionRef = useRef(null);
			const islandTimer = useRef(0);
			const [notice, setNotice] = useState(null);
			const [now, setNow] = useState(() => Date.now());
			const rootRef = useRef(null);
			const dragRef = useRef(null);
			const suppressClick = useRef(false);
			const noticeTimer = useRef(0);
			const prefRef = useRef(null);
			const kickRef = useRef(null);
			const switchSeq = useRef(0);

			useEffect(() => {
				let disposed = false, timer = 0, inflight = null, gen = 0;
				const tick = async () => {
					const my = ++gen;
					window.clearTimeout(timer);
					if (disposed) return;
					if (typeof document === "undefined" || !document.hidden) {
						try {
							const pid = typeof api.preferredSession === "function" ? api.preferredSession() : null;
							if (pid !== prefRef.current) { prefRef.current = pid; setPrefId(pid); }
							if (inflight) { try { inflight.abort(); } catch {} }
							inflight = typeof AbortController !== "undefined" ? new AbortController() : null;
							const url = "/skyline/api/state" + (pid ? "?session=" + encodeURIComponent(pid) : "");
							const res = await fetch(url, { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" }, ...(inflight ? { signal: inflight.signal } : {}) });
							if (!res.ok) throw new Error("HTTP " + res.status);
							const data = await res.json();
							if (disposed || my !== gen || !data || !data.ok) return;
							inflight = null;
							setLive({ loaded: true, ok: true, sessions: Array.isArray(data.sessions) ? data.sessions : [], activeSessionId: data.activeSessionId || null, skew: typeof data.now === "number" ? data.now - Date.now() : 0, wake: data.wake && typeof data.wake === "object" ? data.wake : null });
						} catch (error) {
							if (!disposed && my === gen && error && error.name !== "AbortError") setLive((prev) => ({ ...prev, loaded: true, ok: false }));
						}
					}
					if (!disposed && my === gen) timer = window.setTimeout(tick, 250);
				};
				kickRef.current = () => { tick(); };
				const onVis = () => { if (typeof document === "undefined" || !document.hidden) tick(); };
				tick();
				if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVis);
				return () => { disposed = true; window.clearTimeout(timer); if (inflight) { try { inflight.abort(); } catch {} } if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVis); kickRef.current = null; };
			}, [api]);

			useEffect(() => {
				if (val("autoPinComputerSessions") === false) return;
				for (const s of live.sessions) if (s && s.computer === true && typeof s.id === "string") api.autoPin(s.id);
			}, [live.sessions, api]);

			const sessions = live.sessions;
			let row = live.activeSessionId ? sessions.find((s) => s.id === live.activeSessionId) || null : null;
			if (!row && prefId) row = sessions.find((s) => s.id === prefId) || null;
			const state = row && typeof row.state === "string" ? row.state : "idle";
			const running = ACTIVE_STATES.includes(state);
			const hasTimer = row && row.started > 0 && (running || state === "completed" || state === "error" || state === "paused");
			useEffect(() => {
				if (!hasTimer) return undefined;
				const id = window.setInterval(() => setNow(Date.now()), 250);
				return () => window.clearInterval(id);
			}, [hasTimer, row && row.id, row && row.started]);
			useEffect(() => () => { window.clearTimeout(noticeTimer.current); window.clearTimeout(islandTimer.current); }, []);
			useEffect(() => {
				if (!laneHint) return undefined;
				if (storedLane === laneHint) { setLaneHint(null); return undefined; }
				const id = window.setTimeout(() => setLaneHint((cur) => cur === laneHint ? null : cur), 8000);
				return () => window.clearTimeout(id);
			}, [laneHint, storedLane]);
			useEffect(() => {
				if (!modeHint) return undefined;
				if (storedMode === modeHint) { setModeHint(null); return undefined; }
				const id = window.setTimeout(() => setModeHint((cur) => cur === modeHint ? null : cur), 8000);
				return () => window.clearTimeout(id);
			}, [modeHint, storedMode]);
			// Local wake (voice / global hotkey / test): first poll only records the current seq.
			useEffect(() => {
				const w = live.wake;
				if (!w || typeof w.seq !== "number") return;
				if (lastWakeRef.current === null) { lastWakeRef.current = w.seq; return; }
				if (w.seq <= lastWakeRef.current) return;
				lastWakeRef.current = w.seq;
				if (w.island) return; // the system-level desktop island handles the visuals
				triggerIsland(w);
			}, [live.wake && live.wake.seq]);
			// Clicks on the system-level island arrive as a small action ping.
			useEffect(() => {
				const a = live.wake && live.wake.action;
				if (!a || typeof a.id !== "number") return;
				if (lastActionRef.current === null) { lastActionRef.current = a.id; return; }
				if (a.id <= lastActionRef.current) return;
				lastActionRef.current = a.id;
				if (a.kind === "computer") onOpenComputer();
				else if (a.kind === "settings") onOpenSettings();
			}, [live.wake && live.wake.action && live.wake.action.id]);
			// Local dictation: live transcript while listening, then append the final text to the composer draft.
			useEffect(() => {
				const v = live.wake && live.wake.voice;
				if (!v || typeof v.seq !== "number") return;
				if (lastFinalRef.current === null) lastFinalRef.current = v.finalSeq || 0;
				if (v.active) { setVoiceUI((prev) => (prev.active && prev.text === (v.text || "") ? prev : { active: true, text: v.text || "", filled: null })); return; }
				setVoiceUI((prev) => (prev.active ? { active: false, text: v.text || prev.text || "", filled: prev.filled } : prev));
				if (v.finalSeq && v.finalSeq > lastFinalRef.current) {
					lastFinalRef.current = v.finalSeq;
					const text = String(v.text || "").trim();
					if (!text) return;
					let ok = "failed";
					const hostSent = live.wake && Number(live.wake.hostSentFinal) >= v.finalSeq;
					if (hostSent) ok = "sent";
					else { try { ok = api.sendVoice(text); } catch { ok = "failed"; } }
					if (ok === "sent") ok = true;
					else if (ok === "failed") { try { navigator.clipboard.writeText(text); ok = "clip"; } catch {} }
					setVoiceUI({ active: false, text, filled: ok });
					const sysIsland = !!(live.wake && live.wake.island);
					if (sysIsland) return;
					if (island || lastWakeRef.current !== null) {
						if (!island) { setIsland({ source: "voice", phrase: "", at: Date.now() }); }
						window.clearTimeout(islandTimer.current);
						islandTimer.current = window.setTimeout(() => { setIsland(null); setVoiceUI({ active: false, text: "", filled: null }); }, 4200);
					}
				}
			}, [live.wake && live.wake.voice && live.wake.voice.seq]);

			const flash = (text, tone) => {
				setNotice({ text, tone: tone || "info" });
				window.clearTimeout(noticeTimer.current);
				noticeTimer.current = window.setTimeout(() => setNotice(null), 4500);
			};
			const setPref = (key, next) => {
				let p;
				try { p = write(key, next, baseOf(key)); } catch { flash(t("saveFailed"), "err"); return Promise.resolve(false); }
				return Promise.resolve(p).then((ok) => { if (ok === false) flash(t("saveFailed"), "err"); return ok; }, () => { flash(t("saveFailed"), "err"); return false; });
			};
			const playChime = () => {
				try {
					const AC = window.AudioContext || window.webkitAudioContext;
					if (!AC) return;
					const ac = new AC(), t0 = ac.currentTime;
					[[880, 0], [1318.5, 0.09], [1760, 0.18]].forEach(([freq, off], i) => {
						const o = ac.createOscillator(), g = ac.createGain();
						o.type = "sine"; o.frequency.value = freq;
						g.gain.setValueAtTime(0.0001, t0 + off); g.gain.exponentialRampToValueAtTime(0.12 - i * 0.03, t0 + off + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.32);
						o.connect(g); g.connect(ac.destination); o.start(t0 + off); o.stop(t0 + off + 0.36);
					});
					window.setTimeout(() => { try { ac.close(); } catch {} }, 900);
				} catch {}
			};
			const triggerIsland = (w) => {
				setIsland({ source: w.source || "hotkey", phrase: w.phrase || "", at: Date.now() });
				setVoiceUI({ active: false, text: "", filled: null });
				setOpen(false); setHovered(false); setDrag(null);
				if (!reduceMotion) playChime();
				window.clearTimeout(islandTimer.current);
				const stay = Math.max(1500, Math.min(20000, Number(val("islandDurationMs")) || 5600));
				islandTimer.current = window.setTimeout(() => { setIsland(null); setVoiceUI({ active: false, text: "", filled: null }); }, stay);
			};
			const switchMode = (next) => {
				if (next === storedMode) return;
				setModeHint(next);
				flash(next === "watch" ? t("mode.watchOn") : t("mode.shotOn"), "ok");
				Promise.resolve().then(() => write("captureMode", next, baseOf("captureMode"))).then((ok) => { if (ok === false) { setModeHint(null); flash(t("saveFailed"), "warn"); } }, () => { setModeHint(null); flash(t("saveFailed"), "warn"); });
			};
			const laneModel = (lane) => {
				const p = val(lane + "Provider"), m = val(lane + "Model"), e = val(lane + "Effort");
				if (!p || !m) return "";
				return m + (e ? " · " + e : "") + " (" + p + ")";
			};
			const switchLane = (lane) => {
				const p = val(lane + "Provider"), m = val(lane + "Model"), e = val(lane + "Effort");
				if (!p || !m) { flash(t("lane.laneUnset"), "warn"); return; }
				const seq = ++switchSeq.current;
				// Optimistic: highlight and confirm at once; the three writes run in parallel and never block the next click.
				setLaneHint(lane);
				flash(t("lane.switched") + " " + t("lane." + lane), "ok");
				const sid = typeof api.preferredSession === "function" ? api.preferredSession() : null;
				const activateReq = fetch("/skyline/api/lanes/activate", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ lane, provider: p, model: m, ...(e ? { reasoningEffort: e } : {}) }) })
					.then(async (r) => { const res = await r.json().catch(() => null); if (!r.ok || !res || !res.ok) throw new Error((res && res.error) || ("HTTP " + r.status)); return res; });
				const prefReq = Promise.resolve().then(() => write("activeLane", lane, baseOf("activeLane")));
				const sessionReq = sid
					? Promise.resolve().then(() => api.selectModel({ sessionId: sid, provider: p, model: m, ...(e ? { reasoningEffort: e } : {}) })).catch((error) => ({ ok: false, error: { message: (error && error.message) || String(error) } }))
					: Promise.resolve(null);
				activateReq.catch((error) => {
					if (seq !== switchSeq.current) return;
					flash(t("lane.activateFailed") + "：" + ((error && error.message) || String(error)), "err");
					if (val("activeLane") !== lane) setLaneHint(null);
				});
				prefReq.then((ok) => {
					if (ok === false) { if (seq === switchSeq.current) flash(t("saveFailed"), "warn"); }
					else if (kickRef.current) kickRef.current();
				}, () => { if (seq === switchSeq.current) flash(t("saveFailed"), "warn"); });
				sessionReq.then((out) => {
					if (out && out.ok === false && seq === switchSeq.current) flash(t("lane.sessionFail") + "：" + ((out.error && out.error.message) || ""), "warn");
					else if (sid && out && seq === switchSeq.current) flash(t("lane.switched") + " " + t("lane." + lane), "ok");
				});
			};
			const onOpenSettings = () => {
				const ok = typeof openSettings === "function" ? openSettings() : false;
				if (!ok) flash(t("capsule.settingsFail"), "warn");
			};
			const onOpenComputer = () => {
				Promise.resolve().then(() => (typeof openComputer === "function" ? openComputer(val("computerSessionId"), t("cua.title"), t("cua.title")) : api.openComputer(val("computerSessionId"), t("cua.title"), t("cua.title")))).then((res) => {
					if (res && res.created) flash(t("cua.openedNew"), "ok");
				}, (error) => flash(t("cua.failed") + "：" + ((error && error.message) || String(error)), "err"));
			};

			const onDragStart = (e) => {
				if (e.pointerType === "mouse" && e.button !== 0) return;
				if (dragRef.current) return;
				const target = e.target;
				if (target && typeof target.closest === "function" && target.closest("[data-sky-nodrag]")) return;
				const el = rootRef.current;
				if (!el) return;
				const rect = el.getBoundingClientRect();
				dragRef.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, moved: false };
				try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
			};
			const onDragMove = (e) => {
				const d = dragRef.current;
				if (!d || d.pointerId !== e.pointerId) return;
				const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
				if (!d.moved) { if (Math.abs(dx) + Math.abs(dy) < 6) return; d.moved = true; }
				const vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
				const left = Math.min(Math.max(4, d.rect.left + dx), Math.max(4, vw - d.rect.width - 4));
				const top = Math.min(Math.max(4, d.rect.top + dy), Math.max(4, vh - d.rect.height - 4));
				d.last = { left, top };
				setDrag({ left, top });
			};
			const onDragEnd = (e) => {
				const d = dragRef.current;
				if (!d || (e && d.pointerId !== e.pointerId)) return;
				dragRef.current = null;
				try { if (e && e.currentTarget && e.currentTarget.releasePointerCapture) e.currentTarget.releasePointerCapture(d.pointerId); } catch {}
				if (!d.moved) { setDrag(null); return; }
				suppressClick.current = true;
				window.setTimeout(() => { suppressClick.current = false; }, 80);
				const left = d.last ? d.last.left : d.rect.left, top = d.last ? d.last.top : d.rect.top;
				const cx0 = left + d.rect.width / 2, cy0 = top + d.rect.height / 2;
				const vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
				let next = "top-center";
				if (cy0 > vh * 0.62) next = "bottom-center";
				else if (cx0 < vw * 0.28) next = "top-left";
				else if (cx0 > vw * 0.72) next = "top-right";
				setDrag(null);
				if (next !== position) setPref("position", next);
			};

			if (!enabled) return null;

			if (island) {
				const src = island.source === "voice" ? t("wake.srcVoice") : island.source === "test" ? t("wake.srcTest") : t("wake.srcHotkey");
				const closeIsland = () => { setIsland(null); setVoiceUI({ active: false, text: "", filled: null }); window.clearTimeout(islandTimer.current); };
				const voiceLine = voiceUI.active || voiceUI.text
					? h("div", { className: "sky-island-voice" },
						voiceUI.active ? h("span", { className: "sky-wave", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"), h("i"), h("i"), h("i")) : null,
						h("span", { className: "sky-island-vtext" }, voiceUI.active ? (voiceUI.text || t("wake.listening")) : (voiceUI.filled === true ? t("wake.sent") + voiceUI.text : voiceUI.filled === "filled" ? t("wake.filled") + voiceUI.text : voiceUI.filled === "clip" ? t("wake.copied") + voiceUI.text : voiceUI.text)))
					: null;
				return h("div", { ref: rootRef, className: cx("sky-capsule", "sky-island", voiceUI.active && "sky-island--listening", "sky-pos-" + position, reduceMotion && "sky-reduce"), "data-state": "wake", "data-active": "true", role: "dialog", "aria-label": t("wake.title"), title: t("capsule.collapse"), onClick: closeIsland },
					h("span", { className: "sky-island-halo", "aria-hidden": "true" }),
					h("div", { className: "sky-island-inner" },
						h("span", { className: "sky-island-mark" }, h(Mark, { size: 30 })),
						h("div", { className: "sky-island-copy" },
							h("div", { className: "sky-island-title" }, t("wake.here")),
							h("div", { className: "sky-island-sub" }, t("wake.by") + src + (island.phrase && island.phrase !== "test" ? " · “" + island.phrase + "”" : "") + " · " + t("wake.ready")),
							voiceLine),
						h("div", { className: "sky-island-actions", "data-sky-nodrag": "1", onClick: (e) => e.stopPropagation() },
							h("button", { type: "button", className: "sky-lane sky-island-btn", onClick: (e) => { e.stopPropagation(); closeIsland(); onOpenComputer(); } }, h(Icon, { name: "desktop", size: 12 }), t("cua.short")),
							h("button", { type: "button", className: "sky-lane sky-island-btn", onClick: (e) => { e.stopPropagation(); closeIsland(); onOpenSettings(); } }, h(Icon, { name: "gear", size: 12 }), t("capsule.settings")))));
			}

			const offline = live.loaded && !live.ok;
			const elapsedMs = hasTimer && val("capsuleShowElapsed") !== false ? Math.max(0, (row.ended > 0 ? row.ended : now + live.skew) - row.started) : null;
			const compact = !open && !hovered && !drag && state === "idle" && compactIdle;
			const rootStyle = drag ? { left: drag.left, top: drag.top, right: "auto", bottom: "auto", transform: "none" } : undefined;
			const rootClass = cx("sky-capsule", compact && "sky-compact", "sky-pos-" + position, reduceMotion && "sky-reduce", drag && "sky-dragging");

			if (compact) {
				const compactText = !live.loaded ? t("capsule.connecting") : offline ? t("capsule.offline") : t("state.idle");
				const openCompact = () => setOpen(true);
				return h("div", { ref: rootRef, className: rootClass, style: rootStyle, "data-state": state, "data-active": "false", role: "button", tabIndex: 0, "aria-label": t("capsule.expand"), title: t("capsule.expand"), onClick: openCompact, onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCompact(); } } },
					h("div", { className: "sky-bar", "aria-hidden": "true" }),
					h("div", { className: "sky-compact-body" },
						h("span", { className: "sky-mark" }, h(Mark, { size: 15 })),
						h("span", { className: "sky-dot" }),
						h("span", { className: "sky-compact-name" }, "Skyline"),
						h("span", { className: "sky-compact-text" }, compactText),
						h("span", { className: "sky-compact-lane" }, t("lane." + activeLane)),
						elapsedMs !== null ? h("span", { className: "sky-compact-elapsed" }, fmtElapsed(elapsedMs)) : null));
			}

			const mainState = !live.loaded ? "connecting" : offline ? "offline" : state;
			const statusLabel = !live.loaded ? t("capsule.connecting") : offline ? t("capsule.offline") : stateText(t, state, row && row.tool);
			let subText = t("lane." + activeLane) + " · " + ((row && row.model) || laneModel(activeLane) || t("lane.unset"));
			let subClass = "sky-sub";
			if (notice) { subText = notice.text; subClass = "sky-sub " + (notice.tone === "err" ? "sky-sub--err" : notice.tone === "ok" ? "sky-sub" : "sky-sub--warn"); }
			const laneButton = (lane, icon) => h("button", { type: "button", className: "sky-lane", "aria-pressed": activeLane === lane, title: t("lane." + lane) + (laneModel(lane) ? " · " + laneModel(lane) : ""), onClick: () => switchLane(lane) }, h(Icon, { name: icon, size: 11 }), t("lane." + lane));
			const onHeadClick = () => { if (suppressClick.current) return; setOpen((v) => !v); };
			const showSessions = val("capsuleShowSessions") !== false;
			const list = showSessions ? sessions.slice(0, 4) : [];
			const panel = open ? h("div", { className: "sky-panel", "data-sky-nodrag": "1" },
				["fast", "deep"].map((lane) => h("div", { className: "sky-kv", key: lane },
					h("span", { className: "sky-k", style: { color: lane === "deep" ? "#b3b6ff" : "#8be9fb" } }, t("lane." + lane)),
					h("span", { className: "sky-v", title: laneModel(lane) }, laneModel(lane) || t("lane.unset")),
					activeLane === lane ? h("span", { className: "sky-on" }, t("lane.current")) : null)),
				h("div", { className: "sky-kv" },
					h("span", { className: "sky-k", style: { width: "56px", whiteSpace: "nowrap" } }, t("mode.label")),
					h("div", { className: "sky-modebtns" }, ["screenshot", "watch"].map((m) => h("button", { key: m, type: "button", className: "sky-modebtn", "aria-pressed": shownMode === m, onClick: (e) => { e.stopPropagation(); switchMode(m); } }, t("mode." + m))))),
				list.length > 0 ? h("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } }, list.map((s) => h("div", { className: "sky-sess", key: s.id, "data-state": s.state },
					h("span", { className: "sky-dot" }),
					h("span", { className: "sky-sess-title" }, s.title || s.id),
					h("span", { className: "sky-sess-state" }, stateText(t, s.state, s.tool))))) : (showSessions ? h("div", { className: "sky-hint" }, t("capsule.noSessions")) : null),
				h("div", { className: "sky-hint" }, t("capsule.hint"))) : null;

			return h("div", { ref: rootRef, className: rootClass, style: rootStyle, "data-state": mainState, "data-active": running ? "true" : "false", role: "region", "aria-label": t("capsule.label"), onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) },
				h("div", { className: "sky-bar", "aria-hidden": "true" }),
				h("div", { className: "sky-head", onPointerDown: onDragStart, onPointerMove: onDragMove, onPointerUp: onDragEnd, onPointerCancel: onDragEnd, onClick: onHeadClick, title: t("capsule.dragHint") },
					h("span", { className: "sky-mark" }, h(Mark, { size: 18 })),
					h("div", { className: "sky-headmain" },
						h("div", { className: "sky-statusline" },
							h("span", { className: "sky-dot" }),
							h("span", { className: "sky-status" }, statusLabel),
							row && row.title ? h("span", { className: "sky-sep" }, "·") : null,
							row && row.title ? h("span", { className: "sky-title" }, row.title) : null,
							elapsedMs !== null ? h("span", { className: "sky-elapsed" }, fmtElapsed(elapsedMs)) : null),
						h("div", { className: "sky-subline" }, h("span", { className: subClass, title: subText }, subText))),
					h("div", { className: "sky-actions", "data-sky-nodrag": "1", onClick: (e) => e.stopPropagation() },
						h("div", { className: "sky-lanes", role: "group", "aria-label": "Thinking lane" }, laneButton("fast", "bolt"), laneButton("deep", "layers")),
						h("button", { type: "button", className: "sky-iconbtn", "aria-label": t("capsule.computer"), title: t("capsule.computer"), onClick: onOpenComputer }, h(Icon, { name: "desktop" })),
						h("button", { type: "button", className: "sky-iconbtn", "aria-label": t("capsule.settings"), title: t("capsule.settings"), onClick: onOpenSettings }, h(Icon, { name: "gear" })),
						h("button", { type: "button", className: "sky-iconbtn", "aria-label": open ? t("capsule.collapse") : t("capsule.expand"), title: open ? t("capsule.collapse") : t("capsule.expand"), onClick: (e) => { e.stopPropagation(); setOpen((v) => !v); } }, h(Icon, { name: open ? "up" : "down" })))),
				panel);
		}

		// ------------------------------------------------------------ Settings CSS
		const settingsCss = `
.sky-sec{max-width:880px;color:var(--dsw-alias-label-primary,#1f2328);display:flex;flex-direction:column;gap:11px;padding-bottom:24px;font-size:13px;line-height:1.55}
.sky-sec *{box-sizing:border-box}
.sky-sec h2,.sky-sec h3,.sky-sec p{margin:0}
.sky-sec-head{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:32px}
.sky-h2{font-size:20px;font-weight:650;letter-spacing:.01em}
.sky-h3{font-size:14.5px;font-weight:620}
.sky-lead{color:var(--dsw-alias-label-secondary,#5b6470);font-size:13px;line-height:1.65}
.sky-card{border:1px solid var(--dsw-alias-settings-card-stroke,rgba(127,127,127,.22));border-radius:16px;background:var(--dsw-alias-settings-card-fill,rgba(127,127,127,.045));padding:16px 18px;display:flex;flex-direction:column;gap:12px;min-width:0}
.sky-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.sky-card-title{display:flex;flex-direction:column;gap:4px;min-width:0}
.sky-card-title p{font-size:12px;color:var(--dsw-alias-label-tertiary,#7b8490);line-height:1.6}
.sky-fold{padding:0;gap:0}
.sky-fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;padding:13px 18px;font-size:14.5px;font-weight:620;user-select:none}
.sky-fold>summary::-webkit-details-marker{display:none}
.sky-fold>summary::after{content:"+";margin-left:auto;font-size:16px;font-weight:500;color:var(--dsw-alias-label-tertiary,#7b8490)}
.sky-fold[open]>summary::after{content:"–"}
.sky-fold>summary .sky-note{font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.sky-fold-body{padding:0 18px 16px;display:flex;flex-direction:column;gap:12px;min-width:0}
.sky-footer{border-top:1px solid var(--dsw-alias-settings-card-stroke,rgba(127,127,127,.22));padding-top:14px;display:flex;flex-direction:column;gap:7px;font-size:12px;color:var(--dsw-alias-label-tertiary,#7b8490)}
.sky-footer-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sky-footer a{color:inherit;text-decoration:none}
.sky-link{border:0;background:transparent;padding:0;font:inherit;color:var(--dsw-alias-brand-primary,#4d6bfe);cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.sky-note{font-size:12px;color:var(--dsw-alias-label-tertiary,#7b8490);line-height:1.55}
.sky-warn{color:var(--dsw-alias-state-warn-label,#b7791f)}
.sky-banner{padding:9px 12px;border-radius:11px;font-size:12.5px;line-height:1.55;border:1px solid transparent;word-break:break-word}
.sky-banner--err{background:rgba(244,63,94,.1);border-color:rgba(244,63,94,.32)}
.sky-banner--ok{background:rgba(52,211,153,.12);border-color:rgba(52,211,153,.34)}
.sky-banner--info{background:rgba(77,107,254,.08);border-color:rgba(77,107,254,.24);color:var(--dsw-alias-label-secondary,#4a5563)}
.sky-input,.sky-select{font:inherit;font-size:13px;height:34px;padding:0 10px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));background:var(--dsw-alias-bg-base,transparent);color:inherit;outline:none;min-width:0;transition:border-color .15s,box-shadow .15s}
.sky-input::placeholder{color:var(--dsw-alias-label-tertiary,#8a93a0)}
.sky-input:focus,.sky-select:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe);box-shadow:0 0 0 3px rgba(77,107,254,.16)}
.sky-input:disabled,.sky-select:disabled{opacity:.55;cursor:not-allowed}
.sky-select{padding-right:6px}
.sky-select option{background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1f2328)}
.sky-input--sm{height:28px;font-size:12px;padding:0 8px;border-radius:7px}
.sky-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 13px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));background:transparent;color:inherit;font:inherit;font-size:12.5px;font-weight:550;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s,opacity .15s}
.sky-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}
.sky-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.sky-btn:disabled{opacity:.5;cursor:not-allowed}
.sky-btn--primary{background:var(--dsw-alias-brand-primary,#4d6bfe);border-color:transparent;color:var(--dsw-alias-label-primary-foreground,#fff);font-weight:600}
.sky-btn--primary:hover{background:var(--dsw-alias-button-primary-hover,var(--dsw-alias-brand-primary,#4d6bfe));filter:none;opacity:.94}
.sky-btn--danger{color:var(--dsw-alias-state-error-primary,var(--dsw-alias-state-error-label,#d9485f));border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.32))}
.sky-btn--danger:hover{background:var(--dsw-alias-interactive-bg-hover-danger,rgba(244,63,94,.12));border-color:var(--dsw-alias-state-error-primary,#d9485f)}
.sky-btn--sm{height:28px;padding:0 10px;font-size:12px;border-radius:8px}
.sky-btn--ghost{border-color:transparent}
.sky-badge{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 8px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(127,127,127,.14);color:var(--dsw-alias-label-secondary,#5b6470);white-space:nowrap}
.sky-badge--ok{background:rgba(52,211,153,.2);color:inherit}
.sky-badge--accent{background:rgba(77,107,254,.17);color:inherit}
.sky-badge--warn{background:rgba(251,191,36,.22);color:inherit}
.sky-badge--err{background:rgba(244,63,94,.17);color:inherit}
.sky-switch{position:relative;flex:none;width:38px;height:22px;border:0;padding:0;border-radius:11px;background:rgba(127,127,127,.34);cursor:pointer;transition:background .2s}
.sky-switch::after{content:"";position:absolute;left:2px;top:2px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .25s cubic-bezier(.34,1.4,.64,1)}
.sky-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary,#4d6bfe)}
.sky-switch[aria-checked="true"]::after{transform:translateX(16px);background:var(--dsw-alias-label-primary-foreground,#fff)}
.sky-switch:disabled{opacity:.55;cursor:default}
.sky-row{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:11px 0;border-top:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.16))}
.sky-row:first-child{border-top:0;padding-top:0}
.sky-row:last-child{padding-bottom:0}
.sky-row-label{display:flex;flex-direction:column;gap:2px;min-width:0}
.sky-row-label b{font-size:13px;font-weight:600}
.sky-row-label span{font-size:12px;color:var(--dsw-alias-label-tertiary,#7b8490);line-height:1.5}
.sky-range{display:flex;align-items:center;gap:10px;flex:none}
.sky-range input[type=range]{width:180px;margin:0;accent-color:var(--dsw-alias-brand-primary,#4d6bfe);cursor:pointer}
.sky-range-val{min-width:44px;text-align:right;font:600 12px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--dsw-alias-label-secondary,#5b6470)}
.sky-range--off{opacity:.45}
.sky-range--off input[type=range]{cursor:default}
.sky-seg{display:inline-flex;flex-wrap:wrap;gap:2px;padding:2px;border-radius:10px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));flex:none}
.sky-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#5b6470);font:inherit;font-size:12px;font-weight:550;height:28px;padding:0 11px;border-radius:8px;cursor:pointer;white-space:nowrap}
.sky-seg button[aria-checked="true"]{background:var(--dsw-alias-brand-primary,#111);color:var(--dsw-alias-label-primary-foreground,#fff);box-shadow:0 1px 3px rgba(0,0,0,.16)}
.sky-seg button:disabled{opacity:.55;cursor:default}
.sky-lanes-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:12px}
.sky-lane-card{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));border-radius:14px;padding:13px 14px;display:flex;flex-direction:column;gap:10px;background:var(--dsw-alias-settings-card-fill,rgba(127,127,127,.035));min-width:0}
.sky-lane-card--fast{border-top:3px solid #22b8d9}
.sky-lane-card--deep{border-top:3px solid #7a6cf0}
.sky-lane-card[data-active="true"]{box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary,#4d6bfe)}
.sky-lane-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.sky-lane-title{display:inline-flex;align-items:center;gap:6px;font-weight:650;font-size:14.5px}
.sky-lane-icon{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:7px;background:rgba(127,127,127,.15)}
.sky-lane-sub{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#7b8490);margin-left:auto}
.sky-lane-desc{font-size:12px;color:var(--dsw-alias-label-secondary,#5b6470)}
.sky-lane-foot{display:flex;justify-content:flex-end}
.sky-field{display:flex;flex-direction:column;gap:4px;min-width:0}
.sky-field-label{font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary,#5b6470);letter-spacing:.01em}
.sky-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;min-width:0}
.sky-flex{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.sky-grow{flex:1 1 auto;min-width:0}
.sky-spacer{flex:1 1 auto}
.sky-code{font:600 11.5px/1.4 ui-monospace,"Cascadia Mono",Consolas,monospace;padding:2px 6px;border-radius:6px;background:rgba(127,127,127,.15);color:var(--dsw-alias-label-secondary,#5b6470);word-break:break-all}
.sky-prov-list{display:flex;flex-direction:column;gap:10px}
.sky-prov{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));border-radius:14px;padding:13px 14px;display:flex;flex-direction:column;gap:9px;min-width:0;background:var(--dsw-alias-settings-card-fill,rgba(127,127,127,.035))}
.sky-prov-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.sky-prov-name{font-size:13.5px;font-weight:620}
.sky-prov-detail{display:flex;flex-wrap:wrap;gap:5px 16px;font-size:12px;color:var(--dsw-alias-label-secondary,#5b6470);min-width:0}
.sky-prov-detail>span{min-width:0;word-break:break-word}
.sky-dk{color:var(--dsw-alias-label-tertiary,#7b8490);margin-right:5px}
.sky-prov-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.sky-editor{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.24));border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:12px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.07));min-width:0}
.sky-editor-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sky-presets{display:flex;gap:6px;flex-wrap:wrap}
.sky-preset{height:28px;padding:0 11px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));background:transparent;color:var(--dsw-alias-label-secondary,#5b6470);font:inherit;font-size:12px;font-weight:550;cursor:pointer;white-space:nowrap}
.sky-preset[aria-pressed="true"]{background:rgba(77,107,254,.14);border-color:rgba(77,107,254,.55);color:var(--dsw-alias-label-primary,#1f2328)}
.sky-preset:disabled{opacity:.55;cursor:default}
.sky-models{display:flex;flex-direction:column;gap:8px;min-width:0}
.sky-modelrow{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));border-radius:11px;padding:9px;display:flex;flex-direction:column;gap:7px;background:var(--dsw-alias-bg-base,rgba(127,127,127,.03));min-width:0}
.sky-mrow-top{display:flex;gap:6px;align-items:center;min-width:0}
.sky-mrow-top .sky-input{flex:1 1 0}
.sky-mrow-top .sky-input--id{flex:1.25 1 0}
.sky-mrow-mid{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-secondary,#5b6470)}
.sky-mrow-mid label{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.sky-mrow-mid .sky-input{width:86px}
.sky-check{display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-size:12px;color:var(--dsw-alias-label-secondary,#5b6470);white-space:nowrap}
.sky-check input{accent-color:var(--dsw-alias-brand-primary,#4d6bfe);margin:0}
.sky-mrow-eff{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-secondary,#5b6470)}
.sky-effchip{height:24px;padding:0 8px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));background:transparent;color:var(--dsw-alias-label-secondary,#5b6470);font:600 11px/1 ui-monospace,Consolas,monospace;cursor:pointer}
.sky-effchip[aria-pressed="true"]{background:rgba(77,107,254,.15);border-color:rgba(77,107,254,.5);color:var(--dsw-alias-label-primary,#1f2328)}
.sky-effchip:disabled{opacity:.55;cursor:default}
.sky-discover{border:1px dashed var(--dsw-alias-border-l2,rgba(127,127,127,.32));border-radius:11px;padding:9px;display:flex;flex-direction:column;gap:7px;min-width:0}
.sky-discover-list{display:flex;gap:5px;flex-wrap:wrap}
.sky-discover-item{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.26));background:transparent;color:inherit;font:inherit;font-size:11.5px;cursor:pointer;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.sky-discover-item:disabled{opacity:.5;cursor:default}
.sky-navbtn{display:flex;align-items:center;gap:8px;width:100%;height:34px;padding:0 10px;border:0;border-radius:10px;background:transparent;color:var(--dsw-alias-label-secondary,#5b6470);font:inherit;font-size:13px;font-weight:550;cursor:pointer;white-space:nowrap;overflow:hidden;text-align:left;box-sizing:border-box}
.sky-navbtn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));color:var(--dsw-alias-label-primary,#1f2328)}
.sky-navbtn[data-active="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));color:var(--dsw-alias-label-primary,#1f2328);font-weight:620}
.sky-navbtn svg{flex:none}
.sky-navbtn-label{min-width:0;overflow:hidden;text-overflow:ellipsis}
.sky-navbtn-dot{margin-left:auto;flex:none;width:6px;height:6px;border-radius:50%;background:#34d399}
.sky-navbtn--rail{width:36px;height:36px;padding:0;justify-content:center}
.sky-modebtns{display:inline-flex;gap:4px}
.sky-modebtn{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:var(--sky-muted);font-size:11px;font-weight:600;height:22px;padding:0 9px;border-radius:999px;cursor:pointer;white-space:nowrap}
.sky-modebtn[aria-pressed="true"]{background:linear-gradient(135deg,#67e8f9,#8b8cff);color:#081022;border-color:transparent}
.sky-capsule.sky-island{width:min(520px,calc(100vw - 24px));border-radius:30px;overflow:hidden;background:linear-gradient(135deg,rgba(12,18,44,.97),rgba(22,14,52,.95) 55%,rgba(8,28,52,.96));box-shadow:0 0 0 1px rgba(150,190,255,.35),0 26px 80px rgba(40,80,255,.5),0 0 70px rgba(110,231,249,.3);animation:sky-island-in .6s cubic-bezier(.2,1.5,.3,1);cursor:pointer}
.sky-island-halo{position:absolute;left:-30%;top:-120%;width:160%;height:340%;background:conic-gradient(from 0deg,#6ee7f9,#8b8cff,#f472b6,#fbbf24,#6ee7f9);filter:blur(42px);opacity:.4;animation:sky-spin 5s linear infinite;pointer-events:none}
.sky-island-inner{position:relative;display:flex;align-items:center;gap:14px;padding:20px 22px;flex-wrap:wrap}
.sky-island-mark{flex:none;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;color:#fff;background:linear-gradient(140deg,#37c8ff,#5b7cff 55%,#8b5cf6);box-shadow:0 8px 26px rgba(70,120,255,.6),inset 0 1px 0 rgba(255,255,255,.35);animation:sky-breathe 2.4s ease-in-out infinite}
.sky-island-copy{flex:1 1 190px;min-width:0}
.sky-island-title{font-size:26px;font-weight:750;letter-spacing:.06em;line-height:1.15;background:linear-gradient(90deg,#fff,#9fe9ff 50%,#c9c5ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.sky-island-sub{margin-top:4px;font-size:12px;color:var(--sky-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sky-island-actions{flex:none;display:flex;gap:6px;flex-wrap:wrap;cursor:default}
.sky-island-btn{height:28px!important;padding:0 11px!important;background:rgba(255,255,255,.1)!important;border:1px solid rgba(255,255,255,.14)!important;color:var(--sky-ink)!important}
.sky-island-btn:hover{background:rgba(255,255,255,.2)!important}
@keyframes sky-island-in{0%{scale:.5;opacity:0}55%{scale:1.06;opacity:1}100%{scale:1}}
@keyframes sky-spin{to{transform:rotate(360deg)}}
.sky-memmd{max-height:220px;overflow:auto;margin:0;padding:10px 12px;border-radius:10px;background:rgba(127,127,127,.09);font:12px/1.55 ui-monospace,"Cascadia Mono",Consolas,monospace;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-secondary,#5b6470)}
.sky-vu-wrap{display:flex;align-items:center;gap:10px;min-width:0}
.sky-vu-label{flex:none;font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary,#5b6470)}
.sky-vu{flex:1 1 auto;height:10px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.16));overflow:hidden;min-width:80px}
.sky-vu-fill{height:100%;border-radius:999px;background:var(--dsw-alias-label-primary,#111);transition:width .12s linear}
.sky-vu-db{flex:none;width:64px;text-align:right;font:600 11.5px/1 ui-monospace,Consolas,monospace;color:var(--dsw-alias-label-secondary,#5b6470)}
.sky-island-voice{display:flex;align-items:flex-start;gap:9px;margin-top:9px;min-width:0;font-size:13px;font-weight:550;color:var(--sky-ink,#fff);letter-spacing:.01em}
.sky-island-vtext{min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.45;flex:1 1 auto}
.sky-wave{flex:none;display:inline-flex;align-items:center;gap:2.5px;height:17px;margin-top:1px}
.sky-wave i{display:block;width:2.5px;height:100%;border-radius:2px;background:currentColor;animation:sky-wave .9s ease-in-out infinite}
.sky-wave i:nth-child(2){animation-delay:-.7s}.sky-wave i:nth-child(3){animation-delay:-.5s}.sky-wave i:nth-child(4){animation-delay:-.3s}.sky-wave i:nth-child(5){animation-delay:-.6s}.sky-wave i:nth-child(6){animation-delay:-.4s}.sky-wave i:nth-child(7){animation-delay:-.8s}
@keyframes sky-wave{0%,100%{scale:1 .3}50%{scale:1 1}}
@media (prefers-reduced-motion:reduce){.sky-switch,.sky-switch::after{transition:none}}
`;
		const cssTagId = "dsh-skyline/settings.css";
		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css=' + JSON.stringify(cssTagId) + ']') === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-skyline";
			tag.dataset.pluginCss = cssTagId;
			tag.textContent = settingsCss;
			document.head.appendChild(tag);
		}

		// Monochrome redesign: pure-black dynamic island, grayscale motion, no colourful gradients. Loaded last so it overrides the two sheets above.
		const monoCss = `
.sky-capsule{--sky-ink:#f5f5f5;--sky-muted:rgba(245,245,245,.62);--sky-faint:rgba(245,245,245,.36);--sky-line:rgba(255,255,255,.13);--sky-a:#fff;--sky-b:#d4d4d4;--sky-ok:#fff;--sky-warn:#e5e5e5;--sky-err:#fff;background:linear-gradient(160deg,#0c0c0c,#000 55%,#070707);border:1px solid rgba(255,255,255,.14);box-shadow:0 24px 60px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,255,255,.06)}
.sky-capsule::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.09) 50%,transparent 65%);transform:translateX(-120%);opacity:0}
.sky-capsule[data-active="true"]::after{opacity:1;animation:sky-sheen 2.8s cubic-bezier(.4,0,.2,1) infinite}
.sky-bar{background:linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent);height:1px;opacity:.7}
.sky-capsule[data-active="true"] .sky-bar{background:linear-gradient(90deg,transparent,rgba(255,255,255,.9),transparent);background-size:200% 100%;animation:sky-flow 2.2s linear infinite}
.sky-mark,.sky-island-mark{background:#111;border:1px solid rgba(255,255,255,.24);color:#fff;box-shadow:none}
.sky-capsule[data-active="true"] .sky-mark{animation:sky-breathe 2.6s ease-in-out infinite}
.sky-head:hover{background:rgba(255,255,255,.025)}
.sky-dot{color:#8a8a8a}
[data-state="thinking"] .sky-dot,[data-state="streaming"] .sky-dot,[data-state="tools"] .sky-dot,[data-state="waiting"] .sky-dot,[data-state="compacting"] .sky-dot,[data-state="retrying"] .sky-dot{color:#fff;box-shadow:none}
[data-state="completed"] .sky-dot{color:#fff;box-shadow:none}
[data-state="error"] .sky-dot{color:#fff;animation:sky-blink .9s steps(2,jump-none) infinite;box-shadow:none}
[data-state="paused"] .sky-dot{color:#a3a3a3;box-shadow:none}
[data-state="connect"] .sky-dot{color:#8a8a8a;box-shadow:none}
.sky-elapsed{background:rgba(255,255,255,.1);color:#fff}
.sky-lanes{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.08)}
.sky-lane{color:rgba(255,255,255,.6)}
.sky-lane:hover{color:#fff;background:rgba(255,255,255,.09)}
.sky-lane[aria-pressed="true"]{background:#fff;color:#000;box-shadow:none;animation:sky-pop .32s cubic-bezier(.3,1.6,.5,1)}
.sky-iconbtn:hover{background:rgba(255,255,255,.12);color:#fff}
.sky-panel{background:rgba(255,255,255,.02)}
.sky-on{background:transparent;color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35)}
.sky-sess{background:rgba(255,255,255,.05);transition:background .2s}
.sky-sess:hover{background:rgba(255,255,255,.09)}
.sky-modebtn{border-color:rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:rgba(255,255,255,.6);transition:background .2s,color .2s,scale .15s}
.sky-modebtn:hover{color:#fff}
.sky-modebtn:active{scale:.95}
.sky-modebtn[aria-pressed="true"]{background:#fff;color:#000;border-color:transparent;animation:sky-pop .3s cubic-bezier(.3,1.6,.5,1)}
.sky-capsule.sky-island{background:#000;border:1px solid rgba(255,255,255,.16);border-radius:34px;box-shadow:0 30px 90px rgba(0,0,0,.85),inset 0 1px 0 rgba(255,255,255,.08);animation:sky-island-in .78s cubic-bezier(.16,1.35,.3,1)}
.sky-island-halo{left:-25%;top:-90%;width:150%;height:280%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.22),transparent 35%,rgba(255,255,255,.12),transparent 70%);filter:blur(34px);opacity:.55;animation:sky-spin 7s linear infinite}
.sky-capsule.sky-island::before{content:"";position:absolute;left:50%;top:50%;width:140px;height:64px;margin:-32px 0 0 -70px;border-radius:999px;border:1px solid rgba(255,255,255,.4);pointer-events:none;animation:sky-ring 1.9s cubic-bezier(.2,.7,.2,1) infinite}
.sky-capsule.sky-island::after{display:none}
.sky-island-inner{position:relative;z-index:1;animation:sky-rise .7s cubic-bezier(.16,1,.3,1) both}
.sky-island-title{font-size:30px;font-weight:800;letter-spacing:.12em;background:none;-webkit-background-clip:border-box;background-clip:border-box;color:#fff;-webkit-text-fill-color:#fff;text-shadow:none}
.sky-island-sub{color:rgba(255,255,255,.52);letter-spacing:.02em}
.sky-island-btn{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.18)!important;color:#fff!important;transition:background .2s,color .2s,scale .15s}
.sky-island-btn:hover{background:#fff!important;color:#000!important}
.sky-island-btn:active{scale:.94}
.sky-island-voice{display:flex;align-items:flex-start;gap:9px;margin-top:9px;min-width:0;font-size:13px;font-weight:550;color:#fff;letter-spacing:.01em}
.sky-island-vtext{min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.45;flex:1 1 auto}
.sky-wave{flex:none;display:inline-flex;align-items:center;gap:2.5px;height:17px;margin-top:1px}
.sky-wave i{display:block;width:2.5px;height:100%;border-radius:2px;background:#fff;animation:sky-wave .9s ease-in-out infinite}
.sky-wave i:nth-child(2){animation-delay:-.7s}.sky-wave i:nth-child(3){animation-delay:-.5s}.sky-wave i:nth-child(4){animation-delay:-.3s}.sky-wave i:nth-child(5){animation-delay:-.6s}.sky-wave i:nth-child(6){animation-delay:-.4s}.sky-wave i:nth-child(7){animation-delay:-.8s}
.sky-capsule.sky-island--listening::before{border-color:rgba(255,255,255,.65);animation-duration:1.3s}
@keyframes sky-sheen{0%{transform:translateX(-120%)}55%,100%{transform:translateX(120%)}}
@keyframes sky-pop{0%{scale:.86}60%{scale:1.07}100%{scale:1}}
@keyframes sky-rise{0%{opacity:0;translate:0 10px}100%{opacity:1;translate:0 0}}
@keyframes sky-ring{0%{scale:.8;opacity:.55}100%{scale:7.5;opacity:0}}
@keyframes sky-wave{0%,100%{scale:1 .3}50%{scale:1 1}}
@keyframes sky-blink{0%{opacity:1}50%{opacity:.2}100%{opacity:1}}
.sky-sec .sky-btn--primary{background:var(--dsw-alias-label-primary,#111);color:var(--dsw-alias-bg-base,#fff);border-color:transparent}
.sky-sec .sky-btn--primary:hover{background:var(--dsw-alias-label-primary,#111);filter:none;opacity:.86}
.sky-sec .sky-switch[aria-checked="true"]{background:var(--dsw-alias-label-primary,#111)}
.sky-sec .sky-seg button[aria-checked="true"]{background:var(--dsw-alias-label-primary,#111);color:var(--dsw-alias-bg-base,#fff);box-shadow:none}
.sky-sec .sky-lane-card--fast,.sky-sec .sky-lane-card--deep{border-top:3px solid var(--dsw-alias-label-primary,#111)}
.sky-sec .sky-lane-card[data-active="true"]{box-shadow:inset 0 0 0 1px var(--dsw-alias-label-primary,#111)}
.sky-sec .sky-badge,.sky-sec .sky-badge--ok,.sky-sec .sky-badge--accent,.sky-sec .sky-badge--warn,.sky-sec .sky-badge--err{background:transparent;color:var(--dsw-alias-label-secondary,#5b6470);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l2,rgba(127,127,127,.3))}
.sky-sec .sky-preset[aria-pressed="true"],.sky-sec .sky-effchip[aria-pressed="true"]{background:var(--dsw-alias-label-primary,#111);border-color:transparent;color:var(--dsw-alias-bg-base,#fff)}
.sky-sec .sky-btn--danger{color:var(--dsw-alias-label-primary,#111);border-color:var(--dsw-alias-label-primary,#111)}
.sky-sec .sky-btn--danger:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.sky-sec .sky-banner--err,.sky-sec .sky-banner--ok,.sky-sec .sky-banner--info{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08));border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.3))}
.sky-navbtn-dot{background:#fff}
.sky-navbtn[data-active="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));color:var(--dsw-alias-label-primary,#1f2328);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l2,rgba(127,127,127,.3))}
`;
		const monoTagId = "dsh-skyline/mono.css";
		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css=' + JSON.stringify(monoTagId) + ']') === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-skyline";
			tag.dataset.pluginCss = monoTagId;
			tag.textContent = "";
			document.head.appendChild(tag);
		}

		function Switch({ checked, label, disabled, onChange }) {
			return h("button", { type: "button", role: "switch", className: "sky-switch", "aria-checked": !!checked, "aria-label": label, disabled: !!disabled, onClick: () => onChange(!checked) });
		}
		function Row({ label, hint, children }) {
			return h("div", { className: "sky-row" }, h("div", { className: "sky-row-label" }, h("b", null, label), hint ? h("span", null, hint) : null), children);
		}
		function Badge({ tone, children }) { return h("span", { className: cx("sky-badge", tone && "sky-badge--" + tone) }, children); }
		function Banner({ tone, children }) { return h("div", { className: cx("sky-banner", "sky-banner--" + (tone || "info")), role: tone === "err" ? "alert" : "status" }, children); }

		function joinProviders(registered, directory, namespaces) {
			const active = new Set((registered || []).map((p) => p && p.id));
			const declared = new Set((directory || []).map((e) => e && e.provider));
			const rows = [];
			for (const entry of directory || []) {
				if (!entry || !entry.provider) continue;
				const ns = namespaces[entry.settingsNs];
				const path = Array.isArray(entry.settingsPath) ? entry.settingsPath : [];
				const profile = ns ? (path.length ? readPath(ns.value, path) : ns.value) : undefined;
				const userProfile = ns ? (path.length ? readPath(ns.user, path) : ns.user) : undefined;
				const configured = ns !== undefined && (path.length === 0 || profile !== undefined);
				const removable = ns !== undefined && path.length > 0 && hasPath(ns.user, path) && !hasPath(ns.base, path);
				const adapter = !ns ? "unknown" : path.length === 0 ? "whole" : path[0] === "providers" && path.length === 2 ? (entry.declared === true ? "pi-custom" : "pi-catalog") : "other";
				rows.push({
					provider: entry.provider, displayName: entry.displayName || entry.provider, settingsNs: entry.settingsNs, settingsPath: path,
					active: active.has(entry.provider), declared: entry.declared, defaultBaseURL: entry.defaultBaseURL, nativeAuth: entry.nativeAuth, error: entry.error,
					configured, removable, namespace: ns, adapter,
					profile: profile && typeof profile === "object" ? profile : undefined,
					userProfile: userProfile && typeof userProfile === "object" ? userProfile : undefined,
					apiKeyEnv: profile && typeof profile === "object" && typeof profile.apiKeyEnv === "string" && profile.apiKeyEnv ? profile.apiKeyEnv : undefined,
				});
			}
			for (const p of registered || []) {
				if (!p || !p.id || declared.has(p.id)) continue;
				rows.push({ provider: p.id, displayName: p.name || p.id, settingsNs: "", settingsPath: [], active: true, configured: true, removable: false, adapter: "live", namespace: undefined, profile: undefined, userProfile: undefined });
			}
			rows.sort((a, b) => (a.provider === "deepseek-official" ? 0 : 1) - (b.provider === "deepseek-official" ? 0 : 1));
			return rows;
		}

		function LaneCard({ t, lane, snap, v, groups, active, busy, onSelect, onActivate, dshDefault }) {
			const pKey = lane + "Provider", mKey = lane + "Model", eKey = lane + "Effort";
			const provider = v(pKey), model = v(mKey), effort = v(eKey);
			const groupList = groups.filter((g) => g && g.id);
			const group = groupList.find((g) => g.id === provider);
			const models = group && Array.isArray(group.models) ? group.models : [];
			const modelInfo = models.find((m) => m && m.id === model);
			const efforts = modelInfo && modelInfo.reasoning && Array.isArray(modelInfo.reasoning.efforts) ? modelInfo.reasoning.efforts : [];
			const ready = !!snap && snap.status === "ready" && snap.writable !== false;
			const pickProvider = (next) => { onSelect(pKey, next); if (next !== provider) { onSelect(mKey, ""); onSelect(eKey, ""); } };
			const pickModel = (next) => {
				onSelect(mKey, next);
				const info = models.find((m) => m && m.id === next);
				const list = info && info.reasoning && Array.isArray(info.reasoning.efforts) ? info.reasoning.efforts : [];
				if (effort && !list.some((e) => e.id === effort)) onSelect(eKey, "");
			};
			return h("div", { className: cx("sky-lane-card", "sky-lane-card--" + lane), "data-active": active ? "true" : "false" },
				h("div", { className: "sky-lane-head" },
					h("span", { className: "sky-lane-title" }, h("span", { className: "sky-lane-icon" }, h(Icon, { name: lane === "fast" ? "bolt" : "layers", size: 13 })), t("lane." + lane)),
					active ? h(Badge, { tone: "accent" }, t("lane.current")) : null,
					h("span", { className: "sky-lane-sub" }, t("lane." + lane + "Tag"))),
				h("p", { className: "sky-lane-desc" }, t("lane." + lane + "Desc")),
				h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("lane.provider")),
					h("select", { className: "sky-select", value: provider, disabled: !ready, "aria-label": t("lane.provider"), onChange: (e) => pickProvider(e.target.value) },
						h("option", { value: "" }, t("lane.pickProvider")),
						groupList.map((g) => h("option", { value: g.id, key: g.id }, (g.name || g.id) + " (" + g.id + ")")),
						provider && !groupList.some((g) => g.id === provider) ? h("option", { value: provider }, provider + " · " + t("lane.unset")) : null)),
				h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("lane.model")),
					h("select", { className: "sky-select", value: model, disabled: !ready, "aria-label": t("lane.model"), onChange: (e) => pickModel(e.target.value) },
						h("option", { value: "" }, t("lane.pickModel")),
						models.map((m) => h("option", { value: m.id, key: m.id }, m.name && m.name !== m.id ? m.name + " (" + m.id + ")" : m.id)),
						model && !models.some((m) => m.id === model) ? h("option", { value: model }, model) : null)),
				h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("lane.effort")),
					h("select", { className: "sky-select", value: effort, disabled: !ready, "aria-label": t("lane.effort"), onChange: (e) => onSelect(eKey, e.target.value) },
						h("option", { value: "" }, t("lane.effortDefault")),
						efforts.map((ef) => h("option", { value: ef.id, key: ef.id }, ef.name && ef.name !== ef.id ? ef.name + " (" + ef.id + ")" : ef.id)),
						effort && !efforts.some((ef) => ef.id === effort) ? h("option", { value: effort }, effort) : null)),
				!groups.length ? h("p", { className: "sky-note sky-warn" }, t("lane.noDshModels")) : null,
				h("div", { className: "sky-lane-foot", style: { gap: "6px" } },
					dshDefault && (provider !== dshDefault.provider || model !== dshDefault.model) ? h("button", { type: "button", className: "sky-btn sky-btn--sm sky-btn--ghost", disabled: !ready, title: dshDefault.provider + " / " + dshDefault.model + (dshDefault.reasoningEffort ? " · " + dshDefault.reasoningEffort : ""), onClick: () => { onSelect(pKey, dshDefault.provider); onSelect(mKey, dshDefault.model); onSelect(eKey, dshDefault.reasoningEffort || ""); } }, t("lane.useDshDefault")) : null,
					h("button", { type: "button", className: "sky-btn sky-btn--primary sky-btn--sm", disabled: !ready || active, onClick: () => onActivate(lane) },
						active ? h(Icon, { name: "check", size: 13 }) : null, active ? t("lane.current") : busy === lane ? t("lane.activating") : t("lane.activate"))));
		}

		function OfficialCard({ t, row, credentials, groups, writable, api, onNotice, onReload }) {
			const ns = row.namespace;
			const ref = row.apiKeyEnv || "DEEPSEEK_API_KEY";
			const cred = credentials ? credentials[ref] : undefined;
			const initialBase = ns && hasPath(ns.user, ["baseURL"]) ? String(readPath(ns.user, ["baseURL"]) ?? "") : "";
			const [keyDraft, setKeyDraft] = useState("");
			const [baseDraft, setBaseDraft] = useState(initialBase);
			const [busy, setBusy] = useState(false);
			const [msg, setMsg] = useState(null);
			const groupList = (groups || []).filter((g) => g && g.id === row.provider);
			const models = groupList.length && Array.isArray(groupList[0].models) ? groupList[0].models : [];
			const disabled = !writable || busy;
			const save = async () => {
				if (busy) return;
				setMsg(null);
				const keyVal = keyDraft.trim();
				const baseRaw = baseDraft.trim();
				const baseChanged = baseRaw !== initialBase;
				if (!keyVal && !baseChanged) { setMsg({ tone: "info", text: t("prov.nothingChanged") }); return; }
				if (keyVal) { const bad = apiKeyFailure(keyVal); if (bad) { setMsg({ tone: "err", text: t("key." + bad) }); return; } }
				if (baseChanged && baseRaw && !isHttpUrl(baseRaw)) { setMsg({ tone: "err", text: t("err.baseURL") }); return; }
				if (!ns) { setMsg({ tone: "err", text: t("prov.noNamespace") }); return; }
				setBusy(true);
				try {
					if (keyVal) {
						const r = await api.setCredential(ref, keyVal);
						if (!r || r.ok === false) { setMsg({ tone: "err", text: t("err.keySave") + "：" + ((r && r.error && r.error.message) || "") }); return; }
						setKeyDraft("");
					}
					if (baseChanged) {
						const ops = baseRaw ? [{ op: "set", path: ["baseURL"], value: baseRaw }] : [{ op: "unset", path: ["baseURL"] }];
						const r = await api.mutateSettings(row.settingsNs, ops, ns.revision);
						if (!r || r.ok === false) { setMsg({ tone: "err", text: (r && r.error && r.error.message) || t("err.saveFailed") }); return; }
					}
					onNotice(t("official.saved"));
					await onReload();
				} catch (error) { setMsg({ tone: "err", text: (error && error.message) || String(error) }); }
				finally { setBusy(false); }
			};
			return h("div", { className: "sky-prov" },
				h("div", { className: "sky-prov-head" },
					h("span", { className: "sky-prov-name" }, t("prov.official")),
					h("span", { className: "sky-code" }, row.provider),
					h(Badge, { tone: row.active ? "accent" : undefined }, row.active ? t("prov.active") : t("prov.inactive")),
					h(Badge, { tone: row.configured ? "ok" : "warn" }, row.configured ? t("prov.configured") : t("prov.notConfigured")),
					cred && cred.configured ? h(Badge, { tone: "ok" }, t("prov.keyStored")) : h(Badge, { tone: "warn" }, t("prov.keyMissing"))),
				h("p", { className: "sky-note" }, t("official.desc")),
				msg ? h(Banner, { tone: msg.tone === "ok" ? "ok" : msg.tone === "info" ? "info" : "err" }, msg.text) : null,
				h("div", { className: "sky-grid2" },
					h("div", { className: "sky-field" },
						h("span", { className: "sky-field-label" }, t("prov.keyLabel") + " · " + ref),
						h("input", { className: "sky-input", type: "password", autoComplete: "off", spellCheck: false, value: keyDraft, disabled, placeholder: t("prov.keyPlaceholderKeep"), onChange: (e) => setKeyDraft(e.target.value) }),
						h("span", { className: "sky-note" }, cred && cred.configured ? t("official.keyStatus") + "：" + t("prov.keyStoredDetail") + (cred.masked ? " · " + cred.masked : "") + (cred.source ? " · " + cred.source : "") : t("prov.keyMissingDetail") + " · " + t("prov.keyHintNew"))),
					h("div", { className: "sky-field" },
						h("span", { className: "sky-field-label" }, t("prov.baseURL")),
						h("input", { className: "sky-input", type: "text", autoComplete: "off", spellCheck: false, value: baseDraft, disabled, placeholder: t("official.basePlaceholder"), onChange: (e) => setBaseDraft(e.target.value) }),
						h("span", { className: "sky-note" }, t("official.baseHint")))),
				h("div", { className: "sky-prov-actions" },
					h("button", { type: "button", className: "sky-btn sky-btn--primary sky-btn--sm", disabled, onClick: save }, busy ? t("prov.saving") : t("prov.save")),
					h("span", { className: "sky-spacer" }),
					models.length ? h("span", { className: "sky-note" }, t("official.modelsReady") + "：" + models.map((m) => m.id + (m.reasoning && m.reasoning.efforts && m.reasoning.efforts.length ? " [" + m.reasoning.efforts.map((e) => e.id).join("/") + "]" : "")).join("、")) : h("span", { className: "sky-note" }, t("official.modelsEmpty"))));
		}

		function ProviderRowCard({ t, row, data, onEdit, onDelete, confirming, onAskDelete, onCancelDelete, deleting }) {
			const profile = row.profile || {};
			const creds = data.credentials || {};
			const ref = row.apiKeyEnv || deriveKeyRef(row.provider);
			const cred = creds[ref];
			const hasExplicitKey = !!row.apiKeyEnv;
			const list = Array.isArray(profile.models) ? profile.models : [];
			const endpoint = profile.baseURL || row.defaultBaseURL || "";
			const protocol = profile.api ? (PROTOCOL_LABEL[profile.api] || profile.api) : t("prov.protocolDefault");
			const modelsText = list.length ? list.length + "：" + list.map((m) => m && m.id).filter(Boolean).join("、") : t("prov.defaultCatalog");
			const isCatalog = row.adapter === "pi-catalog";
			const editable = !!row.namespace;
			return h("div", { className: "sky-prov" },
				h("div", { className: "sky-prov-head" },
					h("span", { className: "sky-prov-name" }, row.displayName || row.provider),
					h("span", { className: "sky-code" }, row.provider),
					h(Badge, { tone: row.active ? "accent" : undefined }, row.active ? t("prov.active") : t("prov.inactive")),
					row.configured ? h(Badge, { tone: "ok" }, t("prov.configured")) : h(Badge, { tone: "warn" }, t("prov.notConfigured")),
					(hasExplicitKey ? cred && cred.configured : cred && cred.configured) ? h(Badge, { tone: "ok" }, t("prov.keyStored")) : (row.configured && !hasExplicitKey ? null : h(Badge, { tone: "warn" }, t("prov.keyMissing")))),
				!row.configured && isCatalog ? h("p", { className: "sky-note" }, t("prov.catalogNote")) : null,
				h("div", { className: "sky-prov-detail" },
					h("span", null, h("span", { className: "sky-dk" }, t("prov.protocol")), protocol),
					h("span", null, h("span", { className: "sky-dk" }, t("prov.baseURL")), endpoint || t("prov.defaultEndpoint")),
					h("span", null, h("span", { className: "sky-dk" }, t("prov.models")), modelsText),
					h("span", null, h("span", { className: "sky-dk" }, t("prov.keyLabel")), ref + " · " + (cred && cred.configured ? t("prov.keyStoredDetail") + (cred.masked ? " " + cred.masked : "") : t("prov.keyMissingDetail")))),
				row.error ? h("p", { className: "sky-note sky-warn" }, row.error) : null,
				confirming ? h(Banner, { tone: "err" }, h("div", { className: "sky-flex" },
					h("span", { className: "sky-grow" }, t("prov.deleteConfirm") + " · " + row.provider),
					h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: deleting, onClick: onCancelDelete }, t("prov.cancel")),
					h("button", { type: "button", className: "sky-btn sky-btn--danger sky-btn--sm", disabled: deleting, onClick: onDelete }, deleting ? t("prov.deleting") : t("prov.confirmDelete")))) : null,
				h("div", { className: "sky-prov-actions" },
					editable ? h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: deleting, onClick: onEdit }, row.configured ? t("prov.edit") : isCatalog ? t("prov.configureKey") : t("prov.edit")) : null,
					row.removable && editable ? (confirming ? null : h("button", { type: "button", className: "sky-btn sky-btn--danger sky-btn--sm", disabled: deleting || data.writable === false, onClick: onAskDelete }, t("prov.delete"))) : null));
		}

		function modelDraft(m) {
			const r = m && typeof m.reasoningEfforts === "object" && m.reasoningEfforts !== null ? m.reasoningEfforts : null;
			return { key: uid(), id: m && typeof m.id === "string" ? m.id : "", name: m && typeof m.name === "string" ? m.name : "", ctx: m && typeof m.contextWindow === "number" ? String(m.contextWindow) : "", maxTok: m && typeof m.maxTokens === "number" ? String(m.maxTokens) : "", image: !!(m && Array.isArray(m.input) && m.input.includes("image")), efforts: r ? ALL_LEVELS.filter((lv) => Object.prototype.hasOwnProperty.call(r, lv)) : [] };
		}
		function modelDraftFromDiscovered(it) {
			const input = Array.isArray(it.inputModalities) ? it.inputModalities : [];
			return { key: uid(), id: String(it.id), name: typeof it.name === "string" && it.name !== it.id ? it.name : "", ctx: typeof it.contextWindow === "number" ? String(it.contextWindow) : "", maxTok: typeof it.maxTokens === "number" ? String(it.maxTokens) : "", image: input.includes("image"), efforts: [] };
		}
		function uniqRoute(base, taken) {
			if (!base) return "";
			if (!taken.includes(base)) return base;
			for (let i = 2; i < 100; i++) { const next = base + "-" + i; if (!taken.includes(next)) return next; }
			return base + "-" + uid();
		}

		function ProviderEditor({ t, editor, data, writable, api, taken, onClose, onNotice, onReload }) {
			const isNew = editor.mode === "new";
			const row = isNew ? null : editor.row;
			const catalogNative = !!row && row.adapter === "pi-catalog";
			const openedRevision = useRef(editor.revision ?? 0);
			const initRef = useRef(null);
			if (initRef.current === null) {
				if (isNew) {
					const preset = PRESETS.find((p) => p.id === (editor.preset || "openai")) || PRESETS[0];
					initRef.current = { presetId: preset.id, route: uniqRoute(preset.route, taken), displayName: preset.displayName || "", protocol: preset.protocol || "openai-completions", baseURL: preset.baseURL || "", models: (preset.models || []).map(modelDraft), hasModels: true };
				} else {
					const raw = row.userProfile || row.profile || {};
					const list = Array.isArray(raw.models) ? raw.models : [];
					initRef.current = { presetId: "", route: row.provider, displayName: typeof raw.displayName === "string" ? raw.displayName : "", protocol: typeof raw.api === "string" ? raw.api : "", baseURL: typeof raw.baseURL === "string" ? raw.baseURL : "", models: list.map(modelDraft), hasModels: Array.isArray(raw.models) };
				}
			}
			const start = initRef.current;
			const rawBase = !isNew ? (row.userProfile || row.profile || {}) : {};
			const [presetId, setPresetId] = useState(start.presetId);
			const [route, setRoute] = useState(start.route);
			const [displayName, setDisplayName] = useState(start.displayName);
			const [protocol, setProtocol] = useState(start.protocol);
			const [baseURL, setBaseURL] = useState(start.baseURL);
			const [keyDraft, setKeyDraft] = useState("");
			const [customModels, setCustomModels] = useState(isNew ? true : start.hasModels);
			const [models, setModels] = useState(start.models);
			const [discovered, setDiscovered] = useState(null);
			const [failure, setFailure] = useState(null);
			const [committed, setCommitted] = useState(false);
			const [busy, setBusy] = useState(false);
			const [discovering, setDiscovering] = useState(false);
			const creds = (data && data.credentials) || {};
			const keyRef = isNew ? (ROUTE_RE.test(route) ? deriveKeyRef(route) : "…") : (row.apiKeyEnv || deriveKeyRef(row.provider));
			const credInfo = !isNew ? creds[keyRef] : null;
			const locked = committed || busy;
			const disabled = !writable || locked;
			const levels = levelsFor(protocol);
			const useModels = isNew || !catalogNative || customModels;
			const presetProto = PRESETS.find((p) => p.protocol === protocol);

			const applyPreset = (preset) => {
				if (!isNew || locked) return;
				setPresetId(preset.id);
				setRoute(uniqRoute(preset.route, taken));
				setDisplayName(preset.displayName || "");
				setProtocol(preset.protocol || "openai-completions");
				setBaseURL(preset.baseURL || "");
				setModels((preset.models || []).map(modelDraft));
				setCustomModels(true);
				setDiscovered(null);
				setFailure(null);
			};
			const patchModel = (key, patch) => setModels((prev) => prev.map((m) => m.key === key ? { ...m, ...patch } : m));
			const toggleEffort = (key, lv) => setModels((prev) => prev.map((m) => m.key === key ? { ...m, efforts: m.efforts.includes(lv) ? m.efforts.filter((x) => x !== lv) : ALL_LEVELS.filter((x) => x === lv || m.efforts.includes(x)) } : m));
			const addModel = () => setModels((prev) => [...prev, modelDraft({})]);
			const addDiscovered = (items) => {
				setModels((prev) => {
					const have = new Set(prev.map((m) => m.id.trim()).filter(Boolean));
					const next = prev.filter((m) => m.id.trim() !== "" || m.name.trim() !== "" || m.ctx.trim() !== "" || m.maxTok.trim() !== "" || m.image || m.efforts.length > 0);
					for (const it of items) {
						if (!it || !it.id || have.has(String(it.id))) continue;
						have.add(String(it.id));
						next.push(modelDraftFromDiscovered(it));
					}
					return next;
				});
				setCustomModels(true);
			};

			const discover = async () => {
				if (discovering) return;
				const base = baseURL.trim(), proto = protocol.trim();
				if (!catalogNative && !isHttpUrl(base)) { setDiscovered({ status: "error", error: t("err.baseURL") }); return; }
				setDiscovering(true);
				setDiscovered({ status: "loading", items: [] });
				try {
					const request = {};
					if (!isNew) request.provider = row.provider;
					if (base) request.baseURL = base;
					if (proto) request.api = proto;
					const kv = keyDraft.trim();
					if (kv) request.apiKey = kv;
					const res = await api.discoverModels(PI_AI_NS, request);
					if (!res || res.ok === false) setDiscovered({ status: "error", error: (res && res.error && res.error.message) || t("err.discoverFailed") });
					else setDiscovered({ status: "ready", items: Array.isArray(res.value) ? res.value : [] });
				} catch (error) { setDiscovered({ status: "error", error: (error && error.message) || String(error) }); }
				finally { setDiscovering(false); }
			};

			const validate = () => {
				const proto = protocol.trim(), base = baseURL.trim(), kv = keyDraft.trim();
				if (isNew) {
					if (!ROUTE_RE.test(route)) return t("err.route");
					if (taken.includes(route)) return t("err.routeTaken");
					if (!PROTOCOLS.includes(proto)) return t("err.protocol");
				} else if (!catalogNative && !PROTOCOLS.includes(proto)) return t("err.protocol");
				if (base && !isHttpUrl(base)) return t("err.baseURL");
				if (!catalogNative && !base) return t("err.baseURLRequired");
				if (useModels) {
					if (models.length === 0) return t("err.modelsEmpty");
					const seen = new Set();
					for (const m of models) {
						const id = m.id.trim();
						if (!id) return t("err.modelId");
						if (seen.has(id)) return t("err.modelDup");
						seen.add(id);
						for (const raw of [m.ctx.trim(), m.maxTok.trim()]) if (raw && (!/^\d+$/.test(raw) || Number(raw) < 1)) return t("err.modelNumber");
					}
				}
				if (kv) { const bad = apiKeyFailure(kv); if (bad) return t("key." + bad); }
				if (protocolNeedsKey(proto) && !kv && !(credInfo && credInfo.configured)) return t("key.required");
				return null;
			};

			const buildProfile = (ref, kv) => {
				const profile = isNew ? {} : { ...rawBase };
				const name = displayName.trim();
				if (name) profile.displayName = name; else delete profile.displayName;
				const keepRef = isNew ? (kv ? ref : "") : (row.apiKeyEnv || (kv ? ref : ""));
				if (keepRef) profile.apiKeyEnv = keepRef; else delete profile.apiKeyEnv;
				const proto = protocol.trim(), base = baseURL.trim();
				if (proto) profile.api = proto; else delete profile.api;
				if (base) profile.baseURL = base; else delete profile.baseURL;
				if (useModels) {
					profile.models = models.map((m) => {
						const out = { id: m.id.trim() };
						if (m.name.trim()) out.name = m.name.trim();
						if (m.ctx.trim()) out.contextWindow = Number(m.ctx.trim());
						if (m.maxTok.trim()) out.maxTokens = Number(m.maxTok.trim());
						out.input = m.image ? ["text", "image"] : ["text"];
						if (m.efforts.length) { const eff = {}; for (const lv of ALL_LEVELS) if (m.efforts.includes(lv)) eff[lv] = null; out.reasoningEfforts = eff; }
						return out;
					});
				} else delete profile.models;
				return profile;
			};

			const save = async () => {
				if (busy) return;
				const invalid = validate();
				if (invalid) { setFailure({ kind: "form", text: invalid }); return; }
				setFailure(null);
				setBusy(true);
				try {
					const kv = keyDraft.trim();
					if (!committed) {
						const res = await api.mutateSettings(PI_AI_NS, [{ op: "set", path: ["providers", route], value: buildProfile(keyRef, kv) }], openedRevision.current);
						if (!res || res.ok === false) {
							const code = res && res.error ? res.error.code : "";
							setFailure(code === "settings/conflict" ? { kind: "conflict", text: t("err.conflict") } : { kind: "form", text: (res && res.error && res.error.message) || t("err.saveFailed") });
							return;
						}
						setCommitted(true);
					}
					if (kv) {
						const r = await api.setCredential(keyRef, kv);
						if (!r || r.ok === false) { setFailure({ kind: "form", text: t("err.keySave") + "：" + ((r && r.error && r.error.message) || "") }); return; }
					}
					onNotice(t(isNew ? "notice.providerAdded" : "notice.providerSaved"));
					onClose(true);
				} catch (error) { setFailure({ kind: "form", text: (error && error.message) || String(error) }); }
				finally { setBusy(false); }
			};

			const protoOptions = [];
			if (catalogNative) protoOptions.push(h("option", { value: "", key: "" }, t("prov.protocolDefault")));
			for (const p of PROTOCOLS) protoOptions.push(h("option", { value: p, key: p }, PROTOCOL_LABEL[p] || p));
			if (protocol && !PROTOCOLS.includes(protocol)) protoOptions.push(h("option", { value: protocol, key: protocol }, protocol));
			const basePlaceholder = catalogNative ? (row.defaultBaseURL || t("prov.defaultEndpoint")) : (presetProto && presetProto.baseURL) || t("editor.basePlaceholder");
			const keyNote = !isNew
				? t("editor.keyStatusExisting") + (credInfo && credInfo.configured ? t("prov.keyStoredDetail") + (credInfo.masked ? " " + credInfo.masked : "") : t("prov.keyMissingDetail")) + " · " + t("editor.keyWillSaveAs") + keyRef
				: t("editor.keyWillSaveAs") + keyRef + " · " + t("prov.keyHintNew");

			return h("div", { className: "sky-editor" },
				h("div", { className: "sky-editor-head" },
					h("span", { className: "sky-h3" }, isNew ? t("editor.new") : t("editor.edit") + " · " + row.provider),
					h("span", { className: "sky-spacer" }),
					h("button", { type: "button", className: "sky-btn sky-btn--sm sky-btn--ghost", disabled: busy, onClick: () => onClose(false) }, t("editor.cancel"))),
				isNew ? h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("editor.preset")),
					h("div", { className: "sky-presets" }, PRESETS.map((p) => h("button", { key: p.id, type: "button", className: "sky-preset", "aria-pressed": presetId === p.id, disabled: locked, onClick: () => applyPreset(p) }, t(p.nameKey))))) : null,
				!writable ? h(Banner, { tone: "err" }, t("readOnly")) : null,
				committed ? h(Banner, { tone: "info" }, t("editor.committedHint")) : null,
				failure ? h(Banner, { tone: failure.kind === "conflict" ? "info" : "err" }, failure.text, failure.kind === "conflict" ? h("button", { type: "button", className: "sky-btn sky-btn--sm", style: { marginLeft: "8px" }, onClick: onReload }, t("editor.reload")) : null) : null,
				h("div", { className: "sky-grid2" },
					h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("prov.route")),
						h("input", { className: "sky-input", type: "text", autoComplete: "off", spellCheck: false, value: route, disabled: disabled || !isNew, placeholder: t("editor.routePlaceholder"), onChange: (e) => { setRoute(e.target.value.trim().toLowerCase()); if (isNew) setPresetId(""); } }),
						isNew ? h("span", { className: "sky-note" }, t("editor.routeHint")) : null),
					h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("prov.displayName")),
						h("input", { className: "sky-input", type: "text", autoComplete: "off", spellCheck: false, value: displayName, disabled, placeholder: t("editor.namePlaceholder"), onChange: (e) => setDisplayName(e.target.value) }))),
				h("div", { className: "sky-grid2" },
					h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("prov.protocol")),
						h("select", { className: "sky-select", value: protocol, disabled, onChange: (e) => { setProtocol(e.target.value); setFailure(null); } }, protoOptions),
						h("span", { className: "sky-note" }, t("editor.protocolHint"))),
					h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("prov.baseURL")),
						h("input", { className: "sky-input", type: "text", autoComplete: "off", spellCheck: false, value: baseURL, disabled, placeholder: basePlaceholder, onChange: (e) => setBaseURL(e.target.value) }))),
				h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("prov.keyLabel") + " · " + keyRef),
					h("input", { className: "sky-input", type: "password", autoComplete: "off", spellCheck: false, value: keyDraft, disabled: !writable || busy, placeholder: !isNew && credInfo && credInfo.configured ? t("prov.keyPlaceholderKeep") : t("prov.keyPlaceholderNew"), onChange: (e) => setKeyDraft(e.target.value) }),
					h("span", { className: "sky-note" }, keyNote)),
				catalogNative ? h("label", { className: "sky-check" }, h("input", { type: "checkbox", checked: customModels, disabled, onChange: (e) => setCustomModels(e.target.checked) }), t("editor.customModels")) : null,
				useModels ? h("div", { className: "sky-models" },
					h("div", { className: "sky-flex" },
						h("span", { className: "sky-field-label" }, t("editor.modelsTitle")),
						h("span", { className: "sky-spacer" }),
						h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: disabled || discovering || protocolNeedsKey(protocol) && !keyDraft.trim() && !(credInfo && credInfo.configured), onClick: discover }, discovering ? t("editor.discovering") : t("editor.discover")),
						h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: locked, onClick: addModel }, t("editor.addModel"))),
					h("span", { className: "sky-note" }, t("editor.modelsHint")),
					models.length === 0 ? h("p", { className: "sky-note" }, t("editor.noModels")) : null,
					models.map((m) => h("div", { className: "sky-modelrow", key: m.key },
						h("div", { className: "sky-mrow-top" },
							h("input", { className: "sky-input sky-input--sm sky-input--id", type: "text", autoComplete: "off", spellCheck: false, value: m.id, disabled, placeholder: t("editor.modelId"), "aria-label": t("editor.modelId"), onChange: (e) => patchModel(m.key, { id: e.target.value }) }),
							h("input", { className: "sky-input sky-input--sm", type: "text", autoComplete: "off", spellCheck: false, value: m.name, disabled, placeholder: t("editor.modelName"), "aria-label": t("editor.modelName"), onChange: (e) => patchModel(m.key, { name: e.target.value }) }),
							h("button", { type: "button", className: "sky-btn sky-btn--sm sky-btn--ghost", disabled: locked, title: t("editor.removeModel"), "aria-label": t("editor.removeModel"), onClick: () => setModels((prev) => prev.filter((x) => x.key !== m.key)) }, h(Icon, { name: "x", size: 13 }))),
						h("div", { className: "sky-mrow-mid" },
							h("label", null, t("editor.contextWindow"), h("input", { className: "sky-input sky-input--sm", type: "text", inputMode: "numeric", value: m.ctx, disabled, placeholder: "—", onChange: (e) => patchModel(m.key, { ctx: e.target.value.replace(/[^\d]/g, "") }) })),
							h("label", null, t("editor.maxTokens"), h("input", { className: "sky-input sky-input--sm", type: "text", inputMode: "numeric", value: m.maxTok, disabled, placeholder: "—", onChange: (e) => patchModel(m.key, { maxTok: e.target.value.replace(/[^\d]/g, "") }) })),
							h("label", { className: "sky-check" }, h("input", { type: "checkbox", checked: m.image, disabled, onChange: (e) => patchModel(m.key, { image: e.target.checked }) }), t("editor.imageInput"))),
						h("div", { className: "sky-mrow-eff" }, h("span", null, t("editor.efforts")), levels.map((lv) => h("button", { key: lv, type: "button", className: "sky-effchip", "aria-pressed": m.efforts.includes(lv), disabled: locked, onClick: () => toggleEffort(m.key, lv) }, lv))))),
					discovered && discovered.status !== "loading" ? h("div", { className: "sky-discover" },
						discovered.status === "error" ? h("p", { className: "sky-note sky-warn" }, t("err.discoverFailed") + " " + discovered.error) : h("div", { className: "sky-flex" },
							h("span", { className: "sky-field-label" }, t("editor.discoveredTitle")),
							h("span", { className: "sky-spacer" }),
							discovered.items.length ? h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: locked, onClick: () => addDiscovered(discovered.items) }, t("editor.discoveredAddAll")) : null),
						discovered.status === "ready" ? (discovered.items.length === 0 ? h("p", { className: "sky-note" }, t("editor.discoveredNone")) : h("div", { className: "sky-discover-list" }, discovered.items.map((it) => { const added = models.some((m) => m.id.trim() === it.id); return h("button", { key: it.id, type: "button", className: "sky-discover-item", disabled: locked || added, onClick: () => addDiscovered([it]) }, it.name && it.name !== it.id ? it.name + " (" + it.id + ")" : it.id, added ? " ✓" : " +"); }))) : null) : null) : null,
				h("div", { className: "sky-flex" },
					h("span", { className: "sky-spacer" }),
					h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: busy, onClick: () => onClose(false) }, t("editor.cancel")),
					h("button", { type: "button", className: "sky-btn sky-btn--primary sky-btn--sm", disabled: !writable || busy, onClick: save }, busy ? t("prov.saving") : committed ? t("editor.retryKey") : t("editor.save"))));
		}

		// ------------------------------------------------------- Invisible bridge
		// No in-page capsule is rendered; this headless component only reacts to system-island clicks
		// and brings the dedicated "电脑操控" session forward whenever voice input wakes the island.
		function Bridge(props) {
			const { t, useSkyline, openComputer, openSettings } = props;
			const snap = useSkyline((v) => v);
			const ready = !!snap && snap.status === "ready";
			const val = (key) => ready && snap.value && snap.value[key] !== undefined && snap.value[key] !== null ? snap.value[key] : DEFAULTS[key];
			const lastActionRef = useRef(null);
			const lastWakeRef = useRef(null);
			useEffect(() => {
				let disposed = false, timer = 0;
				const showComputer = () => {
					try {
						const res = typeof openComputer === "function" ? openComputer(val("computerSessionId"), t("cua.title"), t("cua.title")) : null;
						if (res && typeof res.catch === "function") res.catch(() => {});
					} catch {}
				};
				const tick = async () => {
					window.clearTimeout(timer);
					if (disposed) return;
					try {
						if (typeof document === "undefined" || !document.hidden) {
							const res = await fetch("/skyline/api/wake", { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
							if (res.ok) {
								const data = await res.json();
								const w = data && data.ok ? (data.wake || data) : null;
								if (w && w.action && typeof w.action.id === "number") {
									if (lastActionRef.current === null) lastActionRef.current = w.action.id;
									else if (w.action.id > lastActionRef.current) {
										lastActionRef.current = w.action.id;
										if (w.action.kind === "computer") showComputer();
										else if (w.action.kind === "settings") { try { openSettings(); } catch {} }
									}
								}
								if (w && typeof w.seq === "number") {
									if (lastWakeRef.current === null) lastWakeRef.current = w.seq;
									else if (w.seq > lastWakeRef.current) {
										lastWakeRef.current = w.seq;
										showComputer();
									}
								}
							}
						}
					} catch {}
					if (!disposed) timer = window.setTimeout(tick, 500);
				};
				tick();
				return () => { disposed = true; window.clearTimeout(timer); };
			}, [ready, snap]);
			return null;
		}

		// ------------------------------------------------------------------ Section
		function SidebarComputerButton(props) {
			const { wide, t, useSkyline, useSessions, openComputer } = props;
			const snap = useSkyline((v) => v);
			const storedId = snap && snap.value && typeof snap.value.computerSessionId === "string" ? snap.value.computerSessionId : "";
			const currentId = useSessions((state) => {
				const by = state && state.byId ? state.byId : {};
				for (const id of Object.keys(by)) {
					const row = by[id];
					if (row && row.retainedBy && row.retainedBy.mainView > 0) return id;
				}
				return "";
			});
			const label = t("cua.title");
			const active = !!storedId && currentId === storedId;
			const onClick = () => {
				try {
					const res = typeof openComputer === "function" ? openComputer(storedId, label, t("cua.title")) : null;
					if (res && typeof res.catch === "function") res.catch(() => {});
				} catch {}
			};
			return h("button", { type: "button", className: cx("sky-navbtn", !wide && "sky-navbtn--rail"), "data-active": active ? "true" : "false", "aria-label": label, title: label, onClick },
				h(Icon, { name: "desktop", size: 16 }),
				wide ? h("span", { className: "sky-navbtn-label" }, label) : null,
				wide && active ? h("span", { className: "sky-navbtn-dot", "aria-hidden": "true" }) : null);
		}

		function MultiModelCard({ t, v, groups, ready, setPref, activeLane, dshDefault }) {
			const multiHeadStyle = { alignItems: "flex-start", flexWrap: "nowrap" };
			const multiTitleStyle = { flex: "1 1 auto" };
			const stored = String(v("multiModelChannels") || "[]");
			const [channels, setChannels] = useState(() => parseMultiChannels(stored));
			const lastSynced = useRef(stored);
			useEffect(() => {
				if (stored === lastSynced.current) return;
				lastSynced.current = stored;
				setChannels(parseMultiChannels(stored));
			}, [stored]);
			const commit = (next) => {
				const list = (Array.isArray(next) ? next : []).slice(0, MULTI_MODEL_MAX);
				setChannels(list);
				const json = multiChannelsJson(list);
				lastSynced.current = json;
				return setPref("multiModelChannels", json);
			};
			const patch = (id, changes, persist) => {
				const next = channels.map((c) => c.id === id ? { ...c, ...changes } : c);
				setChannels(next);
				if (persist) commit(next);
			};
			const addChannel = () => {
				if (channels.length >= MULTI_MODEL_MAX) return;
				commit([...channels, { id: uid(), provider: "", model: "", effort: "", note: "", enabled: true }]);
			};
			const enabled = v("multiModelEnabled") === true;
			const eligible = channels.filter((c) => c.enabled !== false && c.provider && c.model);
			const lane = activeLane === "deep" ? "deep" : "fast";
			const laneProvider = v(lane + "Provider"), laneModel = v(lane + "Model"), laneEffort = v(lane + "Effort");
			const mainText = laneProvider && laneModel
				? laneProvider + " / " + laneModel + (laneEffort ? " · " + laneEffort : "") + " (" + t("multi.mainCurrent") + ")"
				: (dshDefault && dshDefault.provider && dshDefault.model
					? dshDefault.provider + " / " + dshDefault.model + (dshDefault.reasoningEffort ? " · " + dshDefault.reasoningEffort : "") + " (" + t("multi.mainFallback") + ")"
					: t("multi.mainFallback"));
			const groupList = (groups || []).filter((g) => g && g.id);
			const readyCount = eligible.length;
			return h("div", { className: "sky-card" },
				h("div", { className: "sky-card-head", style: multiHeadStyle },
					h("div", { className: "sky-card-title", style: multiTitleStyle },
						h("div", { className: "sky-flex" },
							h("h3", { className: "sky-h3" }, t("sec.multiModel")),
							h(Badge, { tone: "warn" }, t("multi.beta"))),
						h("p", null, t("multi.hint"))),
					h(Switch, { checked: enabled, label: t("multi.enabled"), disabled: !ready, onChange: (next) => setPref("multiModelEnabled", next) })),
				h("p", { className: "sky-note sky-warn", role: "note" }, t("multi.betaNote")),
				!enabled ? h("p", { className: "sky-note" }, t("multi.offHint")) : null,
				enabled && readyCount === 0 ? h("p", { className: "sky-note sky-warn" }, t("multi.needChannel")) : null,
				h("div", { className: "sky-row" },
					h("div", { className: "sky-row-label" }, h("b", null, t("multi.main")), h("span", null, t("multi.mainHint"))),
					h("span", { className: "sky-note", style: { textAlign: "right", maxWidth: "58%" } }, mainText)),
				h("div", { className: "sky-flex" },
					h("span", { className: "sky-field-label" }, t("multi.channels")),
					h("span", { className: "sky-spacer" }),
					h("span", { className: "sky-note" }, eligible.length + " / " + MULTI_MODEL_MAX),
					h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: !ready || channels.length >= MULTI_MODEL_MAX, onClick: addChannel }, t("multi.add"))),
				channels.length === 0 ? h("p", { className: "sky-note" }, t("multi.none")) : null,
				channels.map((channel, index) => {
					const group = groupList.find((g) => g.id === channel.provider);
					const models = group && Array.isArray(group.models) ? group.models : [];
					const modelInfo = models.find((m) => m && m.id === channel.model);
					const efforts = modelInfo && modelInfo.reasoning && Array.isArray(modelInfo.reasoning.efforts) ? modelInfo.reasoning.efforts : [];
					const uses = recognizeUses(channel.note, t);
					const pickProvider = (next) => patch(channel.id, { provider: next, model: next === channel.provider ? channel.model : "", effort: "" }, true);
					const pickModel = (next) => {
						const info = models.find((m) => m && m.id === next);
						const list = info && info.reasoning && Array.isArray(info.reasoning.efforts) ? info.reasoning.efforts : [];
						patch(channel.id, { model: next, effort: list.some((e) => e.id === channel.effort) ? channel.effort : "" }, true);
					};
					return h("div", { className: "sky-prov", key: channel.id, style: { padding: "11px 12px" } },
						h("div", { className: "sky-prov-head" },
							h("span", { className: "sky-code" }, t("multi.channel") + " " + (index + 1)),
							channel.provider && channel.model
								? h(Badge, { tone: "accent" }, channel.provider + "/" + channel.model)
								: h(Badge, { tone: "warn" }, t("multi.incomplete")),
							h("span", { className: "sky-spacer" }),
							h(Switch, { checked: channel.enabled !== false, label: t("multi.channel") + " " + (index + 1), disabled: !ready, onChange: (next) => patch(channel.id, { enabled: next }, true) }),
							h("button", { type: "button", className: "sky-btn sky-btn--sm sky-btn--danger", disabled: !ready, title: t("multi.remove"), "aria-label": t("multi.remove"), onClick: () => commit(channels.filter((c) => c.id !== channel.id)) }, h(Icon, { name: "trash", size: 12 }))),
						h("div", { className: "sky-grid2" },
							h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("multi.provider")),
								h("select", { className: "sky-select", value: channel.provider, disabled: !ready, "aria-label": t("multi.provider"), onChange: (e) => pickProvider(e.target.value) },
									h("option", { value: "" }, t("lane.pickProvider")),
									groupList.map((g) => h("option", { value: g.id, key: g.id }, (g.name || g.id) + " (" + g.id + ")")),
									channel.provider && !groupList.some((g) => g.id === channel.provider) ? h("option", { value: channel.provider }, channel.provider) : null)),
							h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("multi.model")),
								h("select", { className: "sky-select", value: channel.model, disabled: !ready, "aria-label": t("multi.model"), onChange: (e) => pickModel(e.target.value) },
									h("option", { value: "" }, t("lane.pickModel")),
									models.map((m) => h("option", { value: m.id, key: m.id }, m.name && m.name !== m.id ? m.name + " (" + m.id + ")" : m.id)),
									channel.model && !models.some((m) => m.id === channel.model) ? h("option", { value: channel.model }, channel.model) : null))),
						h("div", { className: "sky-grid2" },
							h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("multi.effort")),
								h("select", { className: "sky-select", value: channel.effort, disabled: !ready, "aria-label": t("multi.effort"), onChange: (e) => patch(channel.id, { effort: e.target.value }, true) },
									h("option", { value: "" }, t("multi.effortDefault")),
									efforts.map((ef) => h("option", { value: ef.id, key: ef.id }, ef.name && ef.name !== ef.id ? ef.name + " (" + ef.id + ")" : ef.id)),
									channel.effort && !efforts.some((ef) => ef.id === channel.effort) ? h("option", { value: channel.effort }, channel.effort) : null)),
							h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("multi.note")),
								h("input", { className: "sky-input", type: "text", spellCheck: false, autoComplete: "off", defaultValue: channel.note, disabled: !ready, maxLength: MULTI_MODEL_NOTE_MAX, placeholder: t("multi.notePlaceholder"), onChange: (e) => patch(channel.id, { note: e.target.value }, false), onBlur: (e) => commit(channels.map((c) => c.id === channel.id ? { ...c, note: e.target.value } : c)), onKeyDown: (e) => { if (e.key === "Enter") e.target.blur(); } }))),
						h("div", { className: "sky-flex" },
							h("span", { className: "sky-field-label" }, t("multi.recognized")),
							uses.length ? uses.map((tag) => h("span", { key: tag, className: "sky-code" }, tag)) : h("span", { className: "sky-note" }, "—")));
				}),
				h("p", { className: "sky-note" }, t("multi.max") + (groupList.length === 0 ? " · " + t("lane.noDshModels") : "")));
		}

		function Section(props) {
			const { t: baseT, useSkyline, useSessions, write, api, openComputer } = props;
			const snap = useSkyline((v) => v);
			const sessionsSnap = typeof useSessions === "function" ? useSessions((s) => s) : null;
			const [uiLanguage, setUiLanguage] = useState(() => window.localStorage.getItem("skyline.locale") || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en"));
			const t = (key) => (uiLanguage === "zh" ? zh[key] : en[key]) || baseT(key);
			const ready = !!snap && snap.status === "ready";
			const v = (key) => ready && snap.value && snap.value[key] !== undefined && snap.value[key] !== null ? snap.value[key] : DEFAULTS[key];
			const baseOf = (key) => snap && snap.base && typeof snap.base === "object" && snap.base[key] !== undefined ? snap.base[key] : DEFAULTS[key];
			const [msg, setMsg] = useState(null);
			const flashMsg = useCallback((text, tone) => setMsg({ text, tone: tone || "ok" }), []);
			const setPref = (key, next) => {
				if (!ready) { flashMsg(t("readOnly"), "err"); return Promise.resolve(false); }
				let p;
				try { p = write(key, next, baseOf(key)); } catch { flashMsg(t("saveFailed"), "err"); return Promise.resolve(false); }
				return Promise.resolve(p).then((ok) => { if (ok === false) flashMsg(t("saveFailed"), "err"); return ok; }, () => { flashMsg(t("saveFailed"), "err"); return false; });
			};
			const commitGlass = (next) => {
				const n = Math.max(0, Math.min(100, Math.round(Number(next) || 0)));
				setGlassDraft(n);
				window.clearTimeout(glassTimer.current);
				glassTimer.current = window.setTimeout(() => {
					Promise.resolve(setPref("glassTransparency", n)).then((ok) => {
						if (ok === false) setGlassDraft(null);
						else window.setTimeout(() => setGlassDraft((cur) => (cur === n ? null : cur)), 700);
					});
				}, 140);
			};
			const [data, setData] = useState(null);
			const [status, setStatus] = useState("loading");
			const [loadError, setLoadError] = useState(null);
			const [editor, setEditor] = useState(null);
			const [laneHint, setLaneHint] = useState(null);
			const laneSeq = useRef(0);
			const [confirmDel, setConfirmDel] = useState(null);
			const [busyDel, setBusyDel] = useState(null);
			const [provMsg, setProvMsg] = useState(null);
			const [mem, setMem] = useState(null);
			const [memBusy, setMemBusy] = useState(false);
			const [wakeInfo, setWakeInfo] = useState(null);
			const [mics, setMics] = useState([]);
			const [glassDraft, setGlassDraft] = useState(null);
			const [langPacks, setLangPacks] = useState({ loading: false, packs: [], offline: false, error: "" });
			const [langBusy, setLangBusy] = useState("");
			const [langMsg, setLangMsg] = useState(null);
			const [updateInfo, setUpdateInfo] = useState(null);
			const [updateBusy, setUpdateBusy] = useState(false);
			const glassTimer = useRef(0);
			const genRef = useRef(0);
			const reloadTimer = useRef(0);

			const load = useCallback(async () => {
				const gen = ++genRef.current;
				try {
					const [descR, cfgR, regR, catR] = await Promise.all([
						api.describeSettings(),
						api.listConfigurableProviders(),
						api.listProviders().catch(() => null),
						api.modelsCatalog().catch(() => null),
					]);
					if (!descR || descR.ok === false) throw new Error((descR && descR.error && descR.error.message) || "settings describe failed");
					if (!cfgR || cfgR.ok === false) throw new Error((cfgR && cfgR.error && cfgR.error.message) || "provider directory failed");
					const namespaces = {};
					for (const view of descR.value.namespaces || []) if (view && view.ns) namespaces[view.ns] = view;
					const registered = regR && regR.ok ? regR.value || [] : [];
					const catalog = catR && catR.ok ? catR.value : null;
					const rows = joinProviders(registered, cfgR.value || [], namespaces);
					const refs = new Set();
					for (const row of rows) {
						if (row.apiKeyEnv) refs.add(row.apiKeyEnv);
						else refs.add(deriveKeyRef(row.provider));
						for (const env of (row.nativeAuth && row.nativeAuth.env) || []) refs.add(env);
					}
					if (namespaces["llm-deepseek"]) { const k = readPath(namespaces["llm-deepseek"].value, ["apiKeyEnv"]); refs.add(typeof k === "string" && k ? k : "DEEPSEEK_API_KEY"); }
					const allRefs = [...refs].filter((r) => typeof r === "string" && r.length > 0);
					const credentials = {};
					let credError = null;
					for (let i = 0; i < allRefs.length; i += 64) {
						try {
							const r = await api.describeCredentials(allRefs.slice(i, i + 64));
							if (r && r.ok) Object.assign(credentials, r.value || {});
							else if (!credError) credError = (r && r.error && r.error.message) || "credentials describe failed";
						} catch (error) { if (!credError) credError = (error && error.message) || String(error); }
					}
					if (gen !== genRef.current) return;
					setData({ rows, namespaces, catalog, credentials, credError, writable: descR.value.writable !== false });
					setStatus("ready");
					setLoadError(null);
				} catch (error) {
					if (gen !== genRef.current) return;
					setLoadError((error && error.message) || String(error));
					setStatus((prev) => prev === "ready" ? "ready" : "error");
				}
			}, [api]);

			useEffect(() => { load(); }, [load]);
			useEffect(() => {
				const off = api.subscribe(["settings/document-updated", "credentials/reference-updated", "credentials/record-updated", "llm/adapters-updated", "llm/models-updated"], () => {
					window.clearTimeout(reloadTimer.current);
					reloadTimer.current = window.setTimeout(() => { load(); }, 350);
				});
				return () => { window.clearTimeout(reloadTimer.current); if (typeof off === "function") off(); };
			}, [api, load]);
			const loadMemory = useCallback(() => { Promise.resolve().then(() => api.getMemory()).then((d) => setMem(d), () => {}); }, [api]);
			useEffect(() => { loadMemory(); }, [loadMemory]);
			const loadLanguagePacks = useCallback(() => {
				setLangPacks((cur) => Object.assign({}, cur, { loading: true }));
				Promise.resolve().then(() => api.getLanguagePacks()).then((d) => {
					setLangPacks({ loading: false, packs: d && Array.isArray(d.packs) ? d.packs : [], offline: !!(d && d.offline), error: (d && d.error) || "" });
				}, (error) => setLangPacks({ loading: false, packs: [], offline: true, error: (error && error.message) || String(error) }));
			}, [api]);
			useEffect(() => { loadLanguagePacks(); }, [loadLanguagePacks]);
			const installLanguagePack = (id, label) => {
				if (langBusy) return;
				setLangBusy(id);
				setLangMsg(null);
				Promise.resolve().then(() => api.installLanguagePack(id)).then(() => {
					setLangMsg({ tone: "ok", text: (label || id) + " · " + t("langPacks.downloaded") });
					try { if (typeof window.__skylineReloadLocales === "function") window.__skylineReloadLocales(); } catch {}
					loadLanguagePacks();
				}, (error) => setLangMsg({ tone: "err", text: t("langPacks.downloadFailed") + ((error && error.message) || String(error)) })).finally(() => setLangBusy(""));
			};
			const checkUpdate = () => {
				if (updateBusy) return;
				setUpdateBusy(true);
				setUpdateInfo({ state: "checking" });
				Promise.resolve().then(() => api.checkUpdate()).then((d) => {
					setUpdateInfo({ state: d && d.hasUpdate ? "found" : "latest", latest: (d && d.latest) || "", url: (d && d.url) || REPO_URL + "/releases" });
				}, (error) => setUpdateInfo({ state: "failed", error: (error && error.message) || String(error) })).finally(() => setUpdateBusy(false));
			};
			const openRepo = (url) => {
				try {
					const target = new URL(String(url || REPO_URL), window.location.href);
					if (target.protocol !== "https:" && target.protocol !== "http:") return;
					window.open(target.toString(), "_blank", "noopener,noreferrer");
				} catch {}
			};
			useEffect(() => {
				let disposed = false;
				const pull = () => { Promise.resolve().then(() => api.getWake()).then((d) => { if (!disposed) setWakeInfo(d); }, () => {}); };
				pull();
				const id = window.setInterval(pull, 400);
				return () => { disposed = true; window.clearInterval(id); };
			}, [api]);
			useEffect(() => {
				let disposed = false;
				Promise.resolve().then(() => api.listMics()).then((d) => { if (!disposed && d && Array.isArray(d.devices)) setMics(d.devices); }, () => {});
				return () => { disposed = true; };
			}, [api]);

			const groups = (data && data.catalog && Array.isArray(data.catalog.groups)) ? data.catalog.groups : [];
			const rows = data ? data.rows : [];
			const officialRows = rows.filter((r) => r.adapter === "whole" && r.settingsNs === "llm-deepseek");
			const piRows = rows.filter((r) => r.adapter === "pi-custom" || r.adapter === "pi-catalog").slice().sort((a, b) => (Number(b.configured) - Number(a.configured)) || (Number(b.active) - Number(a.active)));
			// Thinking lanes are populated exclusively from DSH's own model catalog (no Skyline-side fallbacks).
			const laneGroups = groups
				.filter((g) => g && g.id && Array.isArray(g.models) && g.models.length > 0)
				.map((g) => ({ id: g.id, name: g.name || g.id, models: g.models.slice() }));
			const dshDefault = (() => {
				const d = data && data.catalog && data.catalog.default ? data.catalog.default : null;
				if (!d || typeof d.provider !== "string" || typeof d.model !== "string" || !d.provider || !d.model) return null;
				return { provider: d.provider, model: d.model, reasoningEffort: typeof d.reasoningEffort === "string" ? d.reasoningEffort : "" };
			})();
			const passiveRows = rows.filter((r) => !(r.adapter === "whole" && r.settingsNs === "llm-deepseek") && r.adapter !== "pi-custom" && r.adapter !== "pi-catalog");
			const piNs = data && data.namespaces ? data.namespaces[PI_AI_NS] : undefined;
			// Channels imported straight from DSH: only providers that are configured, active or expose catalog models.
			const channels = (() => {
				const map = new Map();
				for (const row of rows) {
					if (!row || !row.provider || row.provider === "deepseek-account") continue;
					if (row.adapter === "live" || row.adapter === "other" || row.adapter === "unknown") continue;
					const g = laneGroups.find((x) => x.id === row.provider);
					const inCatalog = !!(g && Array.isArray(g.models) && g.models.length > 0);
					if (!row.configured && !row.active && !inCatalog) continue;
					const models = inCatalog ? g.models.map((m) => m.id).filter(Boolean) : (row.profile && Array.isArray(row.profile.models) ? row.profile.models.map((m) => m && m.id).filter(Boolean) : []);
					map.set(row.provider, { id: row.provider, name: row.displayName || row.provider, active: !!row.active, group: inCatalog, models, note: row.error || "" });
				}
				return [...map.values()];
			})();

			const storedLane = v("activeLane") === "deep" ? "deep" : "fast";
			const shownLane = laneHint && storedLane !== laneHint ? laneHint : storedLane;
			useEffect(() => {
				if (!laneHint) return undefined;
				if (storedLane === laneHint) { setLaneHint(null); return undefined; }
				const id = window.setTimeout(() => setLaneHint((cur) => cur === laneHint ? null : cur), 8000);
				return () => window.clearTimeout(id);
			}, [laneHint, storedLane]);
			const activateLane = (lane) => {
				const provider = v(lane + "Provider"), model = v(lane + "Model"), effort = v(lane + "Effort");
				if (!provider || !model) { flashMsg(t("lane.needModel"), "err"); return; }
				const seq = ++laneSeq.current;
				// Optimistic: reflect the switch at once, then run the three writes in parallel.
				setLaneHint(lane);
				flashMsg(t("lane.switched") + " " + t("lane." + lane), "ok");
				const sid = api.preferredSession();
				const activateReq = fetch("/skyline/api/lanes/activate", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ lane, provider, model, ...(effort ? { reasoningEffort: effort } : {}) }) })
					.then(async (r) => { const res = await r.json().catch(() => null); if (!r.ok || !res || !res.ok) throw new Error((res && res.error) || ("HTTP " + r.status)); return res; });
				const prefReq = Promise.resolve().then(() => write("activeLane", lane, baseOf("activeLane")));
				const sessionReq = sid
					? Promise.resolve().then(() => api.selectModel({ sessionId: sid, provider, model, ...(effort ? { reasoningEffort: effort } : {}) })).catch((error) => ({ ok: false, error: { message: (error && error.message) || String(error) } }))
					: Promise.resolve(null);
				activateReq.catch((error) => {
					if (seq !== laneSeq.current) return;
					flashMsg(t("lane.activateFailed") + "：" + ((error && error.message) || String(error)), "err");
					if (v("activeLane") !== lane) setLaneHint(null);
				});
				prefReq.then((ok) => { if (ok === false && seq === laneSeq.current) flashMsg(t("saveFailed"), "warn"); }, () => { if (seq === laneSeq.current) flashMsg(t("saveFailed"), "warn"); });
				sessionReq.then((out) => { if (out && out.ok === false && seq === laneSeq.current) flashMsg(t("lane.sessionFail") + "：" + ((out.error && out.error.message) || ""), "warn"); });
			};
			const startNew = () => {
				if (!piNs) { setProvMsg({ tone: "err", text: t("prov.noNamespace") }); return; }
				setProvMsg(null);
				setConfirmDel(null);
				setEditor({ mode: "new", preset: "openai", revision: piNs.revision });
			};
			const startEdit = (row) => {
				setProvMsg(null);
				setConfirmDel(null);
				setEditor({ mode: "edit", row, revision: row.namespace ? row.namespace.revision : 0 });
			};
			const deleteProvider = async (row) => {
				if (busyDel) return;
				setBusyDel(row.provider);
				try {
					if (!row.namespace) throw new Error(t("prov.noNamespace"));
					const res = await api.mutateSettings(row.settingsNs, [{ op: "unset", path: row.settingsPath }], row.namespace.revision);
					if (!res || res.ok === false) { setProvMsg({ tone: "err", text: (res && res.error && res.error.message) || t("err.deleteFailed") }); return; }
					const ref = row.apiKeyEnv || deriveKeyRef(row.provider);
					if (ref === deriveKeyRef(row.provider)) {
						try { const info = data && data.credentials ? data.credentials[ref] : null; if (info && info.configured && info.writable !== false) await api.unsetCredential(ref); } catch {}
					}
					setConfirmDel(null);
					setProvMsg({ tone: "ok", text: t("notice.providerRemoved") });
					await load();
				} catch (error) { setProvMsg({ tone: "err", text: (error && error.message) || String(error) }); }
				finally { setBusyDel(null); }
			};

			const editorNode = editor && data ? h(ProviderEditor, {
				key: (editor.mode === "new" ? "new" : "edit-" + editor.row.provider) + "@" + (editor.revision ?? 0),
				t, editor, data, writable: data.writable !== false, api,
				taken: rows.map((r) => r.provider),
				onClose: (saved) => { setEditor(null); if (saved) load(); },
				onNotice: (text) => setProvMsg({ tone: "ok", text }),
				onReload: () => { setEditor(null); load(); },
			}) : null;

			const sidNow = (() => { try { return api.preferredSession(); } catch { return null; } })();
			const sessionRow = sessionsSnap && sessionsSnap.byId && sidNow ? sessionsSnap.byId[sidNow] : null;
			const msSel = sessionRow && sessionRow.projectionValues && sessionRow.projectionValues.modelSelection
				? (sessionRow.projectionValues.modelSelection.next || sessionRow.projectionValues.modelSelection.lastUsed)
				: null;
			const applyThinkingLevel = async (level) => {
				if (!ready) { flashMsg(t("readOnly"), "err"); return; }
				const effortMap = { short: "low", long: "high", max: "max" };
				const effort = effortMap[level] || "high";
				const ok = await setPref("thinkingLevel", level);
				if (ok === false) return;
				const base = msSel || dshDefault;
				const provider = base && base.provider ? base.provider : "deepseek-account";
				const model = base && base.model ? base.model : "deepseek-flash";
				try {
					const r = await fetch("/skyline/api/lanes/activate", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ provider, model, reasoningEffort: effort }) });
					const j = await r.json().catch(() => null);
					if (!r.ok || !j || !j.ok) throw new Error((j && j.error) || ("HTTP " + r.status));
				} catch (error) { flashMsg(t("think.applyFailed") + "：" + ((error && error.message) || String(error)), "err"); return; }
				const sid = sidNow || (() => { try { return api.preferredSession(); } catch { return null; } })();
				if (sid) {
					try {
						const out = await api.selectModel({ sessionId: sid, provider, model, reasoningEffort: effort });
						if (out && out.ok === false) throw new Error((out.error && out.error.message) || "");
					} catch (error) { flashMsg(t("lane.sessionFail") + "：" + ((error && error.message) || String(error)), "err"); return; }
				}
				flashMsg(t("think.applied") + " " + t("think." + level) + " · " + model + (sid ? "" : "（" + t("lane.defaultOnly") + "）"), "ok");
			};
			const memOp = (op, extra, okText) => {
				if (memBusy) return;
				setMemBusy(true);
				Promise.resolve().then(() => api.memoryOp(op, extra)).then((d) => {
					if (d) setMem(d);
					if (okText) flashMsg(okText, "ok");
				}, (error) => flashMsg(t("mem.failed") + "：" + ((error && error.message) || String(error)), "err")).finally(() => setMemBusy(false));
			};
			const thinkLevel = ["short", "long", "max"].includes(v("thinkingLevel")) ? v("thinkingLevel") : "short";
			const reasoningMode = ["single", "multi", "super"].includes(v("reasoningMode")) ? v("reasoningMode") : "single";
			const computerMode = v("computerMode") === "visual" ? "visual" : "shell";
			return h("div", { className: "sky-sec" },
				h("div", { className: "sky-sec-head" },
					h("h2", { className: "sky-h2" }, t("title")),
					h("button", { type: "button", className: "sky-btn sky-btn--sm sky-btn--ghost", disabled: status === "loading", onClick: () => load() }, t("refresh"))),
				h("p", { className: "sky-lead" }, t("intro")),
				status === "loading" && !data ? h(Banner, { tone: "info" }, t("loading")) : null,
				loadError ? h(Banner, { tone: "err" }, t("err.loadFailed") + " " + loadError + " ", h("button", { type: "button", className: "sky-btn sky-btn--sm", onClick: () => load() }, t("retry"))) : null,
				snap && snap.status === "unavailable" ? h(Banner, { tone: "err" }, t("readOnly")) : null,
				msg ? h(Banner, { tone: msg.tone === "ok" ? "ok" : msg.tone === "warn" ? "info" : "err" }, msg.text) : null,
				// 1. Thinking chain
				h("div", { className: "sky-card" },
					h("div", { className: "sky-card-title" }, h("h3", { className: "sky-h3" }, t("sec.think")), h("p", null, t("sec.thinkHint"))),
					h("div", { className: "sky-seg", role: "radiogroup", "aria-label": t("sec.think") },
						["short", "long", "max"].map((lv) => h("button", { key: lv, type: "button", role: "radio", "aria-checked": thinkLevel === lv, disabled: !ready, onClick: () => applyThinkingLevel(lv) }, t("think." + lv)))),
					h("p", { className: "sky-note" }, t("think." + thinkLevel + "Hint")),
					h("div", { className: "sky-row" },
						h("div", { className: "sky-row-label" }, h("b", null, t("reason.label")), h("span", null, t("reason." + reasoningMode + "Hint"))),
						h("div", { className: "sky-seg", role: "radiogroup", "aria-label": t("reason.label") },
							["single", "multi", "super"].map((m) => h("button", { key: m, type: "button", role: "radio", "aria-checked": reasoningMode === m, disabled: !ready, onClick: () => setPref("reasoningMode", m) }, t("reason." + m))))),
					reasoningMode !== "single" ? h(Row, { label: t("reason.maxAgents"), hint: t("reason.maxAgentsHint") },
						h("div", { className: "sky-flex", style: { alignItems: "center" } },
							h("input", { key: "agents-" + Math.max(1, Math.min(128, Math.round(Number(v("maxAgents")) || 8))), className: "sky-input", type: "number", min: 1, max: 128, step: 1, style: { width: "92px" }, defaultValue: String(Math.max(1, Math.min(128, Math.round(Number(v("maxAgents")) || 8)))), disabled: !ready, "aria-label": t("reason.maxAgents"), onBlur: (e) => { const n = Math.max(1, Math.min(128, Math.round(Number(e.target.value) || 8))); e.target.value = String(n); if (n !== Number(v("maxAgents"))) setPref("maxAgents", n); }, onKeyDown: (e) => { if (e.key === "Enter") e.target.blur(); } }),
							h("span", { className: "sky-note" }, "/ 128"))) : null),
				// 1b. Multi-model strategy (Beta)
				h(MultiModelCard, { t, v, groups: laneGroups, ready, setPref, activeLane: storedLane, dshDefault }),
				// 2. Computer workflow
				h("div", { className: "sky-card" },
					h("div", { className: "sky-card-title" }, h("h3", { className: "sky-h3" }, t("sec.app")), h("p", null, t("sec.appHint"))),
					h("div", { className: "sky-seg", role: "radiogroup", "aria-label": t("sec.app") },
						["shell", "visual"].map((m) => h("button", { key: m, type: "button", role: "radio", "aria-checked": computerMode === m, disabled: !ready, onClick: () => setPref("computerMode", m) }, t("computer." + m)))),
					h("p", { className: "sky-note" }, t("computer." + computerMode + "Hint"))),
				// 3. Dynamic island look & sound
				h("div", { className: "sky-card" },
					h("div", { className: "sky-card-title" }, h("h3", { className: "sky-h3" }, t("sec.island")), h("p", null, t("sec.islandHint"))),
					h("div", null,
						h(Row, { label: t("island.glass"), hint: t("island.glassHint") }, h(Switch, { checked: v("liquidGlass") !== false, label: t("island.glass"), disabled: !ready, onChange: (next) => setPref("liquidGlass", next) })),
						h(Row, { label: t("island.transparency"), hint: t("island.transparencyHint") },
							h("div", { className: "sky-range" + (v("liquidGlass") === false || !ready ? " sky-range--off" : "") },
								h("input", { type: "range", min: "0", max: "100", step: "1", value: glassDraft !== null ? glassDraft : Number(v("glassTransparency") ?? 60), disabled: !ready || v("liquidGlass") === false, "aria-label": t("island.transparency"), onChange: (e) => commitGlass(e.target.value) }),
								h("span", { className: "sky-range-val" }, (glassDraft !== null ? glassDraft : Number(v("glassTransparency") ?? 60)) + "%"))),
						h(Row, { label: t("island.sound"), hint: t("island.soundHint") }, h(Switch, { checked: v("islandSound") !== false, label: t("island.sound"), disabled: !ready, onChange: (next) => setPref("islandSound", next) })))),
				// 4. Memory stays compact; detailed files live in the folder.
				h("details", { className: "sky-card sky-fold" },
					h("summary", null, h("span", null, t("sec.memory"))),
					h("div", { className: "sky-fold-body" },
						h("div", { className: "sky-flex" },
							h("span", { className: "sky-grow sky-note" }, t("sec.memoryHint")),
							h(Switch, { checked: v("memoryEnabled") !== false, label: t("sec.memory"), disabled: !ready, onChange: (next) => { setPref("memoryEnabled", next); window.setTimeout(loadMemory, 700); } })),
						h("p", { className: "sky-note", style: { wordBreak: "break-all" } }, mem && (mem.dir || mem.path) || ""),
						h("div", { className: "sky-flex" },
							h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: !ready || memBusy, onClick: () => Promise.resolve(api.memoryDirectory("open")).catch((e) => flashMsg(String(e.message || e), "err")) }, t("mem.openFolder")),
							h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: !ready || memBusy, onClick: () => { const path = window.prompt(t("mem.folderPrompt"), mem && mem.dir || ""); if (path !== null && path.trim()) Promise.resolve(api.memoryDirectory("set", path.trim())).then((d) => { setMem(d); loadMemory(); flashMsg(t("mem.folderChanged"), "ok"); }, (e) => flashMsg(String(e.message || e), "err")); } }, t("mem.chooseFolder")),
							h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: !ready || memBusy, onClick: () => Promise.resolve(api.memoryDirectory("default")).then((d) => { setMem(d); loadMemory(); }, (e) => flashMsg(String(e.message || e), "err")) }, t("mem.defaultFolder"))),
						h("p", { className: "sky-note" }, mem && mem.profileName ? t("mem.current") + ": " + mem.profileName : t("mem.noRoutines")),
						h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: memBusy, onClick: loadMemory }, t("refresh")))),
				// 5. Observation mode + watch defaults (collapsed)
				h("details", { className: "sky-card sky-fold" },
					h("summary", null, h("span", null, t("sec.modes")), h("span", { className: "sky-note" }, t("sec.modesHint"))),
					h("div", { className: "sky-fold-body" },
					h("div", { className: "sky-row" },
						h("div", { className: "sky-row-label" }, h("b", null, t("mode.label")), h("span", null, v("captureMode") === "watch" ? t("mode.watchHint") : t("mode.shotHint"))),
						h("div", { className: "sky-seg", role: "radiogroup", "aria-label": t("mode.label") }, ["screenshot", "watch"].map((m) => h("button", { key: m, type: "button", role: "radio", "aria-checked": v("captureMode") === m, disabled: !ready, onClick: () => setPref("captureMode", m) }, t("mode." + m))))),
					h(Row, { label: t("pref.watchSeconds"), hint: t("pref.watchSecondsHint") },
						h("select", { className: "sky-select", value: String(v("watchSeconds")), disabled: !ready, "aria-label": t("pref.watchSeconds"), onChange: (e) => setPref("watchSeconds", Number(e.target.value)) }, [3, 5, 8, 10, 15, 20, 30].map((n) => h("option", { key: n, value: String(n) }, n + " s")))),
					h(Row, { label: t("pref.watchInterval"), hint: t("pref.watchIntervalHint") },
						h("select", { className: "sky-select", value: String(v("watchIntervalMs")), disabled: !ready, "aria-label": t("pref.watchInterval"), onChange: (e) => setPref("watchIntervalMs", Number(e.target.value)) }, [50, 60, 80, 100, 120, 150, 200, 300, 500, 800, 1200].map((n) => h("option", { key: n, value: String(n) }, n + " ms")))))),
				// 6. Wake & voice
				h("div", { className: "sky-card" },
					h("div", { className: "sky-card-title" }, h("h3", { className: "sky-h3" }, t("sec.wake")), h("p", null, t("sec.wakeHint"))),
					h("div", null,
						h(Row, { label: t("wake.enabled"), hint: t("wake.enabledHint") }, h(Switch, { checked: v("wakeEnabled") !== false, label: t("wake.enabled"), disabled: !ready, onChange: (next) => setPref("wakeEnabled", next) })),
						h(Row, { label: t("wake.voice"), hint: t("wake.voiceHint") }, h(Switch, { checked: v("voiceWake") !== false, label: t("wake.voice"), disabled: !ready, onChange: (next) => setPref("voiceWake", next) })),
						h(Row, { label: t("wake.hotkey"), hint: t("wake.hotkeyHint") },
							h("select", { className: "sky-select", value: HOTKEYS.includes(v("hotkey")) ? v("hotkey") : HOTKEYS[0], disabled: !ready, "aria-label": t("wake.hotkey"), onChange: (e) => setPref("hotkey", e.target.value) }, HOTKEYS.map((k) => h("option", { key: k, value: k }, k)))),
						h(Row, { label: t("engine.label"), hint: t("engine.hint") },
							h("div", { className: "sky-seg", role: "radiogroup", "aria-label": t("engine.label") }, ["auto", "vosk", "system"].map((m) => h("button", { key: m, type: "button", role: "radio", "aria-checked": (v("wakeEngine") || "auto") === m, disabled: !ready, onClick: () => setPref("wakeEngine", m) }, t("engine." + m))))),
						h("p", { className: "sky-note" }, t("engine.status") + "：" + (wakeInfo && wakeInfo.offline ? (wakeInfo.offline.running ? t("engine.voskOn") + "（" + wakeInfo.offline.model + "）" : (wakeInfo.offline.available && !wakeInfo.offline.failed && wakeInfo.wakeEngine !== "system" ? t("engine.voskIdle") : (!wakeInfo.offline.available ? t("engine.voskMissing") : t("engine.sysFallback")))) + (wakeInfo.offline.lastError ? " · " + wakeInfo.offline.lastError : "") : "…")),
						h(Row, { label: t("mic.label"), hint: t("mic.hint") },
							h("select", { className: "sky-select", style: { maxWidth: "280px" }, value: String(v("micDevice") || ""), disabled: !ready, "aria-label": t("mic.label"), onChange: (e) => setPref("micDevice", e.target.value) },
								h("option", { value: "" }, t("mic.default")),
								mics.map((d) => h("option", { key: d.index, value: String(d.index) }, "#" + d.index + " · " + d.name)),
								v("micDevice") && !mics.some((d) => String(d.index) === String(v("micDevice"))) ? h("option", { value: String(v("micDevice")) }, "#" + v("micDevice")) : null)),
						h("div", { className: "sky-vu-wrap" },
							h("span", { className: "sky-vu-label" }, t("mic.level")),
							h("div", { className: "sky-vu", role: "meter", "aria-label": t("mic.level"), "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round((((wakeInfo && wakeInfo.offline && Number(wakeInfo.offline.level)) || 0)) * 100) },
								h("div", { className: "sky-vu-fill", style: { width: Math.round((((wakeInfo && wakeInfo.offline && Number(wakeInfo.offline.level)) || 0)) * 100) + "%" } })),
							h("span", { className: "sky-vu-db" }, (wakeInfo && wakeInfo.offline && Number.isFinite(wakeInfo.offline.db) ? wakeInfo.offline.db : -70) + " dB")),
						h("p", { className: "sky-note" }, t("mic.heard") + "：" + (wakeInfo && wakeInfo.offline && wakeInfo.offline.lastText ? wakeInfo.offline.lastText : t("mic.none")) + " · " + t("mic.tip")),
						h(Row, { label: t("stt.enabled"), hint: t("stt.enabledHint") }, h(Switch, { checked: v("sttEnabled") !== false, label: t("stt.enabled"), disabled: !ready, onChange: (next) => setPref("sttEnabled", next) })),
						h("div", { className: "sky-grid2" },
							h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("stt.baseURL")),
								h("input", { className: "sky-input", type: "text", spellCheck: false, autoComplete: "off", defaultValue: v("sttBaseURL"), disabled: !ready, placeholder: "https://api.deepseek.com/v1", onBlur: (e) => { const next = e.target.value.trim(); if (next && next !== v("sttBaseURL")) setPref("sttBaseURL", next); } })),
							h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("stt.model")),
								h("input", { className: "sky-input", type: "text", spellCheck: false, autoComplete: "off", defaultValue: v("sttModel"), disabled: !ready, placeholder: t("stt.modelPlaceholder"), onBlur: (e) => { const next = e.target.value.trim(); if (next !== v("sttModel")) setPref("sttModel", next); } }))),
						h("div", { className: "sky-field" }, h("span", { className: "sky-field-label" }, t("stt.apiKey")),
							h("input", { className: "sky-input", type: "password", spellCheck: false, autoComplete: "off", defaultValue: v("sttApiKey"), disabled: !ready, placeholder: t("stt.apiKeyPlaceholder"), onBlur: (e) => { const next = e.target.value.trim(); if (next !== v("sttApiKey")) setPref("sttApiKey", next); } })),
						h("p", { className: "sky-note" }, t("stt.mixHint")),
						h("p", { className: "sky-note" }, t("stt.status") + "：" + (wakeInfo && wakeInfo.stt ? (wakeInfo.stt.keyReady ? t("stt.keyOk") : t("stt.keyMissing")) + (wakeInfo.stt.lastError ? " · " + t("stt.lastError") + "：" + wakeInfo.stt.lastError : "") : "…"))),
					h("div", { className: "sky-flex" },
						h(Badge, { tone: wakeInfo && wakeInfo.hotkeyOk ? "ok" : "warn" }, t("wake.hot") + " · " + (wakeInfo && wakeInfo.hotkeyOk ? t("wake.ok") : t("wake.off"))),
						h(Badge, { tone: wakeInfo && wakeInfo.voiceReady ? "ok" : "warn" }, t("wake.voiceBadge") + " · " + (wakeInfo && wakeInfo.voiceReady ? t("wake.ok") : t("wake.off"))),
						wakeInfo && wakeInfo.installed && wakeInfo.installed.length ? h("span", { className: "sky-note" }, t("wake.installed") + "：" + wakeInfo.installed.join(" / ")) : null,
						h("span", { className: "sky-spacer" }),
						h("button", { type: "button", className: "sky-btn sky-btn--primary sky-btn--sm", onClick: () => { Promise.resolve().then(() => api.testWake()).then(() => flashMsg(t("wake.tested"), "ok"), (e) => flashMsg(t("wake.failed") + "：" + ((e && e.message) || e), "err")); } }, h(Icon, { name: "bolt", size: 12 }), t("wake.test"))),
					wakeInfo && (wakeInfo.voiceError || wakeInfo.hotkeyError) ? h("p", { className: "sky-note sky-warn" }, [wakeInfo.hotkeyError, wakeInfo.voiceError].filter(Boolean).join(" · ")) : null),
				// 7. Model channels imported from DSH (collapsed)
				h("details", { className: "sky-card sky-fold" },
					h("summary", null, h("span", null, t("sec.channels")), h("span", { className: "sky-note" }, t("sec.channelsHint"))),
					h("div", { className: "sky-fold-body" },
					h("div", { className: "sky-flex" },
						h("span", { className: "sky-grow sky-note" }, t("ch.manageHint")),
						h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: status === "loading", onClick: () => load() }, t("refresh"))),
					data && data.credError ? h("p", { className: "sky-note sky-warn" }, t("ch.credWarn")) : null,
					h("div", { className: "sky-prov-list" },
						channels.length === 0 ? h("p", { className: "sky-note" }, t("ch.empty")) : channels.map((c) => h("div", { className: "sky-prov", key: c.id, style: { padding: "11px 14px" } },
							h("div", { className: "sky-prov-head" },
								h("span", { className: "sky-prov-name" }, c.name),
								h("span", { className: "sky-code" }, c.id),
								c.group ? h(Badge, { tone: "ok" }, t("ch.ready")) : c.active ? h(Badge, { tone: "accent" }, t("ch.listed")) : h(Badge, { tone: "warn" }, t("ch.pending")),
								c.active ? h(Badge, { tone: "accent" }, t("ch.active")) : null),
							h("div", { className: "sky-prov-detail" },
								h("span", null, h("span", { className: "sky-dk" }, t("prov.models")), c.models.length ? c.models.slice(0, 10).join("、") + (c.models.length > 10 ? " …" : "") : t("ch.noModels")),
								c.note ? h("span", { className: "sky-note sky-warn" }, c.note) : null)))))),
				// 8. Desktop control (collapsed)
				h("details", { className: "sky-card sky-fold" },
					h("summary", null, h("span", null, t("sec.computer")), h("span", { className: "sky-note" }, t("sec.computerDesc"))),
					h("div", { className: "sky-fold-body" },
					h("p", { className: "sky-note" }, t("sec.computerTip")),
					h("p", { className: "sky-note" }, t("cua.hint")),
					h("div", { className: "sky-flex" },
						h("button", { type: "button", className: "sky-btn sky-btn--primary", onClick: () => {
							Promise.resolve().then(() => (typeof openComputer === "function" ? openComputer(v("computerSessionId"), t("cua.title"), t("cua.title")) : api.openComputer(v("computerSessionId"), t("cua.title"), t("cua.title")))).then((res) => {
								if (res) flashMsg(res.created ? t("cua.openedNew") : t("cua.opened"), "ok");
							}, (error) => flashMsg(t("cua.failed") + "：" + ((error && error.message) || String(error)), "err"));
						} }, h(Icon, { name: "desktop" }), t("cua.open"))),
					h(Row, { label: t("pref.autoPin"), hint: t("pref.autoPinHint") }, h(Switch, { checked: v("autoPinComputerSessions") !== false, label: t("pref.autoPin"), disabled: !ready, onChange: (next) => setPref("autoPinComputerSessions", next) })))),
				// 9. Language packs (downloaded directly from the GitHub repository)
				h("div", { className: "sky-card" },
					h(Row, { label: t("language.switcher"), hint: "English / 简体中文" }, h("div", { className: "sky-seg", role: "radiogroup", "aria-label": t("language.switcher") },
						["en", "zh"].map((id) => h("button", { key: id, type: "button", role: "radio", "aria-checked": uiLanguage === id, onClick: () => { window.localStorage.setItem("skyline.locale", id); setUiLanguage(id); } }, id === "en" ? "English" : "简体中文")))),
					h("div", { className: "sky-card-head" },
						h("div", { className: "sky-card-title" }, h("h3", { className: "sky-h3" }, t("langPacks.title")), h("p", null, t("langPacks.hint"))),
						h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: langPacks.loading, onClick: loadLanguagePacks }, langPacks.loading ? t("loading") : t("langPacks.refresh"))),
					h("p", { className: "sky-note" }, t("langPacks.integrity")),
					langMsg ? h(Banner, { tone: langMsg.tone === "ok" ? "ok" : "err" }, langMsg.text) : null,
					langPacks.offline ? h("p", { className: "sky-note sky-warn" }, t("langPacks.offline") + (langPacks.error ? " · " + langPacks.error : "")) : null,
					langPacks.loading && !langPacks.packs.length ? h("p", { className: "sky-note" }, t("langPacks.loading"))
						: langPacks.packs.length === 0 ? h("p", { className: "sky-note" }, t("langPacks.empty"))
						: h("div", { className: "sky-prov-list" }, langPacks.packs.map((p) => h("div", { key: p.id, className: "sky-prov", style: { padding: "9px 12px" } },
							h("div", { className: "sky-prov-head" },
								h("span", { className: "sky-prov-name" }, p.label || p.nativeLabel || p.id),
								h("span", { className: "sky-code" }, p.id),
						p.builtin ? h(Badge, { tone: "accent" }, t("langPacks.builtin")) : (p.installed ? h(Badge, { tone: "ok" }, t("langPacks.installed")) : null),
								h("span", { className: "sky-spacer" }),
								p.builtin ? null : h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: !!langBusy, onClick: () => installLanguagePack(p.id, p.label || p.nativeLabel || p.id) }, langBusy === p.id ? t("langPacks.downloading") : (p.installed ? t("langPacks.redownload") : t("langPacks.download")))))))),
				// Footer: credits, GitHub, update check, build info
				h("div", { className: "sky-footer" },
					h("div", { className: "sky-footer-row" },
						h("span", { className: "sky-grow" }, t("footer.credit")),
						h("button", { type: "button", className: "sky-btn sky-btn--sm", onClick: () => openRepo(REPO_URL) }, t("footer.github")),
						h("button", { type: "button", className: "sky-btn sky-btn--sm", disabled: updateBusy, onClick: checkUpdate }, updateBusy ? t("footer.checking") : t("footer.checkUpdate"))),
					updateInfo && updateInfo.state === "latest" ? h("p", { className: "sky-note" }, t("footer.upToDate") + " · v" + APP_VERSION) : null,
					updateInfo && updateInfo.state === "found" ? h("p", { className: "sky-note" }, t("footer.updateFound") + (updateInfo.latest || "") + " · ", h("button", { type: "button", className: "sky-link", onClick: () => openRepo(updateInfo.url) }, t("footer.github"))) : null,
					updateInfo && updateInfo.state === "failed" ? h("p", { className: "sky-note sky-warn" }, t("footer.updateFailed") + (updateInfo.error || "")) : null,
					h("div", { className: "sky-footer-row" },
						h("span", null, t("footer.version") + " " + APP_VERSION),
						h("span", null, "·"),
						h("span", null, t("footer.buildDate") + " " + BUILD_DATE),
						h("span", null, "·"),
						h("span", null, t("footer.securityKernel") + " " + SECURITY_KERNEL_VERSION + " · " + t("footer.updated") + " " + SECURITY_KERNEL_UPDATED),
						h("span", null, "·"),
						h("a", { href: "mailto:support@sinoflare.com" }, t("footer.support")))));
		}

		const inject = ["slots", "locale", "configForms", "remote", "remote.credentials", "remote.llm", "remote.settings", "remote.models", "remote.session", "remote.workspace", "sessions", "workspaces", "uiSession", "uiWorkspace", "conversation", "shortcuts"];
		function apply(ctx) {
			const t = ctx.locale.bind(NS);
			ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-skyline: dictionaries");
			// External language packs: locales/*.json other than the embedded zh/en baseline are served by the host
			// at /skyline/locales and registered here through DSH's locale service. Drop a pack file in to add a language.
			ctx.effect(() => {
				let disposed = false;
				const disposers = [];
				const loadedIds = new Set();
				const add = (dispose) => { if (!disposed && typeof dispose === "function") disposers.push(dispose); };
				const loadOne = (info) => {
					const id = String((info && info.id) || "");
					if (!id || id === "zh" || id === "en" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/.test(id)) return Promise.resolve();
					return fetch("/skyline/locales/" + encodeURIComponent(id), { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } })
						.then((res) => (res && res.ok ? res.json() : null))
						.then((pack) => {
							if (disposed || !pack || !pack.dictionary || typeof pack.dictionary !== "object" || Array.isArray(pack.dictionary)) return;
							const snapshot = (ctx.locale.getLocale && ctx.locale.getLocale()) || {};
							const known = new Set((snapshot.locales || []).map((item) => item.id));
							if (!known.has(id)) {
								const label = String(pack.label || (info && info.label) || id);
								add(ctx.locale.addLanguage({ id, label, fallback: String(pack.fallback || (info && info.fallback) || "en") }));
							}
							if (loadedIds.has(id)) {
								try { const off = ctx.locale.register(NS, id, pack.dictionary); if (typeof off === "function") disposers.push(off); } catch {}
							} else {
								add(ctx.locale.register(NS, id, pack.dictionary));
								loadedIds.add(id);
							}
						}).catch(() => {});
				};
				const reloadPacks = () => {
					if (disposed || typeof fetch !== "function") return Promise.resolve();
					return Promise.resolve()
						.then(() => fetch("/skyline/locales", { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } }))
						.then((res) => (res && res.ok ? res.json() : null))
						.then((list) => {
							if (disposed || !list || !Array.isArray(list.packs)) return;
							return Promise.all(list.packs.map(loadOne));
						}).catch(() => {});
				};
				try { window.__skylineReloadLocales = reloadPacks; } catch {}
				reloadPacks();
				return () => {
					disposed = true;
					try { if (window.__skylineReloadLocales === reloadPacks) delete window.__skylineReloadLocales; } catch {}
					for (const dispose of disposers.splice(0)) { try { dispose(); } catch {} }
				};
			}, "dsh-skyline: language packs");
			const form = ctx.configForms.get(ENTRY);
			const write = (key, next, inherited) => next === inherited ? form.unset(key) : form.set(key, next);
			const api = makeApi(ctx);
			const openComputer = (preferredId, title, altTitle) => api.openComputer(preferredId, title, altTitle).then((res) => {
				if (res && res.sessionId && res.sessionId !== preferredId) {
					try { Promise.resolve(write("computerSessionId", res.sessionId, "")).catch(() => {}); } catch {}
				}
				return res;
			});
			const helpers = { write, api, openComputer, openSettings: () => openSettingsUi(ctx) };
			ctx.slots.inject("sidebar.footer.action", () => ctx.slots.register({
				name: "sidebar.footer.action",
				id: "skyline-computer",
				order: 20,
				locale: NS,
				inject: () => ({ hooks: { skyline: form, sessions: ctx.sessions.list }, ...helpers }),
			}, SidebarComputerButton));
			// The web page no longer renders an in-page floating capsule / blue dynamic island;
			// all live status is shown by the system-level desktop island. A headless bridge only
			// handles island clicks and brings the dedicated 电脑操控 session forward on voice wake.
			ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: "skyline-bridge",
				order: 100,
				locale: NS,
				inject: () => ({ hooks: { skyline: form }, ...helpers }),
			}, Bridge));
			ctx.effect(() => ctx.configForms.whileServed([ENTRY, PI_AI_NS], () => ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "dsh-skyline",
				order: 30,
				label: () => t("nav"),
				locale: NS,
				inject: () => ({ hooks: { skyline: form, sessions: ctx.sessions.list }, ...helpers }),
			}, Section))), "dsh-skyline: settings section");
		}

		exports.NS = NS;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
