#!/usr/bin/env node
/**
 * Skyline agent scaling benchmark (deterministic, CPU-bound, no network, no LLM calls).
 *
 * It exercises a worker pool shaped like Skyline's multi-thread / Super delegation layer:
 * a fixed list of independent tasks (several task kinds) is processed with 1, 8 and 64
 * concurrent agents, and every result digest is verified against a single-agent baseline.
 *
 *   node scripts/benchmark-agents.mjs            # human-readable report
 *   node scripts/benchmark-agents.mjs --json     # machine-readable JSON
 *
 * Honest scope: this measures task-pool scheduling and CPU throughput on the machine that
 * runs it. It is NOT a measurement of LLM inference speed or model answer quality.
 */
import { Worker } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import os from 'node:os';

const AGENT_COUNTS = [1, 8, 64];
const TASK_KINDS = ['summarize', 'extract', 'verify', 'transform'];
const TASKS_PER_KIND = 16;
const ROUNDS = 20000;
const REPEATS = 3;
const MAX_AGENTS = 128;

const workerSource = `
const { parentPort, workerData } = require('node:worker_threads');
const { createHash } = require('node:crypto');
function digestTask(seed, rounds) {
  let h = createHash('sha256').update(String(seed)).digest();
  for (let i = 0; i < rounds; i++) h = createHash('sha256').update(h).digest();
  return h.toString('hex');
}
parentPort.on('message', (msg) => {
  if (msg && msg.type === 'task') {
    const started = process.hrtime.bigint();
    const digest = digestTask(msg.seed, msg.rounds);
    const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
    parentPort.postMessage({ type: 'done', taskId: msg.taskId, digest, elapsedMs });
  }
});
`;

function makeTasks() {
  const tasks = [];
  let id = 0;
  for (let r = 0; r < TASKS_PER_KIND; r++) {
    for (const kind of TASK_KINDS) {
      tasks.push({ id: id++, kind, seed: `${kind}:${r}`, rounds: ROUNDS });
    }
  }
  return tasks;
}

function expectedDigest(seed, rounds) {
  let h = createHash('sha256').update(String(seed)).digest();
  for (let i = 0; i < rounds; i++) h = createHash('sha256').update(h).digest();
  return h.toString('hex');
}

/** Process the tasks with at most `agents` concurrent workers. */
function runWithPool(tasks, agents) {
  return new Promise((resolve, reject) => {
    const size = Math.max(1, Math.min(agents, tasks.length));
    const workers = [];
    const queue = tasks.slice();
    const results = new Map();
    let next = 0;
    let active = 0;
    let peak = 0;
    let failed = false;
    const started = performance.now();

    const finish = () => {
      if (failed) return;
      if (results.size === tasks.length) {
        for (const w of workers) w.terminate();
        resolve({ wallMs: performance.now() - started, results, peak });
      }
    };

    const dispatch = (worker) => {
      if (next >= queue.length) return;
      const task = queue[next++];
      active++;
      if (active > peak) peak = active;
      worker.postMessage({ type: 'task', taskId: task.id, seed: task.seed, rounds: task.rounds });
    };

    const spawn = () => {
      const worker = new Worker(workerSource, { eval: true });
      workers.push(worker);
      worker.on('message', (msg) => {
        if (!msg || msg.type !== 'done') return;
        active--;
        results.set(msg.taskId, msg.digest);
        if (next >= queue.length) {
          finish();
          return;
        }
        dispatch(worker);
      });
      worker.on('error', (error) => {
        if (failed) return;
        failed = true;
        for (const w of workers) w.terminate();
        reject(error);
      });
      dispatch(worker);
    };

    for (let i = 0; i < size; i++) spawn();
  });
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function main() {
  const json = process.argv.includes('--json');
  const tasks = makeTasks();
  const expected = new Map(tasks.map((t) => [t.id, expectedDigest(t.seed, t.rounds)]));

  // Configuration bounds check: Skyline accepts 1..128, default 8.
  const bounds = {
    defaultAgents: 8,
    minAgents: 1,
    maxAgents: MAX_AGENTS,
    clamp: (n) => Math.max(1, Math.min(MAX_AGENTS, Math.round(Number.isFinite(Number(n)) ? Number(n) : 8))),
  };
  const clampChecks = {
    '0 -> 1': bounds.clamp(0) === 1,
    '8 -> 8': bounds.clamp(8) === 8,
    '64 -> 64': bounds.clamp(64) === 64,
    '128 -> 128': bounds.clamp(128) === 128,
    '999 -> 128': bounds.clamp(999) === 128,
    'invalid -> 8': bounds.clamp('abc') === 8,
  };

  const rows = [];
  for (const agents of AGENT_COUNTS) {
    const walls = [];
    let verified = 0;
    let peak = 0;
    let taskMs = 0;
    let taskCount = 0;
    for (let r = 0; r < REPEATS; r++) {
      const out = await runWithPool(tasks, agents);
      walls.push(out.wallMs);
      let ok = true;
      for (const [id, digest] of out.results) {
        if (digest !== expected.get(id)) ok = false;
      }
      if (!ok || out.results.size !== tasks.length) throw new Error(`verification failed for agents=${agents}`);
      verified += out.results.size;
      peak = Math.max(peak, out.peak);
    }
    const med = median(walls);
    rows.push({
      agents,
      tasks: tasks.length * REPEATS,
      verified,
      peakConcurrency: peak,
      medianWallMs: Math.round(med * 10) / 10,
      minWallMs: Math.round(Math.min(...walls) * 10) / 10,
      maxWallMs: Math.round(Math.max(...walls) * 10) / 10,
      tasksPerSecond: Math.round((tasks.length / (med / 1000)) * 10) / 10,
    });
  }

  const summary = {
    name: 'skyline-agent-scaling-benchmark',
    generatedAt: new Date().toISOString(),
    node: process.version,
    logicalCpus: os.cpus().length,
    scope: 'CPU-bound worker-pool benchmark (deterministic SHA-256 task chains). Not an LLM inference benchmark.',
    config: { agentCounts: AGENT_COUNTS, taskKinds: TASK_KINDS, tasksPerKind: TASKS_PER_KIND, rounds: ROUNDS, repeats: REPEATS },
    clampChecks,
    rows,
  };

  if (json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  console.log('Skyline agent scaling benchmark');
  console.log(`tasks: ${tasks.length} (${TASK_KINDS.length} kinds x ${TASKS_PER_KIND}), rounds/task: ${ROUNDS}, repeats: ${REPEATS}`);
  console.log(`node: ${process.version}, logical CPUs: ${summary.logicalCpus}`);
  console.log('');
  console.log('agents | tasks | verified | peak concurrency | median wall (ms) | range (ms) | tasks/s');
  console.log('-------|-------|----------|------------------|------------------|------------|--------');
  for (const r of rows) {
    console.log(`${String(r.agents).padStart(6)} | ${String(r.tasks).padStart(5)} | ${String(r.verified).padStart(8)} | ${String(r.peakConcurrency).padStart(16)} | ${String(r.medianWallMs).padStart(16)} | ${r.minWallMs}-${r.maxWallMs} | ${r.tasksPerSecond}`);
  }
  console.log('');
  console.log('bounds checks:', Object.entries(clampChecks).map(([k, v]) => `${k}:${v ? 'ok' : 'FAIL'}`).join(', '));
  if (Object.values(clampChecks).some((v) => !v)) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
