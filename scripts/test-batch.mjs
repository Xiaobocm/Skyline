#!/usr/bin/env node
import assert from 'node:assert/strict';
import { nexa_buildMaxTools } from '../nexa/nexa_max.js';

const calls = [];
const fake = {
  async call(action, args) {
    calls.push({ action, args });
    if (action === 'batch') {
      if (args.steps.some((s) => s.action === 'key' && s.key === 'FAIL')) throw new Error('batch step 1 (key): simulated failure');
      return { count: args.steps.length, durations: args.steps.map((_, i) => 5 + i) };
    }
    return {};
  },
};
const recorded = [];
const memory = { record(a, ms) { recorded.push({ a, ms }); }, hint() { return ''; }, summary() { return { total: 0 }; }, flush() {}, markdown() { return ''; } };
const ctx = { get() { return undefined; } };
const tools = nexa_buildMaxTools(ctx, fake, { readPrefs: () => ({ memoryEnabled: true }), memory });
const batch = tools.find((t) => t.name === 'nexa_max_batch');
const res = await batch.execute({
  shot: false,
  steps: [
    { action: 'click', x: 10, y: 20 },
    { action: 'move', x: 30, y: 40 },
    { action: 'wait', ms: 5 },
    { action: 'type', text: 'hello' },
    { action: 'key', key: 'Enter' },
    { action: 'click', x: 1, y: 2, button: 'right' },
  ],
}, {});
assert.match(res.message, /已批量执行 6 步/);
assert.equal(calls.length, 2, 'two worker batch calls (wait stays in Node)');
assert.equal(calls[0].args.steps.length, 2);
assert.equal(calls[1].args.steps.length, 3);
assert.equal(calls[1].args.steps[0].action, 'type');
assert.ok(calls[1].args.steps[0].textB64);
assert.equal(recorded.length, 6);
assert.equal(recorded[0].a, 'click');

calls.length = 0;
await assert.rejects(() => batch.execute({ shot: false, steps: [{ action: 'key', key: 'FAIL' }, { action: 'click', x: 1, y: 2 }] }, {}), /batch 第 1 步（key）失败：simulated failure；此前已完成 0 步/);

calls.length = 0;
await assert.rejects(() => batch.execute({ shot: false, steps: [{ action: 'click', x: 1, y: 2 }, { action: 'click', x: 'bad', y: 2 }] }, {}), /batch 第 2 步（click）失败.*此前已完成 0 步/);
assert.equal(calls.length, 0, 'validation happens before execution');

console.log('[batch] worker batch transport, wait split, hooks, error mapping and pre-validation passed');
