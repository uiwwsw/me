import test from "node:test";
import assert from "node:assert/strict";
import { segmentHitsRect, connectorOcclusion } from "../src/utils/depthConnector.js";

test("a line crossing the title interior is blocked in either direction", () => {
  const rect = { x: 100, y: 100, width: 138, height: 26 };
  assert.ok(segmentHitsRect(100, 100, 238, 126, rect));
  assert.ok(segmentHitsRect(238, 126, 100, 100, rect));
  assert.ok(segmentHitsRect(120, 170, 140, 50, rect));
  assert.equal(segmentHitsRect(90, 100, 260, 100, rect), false);
  assert.equal(segmentHitsRect(90, 110, 110, 90, rect), false);
});

test("mobile leaders check the rendered position and clear as the star passes", () => {
  const make = (rectLeft, rectTop) => ({
    item: { rect: { width: 138, height: 26 } }, alpha: 1,
    previous: { rectLeft, rectTop, x: -200, y: 10, x2: 0, y2: 10 },
  });
  const title = make(230, 180), obstacle = make(60, 180);
  const registry = new Map([["title", title], ["obstacle", obstacle]]);
  const check = () => connectorOcclusion(title, registry);
  assert.deepEqual(check(), { blocked: true, dotInside: false });
  obstacle.alpha = 0;
  assert.deepEqual(check(), { blocked: false, dotInside: false });
  obstacle.alpha = 1;
  title.previous.x = -100;
  assert.deepEqual(check(), { blocked: true, dotInside: true });
  title.previous.x = -20;
  assert.deepEqual(check(), { blocked: false, dotInside: false });
  title.previous.x = 20;
  assert.deepEqual(check(), { blocked: false, dotInside: true });
  obstacle.previous.rectTop = 140;
  title.previous.x = -200;
  assert.deepEqual(check(), { blocked: false, dotInside: false });
});
