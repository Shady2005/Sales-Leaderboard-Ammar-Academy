import { describe, expect, it } from "vitest";
import boardSample from "../../../fixtures/board-sample.json";
import boardSampleNext from "../../../fixtures/board-sample-next.json";
import type { LeaderboardPayload } from "../types";
import { detectCelebrationKind } from "./celebration";
import { rankAgents } from "./ranking";
import { loadSoundEnabled, saveSoundEnabled } from "./soundEffects";

describe("detectCelebrationKind", () => {
  const sample = boardSample as LeaderboardPayload;
  const sampleNext = boardSampleNext as LeaderboardPayload;

  it("returns null on initial page load when previous maps are null", () => {
    const ranked = rankAgents(sample.agents);
    expect(detectCelebrationKind(ranked, null, null)).toBeNull();
    expect(detectCelebrationKind(ranked, new Map(), null)).toBeNull();
    expect(detectCelebrationKind(ranked, null, new Map())).toBeNull();
  });

  it("returns 'rank-up' when fixture rank #3 overtakes rank #2 with increased sales", () => {
    const prev = rankAgents(sample.agents);
    const prevRanks = new Map(prev.map((a) => [a.id, a.rank]));
    const prevCounts = new Map(prev.map((a) => [a.id, a.sales_count]));

    const next = rankAgents(sampleNext.agents, prevRanks);
    expect(detectCelebrationKind(next, prevRanks, prevCounts)).toBe("rank-up");
  });

  it("returns null when cycling back (counts decrease or stay unchanged)", () => {
    const prev = rankAgents(sampleNext.agents);
    const prevRanks = new Map(prev.map((a) => [a.id, a.rank]));
    const prevCounts = new Map(prev.map((a) => [a.id, a.sales_count]));

    const reset = rankAgents(sample.agents, prevRanks);
    expect(detectCelebrationKind(reset, prevRanks, prevCounts)).toBeNull();
  });

  it("returns 'new-sale' once when one or multiple agents increase sales without moving up in rank", () => {
    const prev = rankAgents(sample.agents);
    const prevRanks = new Map(prev.map((a) => [a.id, a.rank]));
    const prevCounts = new Map(prev.map((a) => [a.id, a.sales_count]));

    // #1 gets +1 and #8 gets +1; neither changes rank.
    const nextAgents = sample.agents.map((a) => {
      if (a.name === "Salma Hassan") return { ...a, sales_count: a.sales_count + 1 };
      if (a.name === "Nourhan Adel") return { ...a, sales_count: a.sales_count + 1 };
      return a;
    });
    const next = rankAgents(nextAgents, prevRanks);

    expect(detectCelebrationKind(next, prevRanks, prevCounts)).toBe("new-sale");
  });

  it("prioritises 'rank-up' over 'new-sale' when both occur in the same poll", () => {
    const prev = rankAgents(sample.agents);
    const prevRanks = new Map(prev.map((a) => [a.id, a.rank]));
    const prevCounts = new Map(prev.map((a) => [a.id, a.sales_count]));

    // #1 gets +1 (same rank) AND #3 overtakes #2 (rank-up).
    const nextAgents = sampleNext.agents.map((a) =>
      a.name === "Salma Hassan" ? { ...a, sales_count: a.sales_count + 1 } : a,
    );
    const next = rankAgents(nextAgents, prevRanks);

    expect(detectCelebrationKind(next, prevRanks, prevCounts)).toBe("rank-up");
  });
});

describe("sound preference persistence", () => {
  it("defaults to false and round-trips boolean preference via storage", () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };

    expect(loadSoundEnabled(fakeStorage)).toBe(false);
    saveSoundEnabled(true, fakeStorage);
    expect(loadSoundEnabled(fakeStorage)).toBe(true);
    saveSoundEnabled(false, fakeStorage);
    expect(loadSoundEnabled(fakeStorage)).toBe(false);
  });

  it("never throws when storage access is blocked", () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };

    expect(loadSoundEnabled(throwingStorage)).toBe(false);
    expect(() => saveSoundEnabled(true, throwingStorage)).not.toThrow();
  });
});
