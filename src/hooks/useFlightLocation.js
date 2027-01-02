import { useEffect, useRef } from "react";
import { parseFlightParams } from "../utils/flightLocation.js";
import { journeyAt } from "../utils/journeyTimeline.js";

export function useFlightLocation({
  locationReady,
  panel,
  selected,
  initialParams,
  visitSeed,
  journeyRef,
  seek,
}) {
  const restoredRef = useRef(false);

  useEffect(() => {
    if (!locationReady || restoredRef.current) return;
    if (selected != null || initialParams.has("article")) {
      restoredRef.current = true;
      return;
    }
    restoredRef.current = true;

    const params = parseFlightParams(initialParams);
    if (params.at != null) {
      seek({ distance: params.at }, { mode: "instant" });
    } else if (params.entry != null) {
      seek({ entry: params.entry, distance: 0 }, { mode: "instant" });
    }
  }, [locationReady, selected, initialParams, seek]);

  useEffect(() => {
    if (!locationReady || panel) return;

    let timeoutId = null;

    const flush = () => {
      if (timeoutId === null) return;
      clearTimeout(timeoutId);
      timeoutId = null;

      const journey = journeyRef.current;
      if (!journey) return;

      const { entry, distance } = journeyAt(journey.layout, journey.target);
      const url = new URL(window.location.href);

      if (url.searchParams.has("article")) return;

      url.searchParams.delete("at");
      url.searchParams.delete("entry");
      url.searchParams.delete("sky");

      if (window.scrollY > 0) {
        if (entry < 1) {
          url.searchParams.set("entry", String(Math.round(entry * 1e6) / 1e6));
        } else {
          url.searchParams.set("at", String(Math.round(distance * 1e6) / 1e6));
        }
        url.searchParams.set("sky", String(visitSeed));
      }

      const newHref = url.href;
      if (newHref !== window.location.href) {
        history.replaceState(history.state, "", newHref);
      }
    };

    const handleScroll = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      timeoutId = setTimeout(flush, 180);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pagehide", flush);

    return () => {
      if (timeoutId !== null) clearTimeout(timeoutId);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pagehide", flush);
    };
  }, [locationReady, panel, journeyRef, visitSeed]);
}