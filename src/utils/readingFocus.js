const clamp = (v, l, h) => Math.min(Math.max(v, l), h);

export function chooseReadingStar(labels, progress, width, height, activeId) {
  let best = null, min = Infinity;
  for (const s of labels || []) {
    if (s.id === activeId) return s.id;
    if ((s.visibility ?? 1) < .25) continue;
    const depthDist = Math.abs(progress - s.readAt);
    const centerDist = Math.hypot(s.x - width / 2, s.y - height / 2);
    const score = depthDist + centerDist * 1e-6 + (s.slotIndex ?? 0) * 1e-11;
    if (score < min || (score === min && (!best || s.id < best))) {
      min = score;
      best = s.id;
    }
  }
  return best;
}

export function stepReadingFocus(state, candidate, delta, moving, reducedMotion) {
  if (state.id === undefined) state.id = null;
  if (moving || candidate == null) {
    state.id = state.candidateId = null;
    state.elapsed = 0;
  } else if (reducedMotion) {
    state.id = state.candidateId = candidate;
  } else {
    if (candidate !== state.candidateId) {
      state.candidateId = candidate;
      state.elapsed = 0;
    }
    state.elapsed = (state.elapsed || 0) + Math.min(delta, .05);
    if (state.elapsed >= .25) state.id = candidate;
  }
  return state.id;
}

export function readingWeight(star, progress, focused, compact) {
  if (focused || !star.plan?.unit || !Number.isFinite(star.readAt)) return 1;
  const t = clamp((Math.abs(progress - star.readAt) / star.plan.unit - .45) / 1.85, 0, 1);
  return 1 - t * t * (3 - 2 * t) * (compact ? .58 : .5);
}
