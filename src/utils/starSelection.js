// Fade the whole title while its rectangle is still inside the viewport.
export function labelEdgeAlpha(star, placement, width, height, compact) {
  if (!star || !placement) return 0;
  const fixed = compact && Number.isFinite(placement.x) && Number.isFinite(placement.y);
  const x = fixed ? placement.x : star.x + placement.offsetX;
  const y = fixed ? placement.y : star.y + placement.offsetY;
  const w = fixed ? 138 : compact ? 156 : 198;
  const h = fixed ? 26 : compact ? 72 : 82;
  const margin = Math.min(x, y, width - x - w, height - y - h);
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

export function followStarLabels(projected, previous, width, height, compact, obstacles, activeId, progress, memory) {
  const prior = new Map(previous.map(label => [label.id, label.labelPlacement]));
  const small = new Set(previous.filter(l => l.condensed).map(l => l.id));
  // A visible title owns its slot. Do not expand compact labels on hover
  // or give their cells to a different star on the next layout tick.
  const visible = new Map(projected.map(s => [s.id, s]));
  const owners = previous.filter(l => visible.has(l.id));
  // Reserve existing condensed cells before allocating newcomers
  const occupied = owners.filter(l => l.condensed).map(l => l.rect);
  const reserved = obstacles.concat(occupied);

  // The flight corridor knows where a star will be at reading distance.
  // Allocate its title there once. Only unplanned stars need to repack.
  const bandIds = new Set();
  if (!compact && !activeId) {
    for (const star of projected) {
      if (star.plan?.unit && star.labelPlacement && !Number.isFinite(star.labelPlacement.x) &&
          Math.abs(progress - star.readAt) < .22 * star.plan.unit) bandIds.add(star.id);
    }
  }
  const candidates = projected
    .filter(s => !compact && (bandIds.has(s.id) || !small.has(s.id)))
    .sort((a, b) => Math.abs(progress - a.readAt) - Math.abs(progress - b.readAt))
    .map(star => {
      const old = prior.get(star.id);
      const saved = memory?.get(star.id);
      if (Number.isFinite(star.labelPlacement?.x) && Number.isFinite(star.labelPlacement?.y)) {
        const slot = old ?? star.labelPlacement;
        return { ...star, fixed: true, offsetX: slot.x - star.x, offsetY: slot.y - star.y,
          labelPlacement: old };
      }
      const pos = bandIds.has(star.id) ? star.labelPlacement
        : old ?? (saved?.condensed ? undefined : saved) ?? star.labelPlacement;
      const locked = old && old === pos && labelEdgeAlpha(star, old, width, height, compact) === 1;
      return { ...star, offsetX: pos?.offsetX, offsetY: pos?.offsetY, labelPlacement: locked ? old : undefined };
    });
  const packed = packStarLabels(candidates, width, height, compact, undefined,
    [...bandIds, ...owners.map(l => l.id)], bandIds.size ? obstacles : reserved, []);
  const fullIds = new Set(packed.map(l => l.id));
  const retained = owners.filter(l => !fullIds.has(l.id)).map(l => visible.get(l.id));
  for (const star of projected) {
    if (prior.has(star.id) || fullIds.has(star.id)) continue;
    retained.push(star);
  }
  function placed(star, rect, condensed) {
    const offsetX = rect.x - star.x, offsetY = rect.y - star.y;
    const old = prior.get(star.id);
    // A fixed cell need not re-render just because its leader changed length.
    const fixed = star.fixed || condensed;
    const unchanged = fixed
      ? old && Math.abs(old.x - rect.x) < .001 && Math.abs(old.y - rect.y) < .001
      : old && Math.abs(old.offsetX - offsetX) < .001 && Math.abs(old.offsetY - offsetY) < .001;
    const labelPlacement = unchanged
      ? old : { x: rect.x, y: rect.y, offsetX, offsetY };
    const returning = !prior.has(star.id) && !!memory?.has(star.id);
    return { ...star, rect, offsetX, offsetY, labelPlacement, condensed, returning };
  }

  const full = packed.map(item => placed(item, item.rect, false));
  if (!retained.length) return full;

  // Every remaining star keeps a title and leader until it leaves the projection.
  const w = compact ? 138 : 176, h = compact ? 26 : 30;
  // Push phone columns to the edges so the flight path stays open in the middle.
  const gap = compact ? 16 : 4;
  const cols = Math.max(1, Math.floor((width - 8) / (w + gap)));
  const spread = compact && cols > 1;
  const left = spread ? 12 : (width - cols * (w + gap) + gap) / 2;
  const stride = spread ? (width - 2 * left - w) / (cols - 1) : w + gap;
  const cells = [];
  function fillRows(spacing, clearance) {
    cells.length = 0;
    for (let y = 6; y + h <= height - 6; y += h + spacing) {
      for (let col = 0; col < cols; col++) {
        const cell = { x: left + col * stride, y, width: w, height: h };
        if (!obstacles.some(o => overlaps(cell, o, clearance))) cells.push(cell);
      }
    }
  }
  fillRows(gap, compact ? 12 : 3);
  // Keep the tighter grid until its last owner leaves, even on a reversal.
  if (compact && (cells.length < retained.length || occupied.some(r =>
    !cells.some(cell => cell.x === r.x && cell.y === r.y)))) {
    fillRows(4, 3);
  }
  const free = cells.filter(cell => !full.some(l => overlaps(cell, l.rect, 3)));
  // On very small screens reserve a separate cell for every title before
  // spending any space on dates and topics.
  const dense = free.length < retained.length;
  const slots = dense ? cells : free;
  // Place existing small titles before arrivals and newly condensed titles.
  retained.sort((a, b) => Number(small.has(b.id)) - Number(small.has(a.id)));
  const result = dense ? [] : full;
  for (const star of dense ? [...retained, ...packed] : retained) {
    const old = prior.get(star.id);
    const saved = old ? null : memory?.get(star.id);
    const preferredX = saved ? (saved.side === 'left' ? -w - 12 : 12) : -w / 2;
    const anchorY = star.labelPlacement?.y - star.labelPlacement?.offsetY;
    const anchorX = star.labelPlacement?.x - star.labelPlacement?.offsetX;
    const targetX = star.x + (old?.offsetX ?? preferredX);
    const targetY = compact && Number.isFinite(anchorY)
      ? anchorY - h / 2 : star.y + (old?.offsetY ?? saved?.offsetY ?? -h / 2);
    let best = -1, distance = Infinity;
    for (let i = 0; i < slots.length; i++) {
      const cell = slots[i];
      const dx = Math.min(Math.abs(cell.x - star.x), Math.abs(cell.x + w - star.x));
      const dy = cell.y + h / 2 - star.y;
      if (small.has(star.id) && old && cell.x === old.x && cell.y === old.y) {
        best = i;
        if (!compact && !star.plan) {
          const lengthTo = r => Math.hypot(
            Math.min(Math.abs(r.x - star.x), Math.abs(r.x + w - star.x)),
            Math.max(0, r.y - star.y, star.y - r.y - h),
          );
          const currentLength = lengthTo(cell);
          if (star.id !== activeId && currentLength > 205) {
            let limit = currentLength - 75;
            for (let j = 0; j < slots.length; j++) {
              const candidate = slots[j];
              const length = lengthTo(candidate);
              if (length >= limit || occupied.some(o => o.x === candidate.x && o.y === candidate.y)) continue;
              best = j;
              limit = length;
            }
          }
        }
        break;
      }
      let d = dx * dx + dy * dy + .5 * ((cell.x - targetX) ** 2 + (cell.y - targetY) ** 2);
      if (saved && (cell.x + w / 2 < star.x) === (saved.side === 'left')) d *= .7;
      // Check the entire text rectangle, including both ends of a long title.
      const covers = (x, y) => x > cell.x - 8 && x < cell.x + w + 8 &&
        y > cell.y - 8 && y < cell.y + h + 8;
      if (projected.some(point => covers(point.x, point.y))) d += 20000;
      if (compact && covers(anchorX, anchorY)) d += 20000;
      if (d < distance) { best = i; distance = d; }
    }
    const rect = best >= 0 ? slots.splice(best, 1)[0] : {
      x: Math.max(6, Math.min(width - w - 6, targetX)),
      y: Math.max(6, Math.min(height - h - 6, targetY)), width: w, height: h,
    };
    result.push(placed(star, rect, true));
  }
  const activeIndex = result.findIndex(label => label.id === activeId);
  if (activeIndex > 0) result.unshift(...result.splice(activeIndex, 1));
  return result;
}

// Remove a title immediately once its star is no longer projected.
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
        item.condensed === b[i].condensed &&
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
    has: id => placements.has(id),
    get: id => placements.get(id),
    remember(labels) {
      for (const item of labels) {
        const existing = placements.get(item.id);
        if (item.leavingAt != null || (existing && (!existing.condensed || item.condensed))) continue;
        placements.set(item.id, {
          offsetX: item.offsetX, offsetY: item.offsetY, condensed: item.condensed,
          side: item.offsetX < -(item.rect?.width ?? 0) / 2 ? 'left' : 'right',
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

export function deferLabelMoves(previous, desired, now) {
  const old = new Map(previous.map(l => [l.id, l]));
  return desired.map(item => {
    const prev = old.get(item.id);
    if (!prev) return item;
    const stable = prev.condensed === item.condensed && (item.condensed
      ? prev.rect.x === item.rect.x && prev.rect.y === item.rect.y
      : prev.labelPlacement.offsetX === item.labelPlacement.offsetX && prev.labelPlacement.offsetY === item.labelPlacement.offsetY);
    if (stable) return item;
    const pendingSince = prev.pendingSince ?? now;
    if (now - pendingSince < .16) return { ...prev, pendingSince };
    return item;
  });
}
