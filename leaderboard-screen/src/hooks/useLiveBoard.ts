import { useEffect, useRef, useState } from "react";
import boardSample from "../../../fixtures/board-sample.json";
import boardSampleNext from "../../../fixtures/board-sample-next.json";
import {
  UnauthorizedError,
  fetchLeaderboard,
  loadStoredPayload,
  readBoardConfig,
  saveStoredPayload,
  type BoardConfig,
} from "../lib/boardClient";
import { detectCelebrationKind, type CelebrationEvent } from "../lib/celebration";
import { getPreviewScenario } from "../lib/fixtures";
import { rankAgents } from "../lib/ranking";
import type { LeaderboardPayload, RankChange, RankedAgent } from "../types";

export const STALE_FAILURE_THRESHOLD = 3;
export const ARROW_PERSIST_MS = 60_000;
export const HIGHLIGHT_PERSIST_MS = 1_600;

interface ActiveMove {
  change: "up" | "down";
  expiresAt: number;
}

export interface LiveBoardState {
  authorised: boolean;
  payload: LeaderboardPayload | null;
  ranked: RankedAgent[];
  overtakingIds: ReadonlySet<string>;
  celebration: CelebrationEvent | null;
  stale: boolean;
  consecutiveFailures: number;
  fixtureMode: boolean;
}

const FIXTURE_PAIR: readonly [LeaderboardPayload, LeaderboardPayload] = [
  boardSample as LeaderboardPayload,
  boardSampleNext as LeaderboardPayload,
];

function buildRankMap(agents: readonly RankedAgent[]): Map<string, number> {
  return new Map(agents.map((a) => [a.id, a.rank]));
}

function buildCountMap(agents: readonly RankedAgent[]): Map<string, number> {
  return new Map(agents.map((a) => [a.id, a.sales_count]));
}

/**
 * Polls the CRM endpoint (or alternates between the two Phase 0 fixtures in fixture mode),
 * enforces the private URL key gate (making zero CRM requests when no key is provided),
 * derives rank changes, persists arrows for 60 s, highlights overtaking rows briefly,
 * and survives network outages with localStorage + StaleBanner after 3 consecutive failures.
 */
export function useLiveBoard(configOverride?: BoardConfig): LiveBoardState {
  const [config] = useState<BoardConfig>(() => configOverride ?? readBoardConfig());

  // Static ?case= preview mode is allowed only in dev or fixture builds, never bypassing live production auth.
  const [staticCase] = useState<string | null>(() => {
    if (configOverride) return null;
    if (!import.meta.env.DEV && !config.fixtureMode) return null;
    return new URLSearchParams(window.location.search).get("case");
  });

  const hasAccess = Boolean(staticCase || config.fixtureMode || config.apiKey);
  const [authorised, setAuthorised] = useState<boolean>(hasAccess);

  const [payload, setPayload] = useState<LeaderboardPayload | null>(() => {
    if (!hasAccess) return null;
    if (staticCase) {
      return getPreviewScenario(staticCase).payload;
    }
    if (config.fixtureMode) {
      return FIXTURE_PAIR[0];
    }
    return loadStoredPayload();
  });

  const [consecutiveFailures, setConsecutiveFailures] = useState<number>(() => {
    if (staticCase && getPreviewScenario(staticCase).stale) {
      return STALE_FAILURE_THRESHOLD;
    }
    return 0;
  });

  const [ranked, setRanked] = useState<RankedAgent[]>(() => {
    if (!hasAccess) return [];
    if (staticCase) {
      const sc = getPreviewScenario(staticCase);
      if (!sc.payload) return [];
      const prevMap = sc.previousPayload
        ? buildRankMap(rankAgents(sc.previousPayload.agents))
        : undefined;
      return rankAgents(sc.payload.agents, prevMap);
    }
    if (!payload) return [];
    return rankAgents(payload.agents);
  });

  const [overtakingIds, setOvertakingIds] = useState<ReadonlySet<string>>(() => new Set());
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);

  const hasLoadedPayloadRef = useRef<boolean>(payload !== null);
  const hasLiveBaselineRef = useRef<boolean>(config.fixtureMode);
  const prevRanksRef = useRef<Map<string, number> | null>(
    ranked.length > 0 ? buildRankMap(ranked) : null,
  );
  const prevCountsRef = useRef<Map<string, number> | null>(
    ranked.length > 0 ? buildCountMap(ranked) : null,
  );
  const celebrationSeqRef = useRef<number>(0);
  const activeMovesRef = useRef<Map<string, ActiveMove>>(new Map());
  const highlightUntilRef = useRef<Map<string, number>>(new Map());
  const fixtureIndexRef = useRef<number>(0);

  const applyExpiryRef = useRef<() => void>(() => {});
  const arrowTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const scheduleExpiries = useRef(() => {
    if (arrowTimerRef.current !== null) {
      window.clearTimeout(arrowTimerRef.current);
      arrowTimerRef.current = null;
    }
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }

    const now = Date.now();
    let nextArrowExpiry = Number.POSITIVE_INFINITY;
    for (const move of activeMovesRef.current.values()) {
      if (move.expiresAt < nextArrowExpiry) nextArrowExpiry = move.expiresAt;
    }
    if (Number.isFinite(nextArrowExpiry)) {
      const delay = Math.max(0, nextArrowExpiry - now) + 20;
      arrowTimerRef.current = window.setTimeout(() => {
        applyExpiryRef.current();
      }, delay);
    }

    let nextHighlightExpiry = Number.POSITIVE_INFINITY;
    for (const ts of highlightUntilRef.current.values()) {
      if (ts < nextHighlightExpiry) nextHighlightExpiry = ts;
    }
    if (Number.isFinite(nextHighlightExpiry)) {
      const delay = Math.max(0, nextHighlightExpiry - now) + 20;
      highlightTimerRef.current = window.setTimeout(() => {
        applyExpiryRef.current();
      }, delay);
    }
  });

  useEffect(() => {
    applyExpiryRef.current = () => {
      const now = Date.now();
      let movesChanged = false;
      for (const [id, move] of activeMovesRef.current.entries()) {
        if (move.expiresAt <= now) {
          activeMovesRef.current.delete(id);
          movesChanged = true;
        }
      }

      let highlightsChanged = false;
      for (const [id, until] of highlightUntilRef.current.entries()) {
        if (until <= now) {
          highlightUntilRef.current.delete(id);
          highlightsChanged = true;
        }
      }

      if (movesChanged) {
        setRanked((current) =>
          current.map((agent) => {
            const active = activeMovesRef.current.get(agent.id);
            const nextChange: RankChange = active ? active.change : "same";
            return agent.rank_change === nextChange
              ? agent
              : { ...agent, rank_change: nextChange };
          }),
        );
      }

      if (highlightsChanged) {
        setOvertakingIds(new Set(highlightUntilRef.current.keys()));
      }

      scheduleExpiries.current();
    };
  }, []);

  useEffect(() => {
    if (staticCase || !hasAccess) return;

    let cancelled = false;
    let activeAbort: AbortController | null = null;
    let intervalId: number | null = null;

    const applyIncoming = (nextPayload: LeaderboardPayload) => {
      if (cancelled) return;
      const now = Date.now();
      const prevMap = prevRanksRef.current;
      const prevCounts = prevCountsRef.current;
      const rawRanked = rankAgents(nextPayload.agents, prevMap ?? undefined);
      const celebrationKind = hasLiveBaselineRef.current
        ? detectCelebrationKind(rawRanked, prevMap, prevCounts)
        : null;

      const currentIds = new Set(rawRanked.map((a) => a.id));
      for (const id of activeMovesRef.current.keys()) {
        if (!currentIds.has(id)) activeMovesRef.current.delete(id);
      }
      for (const id of highlightUntilRef.current.keys()) {
        if (!currentIds.has(id)) highlightUntilRef.current.delete(id);
      }

      for (const agent of rawRanked) {
        if (agent.rank_change === "up") {
          activeMovesRef.current.set(agent.id, {
            change: "up",
            expiresAt: now + ARROW_PERSIST_MS,
          });
          highlightUntilRef.current.set(agent.id, now + HIGHLIGHT_PERSIST_MS);
        } else if (agent.rank_change === "down") {
          activeMovesRef.current.set(agent.id, {
            change: "down",
            expiresAt: now + ARROW_PERSIST_MS,
          });
          highlightUntilRef.current.delete(agent.id);
        } else {
          const existing = activeMovesRef.current.get(agent.id);
          if (existing && existing.expiresAt <= now) {
            activeMovesRef.current.delete(agent.id);
          }
        }
      }

      const hydratedRanked: RankedAgent[] = rawRanked.map((agent) => {
        const persisted = activeMovesRef.current.get(agent.id);
        return {
          ...agent,
          rank_change: persisted ? persisted.change : agent.rank_change === "new" ? "new" : "same",
        };
      });

      hasLoadedPayloadRef.current = true;
      hasLiveBaselineRef.current = true;
      prevRanksRef.current = buildRankMap(hydratedRanked);
      prevCountsRef.current = buildCountMap(hydratedRanked);
      setAuthorised(true);
      setPayload(nextPayload);
      setRanked(hydratedRanked);
      setOvertakingIds(new Set(highlightUntilRef.current.keys()));
      setConsecutiveFailures(0);

      if (celebrationKind) {
        celebrationSeqRef.current += 1;
        setCelebration({ id: celebrationSeqRef.current, kind: celebrationKind });
      }

      if (!config.fixtureMode) {
        saveStoredPayload(nextPayload);
      }

      scheduleExpiries.current();
    };

    const pollOnce = async () => {
      if (cancelled) return;

      if (config.fixtureMode) {
        fixtureIndexRef.current = (fixtureIndexRef.current + 1) % FIXTURE_PAIR.length;
        const base = FIXTURE_PAIR[fixtureIndexRef.current];
        applyIncoming({
          ...base,
          generated_at: new Date().toISOString(),
        });
        return;
      }

      activeAbort?.abort();
      const controller = new AbortController();
      activeAbort = controller;

      try {
        const nextPayload = await fetchLeaderboard(
          config.apiUrl,
          config.apiKey ?? "",
          controller.signal,
        );
        if (cancelled) return;
        applyIncoming(nextPayload);
      } catch (err) {
        if (cancelled || controller.signal.aborted) return;
        if (err instanceof UnauthorizedError && !hasLoadedPayloadRef.current) {
          setAuthorised(false);
          if (intervalId !== null) {
            window.clearInterval(intervalId);
            intervalId = null;
          }
          return;
        }
        setConsecutiveFailures((n) => n + 1);
      }
    };

    if (!config.fixtureMode) {
      void pollOnce();
    }

    intervalId = window.setInterval(() => {
      void pollOnce();
    }, config.pollIntervalMs);

    return () => {
      cancelled = true;
      activeAbort?.abort();
      if (intervalId !== null) window.clearInterval(intervalId);
      if (arrowTimerRef.current !== null) {
        window.clearTimeout(arrowTimerRef.current);
        arrowTimerRef.current = null;
      }
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    };
  }, [config, hasAccess, staticCase]);

  return {
    authorised,
    payload,
    ranked,
    overtakingIds,
    celebration,
    stale: consecutiveFailures >= STALE_FAILURE_THRESHOLD,
    consecutiveFailures,
    fixtureMode: config.fixtureMode,
  };
}
