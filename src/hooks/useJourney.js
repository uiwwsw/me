import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  createJourney,
  journeyAt,
  journeyLayout,
  journeyStage,
  SCROLL_PACE,
  readStage,
  screensAt,
  screensToTrack,
  stepJourney,
  trackToScreens,
} from "../utils/journeyTimeline.js";

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const maxScroll = () =>
  Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

// Native document scroll is the only timeline, and scrolling it is left to
// the browser: nothing here holds it or puts it back. This hook maps it to
// the journey, publishes a few discrete facts to React, and moves the page for
// buttons, the slider and star navigation.
export function useJourney({ plan, opening, rise, signal, reducedMotion }) {
  const layout = useMemo(
    () => journeyLayout({ plan, opening, rise, signal }),
    [plan, opening, rise, signal],
  );
  const ref = useRef(null);
  if (!ref.current) ref.current = createJourney(layout);
  const [stageKey, setStageKey] = useState(() => journeyStage(ref.current));
  const stageRef = useRef(stageKey);
  const motion = useRef({ frame: null, timer: null });
  const quiet = useRef(reducedMotion);
  quiet.current = reducedMotion;

  const readTarget = useCallback(() => {
    const max = maxScroll();
    const layout = ref.current.layout;
    const p = max > 0 ? (window.scrollY / max) * layout.track : 0;
    return trackToScreens(layout, p);
  }, []);
  const step = useCallback((delta) => {
    const journey = ref.current;
    stepJourney(journey, readTarget(), delta, quiet.current);
    journey.present?.(journey);
    const key = journeyStage(journey);
    if (key !== stageRef.current) {
      stageRef.current = key;
      setStageKey(key);
    }
    return journey;
  }, [readTarget]);
  const cancel = useCallback(() => {
    const current = motion.current;
    if (current.frame !== null) cancelAnimationFrame(current.frame);
    if (current.timer !== null) clearTimeout(current.timer);
    current.frame = current.timer = null;
    delete document.documentElement.dataset.cut;
    const done = current.done;
    current.done = null;
    done?.(false);
  }, []);
  const place = useCallback((screens, immediate = true) => {
    const journey = ref.current;
    window.scrollTo(0, (screensToTrack(journey.layout, screens) / journey.layout.track) * maxScroll());
    if (immediate) journey.immediate = true;
  }, []);
  // mode: "smooth" follows the path, "cut" dips to black for long jumps,
  // "instant" simply appears there.
  const seek = useCallback((position, { mode = "smooth", onDone } = {}) => {
    cancel();
    const journey = ref.current;
    const to = typeof position === "number"
      ? position : screensAt(journey.layout, position);
    const from = readTarget();
    const physicalTo = screensToTrack(journey.layout, to);
    const physicalFrom = screensToTrack(journey.layout, from);
    const physicalSpan = Math.abs(physicalTo - physicalFrom);
    if (quiet.current || mode === "instant" || physicalSpan < 0.01) {
      place(to);
      onDone?.(true);
      return;
    }
    motion.current.done = onDone;
    const finish = () => {
      motion.current.done = null;
      onDone?.(true);
    };
    if (mode === "cut" || physicalSpan > 4) {
      document.documentElement.dataset.cut = "";
      motion.current.timer = setTimeout(() => {
        place(to);
        motion.current.timer = setTimeout(() => {
          motion.current.timer = null;
          delete document.documentElement.dataset.cut;
          finish();
        }, 60);
      }, 200);
      return;
    }
    const duration = 620 + physicalSpan * 260;
    let began;
    const tick = (now) => {
      began ??= now;
      const t = Math.min(1, (now - began) / duration);
      place(from + (to - from) * ease(t), false);
      if (t < 1) motion.current.frame = requestAnimationFrame(tick);
      else {
        motion.current.frame = null;
        finish();
      }
    };
    motion.current.frame = requestAnimationFrame(tick);
  }, [cancel, place, readTarget]);
  const nudge = useCallback((distance) => {
    const journey = ref.current;
    window.scrollBy(0, (distance * 11 / journey.layout.track) * maxScroll());
  }, []);

  // A different track length keeps the traveller where they were.
  useIsomorphicLayoutEffect(() => {
    const journey = ref.current;
    if (journey.layout === layout) return;
    const position = journeyAt(journey.layout, journey.target);
    journey.layout = layout;
    document.documentElement.style.setProperty("--journey-screens", layout.track * SCROLL_PACE);
    place(screensAt(layout, position));
  }, [layout, place]);
  useIsomorphicLayoutEffect(() => {
    document.documentElement.style.setProperty("--journey-screens", ref.current.layout.track * SCROLL_PACE);
  }, []);
  useEffect(() => {
    let frame;
    let last = performance.now();
    const tick = (now) => {
      // The WebGL loop samples the journey itself so camera and DOM agree.
      if (!ref.current.sceneDriven) step(Math.min(0.05, (now - last) / 1000));
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const interrupt = (event) => {
      if (event.type === "keydown" && !/^(Arrow|Page|Home|End| )/.test(event.key)) return;
      if (motion.current.frame !== null) cancel();
    };
    const options = { passive: true, capture: true };
    for (const name of ["wheel", "touchstart", "keydown"])
      window.addEventListener(name, interrupt, options);
    return () => {
      cancelAnimationFrame(frame);
      for (const name of ["wheel", "touchstart", "keydown"])
        window.removeEventListener(name, interrupt, options);
      cancel();
    };
  }, [step, cancel]);

  const stage = useMemo(() => readStage(stageKey), [stageKey]);
  return { journeyRef: ref, layout, stage, step, seek, nudge, cancel };
}
