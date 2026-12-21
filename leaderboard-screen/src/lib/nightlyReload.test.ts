import { describe, expect, it } from "vitest";
import { msUntilNextCairoReload } from "./nightlyReload";

describe("msUntilNextCairoReload (04:00 Africa/Cairo)", () => {
  it("targets today at 04:00 Cairo when current time is earlier in the morning (winter UTC+2)", () => {
    // 2026-12-21 01:30 Cairo = 2026-12-20T23:30:00Z -> 2.5 hours until 04:00 Cairo
    const now = new Date("2026-12-20T23:30:00Z");
    expect(msUntilNextCairoReload(now)).toBe(2.5 * 3600_000);
  });

  it("targets tomorrow at 04:00 Cairo when current time is afternoon", () => {
    // 2026-12-21 16:00 Cairo = 2026-12-21T14:00:00Z -> 12 hours until 2026-12-22 04:00 Cairo
    const now = new Date("2026-12-21T14:00:00Z");
    expect(msUntilNextCairoReload(now)).toBe(12 * 3600_000);
  });

  it("never loops immediately after 04:00:00 Cairo (schedules for tomorrow)", () => {
    // 2026-12-21 04:00:05 Cairo = 2026-12-21T02:00:05Z -> 23h 59m 55s until next day 04:00
    const now = new Date("2026-12-21T02:00:05Z");
    expect(msUntilNextCairoReload(now)).toBe(24 * 3600_000 - 5_000);
  });

  it("handles Egypt summer time (UTC+3) accurately", () => {
    // 2026-07-15 03:00 Cairo (UTC+3) = 2026-07-15T00:00:00Z -> 1 hour until 04:00 Cairo
    const now = new Date("2026-07-15T00:00:00Z");
    expect(msUntilNextCairoReload(now)).toBe(3600_000);
  });
});
