import { followStarLabels, createStarLabelMemory } from '../src/utils/starSelection.js';
import test from 'node:test';
import assert from 'node:assert/strict';

test('a temporary compact slot cannot overwrite the original full placement', () => {
  const memory = createStarLabelMemory();
  const full = { id: 'a', offsetX: -210, offsetY: 0, condensed: false };
  const small = { ...full, offsetX: 42, condensed: true };
  memory.remember([small]);
  memory.remember([full]);
  memory.remember([small]);
  assert.equal(memory.get('a').offsetX, -210);
  memory.clear();
  assert.equal(memory.has('a'), false);
});

test('a remembered title returns before its entrance even with five occupied slots', () => {
  const memory = createStarLabelMemory();
  const others = Array.from({ length: 5 }, (_, i) => ({
    id: 'o' + i, x: 100 + i * 250, y: 200,
    titleStart: .1, readAt: .2, titleEnd: .3,
    visibility: 0.7, position: [0, 0, -10], bandIndex: i + 1
  }));
  const labels1 = followStarLabels(others, [], 1440, 900, false, [], null, 0.25);
  assert.equal(labels1.length, 5);
  const returningStar = { id: 'ret', x: 720, y: 450, titleStart: 0.3, readAt: 0.35, titleEnd: 0.4, visibility: 0.7, position: [0,0,-10], bandIndex: 6 };
  const labelsRet = followStarLabels([returningStar], [], 1440, 900, false, [], null, 0.36);
  memory.remember(labelsRet);
  const labels2 = followStarLabels([returningStar, ...others], labels1, 1440, 900, false, [], null, 0.29, memory);
  const retLabel = labels2.find(l => l.id === 'ret');
  assert.ok(retLabel, 'returning star should have label');
  assert.equal(retLabel.condensed, true, 'should be compact when full budget full with 5 other owners');
});

test('a returning title reclaims its planned side at the reading stop', () => {
  const memory = createStarLabelMemory();
  const star = { id: 'a', x: 400, y: 300, titleStart: .2, readAt: .25,
    bandIndex: 1, plan: { unit: .05 }, labelPlacement: { offsetX: -210, offsetY: 0 } };
  const place = (previous, obstacles) =>
    followStarLabels([star], previous, 1000, 800, false, obstacles, null, .25, memory);
  const original = place([], []);
  memory.remember(original);
  const obstructed = place([], [{ x: 180, y: 205, width: 450, height: 200 }]);
  assert.equal(obstructed[0].condensed, true);
  assert.equal(obstructed[0].returning, true);
  memory.remember(obstructed);
  const restored = place(obstructed, []);
  assert.equal(restored[0].condensed, false);
  assert.deepEqual(restored[0].rect, original[0].rect);
  assert.equal(restored[0].returning, false);
});
