import type { RankedAgent } from "../types";

export type CelebrationKind = "new-sale" | "rank-up";

export interface CelebrationEvent {
  id: number;
  kind: CelebrationKind;
}

/**
 * Compares the newly ranked agents against the previous poll's counts and ranks.
 *
 * Rules:
 *  - Returns null on the very first poll (prevRanks or prevCounts is null).
 *  - Returns "rank-up" if any existing agent increased their sales_count AND moved to a higher rank
 *    (rank < previous_rank).
 *  - Otherwise returns "new-sale" if any existing agent increased their sales_count.
 *  - Emits at most one event per poll so multiple sales never overlap or spam audio.
 */
export function detectCelebrationKind(
  ranked: readonly RankedAgent[],
  prevRanks: ReadonlyMap<string, number> | null,
  prevCounts: ReadonlyMap<string, number> | null,
): CelebrationKind | null {
  if (!prevRanks || !prevCounts) return null;

  let hasRankUp = false;
  let hasNewSale = false;

  for (const agent of ranked) {
    const prevCount = prevCounts.get(agent.id);
    const prevRank = prevRanks.get(agent.id);
    if (prevCount === undefined || prevRank === undefined) continue;

    if (agent.sales_count > prevCount) {
      hasNewSale = true;
      if (agent.rank < prevRank) {
        hasRankUp = true;
      }
    }
  }

  if (hasRankUp) return "rank-up";
  if (hasNewSale) return "new-sale";
  return null;
}
