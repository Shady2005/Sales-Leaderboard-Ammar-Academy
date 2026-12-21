import type { AgentRecord, LeaderboardPayload, Period } from "../types";

const STORAGE_KEY = "aa.leaderboard.lastPayload.v1";
const DEFAULT_API_URL = "https://crm.ammar-academy.com/api/leaderboard";
const DEFAULT_POLL_MS = 15_000;
const FETCH_TIMEOUT_MS = 10_000;

export interface BoardConfig {
  apiUrl: string;
  apiKey: string | null;
  pollIntervalMs: number;
  fixtureMode: boolean;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("HTTP 401");
    this.name = "UnauthorizedError";
  }
}

/** Validates untrusted JSON (from network or localStorage) against the frozen Phase 0 contract. */
export function isValidPayload(value: unknown): value is LeaderboardPayload {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (typeof obj.generated_at !== "string" || Number.isNaN(Date.parse(obj.generated_at))) return false;
  if (!obj.period || typeof obj.period !== "object") return false;
  const p = obj.period as Partial<Period>;
  if (typeof p.start !== "string" || typeof p.end !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.start) || !/^\d{4}-\d{2}-\d{2}$/.test(p.end)) return false;
  if (!Array.isArray(obj.agents)) return false;

  for (const item of obj.agents) {
    if (!item || typeof item !== "object") return false;
    const a = item as Partial<AgentRecord>;
    if (typeof a.id !== "string" || a.id.length === 0) return false;
    if (typeof a.name !== "string" || a.name.length === 0) return false;
    if (a.photo_url !== null && typeof a.photo_url !== "string") return false;
    if (typeof a.sales_count !== "number" || !Number.isInteger(a.sales_count) || a.sales_count < 0) return false;
    if (a.last_sale_at !== null && (typeof a.last_sale_at !== "string" || Number.isNaN(Date.parse(a.last_sale_at)))) {
      return false;
    }
  }
  return true;
}

/**
 * Extracts the private screen key from the page URL without logging or mutating history.
 * Supports both hash (`#key=...`) and query (`?key=...`).
 */
export function readKeyFromLocation(loc: Pick<Location, "search" | "hash">): string | null {
  const hashRaw = loc.hash.startsWith("#") ? loc.hash.slice(1) : loc.hash;
  if (hashRaw) {
    const hashParams = new URLSearchParams(hashRaw);
    const hashKey = hashParams.get("key")?.trim();
    if (hashKey) return hashKey;
  }
  const searchParams = new URLSearchParams(loc.search);
  const queryKey = searchParams.get("key")?.trim();
  return queryKey || null;
}

/**
 * Reads build + runtime config.
 * Production builds with VITE_FIXTURE_MODE=false (the default) always run in live mode
 * and never allow query parameters to bypass the screen-access key gate.
 */
export function readBoardConfig(
  loc: Pick<Location, "search" | "hash"> = window.location,
  env: Record<string, string | boolean | undefined> = import.meta.env,
): BoardConfig {
  const params = new URLSearchParams(loc.search);
  const isDev = env.DEV === true || env.DEV === "true";
  const envFixture = String(env.VITE_FIXTURE_MODE ?? "").toLowerCase() === "true";
  const allowQueryFixture = isDev || envFixture;

  const queryFixture = allowQueryFixture ? params.get("fixture") : null;
  const fixtureMode =
    queryFixture === "1" || queryFixture === "true"
      ? true
      : queryFixture === "0" || queryFixture === "false"
        ? false
        : envFixture;

  const envInterval = Number(env.VITE_POLL_INTERVAL_MS);
  const queryPoll = fixtureMode ? Number(params.get("pollMs")) : Number.NaN;
  const pollIntervalMs =
    Number.isFinite(queryPoll) && queryPoll >= 1_000
      ? Math.floor(queryPoll)
      : Number.isFinite(envInterval) && envInterval >= 1_000
        ? Math.floor(envInterval)
        : DEFAULT_POLL_MS;

  const configuredUrl = String(env.VITE_API_URL ?? "").trim();
  const apiUrl = configuredUrl || DEFAULT_API_URL;
  const apiKey = readKeyFromLocation(loc);

  return {
    apiUrl,
    apiKey,
    pollIntervalMs,
    fixtureMode,
  };
}

/** Safely reads the last good board from localStorage (never throws). */
export function loadStoredPayload(storage?: Pick<Storage, "getItem">): LeaderboardPayload | null {
  try {
    const store = storage ?? window.localStorage;
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidPayload(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Safely saves the last good board to localStorage (never throws; strips photos if quota is tight). */
export function saveStoredPayload(
  payload: LeaderboardPayload,
  storage?: Pick<Storage, "setItem">,
): void {
  const store = storage ?? window.localStorage;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    try {
      const compact: LeaderboardPayload = {
        ...payload,
        agents: payload.agents.map((a) => ({ ...a, photo_url: null })),
      };
      store.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota or restricted-browser errors so the TV never crashes.
    }
  }
}

/**
 * Fetches one read-only snapshot from GET /api/leaderboard with Bearer authentication and timeout.
 * Throws UnauthorizedError on 401, or Error on network failure, timeout, non-200 status, or invalid JSON.
 */
export async function fetchLeaderboard(
  apiUrl: string,
  apiKey: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<LeaderboardPayload> {
  if (!apiUrl) {
    throw new Error("Leaderboard API URL is not configured.");
  }
  if (!apiKey) {
    throw new UnauthorizedError();
  }

  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  signal?.addEventListener("abort", onParentAbort, { once: true });
  const timeoutId = globalThis.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetchImpl(apiUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (response.status === 401) {
      throw new UnauthorizedError();
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data: unknown = await response.json();
    if (!isValidPayload(data)) {
      throw new Error("Invalid leaderboard payload");
    }

    return data;
  } finally {
    globalThis.clearTimeout(timeoutId);
    signal?.removeEventListener("abort", onParentAbort);
  }
}
