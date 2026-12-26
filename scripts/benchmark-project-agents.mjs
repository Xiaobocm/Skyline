#!/usr/bin/env node
/** Local worker-pool experience check using isolated tiny project scaffolds; no network or LLM calls. */
import { Worker } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

const THREADS = [8, 16, 64];
const PROJECTS = 64;
const REPEATS = 3;
const workerSource = `
const { parentPort, workerData } = require('node:worker_threads');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
parentPort.on('message', ({ id }) => {
  try {
    const dir = path.join(workerData.root, 'project-' + String(id).padStart(3, '0'));
    fs.mkdirSync(dir, { recursive: true });
    const manifest = JSON.stringify({ name: 'local-project-' + id, version: '1.0.0', scripts: { check: 'node --check src/main.js' } }, null, 2);
    const source = 'export const projectId = ' + id + ';\\nexport function run(input) { return { id: projectId, input }; }\\n';
    const readme = '# Local project ' + id + '\\n\\nSmall isolated worker-pool fixture.\\n';
    fs.writeFileSync(path.join(dir, 'package.json'), manifest);
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'main.js'), source);
    fs.writeFileSync(path.join(dir, 'README.md'), readme);
    const digest = crypto.createHash('sha256').update(manifest + source + readme).digest('hex');
    const expected = crypto.createHash('sha256').update(manifest + source + readme).digest('hex');
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, 'package.json'))).update(fs.readFileSync(path.join(dir, 'src', 'main.js'))).update(fs.readFileSync(path.join(dir, 'README.md'))).digest('hex');
    parentPort.postMessage({ id, ok: actual === expected, bytes: Buffer.byteLength(manifest + source + readme), digest: actual });
  } catch (error) { parentPort.postMessage({ id, ok: false, error: error.message }); }
});`;

function runPool(root, count, concurrency) {
  return new Promise((resolve, reject) => {
    const results = new Array(count);
    const size = Math.min(count, concurrency);
    let next = 0;
    let done = 0;
    const workers = [];
    let failed = false;
    const finish = () => {
      for (const worker of workers) worker.terminate();
      resolve(results);
    };
    const fail = (error) => {
      if (failed) return;
      failed = true;
      for (const worker of workers) worker.terminate();
      reject(error);
    };
    for (let i = 0; i < size; i++) {
      const worker = new Worker(workerSource, { eval: true, workerData: { root } });
      workers.push(worker);
      worker.on('error', fail);
      worker.on('message', (result) => {
        results[result.id] = result;
        done++;
        if (done === count) { finish(); return; }
        if (next < count) worker.postMessage({ id: next++ });
      });
      worker.postMessage({ id: next++ });
    }
  });
}

async function main() {
  const rows = [];
  for (const concurrency of THREADS) {
    const times = [];
    for (let repeat = 0; repeat < REPEATS; repeat++) {
      const root = mkdtempSync(join(tmpdir(), 'skyline-project-pool-'));
      try {
        const started = performance.now();
        const results = await runPool(root, PROJECTS, concurrency);
        times.push(performance.now() - started);
        if (results.length !== PROJECTS || results.some((result) => !result?.ok || !result.digest || result.digest !== createExpectedDigest(result.id))) throw new Error(`verification failed at ${concurrency} threads`);
      } finally { rmSync(root, { recursive: true, force: true }); }
    }
    const sorted = times.slice().sort((a, b) => a - b);
    rows.push({ threads: concurrency, projectsPerRun: PROJECTS, repeats: REPEATS, verified: PROJECTS * REPEATS, medianMs: Math.round(sorted[1] * 10) / 10, rangeMs: [Math.round(sorted[0] * 10) / 10, Math.round(sorted[2] * 10) / 10] });
  }
  console.log(JSON.stringify({ name: 'skyline-local-project-pool-check', scope: 'local file scaffolding, writes, reads and SHA-256 integrity; no network or LLM calls', rows }, null, 2));
}

function createExpectedDigest(id) {
  const manifest = JSON.stringify({ name: 'local-project-' + id, version: '1.0.0', scripts: { check: 'node --check src/main.js' } }, null, 2);
  const source = 'export const projectId = ' + id + ';\nexport function run(input) { return { id: projectId, input }; }\n';
  const readme = '# Local project ' + id + '\n\nSmall isolated worker-pool fixture.\n';
  return createHash('sha256').update(manifest + source + readme).digest('hex');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
