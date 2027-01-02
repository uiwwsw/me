import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { chooseReadingStar, stepReadingFocus, readingWeight } from '../src/utils/readingFocus.js';

describe('chooseReadingStar', () => {
  test('returns null for empty labels', () => {
    assert.strictEqual(chooseReadingStar([], 0.5, 800, 600, null), null);
    assert.strictEqual(chooseReadingStar(null, 0.5, 800, 600, null), null);
  });

  test('returns activeId immediately when present', () => {
    const labels = [{ id: 'a', readAt: 0.1, slotIndex: 0, x: 100, y: 100, visibility: 1 }];
    assert.strictEqual(chooseReadingStar(labels, 0.5, 800, 600, 'a'), 'a');
  });

  test('skips labels with visibility < 0.25', () => {
    const labels = [
      { id: 'a', readAt: 0.1, slotIndex: 0, x: 100, y: 100, visibility: 0.2 },
      { id: 'b', readAt: 0.1, slotIndex: 0, x: 200, y: 200, visibility: 0.3 }
    ];
    assert.strictEqual(chooseReadingStar(labels, 0.5, 800, 600, null), 'b');
  });

  test('chooses closest by progress distance', () => {
    const labels = [
      { id: 'a', readAt: 0.4, slotIndex: 0, x: 100, y: 100, visibility: 1 },
      { id: 'b', readAt: 0.8, slotIndex: 0, x: 200, y: 200, visibility: 1 }
    ];
    assert.strictEqual(chooseReadingStar(labels, 0.5, 800, 600, null), 'a');
  });

  test('within same depth chooses nearest to center', () => {
    const labels = [
      { id: 'a', readAt: 0.5, slotIndex: 0, x: 800, y: 600, visibility: 1 },
      { id: 'b', readAt: 0.5, slotIndex: 1, x: 400, y: 300, visibility: 1 }
    ];
    assert.strictEqual(chooseReadingStar(labels, 0.5, 800, 600, null), 'b');
  });

  test('breaks ties by slotIndex after center distance', () => {
    const labels = [
      { id: 'a', readAt: 0.5, slotIndex: 1, x: 400, y: 300, visibility: 1 },
      { id: 'b', readAt: 0.5, slotIndex: 0, x: 400, y: 300, visibility: 1 }
    ];
    assert.strictEqual(chooseReadingStar(labels, 0.5, 800, 600, null), 'b');
  });

  test('breaks final ties by id', () => {
    const labels = [
      { id: 'b', readAt: 0.5, slotIndex: 0, x: 400, y: 300, visibility: 1 },
      { id: 'a', readAt: 0.5, slotIndex: 0, x: 400, y: 300, visibility: 1 }
    ];
    assert.strictEqual(chooseReadingStar(labels, 0.5, 800, 600, null), 'a');
  });

  test('handles reverse order input', () => {
    const labels = [
      { id: 'b', readAt: 0.8, slotIndex: 0, x: 200, y: 200, visibility: 1 },
      { id: 'a', readAt: 0.4, slotIndex: 0, x: 100, y: 100, visibility: 1 }
    ];
    assert.strictEqual(chooseReadingStar(labels, 0.5, 800, 600, null), 'a');
  });
});

describe('stepReadingFocus', () => {
  test('initializes state.id to null', () => {
    const state = {};
    stepReadingFocus(state, 'a', 0.01, false, false);
    assert.strictEqual(state.id, null);
  });

  test('resets when moving', () => {
    const state = { id: 'a', candidateId: 'a', elapsed: 0.3 };
    stepReadingFocus(state, 'a', 0.01, true, false);
    assert.strictEqual(state.id, null);
    assert.strictEqual(state.candidateId, null);
    assert.strictEqual(state.elapsed, 0);
  });

  test('resets when candidate is null', () => {
    const state = { id: 'a', candidateId: 'a', elapsed: 0.3 };
    stepReadingFocus(state, null, 0.01, false, false);
    assert.strictEqual(state.id, null);
    assert.strictEqual(state.candidateId, null);
    assert.strictEqual(state.elapsed, 0);
  });

  test('immediate for reducedMotion', () => {
    const state = {};
    const result = stepReadingFocus(state, 'a', 0.01, false, true);
    assert.strictEqual(result, 'a');
    assert.strictEqual(state.id, 'a');
  });

  test('dwell 0.25s with delta capped at 0.05', () => {
    const state = {};
    stepReadingFocus(state, 'a', 0.1, false, false);
    assert.strictEqual(state.elapsed, 0.05);
    assert.strictEqual(state.id, null);
    stepReadingFocus(state, 'a', 0.1, false, false);
    assert.strictEqual(state.elapsed, 0.1);
    stepReadingFocus(state, 'a', 0.1, false, false);
    stepReadingFocus(state, 'a', 0.1, false, false);
    stepReadingFocus(state, 'a', 0.1, false, false);
    stepReadingFocus(state, 'a', 0.1, false, false);
    assert.strictEqual(state.id, 'a');
  });

  test('stable once focused', () => {
    const state = { id: 'a', candidateId: 'a', elapsed: 0.3 };
    stepReadingFocus(state, 'b', 0.01, false, false);
    assert.strictEqual(state.id, 'a');
    assert.strictEqual(state.candidateId, 'b');
    assert.strictEqual(state.elapsed, 0.01);
  });
});

describe('readingWeight', () => {
  test('returns 1 for focused star', () => {
    assert.strictEqual(readingWeight({ plan: { unit: 0.1 }, readAt: 0.5 }, 0.3, true, false), 1);
  });

  test('returns 1 when no plan or unit', () => {
    assert.strictEqual(readingWeight({ plan: null, readAt: 0.5 }, 0.3, false, false), 1);
    assert.strictEqual(readingWeight({ plan: {}, readAt: 0.5 }, 0.3, false, false), 1);
  });

  test('returns 1 when readAt not finite', () => {
    assert.strictEqual(readingWeight({ plan: { unit: 0.1 }, readAt: NaN }, 0.3, false, false), 1);
    assert.strictEqual(readingWeight({ plan: { unit: 0.1 }, readAt: Infinity }, 0.3, false, false), 1);
  });

  test('weight formula with compact false', () => {
    const star = { plan: { unit: 0.1 }, readAt: 0.5 };
    const w = readingWeight(star, 0.5, false, false);
    assert.strictEqual(w, 1);
  });

  test('weight formula with compact true', () => {
    const star = { plan: { unit: 0.1 }, readAt: 0.5 };
    const w = readingWeight(star, 0.5, false, true);
    assert.strictEqual(w, 1);
  });

  test('weight decreases with distance', () => {
    const star = { plan: { unit: 0.1 }, readAt: 0.5 };
    const w1 = readingWeight(star, 0.5, false, false);
    const w2 = readingWeight(star, 0.6, false, false);
    const w3 = readingWeight(star, 0.9, false, false);
    assert.ok(w1 > w2);
    assert.ok(w2 > w3);
  });

  test('compact weight is lower at distance', () => {
    const star = { plan: { unit: 0.1 }, readAt: 0.5 };
    const wCompact = readingWeight(star, 0.7, false, true);
    const wNormal = readingWeight(star, 0.7, false, false);
    assert.ok(wCompact < wNormal);
  });
});
