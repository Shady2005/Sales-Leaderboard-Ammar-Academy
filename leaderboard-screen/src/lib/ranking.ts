import type { AgentRecord, Period, RankChange, RankedAgent } from "../types";

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Returns true when the string contains Arabic script characters. */
export function hasArabic(text: string): boolean {
  return ARABIC_RE.test(text);
}

/**
 * Canonical Phase 0 sort & tie-break:
 *  1. sales_count descending
 *  2. last_sale_at ascending (earliest timestamp wins tie; nulls last)
 *  3. name ascending (case-insensitive)
 *  4. id ascending (deterministic fallback)
 */
export function compareAgents(a: AgentRecord, b: AgentRecord): number {
  if (b.sales_count !== a.sales_count) {
    return b.sales_count - a.sales_count;
  }

  const aTs = a.last_sale_at ? Date.parse(a.last_sale_at) : Number.POSITIVE_INFINITY;
  const bTs = b.last_sale_at ? Date.parse(b.last_sale_at) : Number.POSITIVE_INFINITY;
  const aValid = Number.isNaN(aTs) ? Number.POSITIVE_INFINITY : aTs;
  const bValid = Number.isNaN(bTs) ? Number.POSITIVE_INFINITY : bTs;
  if (aValid !== bValid) {
    return aValid - bValid;
  }

  const nameCmp = a.name.toLocaleLowerCase("en").localeCompare(b.name.toLocaleLowerCase("en"), undefined, {
    sensitivity: "base",
  });
  if (nameCmp !== 0) {
    return nameCmp;
  }

  return a.id.localeCompare(b.id);
}

/**
 * Sorts agents and attaches 1-based rank, previous_rank, and rank_change.
 */
export function rankAgents(
  agents: readonly AgentRecord[],
  previousRanks?: ReadonlyMap<string, number>,
): RankedAgent[] {
  const sorted = [...agents].sort(compareAgents);
  return sorted.map((agent, index) => {
    const rank = index + 1;
    const prev = previousRanks?.get(agent.id) ?? null;
    let rank_change: RankChange = "same";
    if (previousRanks) {
      if (prev === null) rank_change = "new";
      else if (rank < prev) rank_change = "up";
      else if (rank > prev) rank_change = "down";
      else rank_change = "same";
    }
    return {
      ...agent,
      rank,
      previous_rank: prev,
      rank_change,
    };
  });
}

/** Extracts 1–2 crisp initials from an English or Arabic name for the navy avatar circle. */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    return Array.from(parts[0]).slice(0, 2).join("").toUpperCase();
  }
  const first = Array.from(parts[0])[0] ?? "";
  const last = Array.from(parts[parts.length - 1])[0] ?? "";
  if (hasArabic(name)) {
    return `${first} ${last}`;
  }
  return `${first}${last}`.toUpperCase();
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formats the YYYY-MM-DD period as e.g. "26 Nov – 25 Dec 2026". */
export function formatPeriod(period: Period): string {
  const parse = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return { y, m: (m ?? 1) - 1, d: d ?? 1 };
  };
  const s = parse(period.start);
  const e = parse(period.end);
  const sMon = MONTH_SHORT[s.m] ?? "";
  const eMon = MONTH_SHORT[e.m] ?? "";
  if (s.y === e.y) {
    return `${s.d} ${sMon} – ${e.d} ${eMon} ${e.y}`;
  }
  return `${s.d} ${sMon} ${s.y} – ${e.d} ${eMon} ${e.y}`;
}

/** Formats an ISO UTC timestamp in Africa/Cairo local 12-hour/24-hour readable time (HH:MM). */
export function formatCairoTime(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return "--:--";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
