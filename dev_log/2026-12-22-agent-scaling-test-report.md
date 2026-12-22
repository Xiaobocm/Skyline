# Skyline Agent Scaling Test Report

- **Author**: Xiaobocm
- **Date**: 2026-12-22
- **Version tested**: Skyline `1.0.0.0` (agent-pool benchmark + host configuration checks)
- **Language**: English
- **Scope**: Multi-thread / Super agent pool at 1, 8 and 64 concurrent agents

## 1. Objective

Verify that Skyline's multi-agent concurrency settings work as intended and measure how the agent task pool behaves when processing several independent tasks with **1**, **8** and **64** concurrent agents. The test also checks the configuration bounds (default 8, minimum 1, maximum 128).

## 2. What was tested

| Area | Check |
|---|---|
| Agent pool scheduling | All tasks are dispatched and completed with a hard concurrency limit equal to the configured agent count. |
| Result correctness | Every task result digest is verified against an independently computed expected digest. |
| Concurrent scale | Runs with 1, 8 and 64 concurrent agents on the same task list. |
| Configuration bounds | Default = 8; accepted range 1..128; values above 128 clamp to 128; invalid values fall back to 8. |
| Host setting sync | Setting Max threads in Skyline (Multi-thread mode) persists `maxAgents` and writes `subagent.maxActiveSubagents` into the DSH profile patch. |

### Workload

- 64 independent tasks across **4 task kinds** (`summarize`, `extract`, `verify`, `transform`), 16 tasks per kind.
- Each task is a deterministic SHA-256 chain of 20,000 rounds over a task-specific seed (CPU-bound, no network).
- Each configuration was repeated **3 times**; the table reports medians and the min–max range of wall time.
- Total verified tasks per configuration: 64 × 3 = **192**.

### Test environment

- Windows desktop, **16 logical CPUs**, 16.9 GB RAM.
- Node.js **v24.24.0** (worker_threads).
- No LLM calls, no network requests, and no user data were involved.

## 3. Results

| Agents | Tasks (3 runs) | Verified | Peak concurrency | Median wall time | Range | Throughput |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 192 | 192 / 192 | 1 | 1535.4 ms | 1529.7 – 1559.3 ms | 41.7 tasks/s |
| 8 | 192 | 192 / 192 | 8 | 482.4 ms | 473.2 – 488.1 ms | 132.7 tasks/s |
| 64 | 192 | 192 / 192 | 64 | 971.2 ms | 821.0 – 975.8 ms | 65.9 tasks/s |

Configuration bound checks: `0 → 1`, `8 → 8`, `64 → 64`, `128 → 128`, `999 → 128`, `invalid → 8` — **all passed**.

Host setting sync check: switching Skyline from Single-thread to Multi-thread exposed Max threads with default `8`; entering `16` persisted `maxAgents: 16` and wrote `maxActiveSubagents: 16` to the profile patch. Restoring `8` and Single-thread restored the tested defaults.

## 4. Interpretation

1. **1 → 8 agents scales well.** Median wall time dropped from 1535.4 ms to 482.4 ms (about **3.18× faster**, 132.7 tasks/s vs 41.7 tasks/s). Eight agents is the default and performed best in this CPU-bound test on 16 logical CPUs.
2. **8 → 64 agents launches all 64 concurrently but is slower for CPU-bound work.** Peak concurrency reached 64 and all 192 results were verified, so the scheduler itself handles 64 agents correctly. However, 64 CPU-bound workers oversubscribe 16 logical CPUs, adding context switching and cache pressure; median wall time rose to 971.2 ms (still about 1.58× faster than 1 agent). In real LLM-driven tasks most time is spent waiting on remote inference rather than local CPU, so 64 (or up to 128) agents can still be useful for independent I/O-bound subtasks — at the cost of more tokens and coordination overhead.
3. **Correctness and bounds hold at every scale.** All results matched the single-agent baseline, and the 1..128 clamp behaved exactly as designed.
4. **Recommendation.** Keep the default at **8**. Raise Max threads for large, genuinely parallel workloads; do not set 64–128 for small tasks or CPU-heavy local work.

## 5. Limitations

- This benchmark measures **task-pool scheduling and CPU throughput**, not LLM answer quality, token cost or real-world computer-use success rates.
- Worker-thread CPU work is intentionally deterministic so results are comparable across runs; it does not simulate model latency or API rate limits.
- Absolute timings depend on the machine, CPU count and Node.js version.
- The 128-agent ceiling was verified through configuration bounds and host sync logic; concurrency measurements were taken at 1, 8 and 64 agents per the test plan.

## 6. Reproduce

```powershell
npm run test:agents
# or machine-readable output:
node scripts/benchmark-agents.mjs --json
```
