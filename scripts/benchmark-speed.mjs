#!/usr/bin/env node
/**
 * Skyline local capture/observation speed benchmark.
 *
 * Measures Skyline's local desktop worker and Nexa observation path only:
 * warm info, signature sampling, fast JPEG screenshots, cached-frame reuse,
 * observe unchanged, and watch cadence. It does NOT call models, DSH or the
 * network, and it avoids moving the mouse or typing into the desktop.
 *
 * Usage:
 *   node scripts/benchmark-speed.mjs            # human-readable table
 *   node scripts/benchmark-speed.mjs --json     # machine-readable JSON
 */
import { Computer } from '../src/computer.js';
import { nexa_buildMaxTools } from '../nexa/nexa_max.js';

const json = process.argv.includes('--json');
const repeats = 7;

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function measure(label, fn, n = repeats) {
  await fn();
  const times = [];
  let last = null;
  for (let i = 0; i < n; i++) {
    const started = performance.now();
    last = await fn();
    times.push(performance.now() - started);
  }
  return {
    label,
    medianMs: Math.round(median(times) * 10) / 10,
    minMs: Math.round(Math.min(...times) * 10) / 10,
    maxMs: Math.round(Math.max(...times) * 10) / 10,
    extra: last && last.data ? `${last.data.length} bytes` : (last && last.signature ? 'signature' : ''),
  };
}

async function main() {
  const computer = new Computer();
  const ctx = {
    get(name) {
      if (name !== 'attachments') return undefined;
      return {
        imageLimits: { mediaTypes: ['image/jpeg', 'image/png'], maxImageBytes: 6 * 1024 * 1024, maxMessageImageBytes: 6 * 1024 * 1024 },
        async saveImage({ data, mediaType, name: imageName }) {
          return { attachmentId: 'benchmark', mediaType, bytes: data.length, width: 1280, height: 800, name: imageName };
        },
      };
    },
  };
  const prefs = { captureMode: 'watch', watchSeconds: 1, watchIntervalMs: 60, memoryEnabled: false };
  const tools = nexa_buildMaxTools(ctx, computer, { readPrefs: () => prefs, memory: null });
  const screen = tools.find((tool) => tool.name === 'nexa_max_screen');
  const rows = [];
  try {
    const started = performance.now();
    await computer.call('info', {}, { timeoutMs: 30000 });
    const coldInfoMs = Math.round((performance.now() - started) * 10) / 10;

    rows.push(await measure('worker info (warm)', () => computer.call('info', {}, { timeoutMs: 5000 })));
    rows.push(await measure('signature 1280×800', () => computer.signature({ maxWidth: 1280, maxHeight: 800 })));
    rows.push(await measure('signature 1024×640 (watch)', () => computer.signature({ maxWidth: 1024, maxHeight: 640 })));
    rows.push(await measure('screenshot 1280×800 JPEG q60', () => computer.screenshot({ maxWidth: 1280, maxHeight: 800, format: 'jpeg', quality: 60 })));
    rows.push(await measure('screenshot 1024×640 JPEG q54', () => computer.screenshot({ maxWidth: 1024, maxHeight: 640, format: 'jpeg', quality: 54 })));
    rows.push(await measure('signature + reuse JPEG 1024×640', async () => {
      await computer.signature({ maxWidth: 1024, maxHeight: 640 });
      return computer.screenshot({ maxWidth: 1024, maxHeight: 640, format: 'jpeg', quality: 54, reuseLast: true });
    }));
    rows.push(await measure('observe unchanged (NexaMax)', () => screen.execute({ action: 'observe' }, {})));
    const batchSteps = Array.from({ length: 10 }, () => ({ action: 'wait', ms: 0 }));
    rows.push(await measure('worker batch 10× wait 0', () => computer.call('batch', { steps: batchSteps }), 7));
    const watchStarted = performance.now();
    const watchResult = await screen.execute({ action: 'watch', seconds: 1, intervalMs: 60 }, {});
    const watchMs = Math.round((performance.now() - watchStarted) * 10) / 10;
    const watchMessage = String(watchResult.message || '').split('\n')[0];

    const summary = {
      name: 'skyline-local-speed-benchmark',
      generatedAt: new Date().toISOString(),
      node: process.version,
      platform: process.platform,
      coldWorkerInfoMs: coldInfoMs,
      rows,
      watch: { seconds: 1, intervalMs: 60, elapsedMs: watchMs, result: watchMessage },
      scope: 'Local desktop worker / Nexa observation path only (no model, DSH or network latency).',
    };

    if (json) {
      console.log(JSON.stringify(summary, null, 2));
      return;
    }
    console.log('Skyline local capture/observation speed benchmark');
    console.log(`node ${summary.node} · ${summary.platform} · cold worker info ${coldInfoMs} ms`);
    console.log('');
    console.log('operation                          | median (ms) | min   | max   | notes');
    console.log('-----------------------------------|-------------|-------|-------|---------------------------');
    for (const row of rows) {
      console.log(`${row.label.padEnd(34)} | ${String(row.medianMs).padStart(11)} | ${String(row.minMs).padStart(5)} | ${String(row.maxMs).padStart(5)} | ${row.extra}`);
    }
    console.log('');
    console.log(`watch 1s @ 60ms: ${watchMs} ms wall · ${watchMessage}`);
    console.log('Scope: local worker / observation timings only; excludes model and DSH scheduling latency.');
  } finally {
    computer.dispose();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
