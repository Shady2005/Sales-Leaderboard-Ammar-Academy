import { describe, expect, it, vi } from "vitest";
import boardSample from "../../../fixtures/board-sample.json";
import type { LeaderboardPayload } from "../types";
import {
  UnauthorizedError,
  fetchLeaderboard,
  isValidPayload,
  loadStoredPayload,
  readBoardConfig,
  readKeyFromLocation,
  saveStoredPayload,
} from "./boardClient";

const sample = boardSample as LeaderboardPayload;

describe("boardClient validation, config, storage, and fetching", () => {
  it("validates payloads strictly against the frozen Phase 0 contract", () => {
    expect(isValidPayload(sample)).toBe(true);
    expect(isValidPayload(null)).toBe(false);
    expect(isValidPayload({ ...sample, period: { start: "bad", end: "2026-12-25" } })).toBe(false);
    expect(
      isValidPayload({
        ...sample,
        agents: [{ ...sample.agents[0], sales_count: -1 }],
      }),
    ).toBe(false);
  });

  it("extracts the private key from hash or query without requiring a specific format", () => {
    expect(readKeyFromLocation({ search: "", hash: "#key=secret-hash-key" })).toBe("secret-hash-key");
    expect(readKeyFromLocation({ search: "?key=secret-query-key", hash: "" })).toBe("secret-query-key");
    expect(readKeyFromLocation({ search: "", hash: "" })).toBeNull();
  });

  it("defaults to live CRM mode and blocks ?fixture=1 bypass in production builds", () => {
    const prodAttempt = readBoardConfig(
      { search: "?fixture=1&pollMs=2000", hash: "" },
      { DEV: false, VITE_FIXTURE_MODE: "false" },
    );
    expect(prodAttempt).toEqual({
      apiUrl: "https://crm.ammar-academy.com/api/leaderboard",
      apiKey: null,
      pollIntervalMs: 15_000,
      fixtureMode: false,
    });

    const devFixture = readBoardConfig(
      { search: "?fixture=1&pollMs=3000", hash: "" },
      { DEV: true, VITE_FIXTURE_MODE: "false" },
    );
    expect(devFixture.fixtureMode).toBe(true);
    expect(devFixture.pollIntervalMs).toBe(3_000);
  });

  it("wraps browser storage safely and ignores corrupted data or storage exceptions", () => {
    const mem = new Map<string, string>();
    const store = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };
    saveStoredPayload(sample, store);
    expect(loadStoredPayload(store)).toEqual(sample);

    const corrupt = { getItem: () => "{not-json" };
    expect(loadStoredPayload(corrupt)).toBeNull();

    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(() => saveStoredPayload(sample, throwing)).not.toThrow();
    expect(loadStoredPayload(throwing)).toBeNull();
  });

  it("fetches with Authorization Bearer header and throws UnauthorizedError on 401", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(JSON.stringify(sample), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const data = await fetchLeaderboard(
      "https://crm.ammar-academy.com/api/leaderboard",
      "my-secret-key",
      undefined,
      fetchMock,
    );
    expect(data).toEqual(sample);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://crm.ammar-academy.com/api/leaderboard");
    expect(init?.method).toBe("GET");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer my-secret-key");

    const fail401 = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response("{}", { status: 401 }));
    await expect(
      fetchLeaderboard("https://crm.ammar-academy.com/api/leaderboard", "bad", undefined, fail401),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
