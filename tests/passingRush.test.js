import test from "node:test";
import assert from "node:assert/strict";
import { stepPassingRush } from "../src/utils/passingStars.js";

test("disabled returns 0", () => {
  assert.equal(stepPassingRush(0.5, 0.3, 1/60, true), 0);
});

test("target uses sign of velocity, threshold and clamp", () => {
  // velocity=0.002 → |v|-0.008 = -0.006 → *8 = -0.048 → clamp to 0
  assert.equal(stepPassingRush(0, 0.002, 1/60, false), 0);
  // velocity=0.15 → 0.142*8 = 1.136 → clamp to 1, approaches over several frames
  let v = 0;
  for (let i = 0; i < 30; i++) {
    v = stepPassingRush(v, 0.15, 1/60, false);
  }
  assert.ok(v > 0.9);
});

test("exponential approach toward nonzero target (rate=16)", () => {
  const delta = 1/60;
  let v = 0;
  for (let i = 0; i < 120; i++) {
    v = stepPassingRush(v, 0.3, delta, false);
  }
  assert.ok(v > 0.99);
});

test("exponential approach toward zero target (rate=7)", () => {
  const delta = 1/60;
  let v = 1;
  for (let i = 0; i < 120; i++) {
    v = stepPassingRush(v, 0, delta, false);
  }
  assert.ok(v < 0.01);
});

test("snaps tiny resting values to 0", () => {
  const delta = 1/60;
  let v = 0.0005;
  v = stepPassingRush(v, 0, delta, false);
  assert.equal(v, 0);
});

test("direction follows velocity sign and reverses smoothly", () => {
  const delta = 1/60;
  let v = 0;
  for (let i = 0; i < 60; i++) {
    v = stepPassingRush(v, 0.3, delta, false);
  }
  assert.ok(v > 0);
  for (let i = 0; i < 60; i++) {
    v = stepPassingRush(v, -0.3, delta, false);
  }
  assert.ok(v < 0);
});