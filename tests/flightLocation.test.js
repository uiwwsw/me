import test from "node:test";
import assert from "node:assert/strict";
import { parseFlightParams } from "../src/utils/flightLocation.js";

test("parseFlightParams returns valid at within [0, SIGNAL_DISTANCE]", () => {
  const params = new URLSearchParams("at=0.5");
  const parsed = parseFlightParams(params);
  assert.equal(parsed.at, 0.5);
  assert.equal(parsed.entry, null);
  assert.equal(parsed.sky, null);
});

test("parseFlightParams returns valid entry within [0, 1]", () => {
  const params = new URLSearchParams("entry=0.34");
  const parsed = parseFlightParams(params);
  assert.equal(parsed.entry, 0.34);
  assert.equal(parsed.at, null);
  assert.equal(parsed.sky, null);
});

test("parseFlightParams returns both at and entry when both present", () => {
  const params = new URLSearchParams("at=0.5&entry=0.34&sky=42");
  const parsed = parseFlightParams(params);
  assert.equal(parsed.at, 0.5);
  assert.equal(parsed.entry, 0.34);
  assert.equal(parsed.sky, 42);
});

test("parseFlightParams returns null for invalid at (out of range)", () => {
  const params = new URLSearchParams("at=1.5");
  const parsed = parseFlightParams(params);
  assert.equal(parsed.at, null);
  assert.equal(parsed.entry, null);
  assert.equal(parsed.sky, null);
});

test("parseFlightParams returns null for invalid entry (out of range)", () => {
  const params = new URLSearchParams("entry=1.5");
  const parsed = parseFlightParams(params);
  assert.equal(parsed.entry, null);
  assert.equal(parsed.at, null);
  assert.equal(parsed.sky, null);
});

test("parseFlightParams returns null for invalid sky (not positive uint32)", () => {
  const params = new URLSearchParams("sky=0");
  const parsed = parseFlightParams(params);
  assert.equal(parsed.sky, null);
  assert.equal(parsed.at, null);
  assert.equal(parsed.entry, null);
});

test("parseFlightParams returns null for absent params", () => {
  assert.deepEqual(parseFlightParams(new URLSearchParams("at=&entry=0x1&sky=1e2")), { at: null, entry: null, sky: null });
  const params = new URLSearchParams("");
  const parsed = parseFlightParams(params);
  assert.equal(parsed.at, null);
  assert.equal(parsed.entry, null);
  assert.equal(parsed.sky, null);
});

test("parseFlightParams returns max at (SIGNAL_DISTANCE)", () => {
  const params = new URLSearchParams("at=1.32");
  const parsed = parseFlightParams(params);
  assert.equal(parsed.at, 1.32);
});
