import { articleAlpha, syncArticleStars } from '../src/utils/starVisibility.js';
import { updateDepthConnector } from '../src/utils/depthConnector.js';
import { PerspectiveCamera, Vector3 } from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import { packStarLabels, createStarLabelMemory, transitionStarLabels, approachingStarLabel, followStarLabels, deferLabelMoves, nearbyStars, labelEdgeAlpha } from '../src/utils/starSelection.js';

test('an active label keeps its placement and reserves its rectangle before new neighbors', () => {
  const active={id:'reading',x:400,y:300,offsetX:-210,offsetY:-82};
  const others=Array.from({length:8},(_,i)=>({id:String(i),x:200+i*20,y:240+i*12}));
  const labels=packStarLabels([...others,active],1000,700,false,undefined,others.map(s=>s.id),
    [{x:180,y:200,width:240,height:120}],['reading']);
  assert.equal(labels[0].id,'reading');
  assert.equal(labels[0].offsetX,-210);
  assert.equal(labels[0].offsetY,-82);
  const rect=labels[0].rect;
  for(const item of labels.slice(1)){
    const r=item.rect;
    assert.ok(r.x>=rect.x+rect.width+14 || r.x+r.width+14<=rect.x ||
      r.y>=rect.y+rect.height+14 || r.y+r.height+14<=rect.y);
  }
  assert.equal(transitionStarLabels([active],labels,10,true)[0].leavingAt,null);
});

test('leaving and rediscovering a title restores its side and height without caching stale projections',()=>{
  const memory=createStarLabelMemory();
  const a={id:'a',x:400,y:300,position:[1,2,3],offsetX:-210,offsetY:-82,leavingAt:null};
  memory.remember([a]);
  memory.remember([{...a,offsetX:12,leavingAt:3}]);
  const rediscovered=memory.apply({id:'a',x:450,y:350,position:[4,5,6]});
  assert.equal(rediscovered.offsetX,-210);
  assert.equal(rediscovered.offsetY,-82);
  assert.equal(rediscovered.x,450);
  assert.deepEqual(rediscovered.position,[4,5,6]);
  const labels=packStarLabels([rediscovered],1000,700,false,undefined,[],[]);
  assert.equal(labels[0].offsetX,-210);
  assert.equal(labels[0].offsetY,-82);
  memory.clear();
  assert.equal(memory.apply({id:'a'}).offsetX,undefined);
});

test('remembered placements adapt safely to a smaller viewport',()=>{
  const memory=createStarLabelMemory();
  memory.remember([{id:'a',offsetX:-210,offsetY:-82}]);
  const labels=packStarLabels([memory.apply({id:'a',x:30,y:400})],390,844,true,undefined,[],[]);
  assert.equal(labels.length,1);
  assert.ok(labels[0].rect.x>=12 && labels[0].rect.x+156<=378);
});


test('approaching a title protects it before hover and uses a wider exit boundary',()=>{
  const labels=[
    {id:'a',rect:{x:200,y:200,width:198,height:82},leavingAt:null},
    {id:'b',rect:{x:500,y:200,width:198,height:82},leavingAt:null},
    {id:'fading',rect:{x:100,y:100,width:198,height:82},leavingAt:1},
  ];
  assert.equal(approachingStarLabel(labels,{x:170,y:240},null),'a');
  assert.equal(approachingStarLabel(labels,{x:120,y:240},'a'),'a');
  assert.equal(approachingStarLabel(labels,{x:100,y:240},'a'),null);
  assert.equal(approachingStarLabel(labels,{x:530,y:240},'a'),'b');
  assert.equal(approachingStarLabel(labels,{x:110,y:110},null),null);
  assert.equal(approachingStarLabel(labels,{x:180,y:240},null,true),'a');
});

test('scrolling lets go of a title under a resting pointer',async()=>{
  const fs=await import('node:fs');
  const sky=fs.readFileSync(new URL('../src/components/ArticleSky.jsx',import.meta.url),'utf8');
  const release=sky.slice(sky.indexOf('labelInteraction.current.progress !== journey.target'),sky.indexOf('// Use the actual camera depth'));
  // Without forgetting the pointer, the next layout pass finds it still near
  // the title and pins the title again, for as long as the wheel turns.
  assert.match(release,/pointerLabel\.current = null/);
  assert.match(release,/pointer\.current = null/);
  assert.match(release,/pointerOverLabel\.current = null/);
});

test('only currently packed stars have labels, even on immediate reversal', () => {
  const a={id:'a'}, b={id:'b'};
  const both=transitionStarLabels([], [a,b]);
  assert.deepEqual(both.map(s=>s.id), ['a','b']);
  const next=transitionStarLabels(both, [b]);
  assert.deepEqual(next.map(s=>s.id), ['b']);
  assert.deepEqual(transitionStarLabels(next, [a,b]), both);
  assert.deepEqual(transitionStarLabels(both, []), []);
});

test('same star visibility remains 0.7 with progress beyond titleEnd and before titleStart', () => {
  const star = { id: 'a', x: 400, y: 300, titleStart: 0.2, titleEnd: 0.3, visibility: 0.7 };
  const sample = p => articleAlpha(star, p);
  for (const progress of [0.25, 0.9, 0.28, 0.1]) assert.equal(sample(progress), 0.7);
});

test('empty projected array resets GPU alpha to zero', () => {
  const indices = new Map();
  const alpha = new Float32Array([0.5, 0.8, 0.3]);
  indices.set('a', 0);
  indices.set('b', 1);
  indices.set('c', 2);

  // projected 배열이 비면 모든 알파가 0으로 리셋됨
  syncArticleStars([], 0.5, indices, alpha);
  assert.deepEqual([...alpha], [0, 0, 0]);
});

test('connector coordinates stay finite while the associated star is offscreen', () => {
  const camera = new PerspectiveCamera(46, 1, .1, 650);
  const node = { setAttribute() {} };
  const item = { position: [0, 0, -10], labelPlacement: { x: 45, y: 45 } };
  const record = { item, line: node, dot: node, keepInView: true };
  const update = () => updateDepthConnector(record, camera, {width: 100, height: 100}, false, new Vector3());
  assert.ok(update() > 0);
  for (const position of [[100, 1, -10], [1, 1, 0], [1, 1, 10]]) {
    item.position = position;
    assert.equal(update(), 0);
  }
});

test('followStarLabels tracks star across movement with obstacle, keeps relative offsets then disappears when projected empty', () => {
  // 처음에 보이는 별: x=400, y=300, titleStart=0.2, readAt=0.25, titleEnd=0.3
  const star1 = {
    id: 'a',
    x: 400,
    y: 300,
    titleStart: 0.2,
    readAt: 0.25,
    titleEnd: 0.3,
    visibility: 0.7,
    position: [1, 2, 3]
  };

  // progress=0.8 에서는 titleStart(0.2)보다 크므로 라벨 표시 가능
  const projected1 = [star1];
  const labels1 = followStarLabels(projected1, [], 800, 600, false, [], null, 0.8);

  assert.equal(labels1.length, 1);
  assert.equal(labels1[0].id, 'a');

  // 별이 이동: x=560, y=350 (장애물 등장 후)
  const star2 = {
    id: 'a',
    x: 560,
    y: 350,
    titleStart: 0.2,
    readAt: 0.25,
    titleEnd: 0.3,
    visibility: 0.7,
    position: [2, 3, 4]
  };

  const obstacle = { x: 580, y: 330, radius: 20 };
  const previousLabels = labels1;
  const projected2 = [star2];

  // 장애물이 있지만 라벨은 상대적인 오프셋을 유지함
  const labels2 = followStarLabels(projected2, previousLabels, 800, 600, false, [obstacle], null, 0.8);

  assert.equal(labels2.length, 1);
  assert.equal(labels2[0].id, 'a');

  // 상대적인 오프셋 유지 확인: offsetX와 offsetY가 동일해야 함
  assert.equal(labels2[0].offsetX, labels1[0].offsetX);
  assert.equal(labels2[0].offsetY, labels1[0].offsetY);

  // projected가 비면 라벨이 사라짐
  const labels3 = followStarLabels([], labels2, 800, 600, false, [], null, 0.8);
  assert.deepEqual(labels3, []);
});

test('titles fade before crossing the viewport and can return on the other side', () => {
  for (const compact of [false, true]) {
    const w = compact ? 156 : 198, h = compact ? 72 : 82;
    const pos = {offsetX: 12, offsetY: 0};
    const alpha = (x, y) => labelEdgeAlpha({x, y}, pos, 800, 600, compact);
    assert.equal(alpha(300, 100), 1);
    assert.equal(alpha(300, 6), 0.5);
    assert.equal(alpha(300, 600 - h), 0);
    assert.equal(alpha(800 - w - 18, 150), 0.5);
    assert.equal(alpha(800 - w, 150), 0);
    const star = {id:'a', x:730, y:150, titleStart:0.2, readAt:0.25};
    const [moved] = followStarLabels([star], [{...star, labelPlacement:pos}], 800, 600, compact, [], null, 0.3);
    assert.ok(moved.offsetX < 0);
    assert.equal(labelEdgeAlpha(star, moved.labelPlacement, 800, 600, compact), 1);
  }
});

test('moving stars have larger tap targets while nearest hits still win', () => {
  const stars = [29, 28, 18, 4].map(x => ({x, y:0}));
  assert.deepEqual(nearbyStars(stars, 0, 0, true).map(s=>s.x), [4,18,28]);
  assert.deepEqual(nearbyStars(stars, 0, 0, false).map(s=>s.x), [4,18]);
});

test('a pointed star gets a readable slot even when all slots were occupied', () => {
  for (const compact of [true, false]) {
    const limit = compact ? 3 : 5;
    const stars = Array.from({ length: limit }, (_, i) => ({
      id: String(i), x: 70, y: 100 + i * 110, titleStart: .1, readAt: .25,
    }));
    const previous = followStarLabels(stars, [], 1000, 900, compact, [], null, .25);
    assert.equal(previous.length, limit);
    const active = { id: 'active', x: 70, y: 100, titleStart: .6, readAt: .65 };
    const next = followStarLabels([...stars, active], previous, 1000, 900, compact, [], active.id, .25);
    assert.equal(next[0].id, active.id);
    for (const id of stars.map(s => s.id)) {
      assert.ok(next.some(l => l.id === id), `missing previous id ${id}`);
    }
  }
  const center = { id: 'center', x: 160, y: 220 };
  const [label] = followStarLabels([center], [], 320, 568, true, [], center.id, .1);
  assert.ok(label.rect.x >= 12 && label.rect.x + label.rect.width <= 308);
});

test('every title gets its reading slot in both directions without overlap', async () => {
  const { corridorStars } = await import('../src/utils/flightCorridor.js');
  const { flightPose } = await import('../src/utils/observatory.js');
  const { createStarProjector } = await import('../src/utils/starVisibility.js');
  const articles = Array.from({ length: 68 }, (_, i) => ({ id: String(i), topic: 'essay' }));
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
    const compact = width <= 760;
    const stars = corridorStars(articles, {}, compact, 42, { width, height });
    const camera = new PerspectiveCamera(compact ? 58 : 46, width / height, .1, 650);
    const project = createStarProjector();
    const samples = new Set(stars.map(star => star.readAt));
    const reserved = compact ? [
      { x: 0, y: 0, width, height: 78 },
      { x: 0, y: height - 168, width, height: 168 },
    ] : [];
    for (let i = 0; i <= 100; i++) samples.add(i / 100);
    const route = [...samples].sort((a, b) => a - b);
    let labels = [];
    for (const progress of [...route, ...route.reverse()]) {
      const pose = flightPose(progress, compact);
      camera.position.set(...pose.position);
      camera.lookAt(...pose.target);
      camera.updateMatrixWorld();
      const projected = stars.map(s => project(s, camera, width, height)).filter(Boolean);
      const prior = labels;
      labels = followStarLabels(projected, labels, width, height, compact, reserved, null, progress);
      assert.equal(labels.length, projected.length, width + ' labels.length === projected.length at ' + progress);
      for (const old of prior) if (projected.some(s => s.id === old.id)) assert.ok(labels.some(l => l.id === old.id));
      for (const star of stars.filter(s => s.readAt === progress))
        assert.ok(labels.some(l => l.id === star.id), width + ' missing ' + star.id);
      for (const [i, { rect: a }] of labels.entries())
        for (const { rect: b } of labels.slice(i + 1))
          assert.ok(a.x >= b.x + b.width || b.x >= a.x + a.width ||
            a.y >= b.y + b.height || b.y >= a.y + a.height);
      if (compact) {
        for (const label of labels) {
          assert.equal(label.condensed, true, width + ' all condensed at ' + progress);
          assert.equal(label.rect.width, 138, width + ' width 138 at ' + progress);
          assert.ok(label.rect.y >= 78 && label.rect.y + label.rect.height <= height - 168);
          const previous = prior.find(l => l.id === label.id);
          if (previous) assert.deepEqual(label.rect, previous.rect, 'no slot jumps on reversal');
        }
      }
    }
  }
});

test('reversing retains the title until its star leaves projection', () => {
  const star = { id: 'a', x: 400, y: 300, titleStart: 0.5, readAt: 0.52, titleEnd: 0.6, visibility: 0.7, bandIndex: 1, position: [0,0,-10] };
  // forward: label appears immediately
  const labels1 = followStarLabels([star], [], 800, 600, false, [], null, 0.51);
  assert.equal(labels1.length, 1);
  assert.equal(labels1[0].id, 'a');
  // reverse with same projected star: still displayed
  const labels2 = followStarLabels([star], labels1, 800, 600, false, [], null, 0.499);
  assert.equal(labels2.length, 1);
  assert.equal(labels2[0].id, 'a');
  // empty projected array: labels cleared
  const labels3 = followStarLabels([], labels2, 800, 600, false, [], null, 0.499);
  assert.deepEqual(labels3, []);
});

test('condensed label keeps same id/rect when active changes at same progress', () => {
  const width = 375, height = 812;
  const stars = Array.from({ length: 4 }, (_, i) => ({
    id: String(i), x: 55, y: 120 + 120 * i, titleStart: 0.1, readAt: 0.2, titleEnd: 0.3,
    visibility: 0.7, position: [0, 0, -10],
  }));
  const labels1 = followStarLabels(stars, [], width, height, true, [], null, 0.2);
  const rect1 = labels1.find(l => l.id === '3').rect;
  const labels2 = followStarLabels(stars, labels1, width, height, true, [], '3', 0.202);
  assert.ok(labels2.find(l => l.id === '3').condensed);
  assert.deepEqual(labels2.find(l => l.id === '3').rect, rect1);
  const labels3 = followStarLabels(stars, labels2, width, height, true, [], null, 0.2);
  assert.ok(labels3.find(l => l.id === '3').condensed);
  assert.deepEqual(labels3.find(l => l.id === '3').rect, rect1);
  assert.equal(labels3.length, 4);
});

test('updateDepthConnector eases offsetX and snaps with reducedMotion', () => {
  const camera = new PerspectiveCamera(46, 375 / 812, .1, 650);
  camera.position.set(0, 0, 5); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const line = { setAttribute(key, value) { this[key] = value; }, parentElement: { parentElement: { style: {} } } };
  const record = { item: { position: [0, 0, -10], labelPlacement: { offsetX: 12, offsetY: 0 }, rect: { width: 198, height: 82 }, condensed: false, keepInView: true }, line, dot: { setAttribute() {} } };
  updateDepthConnector(record, camera, { width: 375, height: 812 }, false, new Vector3(), 1 / 60, false);
  record.item.labelPlacement.offsetX = -210;
  updateDepthConnector(record, camera, { width: 375, height: 812 }, false, new Vector3(), 1 / 60, false);
  const afterEase = -line.x1;
  assert.ok(12 - afterEase > 0 && 12 - afterEase < 5);
  for (let i = 0; i < 30; i++) {
    updateDepthConnector(record, camera, { width: 375, height: 812 }, false, new Vector3(), 1 / 60, false);
  }
  assert.ok(line.x1 > 180 && line.x1 < 195);
  updateDepthConnector(record, camera, { width: 375, height: 812 }, false, new Vector3(), 1 / 60, true);
  assert.equal(line.x1, 210);
  assert.match(line.parentElement.parentElement.style.translate, /-210px/);
});

test('brief collisions cancel and only persistent moves are accepted', () => {
  const a = { id: 'a', labelPlacement: { offsetX: 12, offsetY: 0 } };
  const b = { ...a, id: 'b' };
  const moved = { ...a, labelPlacement: { offsetX: -210, offsetY: 0 } };
  const waiting = deferLabelMoves([a], [moved, b], 1);
  assert.equal(waiting[0].labelPlacement, a.labelPlacement);
  assert.equal(waiting[1], b);
  const cancelled = deferLabelMoves(waiting, [a], 1.1);
  assert.deepEqual(cancelled, [a]);
  assert.equal(deferLabelMoves(cancelled, [moved], 1.17)[0].labelPlacement, a.labelPlacement);
  assert.deepEqual(deferLabelMoves(waiting, [moved], 1.17), [moved]);
});

test('planned desktop labels hold their space while the star moves and reverses', () => {
  const slot = { x: 220, y: 170, offsetX: 12, offsetY: 0 };
  let labels = [];
  for (const x of [280, 208, 98, 208, 280]) {
    const star = { id: 'story', x, y: 170, labelPlacement: slot, plan: { unit: .03 }, readAt: .5 };
    labels = followStarLabels([star], labels, 1280, 720, false, [], null, .5);
    assert.equal(labels[0].fixed, true);
    assert.equal(labels[0].rect.x, slot.x);
    assert.equal(labels[0].rect.y, slot.y);
  }
});

test('mobile title holds its cell even when its leader grows long', () => {
  const width = 375, height = 812;
  const compact = true;
  const rect = { x: 12, y: 90, width: 138, height: 26 };
  const oldLabel = { id: 1, condensed: true, rect, labelPlacement: { ...rect, offsetX: -12, offsetY: 0 } };
  const place = (y, active=null) => followStarLabels([{id:1,x:59.5,y}], [oldLabel], width, height, compact, [], active, .2)[0].rect;
  assert.deepEqual(place(104), rect);
  assert.deepEqual(place(600, 1), rect);
  assert.deepEqual(place(600), rect);
});

test('new condensed title avoids drawing over its own star', () => {
  const width = 390, height = 844;
  const compact = true;
  const star = { id: 'new', x: 100, y: 150, titleStart: 0.1, readAt: 0.2 };
  const labels = followStarLabels([star], [], width, height, compact, [], null, 0.2);
  assert.equal(labels.length, 1);
  const rect = labels[0].rect;
  assert.ok(star.x <= rect.x - 8 || star.x >= rect.x + rect.width + 8 ||
    star.y <= rect.y - 8 || star.y >= rect.y + rect.height + 8);
});

test('compact titles keep their gutters and clear the header and reading preview', () => {
  for (const width of [320, 375, 390, 430]) {
    const height = 568;
    const reserved = [{ x: 0, y: 0, width, height: 78 }, { x: 0, y: 400, width, height: 168 }];
    const stars = Array.from({ length: 12 }, (_, id) => ({ id, x: width / 2, y: 200 + id }));
    const labels = followStarLabels(stars, [], width, height, true, reserved, null, .2);
    assert.equal(labels.length, stars.length);
    for (const [i, { rect: a }] of labels.entries()) {
      assert.ok(a.x === 12 || a.x + a.width === width - 12);
      assert.ok(a.y >= 78 && a.y + a.height <= 400);
      for (const { rect: b } of labels.slice(i + 1)) {
        assert.ok(Math.abs(a.x - b.x) >= a.width + 16 || Math.abs(a.y - b.y) >= a.height + 16);
      }
    }
  }
});
