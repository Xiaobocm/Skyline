/**
 * nexa_max.js — NexaMax self-written external library (modified computer use, full-power variant).
 * It is a TOOL GROUP, not a skill: model-facing tools are all prefixed with `nexa_`:
 *   nexa_max_screen / nexa_max_action / nexa_max_batch / nexa_max_memory
 * All exports are prefixed with `nexa_`.
 *
 * Adds on top of the shared engine:
 *   - 2560×1600 JPEG screenshots for detailed UIs
 *   - observe: diff against the last observation and skip re-sending unchanged images
 *   - batch: run several basic desktop actions in one tool call with an optional final screenshot
 */
import { nexa_createToolGroup, nexa_group_names } from './nexa_core.js';

export const nexa_max_tool_names = nexa_group_names.max;
export const nexa_max_library = Object.freeze({
  name: 'nexa_max',
  title: 'NexaMax',
  kind: 'external-library-tool-group',
  tools: nexa_max_tool_names,
  description: 'Self-written external computer-use library (Max) exposed as a tool group: high-resolution JPEG screenshots, observe diff, batch multi-step actions, early-return watch, memory reuse.',
});

/** Build the NexaMax tool group (`nexa_max_screen`, `nexa_max_action`, `nexa_max_batch`, `nexa_max_memory`). */
export function nexa_buildMaxTools(ctx, computer, options = {}) {
  return nexa_createToolGroup(ctx, computer, { ...options, variant: 'max' });
}
