/**
 * nexa_core.js — shared engine of the self-written Nexa external libraries.
 *
 * NexaLite and NexaMax are external libraries that modify computer use. Each library exposes a
 * TOOL GROUP whose tool names and exported helpers use the `nexa_` prefix:
 *
 *   NexaLite (nexa_lite): nexa_lite_screen, nexa_lite_action, nexa_lite_memory
 *   NexaMax  (nexa_max):  nexa_max_screen, nexa_max_action, nexa_max_batch, nexa_max_memory
 *
 * They share per-library state (last screenshot scale, last observation signature, foreground app)
 * across the tools of the group. `skyline_computer` (classic, normal application layer) reuses the
 * same runtime as a single all-in-one tool.
 *
 * Variants:
 *   classic — standard Skyline computer use (fast JPEG 1280×800, full actions in one tool).
 *   lite    — NexaLite tool group: fast JPEG 1280×800, watch early return, short outputs, memory reuse.
 *   max     — NexaMax tool group: fast JPEG 1280×800, observe diff, batch multi-step, watch early return, memory.
 */
import { delay } from '../src/computer.js';
import { securityKernel } from '../src/security.js';

export const nexa_tool_names = Object.freeze({ classic: 'skyline_computer', lite: 'nexa_lite', max: 'nexa_max' });
export const nexa_group_names = Object.freeze({
  lite: Object.freeze(['nexa_lite_screen', 'nexa_lite_action', 'nexa_lite_memory']),
  max: Object.freeze(['nexa_max_screen', 'nexa_max_action', 'nexa_max_batch', 'nexa_max_memory']),
});

const nexa_clip = (value, max = 100) => typeof value === 'string'
  ? value.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
  : '';

const NEXA_BASIC_ACTIONS = ['click', 'double_click', 'right_click', 'move', 'drag', 'scroll', 'type', 'key', 'wait'];
const NEXA_BASE_ACTIONS = ['screenshot', 'watch', ...NEXA_BASIC_ACTIONS, 'memory'];
const NEXA_MAX_ACTIONS = ['screenshot', 'observe', 'batch', 'watch', ...NEXA_BASIC_ACTIONS, 'memory'];
const MAX_TYPE_CHARS = 20000;
const MAX_WAIT_MS = 10000;
const MAX_WATCH_SECONDS = 30;
const MAX_BATCH_STEPS = 40;
const MIN_WATCH_INTERVAL_MS = 50;
const DEFAULT_WATCH_INTERVAL_MS = 60;
const WATCH_BURST_INTERVAL_MS = 50;
const WATCH_SETTLE_MS = 100;

const NEXA_PROFILES = {
  classic: {
    shot: { w: 1280, h: 800, format: 'jpeg', quality: 60 },
    watch: { w: 1024, h: 640, format: 'jpeg', quality: 54 },
  },
  lite: {
    shot: { w: 1280, h: 800, format: 'jpeg', quality: 60 },
    watch: { w: 1024, h: 640, format: 'jpeg', quality: 54 },
  },
  max: {
    shot: { w: 1280, h: 800, format: 'jpeg', quality: 60 },
    watch: { w: 1024, h: 640, format: 'jpeg', quality: 54 },
  },
};

/** Map a normalized point (0..1) to one of nine screen regions. */
function nexa_regionName(nx, ny) {
  const cols = ['左', '', '右'];
  const rows = ['上', '', '下'];
  const col = nx < 0.34 ? 0 : nx > 0.66 ? 2 : 1;
  const row = ny < 0.34 ? 0 : ny > 0.66 ? 2 : 1;
  const label = rows[row] + cols[col];
  return (label || '中部') + '区域';
}

/** Accept numbers and numeric strings (raw tool arguments are not pre-validated). */
function nexa_argNumber(args, key, { required = true, fallback } = {}) {
  const raw = args[key];
  if (raw === undefined || raw === null || raw === '') {
    if (required) throw new Error(`缺少参数 ${key}（需要数字）`);
    return fallback;
  }
  const value = typeof raw === 'number' ? raw : (typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN);
  if (!Number.isFinite(value)) throw new Error(`参数 ${key} 必须是有限数字`);
  return value;
}

function nexa_argButton(args, key = 'button') {
  const raw = args[key];
  if (raw === undefined || raw === null || raw === '') return 'left';
  if (raw === 'left' || raw === 'right' || raw === 'middle') return raw;
  throw new Error(`参数 ${key} 只能是 left、right 或 middle`);
}

const NEXA_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['type', 'message'],
  properties: {
    type: { type: 'string', enum: ['screenshot', 'action', 'memory'] },
    message: { type: 'string' },
    image: {
      type: 'object',
      additionalProperties: false,
      required: ['attachmentId', 'mediaType', 'bytes', 'width', 'height'],
      properties: {
        attachmentId: { type: 'string' },
        mediaType: { type: 'string', enum: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
        bytes: { type: 'integer' },
        width: { type: 'integer' },
        height: { type: 'integer' },
        name: { type: 'string' },
      },
    },
    scale: { type: 'number' },
    screenWidth: { type: 'integer' },
    screenHeight: { type: 'integer' },
  },
};

function nexa_outputDefinition() {
  return {
    schema: NEXA_OUTPUT_SCHEMA,
    render(_args, value) {
      if (value && value.image) {
        const { attachmentId, mediaType, bytes, width, height, name: imageName } = value.image;
        return [
          { type: 'text', text: value.message },
          {
            type: 'image',
            attachment: {
              attachmentId,
              mediaType,
              bytes,
              width,
              height,
              ...(imageName !== undefined ? { name: imageName } : {}),
            },
          },
        ];
      }
      return [{ type: 'text', text: value?.message ?? '操作已完成。' }];
    },
  };
}

// ---------------------------------------------------------------------------
// Descriptions
// ---------------------------------------------------------------------------

function nexa_prefsSummary(prefs) {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  const ws = Number.isFinite(Number(p.watchSeconds)) ? Number(p.watchSeconds) : 3;
  const wi = Number.isFinite(Number(p.watchIntervalMs)) ? Number(p.watchIntervalMs) : DEFAULT_WATCH_INTERVAL_MS;
  return { p, ws, wi };
}

/** Classic skyline_computer single-tool description. */
function nexa_buildClassicDescription(prefs, toolName) {
  const { p, ws, wi } = nexa_prefsSummary(prefs);
  const lines = [];
  lines.push('操控这台 Windows 电脑的真实桌面（截图、鼠标、键盘）。这是你唯一的电脑操控工具，直接看向屏幕并操作任意应用。');
  lines.push('action 取值：');
  lines.push(`- screenshot：截取整个虚拟桌面（所有显示器）并返回 ${NEXA_PROFILES.classic.shot.w}×${NEXA_PROFILES.classic.shot.h} 快速 JPEG 图片（部署不接受 JPEG 时自动回退 PNG）。后续所有坐标都按这张图片的像素 (x, y) 给出，工具会自动换算；图片被缩小时换算系数已内置，无需自己乘系数。`);
  lines.push('- click / double_click / right_click：单击 / 双击 / 右键单击图片坐标 (x, y)。');
  lines.push('- move：把鼠标移动到 (x, y)。');
  lines.push('- drag：按住鼠标从 (x, y) 拖动到 (x2, y2)，button 可选 left/right/middle（默认 left）。');
  lines.push('- scroll：在 (x, y)（可省略，默认当前光标处）滚动滚轮；dy 正数向下、负数向上，dx 正数向右、负数向左，1 约等于一格滚轮。');
  lines.push('- type：在当前键盘焦点处输入 text（支持中文、换行、符号；通过剪贴板粘贴实现）。输入前先用 click 点中目标输入框。');
  lines.push('- key：按一次组合键，如 Enter、Tab、Esc、Backspace、Delete、Up/Down/Left/Right、Home、End、PageUp、PageDown、F2、Ctrl+A、Ctrl+C、Ctrl+V、Ctrl+Z、Ctrl+S、Alt+Tab、Alt+F4、Win+R；repeat 可重复 1-30 次。');
  lines.push('- wait：等待 ms 毫秒（0-10000），用于等页面加载或动画结束。');
  lines.push(`- watch（盯屏）：在 seconds 秒（1-30，默认 ${ws}；建议等待界面变化时用 1-3 秒）内每 intervalMs 毫秒（50-2000，默认 ${wi}）自动采样屏幕，只有画面发生明显变化才记为一次变化；采样只读画面签名、不传图，变化后自动加速采样并在稳定约 0.1 秒立即返回最新画面与变化时间线，最长等待 seconds 秒。比连续多次 screenshot 省 token、省时间。`);
  lines.push('- memory（记忆）：command=show 返回当前显示器的应用记忆与任务套路（常用应用、点击区域、耗时、坐标）；command=note 附加一条备注（note=文字）；command=clear 清空当前显示器记忆。');
  lines.push('建议节奏：先看记忆、直接操作已知位置；需要确认或等待变化时用 watch；只有首次进入陌生界面才 screenshot。坐标要落在目标控件中心；输入文字或快捷键前确认焦点窗口。');
  lines.push(`当前偏好：watch 默认 ${ws} 秒、每 ${wi} ms 采样一次（显式传入 seconds / intervalMs 可覆盖）。`);
  lines.push(p.captureMode === 'watch'
    ? '【当前观测模式：盯屏】需要观察界面时优先使用 watch（可先 screenshot 取第一帧），避免连续多次 screenshot 轮询。'
    : '【当前观测模式：按需截图】使用 screenshot 获取画面；等待加载或动画变化时改用 watch（只返回最终画面）。');
  if (p.memoryEnabled) lines.push('【Memory 记忆已开启】工具结果末尾会附带当前显示器的记忆命中与常用坐标提示；需要完整记忆文件时调用 action=memory。切换显示器会导致原记忆不可用。');
  lines.push(`【连续执行 · 高速电脑操控】收到任务后直接连续调用 ${toolName} 推进到完成，不要每完成一步就停下来汇报或请求确认；能直接点击/输入就不要重复截图确认；需要等界面变化时优先用 watch（seconds 建议 1–3，变化稳定后会自动提前返回），不要用 wait 长时间空等或反复 screenshot 轮询。如果当前是多线程或 Super 推理模式，桌面鼠标键盘只由主智能体（你）操作，子智能体只做不碰桌面的并行工作。`);
  return lines.join('\n');
}

/** Descriptions for the tools of one Nexa external-library tool group. */
function nexa_toolDescriptions(prefs, variant) {
  const { p, ws, wi } = nexa_prefsSummary(prefs);
  const isMax = variant === 'max';
  const lib = isMax ? 'NexaMax' : 'NexaLite';
  const prefix = isMax ? 'nexa_max' : 'nexa_lite';
  const forbid = isMax ? 'skyline_computer、nexa_lite_*、cua_*、cua_run_code' : 'skyline_computer、nexa_max_*、cua_*、cua_run_code';
  const group = nexa_group_names[variant].map((n) => '`' + n + '`').join(' / ');
  const companions = [`${prefix}_screen`, `${prefix}_action`];
  if (isMax) companions.push(`${prefix}_batch`);
  companions.push(`${prefix}_memory`);
  const memoryNote = p.memoryEnabled
    ? `【Memory 记忆已开启】结果末尾会附带当前显示器的记忆命中与常用坐标；完整记忆用 \`${prefix}_memory\` 查看。`
    : '';
  const captureNote = p.captureMode === 'watch'
    ? '【当前观测模式：盯屏】需要观察界面时优先使用 watch（可先 screenshot 取第一帧），避免连续多次 screenshot 轮询。'
    : '【当前观测模式：按需截图】使用 screenshot 获取画面；等待加载或动画变化时改用 watch（只返回最终画面）。';
  const coordRule = '坐标规则：click / double_click / right_click / move / drag / scroll 的 (x, y) 都按最近一次截图/观察（screenshot / observe / batch 返回图片）的像素给出，工具会自动换算回真实屏幕坐标；图片被缩小时换算系数已内置。';
  const continuousScreen = `【连续执行 · 高速电脑操控】收到任务后连续调用 ${lib} 工具组推进到完成，不要每完成一步就停下来汇报或请求确认；桌面上同一时刻只有你（主智能体）操作鼠标键盘。`;

  const screen = [
    `【${lib} 自写外部库 · ${prefix}_screen】观察这台 Windows 电脑的真实桌面（截图${isMax ? ' / 智能观察' : ''} / 等待变化）。${lib} 是当前电脑操控方式的外部库工具组（${group}）；不要调用 ${forbid}，也不要读取 computer-use 技能文档。`,
    'action 取值：',
    `- screenshot：截取整个虚拟桌面（所有显示器）并返回快速 JPEG 图片（${NEXA_PROFILES[variant].shot.w}×${NEXA_PROFILES[variant].shot.h}，部署不支持 JPEG 时自动回退 PNG）。${coordRule}`,
    ...(isMax ? ['- observe：先读取画面签名与上次观察比较；只有画面有明显变化（或首次 / force=true）才截图返回图片与变化区域，没有变化时只返回文字、不传图，节省 token 与时间。'] : []),
    `- watch（盯屏）：在 seconds 秒（1-30，默认最多 ${Math.min(3, ws)}；建议等待界面变化时用 1-3 秒）内每 intervalMs 毫秒（50-2000，默认 ${wi}）自动采样屏幕，采样只读画面签名、不传图；只有画面明显变化才记为一次变化，变化后自动加速采样并在稳定约 0.1 秒立即返回最新画面与变化时间线，最长等待 seconds 秒。`,
    `配套工具：鼠标键盘操作用 \`${prefix}_action\`${isMax ? `，连续多步用 \`${prefix}_batch\`` : ''}，记忆用 \`${prefix}_memory\`。`,
    `当前偏好：watch 默认最多 ${Math.min(3, ws)} 秒、每 ${wi} ms 采样一次（显式传 seconds / intervalMs 可覆盖）。`,
    captureNote,
    memoryNote,
    continuousScreen,
  ].filter(Boolean).join('\n');

  const action = [
    `【${lib} 自写外部库 · ${prefix}_action】在 Windows 桌面上执行鼠标/键盘动作（click / double_click / right_click / move / drag / scroll / type / key / wait）。它属于 ${lib} 外部库工具组（${group}），与 \`${prefix}_screen\`${isMax ? ` / \`${prefix}_batch\`` : ''} 共享坐标状态；不要调用 ${forbid}。`,
    coordRule,
    '- click / double_click / right_click：单击 / 双击 / 右键单击图片坐标 (x, y)。',
    '- move：把鼠标移动到 (x, y)。',
    '- drag：按住鼠标从 (x, y) 拖动到 (x2, y2)，button 可选 left/right/middle（默认 left）。',
    '- scroll：在 (x, y)（可省略，默认当前光标处）滚动滚轮；dy 正数向下、负数向上，dx 正数向右、负数向左，1 约等于一格滚轮。',
    '- type：在当前键盘焦点处输入 text（支持中文、换行、符号；通过剪贴板粘贴实现）。输入前先用 click 点中目标输入框。',
    '- key：按一次组合键，如 Enter、Tab、Esc、Backspace、Delete、Up/Down/Left/Right、Home、End、PageUp、PageDown、F2、Ctrl+A、Ctrl+C、Ctrl+V、Ctrl+Z、Ctrl+S、Alt+Tab、Alt+F4、Win+R；repeat 可重复 1-30 次。',
    '- wait：等待 ms 毫秒（0-10000）；不推荐长时间空等，优先在 `' + prefix + '_screen` 里用 watch' + (isMax ? '/observe' : '') + '。',
    `建议节奏：先看记忆、直接操作已知位置；能直接点击/输入就不重复截图确认；需要等界面变化用 \`${prefix}_screen\` 的 watch${isMax ? ' 或 observe' : ''}${isMax ? `，固定连续流程用 \`${prefix}_batch\` 合并` : ''}；坐标要落在目标控件中心；输入文字或快捷键前确认焦点窗口。`,
    memoryNote,
    `【连续执行】收到任务后连续调用 ${lib} 工具组推进到完成，不要每完成一步就停下来汇报或请求确认。如果当前是多线程或 Super 推理模式，桌面鼠标键盘只由主智能体（你）操作，子智能体只做不碰桌面的并行工作。`,
  ].filter(Boolean).join('\n');

  const memory = [
    `【${lib} 自写外部库 · ${prefix}_memory】读取或维护当前显示器的 Skyline Memory（按显示器隔离、按应用独立的 JSON / Markdown 文件）。`,
    '- command=show（默认）：返回当前显示器的完整记忆（常用应用、点击区域、耗时、常用坐标、任务套路）。',
    '- command=note + note：附加一条备注（不超过 200 字）。',
    '- command=clear：清空当前显示器的记忆（该显示器下各应用的记忆文件重置）。',
  ].join('\n');

  const batch = isMax ? [
    '【NexaMax 自写外部库 · nexa_max_batch】一次调用按顺序执行多个连续基础动作，适合填表、连续快捷键、连续点击/滚动等固定流程。',
    `- steps（必填）：动作数组（最多 ${MAX_BATCH_STEPS} 步），每项包含 action（click / double_click / right_click / move / drag / scroll / type / key / wait）及该动作所需参数；不支持嵌套 batch / observe / memory。`,
    '- shot：结束后是否附带一张最终截图（默认 true，传 false 可关闭以节省时间与 token）。',
    coordRule,
    '- 某一步失败会报告步号与已完成步数，可据此修正后继续。',
    '配套工具：高清观察/对比用 `nexa_max_screen`，单步动作可用 `nexa_max_action`，记忆用 `nexa_max_memory`；不要调用 skyline_computer、nexa_lite_*、cua_*。',
    '【连续执行】连续调用 NexaMax 工具组推进到完成，不要每完成一步就停下来汇报或请求确认；桌面鼠标键盘只由主智能体（你）操作。',
  ].join('\n') : '';

  return { screen, action, memory, batch };
}

// ---------------------------------------------------------------------------
// Parameters
// ---------------------------------------------------------------------------

function nexa_classicParameters() {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['action'],
    properties: {
      action: {
        type: 'string',
        enum: NEXA_BASE_ACTIONS,
        description: '要执行的桌面动作：screenshot / watch / click / double_click / right_click / move / drag / scroll / type / key / wait / memory',
      },
      seconds: { type: 'number', description: 'watch 动作的观察时长（秒，1-30，默认 3）。' },
      intervalMs: { type: 'integer', description: 'watch 动作的采样间隔（毫秒，50-2000，默认 60）。' },
      command: { type: 'string', enum: ['show', 'clear', 'note'], description: 'memory 动作的子命令：show（默认）查看记忆、clear 清空、note 追加备注。' },
      note: { type: 'string', description: 'memory 动作 command=note 时要记录的备注文字（不超过 200 字）。' },
      x: { type: 'number', description: '图片坐标 x（像素，相对于最近一次 screenshot 的左上角）。click、double_click、right_click、move、drag 的起点需要；scroll 可选。' },
      y: { type: 'number', description: '图片坐标 y（像素，相对于最近一次 screenshot 的左上角）。' },
      x2: { type: 'number', description: 'drag 的终点图片坐标 x。' },
      y2: { type: 'number', description: 'drag 的终点图片坐标 y。' },
      button: { type: 'string', enum: ['left', 'right', 'middle'], description: '鼠标按键：left（默认）、right、middle。用于 click 和 drag。' },
      text: { type: 'string', description: 'type 动作要输入的文字（建议不超过 20000 字符）。' },
      key: { type: 'string', description: 'key 动作的按键或组合键，如 Enter、Tab、Esc、Ctrl+A、Alt+Tab、Win+R。' },
      repeat: { type: 'integer', description: 'key 动作的重复次数（1-30 的整数，默认 1）。' },
      dx: { type: 'number', description: 'scroll 的水平滚动量：正数向右、负数向左（1 约一格）。' },
      dy: { type: 'number', description: 'scroll 的垂直滚动量：正数向下、负数向上（1 约一格）。' },
      ms: { type: 'integer', description: 'wait 动作等待的毫秒数（0-10000 的整数，默认 500）。' },
    },
  };
}

function nexa_screenParameters(variant) {
  const isMax = variant === 'max';
  const actions = isMax ? ['screenshot', 'observe', 'watch'] : ['screenshot', 'watch'];
  const properties = {
    action: {
      type: 'string',
      enum: actions,
      description: isMax
        ? '观察动作：screenshot 高清截图 / observe 智能对比是否变化 / watch 快速盯屏等待变化'
        : '观察动作：screenshot 高速截图 / watch 盯屏等待变化',
    },
    seconds: { type: 'number', description: 'watch 动作的最长观察时长（秒，1-30；默认最多 3 秒，建议 1-3 秒）。' },
    intervalMs: { type: 'integer', description: 'watch 动作的采样间隔（毫秒，50-2000，默认 60）。' },
  };
  if (isMax) properties.force = { type: 'boolean', description: 'observe 时即使画面与上次相同也强制返回图片（默认 false）。' };
  return { type: 'object', additionalProperties: false, required: ['action'], properties };
}

function nexa_actionParameters() {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['action'],
    properties: {
      action: {
        type: 'string',
        enum: NEXA_BASIC_ACTIONS,
        description: '要执行的桌面动作：click / double_click / right_click / move / drag / scroll / type / key / wait',
      },
      x: { type: 'number', description: '图片坐标 x（像素，相对于最近一次截图的左上角）。click、double_click、right_click、move、drag 的起点需要；scroll 可选。' },
      y: { type: 'number', description: '图片坐标 y（像素，相对于最近一次截图的左上角）。' },
      x2: { type: 'number', description: 'drag 的终点图片坐标 x。' },
      y2: { type: 'number', description: 'drag 的终点图片坐标 y。' },
      button: { type: 'string', enum: ['left', 'right', 'middle'], description: '鼠标按键：left（默认）、right、middle。用于 click 和 drag。' },
      text: { type: 'string', description: 'type 动作要输入的文字（建议不超过 20000 字符）。' },
      key: { type: 'string', description: 'key 动作的按键或组合键，如 Enter、Tab、Esc、Ctrl+A、Alt+Tab、Win+R。' },
      repeat: { type: 'integer', description: 'key 动作的重复次数（1-30 的整数，默认 1）。' },
      dx: { type: 'number', description: 'scroll 的水平滚动量：正数向右、负数向左（1 约一格）。' },
      dy: { type: 'number', description: 'scroll 的垂直滚动量：正数向下、负数向上（1 约一格）。' },
      ms: { type: 'integer', description: 'wait 动作等待的毫秒数（0-10000 的整数，默认 500）。' },
    },
  };
}

function nexa_memoryParameters() {
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      command: { type: 'string', enum: ['show', 'clear', 'note'], description: 'memory 子命令：show（默认）查看记忆、clear 清空当前显示器记忆、note 追加备注。' },
      note: { type: 'string', description: 'command=note 时要记录的备注文字（不超过 200 字）。' },
    },
  };
}

function nexa_batchParameters() {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['steps'],
    properties: {
      steps: {
        type: 'array',
        description: `batch 动作序列：按顺序执行；每项包含 action 及该动作所需参数，仅支持 click / double_click / right_click / move / drag / scroll / type / key / wait（最多 ${MAX_BATCH_STEPS} 步，不支持嵌套 batch / observe / memory）。`,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['action'],
          properties: {
            action: { type: 'string', enum: NEXA_BASIC_ACTIONS },
            x: { type: 'number' }, y: { type: 'number' }, x2: { type: 'number' }, y2: { type: 'number' },
            button: { type: 'string', enum: ['left', 'right', 'middle'] },
            text: { type: 'string' }, key: { type: 'string' }, repeat: { type: 'integer' },
            dx: { type: 'number' }, dy: { type: 'number' }, ms: { type: 'integer' },
          },
        },
      },
      shot: { type: 'boolean', description: 'batch 结束后是否附带一张最终截图（默认 true）。' },
    },
  };
}

// ---------------------------------------------------------------------------
// Shared runtime (screen capture, watch, observe, basic actions, batch, memory, hints)
// ---------------------------------------------------------------------------

function nexa_createRuntime(ctx, computer, options = {}) {
  const variant = ['classic', 'lite', 'max'].includes(options.variant) ? options.variant : 'classic';
  const readPrefsFn = typeof options.readPrefs === 'function' ? options.readPrefs : () => ({});
  const memory = options.memory || null;
  const getTask = typeof options.getTask === 'function' ? options.getTask : () => '';
  const profile = NEXA_PROFILES[variant];
  const state = { width: 0, height: 0, scale: 1, app: '', sig: null };
  const memoryOn = () => { try { return readPrefsFn().memoryEnabled !== false; } catch { return true; } };

  const hintLine = () => {
    if (!memory || !memoryOn()) return '';
    try {
      let task = '';
      try { task = String(getTask() || ''); } catch {}
      const line = memory.hint(task);
      return line ? '\n' + line : '';
    } catch { return ''; }
  };
  const noteShot = (shot) => {
    if (!shot) return;
    state.width = shot.width || 0; state.height = shot.height || 0; state.scale = shot.scale || 1; state.app = shot.foregroundApp || '';
  };
  const noteSig = (shot) => {
    if (shot && Array.isArray(shot.signature) && shot.signature.length) state.sig = shot.signature.slice();
  };

  function imageBudget() {
    const attachments = ctx.get?.('attachments') ?? ctx.attachments;
    if (!attachments || typeof attachments.saveImage !== 'function') throw new Error('附件服务不可用，无法把桌面截图交还给模型');
    const limits = attachments.imageLimits ?? {};
    const allowPng = !Array.isArray(limits.mediaTypes) || limits.mediaTypes.includes('image/png');
    const allowJpeg = !Array.isArray(limits.mediaTypes) || limits.mediaTypes.includes('image/jpeg');
    if (!allowPng && !allowJpeg) throw new Error('当前部署不接受 PNG/JPEG 图片，无法返回桌面截图');
    const perImage = Number.isFinite(limits.maxImageBytes) ? limits.maxImageBytes : Infinity;
    const perMessage = Number.isFinite(limits.maxMessageImageBytes) ? limits.maxMessageImageBytes : Infinity;
    const byteCap = Math.min(perImage, perMessage);
    const maxBytes = Number.isFinite(byteCap) ? Math.max(128 * 1024, Math.min(6 * 1024 * 1024, Math.floor(byteCap * 0.85))) : 6 * 1024 * 1024;
    return { attachments, byteCap, maxBytes, allowPng, allowJpeg };
  }

  function pickFormat(spec, budget) {
    if (spec.format === 'jpeg' && budget.allowJpeg) return { format: 'jpeg', quality: spec.quality };
    if (spec.format === 'png' && budget.allowPng) return { format: 'png', quality: spec.quality };
    if (budget.allowJpeg) return { format: 'jpeg', quality: spec.quality };
    return { format: 'png', quality: spec.quality };
  }

  async function attachShot(shot, attachments, byteCap) {
    if (Number.isFinite(byteCap) && shot.data.length > byteCap) throw new Error(`桌面截图（${shot.data.length} 字节）超过当前部署的图片上限（${byteCap} 字节）`);
    const mediaType = shot.mediaType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const name = `nexa-${new Date().toISOString().replace(/[:.]/g, '-')}.${mediaType === 'image/jpeg' ? 'jpg' : 'png'}`;
    let ref;
    try { ref = await attachments.saveImage({ data: shot.data, mediaType, name }); } catch (error) { throw new Error(`保存桌面截图失败：${error?.message ?? String(error)}`); }
    // The attachment service may normalize the submitted image into JPEG/WebP; the returned reference is authoritative.
    return {
      attachmentId: String(ref.attachmentId), mediaType: String(ref.mediaType || mediaType), bytes: Number(ref.bytes ?? shot.data.length),
      width: Number(ref.width ?? shot.width), height: Number(ref.height ?? shot.height),
      ...(ref.name ? { name: String(ref.name) } : {}),
    };
  }

  async function capture(signal, spec, reuseLast = false) {
    const budget = imageBudget();
    const fmt = pickFormat(spec, budget);
    const shot = await computer.screenshot({ maxWidth: spec.w, maxHeight: spec.h, maxBytes: budget.maxBytes, signal, format: fmt.format, quality: fmt.quality, reuseLast });
    noteShot(shot);
    return { shot, budget };
  }

  async function shotResult(shot, budget, leadLines = []) {
    const image = await attachShot(shot, budget.attachments, budget.byteCap);
    const scaled = Math.abs(shot.scale - 1) > 0.001;
    const foreground = nexa_clip(shot.foreground, 80);
    const lines = [
      ...leadLines,
      `已截取整个桌面：${shot.width}x${shot.height} 像素${scaled ? `（原始虚拟桌面 ${shot.originalWidth}x${shot.originalHeight}，为控制体积按 ${(shot.scale * 100).toFixed(1)}% 缩放）` : ''}。`,
      '坐标规则：后续 click / double_click / right_click / move / drag / scroll 的 (x, y) 都按这张图片的像素给出，工具会自动换算回真实屏幕坐标。',
      foreground ? `当前前台窗口：${foreground}` : '',
    ].filter(Boolean);
    return { type: 'screenshot', message: lines.join('\n'), image, scale: Math.round(shot.scale * 10000) / 10000, screenWidth: shot.originalWidth, screenHeight: shot.originalHeight };
  }

  async function takeScreenshot(signal) {
    const { shot, budget } = await capture(signal, profile.shot);
    noteSig(shot);
    return shotResult(shot, budget);
  }

  /** Compare two 16x9 luminance signatures; report changed cells and their region. */
  function sigDiff(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return { score: 8, region: '画面' };
    let score = 0, minX = 99, maxX = -1, minY = 99, maxY = -1;
    const cols = 16, rows = Math.max(1, Math.round(a.length / 16));
    for (let i = 0; i < a.length; i++) {
      if (Math.abs(a[i] - b[i]) > 16) {
        score += 1;
        const x = i % cols, y = Math.floor(i / cols);
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    const nx = score ? ((minX + maxX + 1) / 2) / cols : 0.5, ny = score ? ((minY + maxY + 1) / 2) / rows : 0.5;
    return { score, region: score ? nexa_regionName(nx, ny) : '' };
  }

  /** Signature-only sampling when the desktop worker supports it; falls back to a full capture for compatibility. */
  async function screenSignature(spec, signal) {
    if (typeof computer.signature === 'function') {
      const sample = await computer.signature({ maxWidth: spec.w, maxHeight: spec.h, signal });
      if (sample && Array.isArray(sample.signature) && sample.signature.length) return sample;
    }
    const shot = await computer.screenshot({ maxWidth: spec.w, maxHeight: spec.h, maxBytes: 4 * 1024 * 1024, signal, format: spec.format, quality: spec.quality });
    noteShot(shot);
    return shot;
  }

  /** NexaMax observe: transfer a screenshot only when the screen changed (or first call / force). */
  async function runObserve(args, signal) {
    if (variant !== 'max') throw new Error('observe 仅 NexaMax（nexa_max_screen）支持');
    const sample = await screenSignature(profile.shot, signal);
    const sig = Array.isArray(sample?.signature) && sample.signature.length ? sample.signature.slice() : null;
    const prevSig = state.sig;
    const diff = prevSig && sig ? sigDiff(prevSig, sig) : { score: 8, region: '画面' };
    const force = args.force === true;
    const changed = force || !prevSig || diff.score >= 8;
    if (!changed) {
      const fg = nexa_clip(sample?.foreground || '', 80);
      const tail = fg ? `；当前前台窗口：${fg}` : '';
      return {
        type: 'action',
        message: `NexaMax observe：画面与上次观察相比没有明显变化${tail}。已跳过截图传图以节省 token 与时间；如需强制查看可传 force=true。`,
        scale: Math.round(Number(sample?.scale || 1) * 10000) / 10000,
        screenWidth: Number(sample?.originalWidth || 0),
        screenHeight: Number(sample?.originalHeight || 0),
      };
    }
    // The signature sample above already captured the current desktop frame; encode
    // that cached frame instead of paying for a second full-screen capture.
    const { shot, budget } = await capture(signal, profile.shot, true);
    noteSig(shot);
    const lead = !prevSig
      ? ['NexaMax observe：首次观察，返回当前画面。']
      : (diff.score < 8
        ? ['NexaMax observe：按要求强制返回当前画面。']
        : [`NexaMax observe：检测到画面变化（主要区域：${diff.region || '画面'}）。`]);
    return shotResult(shot, budget, lead);
  }

  /** Watch the screen: sample cheap signatures, only keep meaningful changes, return as soon as the changed screen settles. */
  async function runWatch(args, signal) {
    const wp = (() => { try { return readPrefsFn(); } catch { return {}; } })();
    const watchFallback = variant === 'classic' ? (Number.isFinite(Number(wp.watchSeconds)) ? Number(wp.watchSeconds) : 3) : Math.min(3, Number.isFinite(Number(wp.watchSeconds)) ? Number(wp.watchSeconds) : 3);
    const seconds = Math.max(1, Math.min(MAX_WATCH_SECONDS, Math.round(nexa_argNumber(args, 'seconds', { required: false, fallback: watchFallback }))));
    const interval = Math.max(MIN_WATCH_INTERVAL_MS, Math.min(2000, Math.round(nexa_argNumber(args, 'intervalMs', { required: false, fallback: Number.isFinite(Number(wp.watchIntervalMs)) ? Number(wp.watchIntervalMs) : DEFAULT_WATCH_INTERVAL_MS }))));
    const { attachments, byteCap, maxBytes, allowPng, allowJpeg } = imageBudget();
    const spec = profile.watch;
    const fmt = pickFormat(spec, { allowPng, allowJpeg });
    const started = Date.now();
    const deadline = started + seconds * 1000;
    let prevSig = null, changes = 0, samples = 0, lastChangeAt = 0, lastRegion = '', stableSince = 0;
    while (true) {
      if (signal?.aborted) throw new Error('操作已取消（aborted）');
      const sampleStarted = Date.now();
      const sample = await screenSignature(spec, signal);
      const sig = Array.isArray(sample?.signature) && sample.signature.length ? sample.signature : null;
      samples += 1;
      const now = Date.now();
      if (!prevSig) {
        if (sig) prevSig = sig.slice();
      } else if (sig) {
        const diff = sigDiff(prevSig, sig);
        if (diff.score >= 8) {
          changes += 1; lastChangeAt = now; lastRegion = diff.region; prevSig = sig.slice(); stableSince = now;
        } else if (changes > 0 && stableSince > 0 && now - stableSince >= WATCH_SETTLE_MS) {
          // A meaningful change was detected and the screen has settled: return early instead of waiting out the whole window.
          break;
        }
      }
      // Change-gated adaptive cadence: keep the configured idle interval, then
      // switch to a fast 50 ms burst while the screen is changing so settle is confirmed quickly.
      const cadence = changes > 0 ? WATCH_BURST_INTERVAL_MS : interval;
      const wait = Math.max(0, cadence - (now - sampleStarted));
      if (now + wait + 25 > deadline) break;
      await delay(wait, signal);
    }
    const last = await computer.screenshot({ maxWidth: spec.w, maxHeight: spec.h, maxBytes: Math.min(maxBytes, 4 * 1024 * 1024), signal, format: fmt.format, quality: fmt.quality, reuseLast: true });
    noteShot(last);
    noteSig(last);
    const image = await attachShot(last, attachments, byteCap);
    const elapsed = (Date.now() - started) / 1000;
    const since = lastChangeAt ? ((Date.now() - lastChangeAt) / 1000).toFixed(1) : '';
    const lines = [
      `盯屏 ${elapsed.toFixed(1)} 秒：采样 ${samples} 帧，检测到 ${changes} 次明显变化` + (changes ? `；最近一次变化在 ${since} 秒前（${lastRegion || '画面'}）。` : '；屏幕基本没有变化，返回当前画面。'),
      `返回的是最新画面（${last.width}x${last.height} 像素${Math.abs(last.scale - 1) > 0.001 ? `，缩放 ${(last.scale * 100).toFixed(1)}%` : ''}），坐标规则同 screenshot。`,
    ];
    if (last.foreground) lines.push(`当前前台窗口：${nexa_clip(last.foreground, 80)}`);
    return { type: 'screenshot', message: lines.join('\n'), image, scale: Math.round(last.scale * 10000) / 10000, screenWidth: last.originalWidth, screenHeight: last.originalHeight };
  }

  /**
   * Validate + guard one basic desktop action and normalise it into a worker
   * payload. Shared by single actions and the batched worker transport.
   */
  function nexa_prepareBasicAction(args) {
    const guard = securityKernel.guardDesktopAction(args.action, args);
    if (!guard.ok) throw new Error(guard.error);
    switch (args.action) {
      case 'click':
      case 'double_click':
      case 'right_click': {
        const x = Math.round(nexa_argNumber(args, 'x'));
        const y = Math.round(nexa_argNumber(args, 'y'));
        const button = args.action === 'right_click' ? 'right' : args.action === 'double_click' ? 'left' : nexa_argButton(args);
        const clicks = args.action === 'double_click' ? 2 : 1;
        const label = button === 'right' ? '右键' : button === 'middle' ? '中键' : '左键';
        const times = clicks === 2 ? '双击' : '单击';
        return { worker: { action: 'click', x, y, button, clicks }, message: `已在图片坐标 (${x}, ${y}) 执行${label}${times}。` };
      }
      case 'move': {
        const x = Math.round(nexa_argNumber(args, 'x'));
        const y = Math.round(nexa_argNumber(args, 'y'));
        return { worker: { action: 'move', x, y }, message: `已把鼠标移动到图片坐标 (${x}, ${y})。` };
      }
      case 'drag': {
        const x = Math.round(nexa_argNumber(args, 'x'));
        const y = Math.round(nexa_argNumber(args, 'y'));
        const x2 = Math.round(nexa_argNumber(args, 'x2'));
        const y2 = Math.round(nexa_argNumber(args, 'y2'));
        const button = nexa_argButton(args);
        const label = button === 'right' ? '右键' : button === 'middle' ? '中键' : '左键';
        return { worker: { action: 'drag', x1: x, y1: y, x2, y2, button }, message: `已按住${label}从图片坐标 (${x}, ${y}) 拖动到 (${x2}, ${y2})。` };
      }
      case 'scroll': {
        let dx = nexa_argNumber(args, 'dx', { required: false, fallback: 0 });
        let dy = nexa_argNumber(args, 'dy', { required: false, fallback: 0 });
        if (dx === 0 && dy === 0) throw new Error('scroll 需要非零的 dx 或 dy');
        dx = Math.max(-50, Math.min(50, dx));
        dy = Math.max(-50, Math.min(50, dy));
        const hasX = args.x !== undefined && args.x !== null && args.x !== '';
        const hasY = args.y !== undefined && args.y !== null && args.y !== '';
        const payload = { action: 'scroll', dx, dy };
        let where = '当前光标处';
        if (hasX || hasY) {
          if (!(hasX && hasY)) throw new Error('scroll 的 x 和 y 要么同时给出，要么都省略');
          const x = Math.round(nexa_argNumber(args, 'x'));
          const y = Math.round(nexa_argNumber(args, 'y'));
          payload.x = x;
          payload.y = y;
          where = `图片坐标 (${x}, ${y})`;
        }
        const parts = [];
        if (dy !== 0) parts.push(`纵向 ${dy > 0 ? '向下' : '向上'} ${Math.abs(dy)} 格`);
        if (dx !== 0) parts.push(`横向 ${dx > 0 ? '向右' : '向左'} ${Math.abs(dx)} 格`);
        return { worker: payload, message: `已在${where}滚动：${parts.join('，')}（dy=${dy}, dx=${dx}）。` };
      }
      case 'type': {
        if (typeof args.text !== 'string') throw new Error('type 需要字符串参数 text');
        if (args.text.length === 0) throw new Error('text 不能为空');
        if (args.text.length > MAX_TYPE_CHARS) throw new Error(`text 过长（${args.text.length} 字符），最多 ${MAX_TYPE_CHARS} 字符；请分段输入`);
        const preview = nexa_clip(args.text, 60);
        return {
          worker: { action: 'type', textB64: Buffer.from(args.text, 'utf8').toString('base64') },
          message: `已在当前键盘焦点处输入 ${args.text.length} 个字符${preview ? `（开头：${preview}）` : ''}。`,
        };
      }
      case 'key': {
        if (typeof args.key !== 'string' || args.key.trim() === '') throw new Error('key 需要非空的按键名，如 Enter、Ctrl+A');
        const key = args.key.trim();
        if (key.length > 80) throw new Error('key 过长');
        const repeatRaw = nexa_argNumber(args, 'repeat', { required: false, fallback: 1 });
        const repeat = Math.max(1, Math.min(30, Math.round(repeatRaw)));
        return { worker: { action: 'key', key, repeat }, message: `已按键 ${key}${repeat > 1 ? ` × ${repeat}` : ''}。` };
      }
      case 'wait': {
        const msRaw = nexa_argNumber(args, 'ms', { required: false, fallback: 500 });
        const ms = Math.max(0, Math.min(MAX_WAIT_MS, Math.round(msRaw)));
        return { wait: true, ms, message: `已等待 ${ms} 毫秒。` };
      }
      default:
        throw new Error(`不支持的桌面动作：${String(args.action)}`);
    }
  }

  async function nexa_executePrepared(prepared, signal) {
    if (prepared.wait) {
      await delay(prepared.ms, signal);
      return { type: 'action', message: prepared.message };
    }
    const w = prepared.worker;
    await computer.call(w.action, w, { signal });
    return { type: 'action', message: prepared.message };
  }

  /** One basic desktop action (also used as a batch step). */
  async function runBasicAction(args, signal) {
    return nexa_executePrepared(nexa_prepareBasicAction(args), signal);
  }

  /** NexaMax batch: run several basic actions in one tool call, then optionally return one final screenshot. */
  async function runBatch(args, exec, hooks = {}) {
    if (variant !== 'max') throw new Error('batch 仅 NexaMax（nexa_max_batch）支持');
    const signal = exec?.signal;
    const steps = Array.isArray(args.steps) ? args.steps : null;
    if (!steps || steps.length === 0) throw new Error('batch 需要非空的 steps 数组');
    if (steps.length > MAX_BATCH_STEPS) throw new Error(`batch 最多 ${MAX_BATCH_STEPS} 步（收到 ${steps.length} 步）`);
    const items = [];
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (!step || typeof step !== 'object' || Array.isArray(step)) throw new Error(`batch 第 ${i + 1} 步必须是对象`);
      const act = step.action;
      if (typeof act !== 'string' || !NEXA_BASIC_ACTIONS.includes(act)) {
        throw new Error(`batch 第 ${i + 1} 步不支持 action：${String(act)}（仅支持 click / double_click / right_click / move / drag / scroll / type / key / wait；不能嵌套 batch/observe/memory）`);
      }
      if (signal?.aborted) throw new Error('操作已取消（aborted）');
      let prepared;
      try { prepared = nexa_prepareBasicAction(step); }
      catch (error) { throw new Error(`batch 第 ${i + 1} 步（${act}）失败：${error?.message ?? String(error)}；此前已完成 0 步`); }
      items.push({ step, prepared, action: act });
    }
    const lines = [];
    let i = 0;
    while (i < items.length) {
      if (signal?.aborted) throw new Error('操作已取消（aborted）');
      const item = items[i];
      if (item.prepared.wait) {
        await delay(item.prepared.ms, signal);
        try { if (typeof hooks.onStep === 'function') hooks.onStep(item.step, { type: 'action', message: item.prepared.message }, item.prepared.ms); } catch {}
        lines.push(`${i + 1}. ${item.prepared.message}`);
        i += 1;
        continue;
      }
      // Send a contiguous run of non-wait actions to the worker in one round-trip;
      // waits stay in Node so abort/timeout can interrupt them.
      let j = i;
      while (j < items.length && !items[j].prepared.wait) j += 1;
      const segment = items.slice(i, j);
      if (segment.length === 1) {
        const started = Date.now();
        let r;
        try { r = await nexa_executePrepared(item.prepared, signal); }
        catch (error) { throw new Error(`batch 第 ${i + 1} 步（${item.action}）失败：${error?.message ?? String(error)}；此前已完成 ${i} 步`); }
        try { if (typeof hooks.onStep === 'function') hooks.onStep(item.step, r, Date.now() - started); } catch {}
        lines.push(`${i + 1}. ${r && r.message ? r.message : item.action}`);
      } else {
        let res;
        try {
          res = await computer.call('batch', { steps: segment.map((entry) => entry.prepared.worker) }, { signal, timeoutMs: Math.max(20000, segment.length * 8000) });
        } catch (error) {
          if (signal?.aborted) throw error;
          const message = String(error?.message ?? error);
          const match = /^batch step (\d+) \(([^)]+)\): ([\s\S]*)$/.exec(message);
          if (match) {
            const local = Number(match[1]);
            const globalIndex = i + local;
            throw new Error(`batch 第 ${globalIndex} 步（${match[2]}）失败：${match[3]}；此前已完成 ${globalIndex - 1} 步`);
          }
          throw new Error(`batch 第 ${i + 1} 步起连续执行失败：${message}；此前已完成 ${i} 步`);
        }
        const rawDurations = res && res.durations;
        const durations = Array.isArray(rawDurations) ? rawDurations : (rawDurations === undefined || rawDurations === null ? [] : [rawDurations]);
        for (let k = 0; k < segment.length; k++) {
          const entry = segment[k];
          const elapsed = Number(durations[k]) || 0;
          try { if (typeof hooks.onStep === 'function') hooks.onStep(entry.step, { type: 'action', message: entry.prepared.message }, elapsed); } catch {}
          lines.push(`${i + k + 1}. ${entry.prepared.message}`);
        }
      }
      i = j;
    }
    const lead = `已批量执行 ${steps.length} 步：\n` + lines.join('\n');
    if (args.shot !== false) {
      try {
        const { shot, budget } = await capture(signal, profile.shot);
        noteSig(shot);
        return shotResult(shot, budget, [lead]);
      } catch (error) {
        if (signal?.aborted) throw error;
        return { type: 'action', message: lead + `\n（最终截图失败：${error?.message ?? String(error)}）` };
      }
    }
    return { type: 'action', message: lead };
  }

  async function memoryAction(args) {
    if (!memory) return { type: 'memory', message: '记忆服务不可用。' };
    const command = typeof args.command === 'string' && args.command ? args.command : 'show';
    if (command === 'clear') { memory.clear(); return { type: 'memory', message: '已清空当前显示器的 Skyline Memory（该显示器下各应用的记忆文件已重置）。' }; }
    if (command === 'note') {
      if (!memoryOn()) return { type: 'memory', message: 'Memory 当前已关闭，未记录备注。' };
      const ok = memory.addNote(args.note);
      if (!ok) throw new Error('note 不能为空');
      return { type: 'memory', message: '已记录到 Skyline Memory：' + nexa_clip(String(args.note), 200) };
    }
    if (command !== 'show') throw new Error('command 只能是 show、clear 或 note');
    if (!memoryOn()) return { type: 'memory', message: 'Memory 当前已关闭，可在 设置 › 天际线 › 记忆 中开启。' };
    if (!memory.summary().total) memory.flush();
    return { type: 'memory', message: memory.markdown() };
  }

  /** All-in-one runner used by the classic single-tool definition (`skyline_computer`). */
  async function runAny(args, exec, hooks = {}) {
    if (args === null || typeof args !== 'object' || Array.isArray(args)) throw new Error('参数必须是一个对象');
    const action = args.action;
    const allowed = variant === 'max' ? NEXA_MAX_ACTIONS : NEXA_BASE_ACTIONS;
    if (typeof action !== 'string' || !allowed.includes(action)) {
      throw new Error(`action 必须是以下之一：${allowed.join('、')}`);
    }
    const signal = exec?.signal;
    if (signal?.aborted) throw new Error('操作已取消（aborted）');
    if (action === 'screenshot') return takeScreenshot(signal);
    if (action === 'observe') return runObserve(args, signal);
    if (action === 'batch') return runBatch(args, exec, hooks);
    if (action === 'watch') return runWatch(args, signal);
    if (action === 'memory') return memoryAction(args);
    return runBasicAction(args, signal);
  }

  function recordAction(actionName, argsObj, ms, res) {
    try {
      if (!memory || !memoryOn() || !argsObj || typeof argsObj !== 'object' || typeof actionName !== 'string' || actionName === 'memory') return;
      let task = '';
      try { task = String(getTask() || ''); } catch {}
      const memAction = actionName === 'observe' ? 'screenshot' : actionName;
      const extra = { app: state.app, shot: !!(res && res.image), scale: state.scale, screenWidth: state.width, screenHeight: state.height, task, args: argsObj };
      if (['click', 'double_click', 'right_click'].includes(actionName) && state.width > 0 && state.height > 0) {
        const x = Number(argsObj.x), y = Number(argsObj.y);
        if (Number.isFinite(x) && Number.isFinite(y)) extra.region = nexa_regionName(x / state.width, y / state.height);
      }
      memory.record(memAction, Math.max(0, ms), extra);
    } catch {}
  }

  function finalize(res) {
    try {
      if (res && typeof res === 'object' && typeof res.message === 'string' && !res.message.includes('\n记忆：')) {
        const line = hintLine();
        if (line) return { ...res, message: res.message + line };
      }
    } catch {}
    return res;
  }

  return {
    variant, profile, readPrefs: readPrefsFn, memoryOn, hintLine,
    takeScreenshot, runObserve, runWatch, runBasicAction, runBatch, memoryAction, runAny,
    recordAction, finalize,
  };
}

// ---------------------------------------------------------------------------
// Public builders
// ---------------------------------------------------------------------------

/** Classic single-tool builder: `skyline_computer` for the normal application layer. */
export function nexa_createComputerUse(ctx, computer, options = {}) {
  const variant = ['classic', 'lite', 'max'].includes(options.variant) ? options.variant : 'classic';
  const toolName = typeof options.toolName === 'string' && options.toolName ? options.toolName : nexa_tool_names[variant];
  const rt = nexa_createRuntime(ctx, computer, { ...options, variant });
  return {
    name: toolName,
    get description() {
      try { return nexa_buildClassicDescription(rt.readPrefs(), toolName); } catch { return nexa_buildClassicDescription({}, toolName); }
    },
    parameters: nexa_classicParameters(),
    output: nexa_outputDefinition(),
    async execute(args, exec) {
      const started = Date.now();
      const isBatch = !!(args && typeof args === 'object' && args.action === 'batch');
      let res;
      if (isBatch) {
        res = await rt.runAny(args, exec, { onStep: (stepArgs, stepRes, ms) => { rt.recordAction(stepArgs.action, stepArgs, ms, stepRes); } });
      } else {
        res = await rt.runAny(args, exec);
        if (args && typeof args === 'object' && typeof args.action === 'string') rt.recordAction(args.action, args, Date.now() - started, res);
      }
      return rt.finalize(res);
    },
  };
}

/**
 * Build one Nexa external-library tool group.
 * @param {object} ctx
 * @param {import('../src/computer.js').Computer} computer
 * @param {{variant: 'lite'|'max', readPrefs?: () => object, memory?: object, getTask?: () => string}} options
 * @returns {Array<object>} model-facing tool definitions (all names prefixed nexa_lite_ / nexa_max_)
 */
export function nexa_createToolGroup(ctx, computer, options = {}) {
  const variant = options.variant === 'max' ? 'max' : 'lite';
  const prefix = variant === 'max' ? 'nexa_max' : 'nexa_lite';
  const rt = nexa_createRuntime(ctx, computer, { ...options, variant });
  const readPrefsSafe = () => { try { const p = rt.readPrefs(); return p && typeof p === 'object' ? p : {}; } catch { return {}; } };

  const build = (name, descKey, parameters, execute) => ({
    name,
    get description() { return nexa_toolDescriptions(readPrefsSafe(), variant)[descKey]; },
    parameters,
    output: nexa_outputDefinition(),
    execute,
  });

  const screenActions = variant === 'max' ? ['screenshot', 'observe', 'watch'] : ['screenshot', 'watch'];
  const screen = build(`${prefix}_screen`, 'screen', nexa_screenParameters(variant), async (args, exec) => {
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('参数必须是一个对象');
    const action = args.action;
    if (typeof action !== 'string' || !screenActions.includes(action)) throw new Error(`action 必须是以下之一：${screenActions.join('、')}`);
    const signal = exec?.signal;
    if (signal?.aborted) throw new Error('操作已取消（aborted）');
    const started = Date.now();
    const res = action === 'screenshot' ? await rt.takeScreenshot(signal) : action === 'observe' ? await rt.runObserve(args, signal) : await rt.runWatch(args, signal);
    rt.recordAction(action, args, Date.now() - started, res);
    return rt.finalize(res);
  });

  const action = build(`${prefix}_action`, 'action', nexa_actionParameters(), async (args, exec) => {
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('参数必须是一个对象');
    const act = args.action;
    if (typeof act !== 'string' || !NEXA_BASIC_ACTIONS.includes(act)) throw new Error(`action 必须是以下之一：${NEXA_BASIC_ACTIONS.join('、')}`);
    const signal = exec?.signal;
    if (signal?.aborted) throw new Error('操作已取消（aborted）');
    const started = Date.now();
    const res = await rt.runBasicAction(args, signal);
    rt.recordAction(act, args, Date.now() - started, res);
    return rt.finalize(res);
  });

  const tools = [screen, action];
  if (variant === 'max') {
    tools.push(build(`${prefix}_batch`, 'batch', nexa_batchParameters(), async (args, exec) => {
      if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('参数必须是一个对象');
      const res = await rt.runBatch(args, exec, { onStep: (stepArgs, stepRes, ms) => { rt.recordAction(stepArgs.action, stepArgs, ms, stepRes); } });
      return rt.finalize(res);
    }));
  }
  tools.push(build(`${prefix}_memory`, 'memory', nexa_memoryParameters(), async (args) => {
    const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
    return rt.memoryAction(a);
  }));
  return tools;
}
