import { connectorOpacity, updateDepthConnector } from '../src/utils/depthConnector.js';
import { PerspectiveCamera, Vector3 } from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';

test('connectorOpacity: compact thresholds', () => {
  // compact: 1 at <=90px, 0.06 at >=235px
  assert.equal(connectorOpacity(90, true), 1);
  assert.equal(connectorOpacity(91, true) < 1, true);
  assert.ok(connectorOpacity(162.5, true) > 0.52 && connectorOpacity(162.5, true) < 0.54);
  assert.ok(Math.abs(connectorOpacity(235, true) - 0.06) < 0.001);
  assert.ok(Math.abs(connectorOpacity(250, true) - 0.06) < 0.001);
});

test('connectorOpacity: desktop thresholds', () => {
  // desktop: 1 at <=120px, 0.06 at >=320px
  assert.equal(connectorOpacity(120, false), 1);
  assert.equal(connectorOpacity(121, false) < 1, true);
  assert.ok(connectorOpacity(220, false) > 0.52 && connectorOpacity(220, false) < 0.54);
  assert.ok(Math.abs(connectorOpacity(320, false) - 0.06) < 0.001);
  assert.ok(Math.abs(connectorOpacity(400, false) - 0.06) < 0.001);
});

test('connectorOpacity: monotone decreasing', () => {
  const compactVals = [90, 100, 150, 200, 235, 250].map(l => connectorOpacity(l, true));
  const desktopVals = [120, 150, 200, 250, 320, 400].map(l => connectorOpacity(l, false));
  for (let i = 1; i < compactVals.length; i++) {
    assert.ok(compactVals[i] <= compactVals[i - 1]);
    assert.ok(desktopVals[i] <= desktopVals[i - 1]);
  }
});

test('updateDepthConnector: fades and recovers with screen distance and respects reduced motion', () => {
  const camera = new PerspectiveCamera(90, 1, 0.1, 1000);
  const point = new Vector3();
  const node = { setAttribute() {} };
  const record = {
    keepInView: true,
    line: node,
    dot: node,
    item: {
      position: [0, 0, -10],
      condensed: true,
      labelPlacement: {},
      rect: { x: 410, y: 390, width: 138, height: 26 }
    }
  };

  function step(y, snap = false) {
    camera.position.y = y;
    camera.updateMatrixWorld();
    updateDepthConnector(record, camera, { width: 800, height: 800 }, true, point, 1 / 60, snap);
    return record.previous.distanceAlpha;
  }

  assert.equal(step(0), 1);
  const a = step(7);
  assert.ok(a > 0.7 && a < 1);
  const b = step(7);
  assert.ok(b < a);
  assert.ok(step(0) > b);
  assert.ok(Math.abs(step(7, true) - 0.06) < 0.001);
  assert.equal(step(0, true), 1);
});
