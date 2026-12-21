import { useRef } from "react";
import { EmptyState } from "./components/EmptyState";
import { Header } from "./components/Header";
import { NotAuthorised } from "./components/NotAuthorised";
import { Podium } from "./components/Podium";
import { RankList } from "./components/RankList";
import { StaleBanner } from "./components/StaleBanner";
import { useFlipBoard } from "./hooks/useFlipBoard";
import { useLiveBoard } from "./hooks/useLiveBoard";
import { useNightlyReload } from "./hooks/useNightlyReload";

export function App() {
  const { authorised, payload, ranked, overtakingIds, stale } = useLiveBoard();
  const boardRef = useRef<HTMLElement | null>(null);

  useNightlyReload(authorised);

  const layoutSignature = ranked.map((a) => `${a.id}:${a.rank}`).join("|");
  useFlipBoard(boardRef, layoutSignature);

  const podiumAgents = ranked.slice(0, 3);
  const listAgents = ranked.slice(3);
  const leaderCount = ranked[0]?.sales_count ?? 0;

  return (
    <div className="aa-screen">
      <Header
        period={authorised ? (payload?.period ?? null) : null}
        generatedAt={authorised ? (payload?.generated_at ?? null) : null}
      />

      {!authorised ? (
        <NotAuthorised />
      ) : (
        <>
          {stale && <StaleBanner lastUpdatedAt={payload?.generated_at ?? null} />}

          {!payload || ranked.length === 0 ? (
            <EmptyState />
          ) : (
            <main
              ref={boardRef}
              className={`aa-main${listAgents.length === 0 ? " aa-main--podium-only" : ""}`}
            >
              <Podium
                agents={podiumAgents}
                overtakingIds={overtakingIds}
                expanded={listAgents.length === 0}
              />
              <RankList
                agents={listAgents}
                leaderCount={leaderCount}
                overtakingIds={overtakingIds}
              />
            </main>
          )}
        </>
      )}
    </div>
  );
}

export default App;
