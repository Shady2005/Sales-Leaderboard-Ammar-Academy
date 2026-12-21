import { useEffect, useState } from "react";
import type { RankedAgent } from "../types";
import { RankRow } from "./RankRow";

interface RankListProps {
  agents: readonly RankedAgent[];
  leaderCount: number;
  overtakingIds: ReadonlySet<string>;
  pageSize?: number;
  pageIntervalMs?: number;
}

const DEFAULT_PAGE_SIZE = 5;
const DEFAULT_PAGE_INTERVAL_MS = 10_000;

export function RankList({
  agents,
  leaderCount,
  overtakingIds,
  pageSize = DEFAULT_PAGE_SIZE,
  pageIntervalMs = DEFAULT_PAGE_INTERVAL_MS,
}: RankListProps) {
  const totalPages = Math.max(1, Math.ceil(agents.length / pageSize));
  const [page, setPage] = useState(0);

  const safePage = page >= totalPages ? 0 : page;

  useEffect(() => {
    if (totalPages <= 1) return;
    const timer = window.setInterval(() => {
      setPage((current) => (current + 1) % totalPages);
    }, pageIntervalMs);
    return () => window.clearInterval(timer);
  }, [totalPages, pageIntervalMs]);

  if (agents.length === 0) return null;

  const start = safePage * pageSize;
  const visible = agents.slice(start, start + pageSize);

  return (
    <section className="aa-rank-list-section" aria-label="Sales rankings">
      <ol className="aa-rank-list" start={visible[0]?.rank ?? 4}>
        {visible.map((agent) => (
          <RankRow
            key={agent.id}
            agent={agent}
            leaderCount={leaderCount}
            isOvertaking={overtakingIds.has(agent.id)}
          />
        ))}
      </ol>

      {totalPages > 1 && (
        <div className="aa-pager" aria-label={`Page ${safePage + 1} of ${totalPages}`}>
          <span className="aa-pager__text">
            Page {safePage + 1} / {totalPages}
          </span>
          <div className="aa-pager__dots" aria-hidden="true">
            {Array.from({ length: totalPages }, (_, index) => (
              <span
                key={index}
                className={`aa-pager__dot${index === safePage ? " aa-pager__dot--active" : ""}`}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
