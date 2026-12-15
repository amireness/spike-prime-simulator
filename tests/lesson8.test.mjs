import test from 'node:test';
import assert from 'node:assert/strict';
import * as Blockly from 'blockly';
import { compileMyBlocks } from '../src/blocks.ts';
import '../src/lesson7/tool-blocks.ts';
import { starter } from '../src/lesson8/content.ts';
import { RescueRun, evaluate, summarize } from '../src/lesson8/mission.ts';

/** Execute real starter blocks with the same edits students make in the browser. */
function attempt(distance = 30, speed = 40, lift = 90) {
  const w = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(starter(), w);
    w.getBlocksByType('lab_move')[0].setFieldValue(distance, 'AMOUNT');
    w.getBlocksByType('lab_speed')[0].setFieldValue(speed, 'VALUE');
    w.getBlocksByType('lab_tool_move')[0].setFieldValue(lift, 'AMOUNT');
    const run = new RescueRun(compileMyBlocks(w).run('start'));
    run.advance(15000);
    return run;
  } finally {
    w.dispose();
  }
}

test('starter stops short, a longer push wins, only successful times can beat it', () => {
  const first = summarize(attempt());
  assert.deepEqual(first.goals, [true, true, true, false]);
  assert.equal(first.best, undefined);
  const win = summarize(attempt(44), first);
  assert.ok(win.record);
  const fast = summarize(attempt(44, 70), win);
  assert.ok(fast.record && fast.best < win.best);
  assert.equal(fast.previous, win.seconds);
  assert.equal(summarize(attempt(20, 100), fast).best, fast.best);
  assert.equal(summarize(attempt(60)).success, false);
});

test('gate impact ends a run and a touched marker cannot count as a clean pass', () => {
  assert.equal(attempt(44, 40, 0).collision, true);
  const facts = attempt(44).observations();
  facts.markers[0].hit = true;
  assert.equal(evaluate(facts).success, true);
  facts.markers[1].hit = true;
  assert.equal(evaluate(facts).success, false);
});

test('nickname rooms isolate answers and enforce a single driver across reconnects', async (t) => {
  const { spawn } = await import('node:child_process');
  const { once } = await import('node:events');
  const password = 'lesson-eight-' + Date.now();
  const child = spawn(process.execPath, ['server/classroom.mjs'], {
    env: { ...process.env, PORT: '0', CLASSROOM_DB: ':memory:', CLASSROOM_PASSWORD: password },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => child.kill());
  const [line] = await once(child.stdout, 'data');
  const base = 'http://127.0.0.1:' + String(line).match(/listening (\d+)/)[1] + '/api/';
  /** Exercise the same authenticated endpoints used by the three browser sessions. */
  async function api(path, token, data, status = 200) {
    const response = await fetch(base + path, {
      method: data ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    assert.equal(response.status, status);
    return response.json();
  }
  const teacher = (await api('login', '', { password })).token;
  const path = 'rooms/' + (await api('rooms', teacher, { lesson: 8, name: 'Mission Ready' })).code;
  assert.equal((await api('rooms', teacher)).rooms.length, 0);
  const a = (await api(path + '/join', '', { name: 'Ada' })).token;
  for (const index of [0, 1, 4]) await api(path + '/answer', a, { index, answer: 'private ' + index });
  assert.equal((await api(path, teacher)).roster[0].answers[4], 'private 4');
  const edit = { workspace: starter(), activity: 0, revision: 0 };
  await api(path + '/workspace', a, edit, 403);
  await api(path + '/control', teacher, { action: 'assign-programmer', value: '1' });
  await api(path + '/workspace', teacher, edit, 403);
  await api(path + '/workspace', a, edit);
  await api(path + '/play', a, { action: 'run', revision: 1 });
  const b = (await api(path + '/join', '', { name: 'Ben' })).token;
  const state = await api(path, b);
  assert.ok(!JSON.stringify(state).includes('private'));
  assert.deepEqual(state.playback.workspace, edit.workspace);
  assert.equal(state.result.success, false);
  assert.equal((await api(path, a)).answers[1], 'private 1');
  await api(path + '/play', b, { action: 'run', revision: 1 }, 409);
  await api(path + '/control', teacher, { action: 'assign-programmer', value: '' });
  assert.equal((await api(path, teacher)).canEdit, true);
});
