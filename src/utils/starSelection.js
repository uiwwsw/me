import { titleEntrance } from "./starVisibility.js";

// Fade the whole title while its rectangle is still inside the viewport.
export function labelEdgeAlpha(star, placement, width, height, compact) {
  if (!star || !placement) return 0;
  const x = star.x + placement.offsetX;
  const y = star.y + placement.offsetY;
  const margin = Math.min(x, y, width - x - (compact ? 156 : 198), height - y - (compact ? 72 : 82));
  const t = Math.min(1, Math.max(0, margin / 12));
  return t * t * (3 - 2 * t);
}

export const pickBudget = (compact) => (compact ? 36 : 64);
export function nearbyStars(candidates, x, y, compact) {
  const radius = compact ? 28 : 18;
  return candidates
    .map((item) => ({
      ...item,
      pointerDistance: Math.hypot(item.x - x, item.y - y),
    }))
    .filter((item) => item.pointerDistance <= radius)
    .sort(
      (a, b) =>
        a.pointerDistance - b.pointerDistance || a.distance - b.distance,
    )
    .slice(0, 8);
}
const overlaps = (a, b, gap = 8) =>
  a.x < b.x + b.width + gap &&
  a.x + a.width + gap > b.x &&
  a.y < b.y + b.height + gap &&
  a.y + a.height + gap > b.y;

export function packStarLabels(
  candidates,
  width,
  height,
  compact,
  obstacle,
  previousIds = [],
  reservedRects,
  pinnedIds = [],
  clearance = 14,
) {
  const labelWidth = compact ? 156 : 198;
  const labelHeight = compact ? 72 : 82;
  const kept = [];
  const reserved = reservedRects || [
    { x: 0, y: 0, width, height: height * 0.2 },
    {
      x: 0,
      y: 0,
      width: compact ? width : 490,
      height: height * (compact ? 0.42 : 0.46),
    },
    {
      x: 0,
      y: height - (compact ? 185 : 160),
      width,
      height: compact ? 185 : 160,
    },
  ];
  // Keep a readable title in place while it is still valid. Tiny camera changes
  // must not constantly replace labels with whichever star became nearer.
  const priority = new Map(
    [...new Set(previousIds)].map((id, index) => [id, index]),
  );
  const pinned = new Set(pinnedIds.filter(Boolean));
  const ordered = [...candidates].sort(
    (a, b) =>
      Number(pinned.has(b.id)) - Number(pinned.has(a.id)) ||
      (priority.get(a.id) ?? Infinity) - (priority.get(b.id) ?? Infinity),
  );
  for (const item of ordered) {
    const placements = [
      ...(Number.isFinite(item.offsetX) ? [[item.offsetX, item.offsetY]] : []),
      [12, 0],
      [-labelWidth - 12, 0],
      [12, -labelHeight],
      [-labelWidth - 12, -labelHeight],
    ];
    // On narrow phones a centered star can have too little space on either side.
    if (pinned.has(item.id)) {
      const left = Math.max(13, Math.min(width - labelWidth - 13, item.x - labelWidth / 2));
      placements.push([left - item.x, 12], [left - item.x, -labelHeight - 12]);
    }
    // A fixed Html anchor must reserve the same rectangle it actually draws.
    if (item.labelPlacement && Number.isFinite(item.offsetX)) placements.length = 1;
    for (const [offsetX, offsetY] of placements) {
      const rect = {
        x: item.x + offsetX,
        y: item.y + offsetY,
        width: labelWidth,
        height: labelHeight,
      };
      if (
        rect.x < 12 ||
        rect.x + labelWidth > width - 12 ||
        rect.y < 12 ||
        rect.y + labelHeight > height - 12
      )
        continue;
      if (!pinned.has(item.id) && reserved.some((other) => overlaps(rect, other))) continue;
      if (kept.some((other) => overlaps(rect, other.rect, clearance))) continue;
      if (obstacle && !pinned.has(item.id)) {
        const closestX = Math.max(
          rect.x,
          Math.min(obstacle.x, rect.x + labelWidth),
        );
        const closestY = Math.max(
          rect.y,
          Math.min(obstacle.y, rect.y + labelHeight),
        );
        if (
          Math.hypot(closestX - obstacle.x, closestY - obstacle.y) <
          obstacle.radius + 12
        )
          continue;
      }
      kept.push({ ...item, offsetX, offsetY, rect });
      break;
    }
    if (kept.length === (compact ? 3 : 5)) break;
  }
  return kept;
}

export function followStarLabels(projected, previous, width, height, compact, obstacles, activeId, progress) {
  const prior = new Map(previous.map(label => [label.id, label.labelPlacement]));
  // Give the nearest band its planned slots before reusing spare space.
  // Reuse offsets only. The projected anchor moves with the camera.
  const candidates = projected
    .filter(star => star.id === activeId || progress >= titleEntrance(star))
    .sort((a, b) => Math.abs(progress - a.readAt) - Math.abs(progress - b.readAt))
    .map(star => {
      const old = prior.get(star.id);
      const placement = star.id === activeId && old ? old : star.labelPlacement ?? old;
      return { ...star, offsetX: placement?.offsetX, offsetY: placement?.offsetY, labelPlacement: undefined };
    });
  const packed = packStarLabels(candidates, width, height, compact, undefined, [], obstacles, [activeId]);
  return packed.map(item => {
    const { offsetX, offsetY, rect } = item;
    const old = prior.get(item.id);
    const labelPlacement = old && old.offsetX === offsetX && old.offsetY === offsetY
      ? old : { x: rect.x, y: rect.y, offsetX, offsetY };
    return { ...item, labelPlacement };
  });
}
// Only this frame's packed stars can have labels. No exit queue or minimum dwell.
export function transitionStarLabels(previous, desired) {
  return desired.map(item => ({ ...item, leavingAt: null }));
}

export function sameStarLabels(a, b) {
  return (
    a.length === b.length &&
    a.every(
      (item, i) =>
        item.id === b[i].id &&
        item.leavingAt === b[i].leavingAt &&
        !!item.labelPlacement === !!b[i].labelPlacement &&
        (item.labelPlacement && b[i].labelPlacement
          ? item.labelPlacement.x === b[i].labelPlacement.x && item.labelPlacement.y === b[i].labelPlacement.y &&
            item.labelPlacement.offsetX === b[i].labelPlacement.offsetX && item.labelPlacement.offsetY === b[i].labelPlacement.offsetY
          : item.offsetX === b[i].offsetX && item.offsetY === b[i].offsetY) &&
        item.position === b[i].position,
    )
  );
}

// Rank in screen space, across every projected star (including distant ones).
// Retain a title under the pointer or keyboard focus so it never dodges a click.
export function pointerStarPriority(projected, pointer, pinned = []) {
  if (!pointer) return pinned.filter(Boolean);
  return [...new Set([
    ...pinned.filter(Boolean),
    ...[...projected].sort((a, b) =>
      Math.hypot(a.x - pointer.x, a.y - pointer.y) -
      Math.hypot(b.x - pointer.x, b.y - pointer.y)
    ).map(item => item.id),
  ])];
}


// Keep a visit's chosen side and vertical offset when a label leaves/re-enters.
// Copy only geometry, never mutable projection records or fading timestamps.
export function createStarLabelMemory() {
  const placements = new Map();
  return {
    remember(labels) {
      for (const item of labels) {
        if (item.leavingAt == null) placements.set(item.id, {
          offsetX: item.offsetX, offsetY: item.offsetY,
        });
      }
    },
    apply(item) {
      return { ...item, ...placements.get(item.id) };
    },
    clear() { placements.clear(); },
  };
}

// Protect the title the user is approaching before the pointer reaches its
// button. A larger exit radius avoids flicker at the edge of this intent area.
export function approachingStarLabel(labels, pointer, currentId, compact = false) {
  const distance = item => {
    const r = item.rect;
    if (!r || item.leavingAt != null) return Infinity;
    return Math.hypot(
      Math.max(r.x - pointer.x, 0, pointer.x - r.x - r.width),
      Math.max(r.y - pointer.y, 0, pointer.y - r.y - r.height),
    );
  };
  const current = labels.find(item => item.id === currentId);
  if (current && distance(current) <= (compact ? 56 : 88)) return current.id;
  const nearest = labels.map(item => ({id:item.id,distance:distance(item)}))
    .sort((a,b) => a.distance-b.distance)[0];
  return nearest && nearest.distance <= (compact ? 28 : 48) ? nearest.id : null;
}
