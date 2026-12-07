"use client";

import { useEffect } from "react";
import { alternateDialog, findTargets, moveAwayFromInput, tvPreference } from "@/lib/tv-navigation-dom";
import { directionalScore, directionForKey } from "@/lib/tv-navigation";

export function TvNavigation() {
  useEffect(() => {
    if (!tvPreference()) return;
    const root = document.documentElement;
    root.dataset.webvaultTv = "true";

    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const active = document.activeElement;
      const back = event.keyCode === 461 || event.key === "GoBack" || event.key === "BrowserBack";
      if (back) {
        const popup = alternateDialog();
        if (popup || (active instanceof HTMLElement && moveAwayFromInput(active))) {
          event.preventDefault();
          if (popup) {
            (active instanceof HTMLElement && popup.contains(active) ? active : popup).dispatchEvent(
              new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }),
            );
          } else if (active instanceof HTMLElement) {
            active.blur();
          }
        }
        // At the root, let the platform/browser handle the Back action.
        return;
      }
      const direction = directionForKey(event.key, event.keyCode);
      if (!direction) return;
      if (active?.closest('[role=menu], [role=listbox][data-state=open], [role=combobox][aria-expanded=true], select')) return;
      if (active instanceof HTMLElement && moveAwayFromInput(active)) {
        // Leave horizontal caret movement and multiline controls to the keyboard.
        if (direction === "left" || direction === "right" || active.matches("textarea, [contenteditable=true], input[type=number], input[type=range]")) return;
      }
      const candidates = findTargets(alternateDialog() ?? document);
      if (!candidates.length) return;
      event.preventDefault();
      if (!(active instanceof HTMLElement) || !candidates.includes(active)) {
        candidates[0].focus();
        return;
      }
      const origin = active.getBoundingClientRect();
      let winner: HTMLElement | null = null;
      let best = Infinity;
      for (const candidate of candidates) {
        if (candidate === active || (candidate.contains(active) && candidate.getAttribute("role") !== "link")) continue;
        const score = directionalScore(origin, candidate.getBoundingClientRect(), direction);
        if (score < best) {
          winner = candidate;
          best = score;
        }
      }
      if (winner) {
        // Place focus without automatically opening the TV keyboard on arrow navigation.
        // Confirm/OK or a pointer tap remains the native text-entry action.
        winner.focus({ preventScroll: true });
        winner.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      delete root.dataset.webvaultTv;
    };
  }, []);
  return null;
}
