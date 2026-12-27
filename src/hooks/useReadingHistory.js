import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Keep the visit seed on both entries so history navigation never reshuffles the sky.
export function useReadingHistory({
  articles, panel, page, sectorId, setPage, setPanel, setSelected, setSectorId,
  preserveView, seek, journeyRef,
}) {
  const restoreScroll = useRef(null);
  const destination = useRef(null);

  useBrowserLayoutEffect(() => {
    if (restoreScroll.current == null || panel !== "archive") return;
    const archive = document.querySelector(".archive-panel");
    if (archive) archive.scrollTop = restoreScroll.current;
    restoreScroll.current = null;
  }, [panel, page]);

  const rememberReading = useCallback((article) => {
    const { readingId, readingOrigin, ...visit } = history.state || {};
    const origin = {
      panel: panel === "archive" ? "archive" : null,
      page, sectorId, screens: journeyRef.current.target,
      scroll: document.querySelector(".archive-panel")?.scrollTop || 0,
    };
    history.replaceState({ ...visit, readingOrigin: origin }, "");
    const url = new URL(location.href);
    url.searchParams.set("article", article.id);
    history.pushState({ ...visit, readingId: article.id }, "", url);
  }, [panel, page, sectorId, journeyRef]);

  // Consume the reader entry on explicit close as well as browser Back.
  const leaveReading = useCallback((to) => {
    if (!history.state?.readingId) return false;
    if (!destination.current) {
      destination.current = to;
      history.back();
    }
    return true;
  }, []);

  useEffect(() => {
    function onPop({ state }) {
      const to = destination.current;
      destination.current = null;
      const origin = state?.readingOrigin;
      if (origin) {
        const fromList = origin.panel === "archive";
        const showList = to === "archive" || (to !== "sky" && fromList);
        setSelected(null);
        if (to !== "sky") {
          setSectorId(origin.sectorId);
          setPage(origin.page);
          seek(origin.screens, { mode: "instant" });
        }
        restoreScroll.current = showList ? origin.scroll : null;
        setPanel(showList ? "archive" : null);
      } else if (state?.readingId) {
        const article = articles.find(item => item.id === state.readingId);
        if (!article) return;
        preserveView.current = false;
        setSectorId(article.sectorId || "home");
        setSelected(article);
        setPanel("article");
      }
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [articles, preserveView, seek, setPage, setPanel, setSectorId, setSelected]);

  return { rememberReading, leaveReading };
}
