/**
 * nexa_lite.js — NexaLite self-written external library (modified computer use, lightweight fast variant).
 * It is a TOOL GROUP, not a skill: model-facing tools are all prefixed with `nexa_`:
 *   nexa_lite_screen / nexa_lite_action / nexa_lite_memory
 * All exports are prefixed with `nexa_`.
 */
import { nexa_createToolGroup, nexa_group_names } from './nexa_core.js';

export const nexa_lite_tool_names = nexa_group_names.lite;
export const nexa_lite_library = Object.freeze({
  name: 'nexa_lite',
  title: 'NexaLite',
  kind: 'external-library-tool-group',
  tools: nexa_lite_tool_names,
  description: 'Self-written external computer-use library (Lite) exposed as a tool group: JPEG 1920×1200 fast screenshots, early-return watch, memory reuse.',
});

/** Build the NexaLite tool group (`nexa_lite_screen`, `nexa_lite_action`, `nexa_lite_memory`). */
export function nexa_buildLiteTools(ctx, computer, options = {}) {
  return nexa_createToolGroup(ctx, computer, { ...options, variant: 'lite' });
}
