import { useEffect } from "react";
import { msUntilNextCairoReload } from "../lib/nightlyReload";

/**
 * Schedules a clean full-page reload every night at 04:00 Africa/Cairo
 * so the TV browser never runs for weeks without a refresh.
 */
export function useNightlyReload(enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    const delayMs = msUntilNextCairoReload(new Date(), 4, 0);
    const timer = window.setTimeout(() => {
      window.location.reload();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [enabled]);
}
