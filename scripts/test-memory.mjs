#!/usr/bin/env node
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SkylineMemory } from '../src/host.js';

const root = mkdtempSync(join(tmpdir(), 'skyline-memory-test-'));
try {
  const memory = new SkylineMemory(join(root, 'source'));
  memory.setDisplay({ key: 'display-a', label: 'Primary', width: 1920, height: 1080, count: 1 });
  memory.record('click', 20, {
    app: 'Skyline Test App',
    task: 'Open settings panel',
    args: { action: 'click', x: 720, y: 405 },
    screenWidth: 1920,
    screenHeight: 1080,
    scale: 0.75,
  });
  memory.record('click', 18, {
    app: 'Skyline Test App',
    task: 'Open settings panel',
    args: { action: 'click', x: 720, y: 405 },
    screenWidth: 1920,
    screenHeight: 1080,
    scale: 0.75,
  });
  assert.equal(memory.finishRoutine('Open settings panel', true), true);
  const routine = memory.routineList()[0];
  assert.equal(routine.verifiedAt > 0, true);
  assert.deepEqual([routine.steps[0].x, routine.steps[0].y], [720, 405]);
  const expectedSteps = routine.steps.map((step) => ({ ...step }));

  const app = [...memory.appData.values()][0];
  const coordinate = Object.values(app.coords)[0][0];
  assert.equal(coordinate.nx, 0.2813);
  assert.equal(coordinate.ny, 0.2813);

  memory.record('click', 10, {
    app: 'Skyline Test App',
    task: 'Open temporary dialog',
    args: { action: 'click', x: 700, y: 350 },
    screenWidth: 1920,
    screenHeight: 1080,
  });
  assert.equal(memory.finishRoutine('Open settings panel', false), false);
  assert.deepEqual(memory.routineList()[0]?.steps || [], expectedSteps);
  memory.flush();

  const target = join(root, 'relocated');
  memory.relocate(target);
  const reopened = new SkylineMemory(target);
  reopened.setDisplay({ key: 'display-a', label: 'Primary', width: 2560, height: 1440, count: 1 });
  const resizedCoordinate = reopened.topCoords(1)[0];
  assert.deepEqual([resizedCoordinate.x, resizedCoordinate.y], [720, 405]);
  assert.equal(readFileSync(join(target, 'memory.json'), 'utf8').includes('display-a'), true);

  console.log('[memory] success verification, failure cleanup, proportional coordinates and relocation passed');
} finally {
  rmSync(root, { recursive: true, force: true });
}
