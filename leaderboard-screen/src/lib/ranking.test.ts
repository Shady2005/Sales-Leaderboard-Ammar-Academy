import { describe, expect, it } from "vitest";
import boardSample from "../../../fixtures/board-sample.json";
import boardSampleNext from "../../../fixtures/board-sample-next.json";
import type { LeaderboardPayload } from "../types";
import { formatCairoTime, formatPeriod, getInitials, hasArabic, rankAgents } from "./ranking";

describe("ranking and formatting helpers", () => {
  it("sorts by sales_count desc, breaks ties by earliest last_sale_at, and puts zero sales at bottom", () => {
    const sample = boardSample as LeaderboardPayload;
    const ranked = rankAgents(sample.agents);

    expect(ranked).toHaveLength(8);
    expect(ranked[0]).toMatchObject({ rank: 1, name: "Salma Hassan", sales_count: 19 });
    expect(ranked[1]).toMatchObject({ rank: 2, name: "Youssef El-Sayed", sales_count: 15 });
    expect(ranked[2]).toMatchObject({ rank: 3, name: "ندى محمود", sales_count: 14 });
    // Tie at 11: Omar (Dec 19) ranks ahead of Mariam (Dec 20)
    expect(ranked[3]).toMatchObject({ rank: 4, name: "Omar Abdelrahman", sales_count: 11 });
    expect(ranked[4]).toMatchObject({ rank: 5, name: "مريم طارق إبراهيم", sales_count: 11 });
    // Zero-sale agent at bottom
    expect(ranked[7]).toMatchObject({ rank: 8, name: "Nourhan Adel", sales_count: 0, last_sale_at: null });
  });

  it("computes rank_change accurately when rank 3 overtakes rank 2", () => {
    const prev = rankAgents((boardSample as LeaderboardPayload).agents);
    const prevMap = new Map(prev.map((a) => [a.id, a.rank]));
    const next = rankAgents((boardSampleNext as LeaderboardPayload).agents, prevMap);

    const nada = next.find((a) => a.name === "ندى محمود")!;
    const youssef = next.find((a) => a.name === "Youssef El-Sayed")!;
    const salma = next.find((a) => a.name === "Salma Hassan")!;

    expect(salma).toMatchObject({ rank: 1, previous_rank: 1, rank_change: "same" });
    expect(nada).toMatchObject({ rank: 2, previous_rank: 3, rank_change: "up", sales_count: 16 });
    expect(youssef).toMatchObject({ rank: 3, previous_rank: 2, rank_change: "down", sales_count: 15 });
  });

  it("detects Arabic script and generates initials for English and Arabic names", () => {
    expect(hasArabic("ندى محمود")).toBe(true);
    expect(hasArabic("Salma Hassan")).toBe(false);
    expect(getInitials("Salma Hassan")).toBe("SH");
    expect(getInitials("ندى محمود")).toBe("ن م");
    expect(getInitials("Omar")).toBe("OM");
  });

  it("ranks every active agent returned by the API without filtering out the Sales Team Leader", () => {
    const sample = boardSample as LeaderboardPayload;
    const withTeamLead = [
      ...sample.agents,
      {
        id: "11111111-1111-4111-8111-111111111199",
        name: "Gamal",
        photo_url: null,
        sales_count: 17,
        last_sale_at: "2026-12-20T16:00:00Z",
      },
    ];
    const ranked = rankAgents(withTeamLead);

    expect(ranked).toHaveLength(sample.agents.length + 1);
    expect(ranked[1]).toMatchObject({
      rank: 2,
      name: "Gamal",
      photo_url: null,
      sales_count: 17,
    });
  });

  it("formats period and Cairo updated time cleanly without currency or percentages", () => {
    expect(formatPeriod({ start: "2026-11-26", end: "2026-12-25" })).toBe("26 Nov – 25 Dec 2026");
    expect(formatPeriod({ start: "2026-12-26", end: "2027-01-25" })).toBe("26 Dec 2026 – 25 Jan 2027");
    expect(formatCairoTime("2026-12-20T17:49:00Z")).toBe("19:49");
  });
});
