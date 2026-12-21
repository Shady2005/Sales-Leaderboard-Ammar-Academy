const CAIRO_TZ = "Africa/Cairo";
const MIN_RELOAD_GAP_MS = 60_000;

interface CairoClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getCairoClock(date: Date): CairoClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const num = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const rawHour = num("hour");
  return {
    year: num("year"),
    month: num("month"),
    day: num("day"),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: num("minute"),
    second: num("second"),
  };
}

/**
 * Resolves a Cairo wall-clock date/time (YYYY, MM, DD, HH, mm) into an exact UTC Date,
 * accurately respecting Egypt's daylight saving time offset on that date.
 */
function cairoWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  // Start with a UTC guess equal to the desired wall-clock components, then iteratively
  // adjust by the difference between the guess's Cairo wall-clock and target wall-clock.
  const targetMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guess = new Date(targetMs);
  for (let i = 0; i < 3; i++) {
    const c = getCairoClock(guess);
    const seenMs = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second, 0);
    const diff = targetMs - seenMs;
    if (diff === 0) break;
    guess = new Date(guess.getTime() + diff);
  }
  return guess;
}

/**
 * Returns the delay in milliseconds until the next 04:00 Africa/Cairo wall-clock time.
 * Always returns at least 60 seconds so a reload at 04:00:00 never triggers an immediate reload loop.
 */
export function msUntilNextCairoReload(
  now: Date = new Date(),
  targetHour = 4,
  targetMinute = 0,
): number {
  const c = getCairoClock(now);
  let candidate = cairoWallTimeToUtc(c.year, c.month, c.day, targetHour, targetMinute);

  if (candidate.getTime() - now.getTime() < MIN_RELOAD_GAP_MS) {
    // Advance calendar day by 1 using UTC date arithmetic on (year, month, day).
    const nextDay = new Date(Date.UTC(c.year, c.month - 1, c.day + 1));
    candidate = cairoWallTimeToUtc(
      nextDay.getUTCFullYear(),
      nextDay.getUTCMonth() + 1,
      nextDay.getUTCDate(),
      targetHour,
      targetMinute,
    );
  }

  return Math.max(MIN_RELOAD_GAP_MS, candidate.getTime() - now.getTime());
}
