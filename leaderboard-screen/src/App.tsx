import { useCallback, useEffect, useRef, useState } from "react";
import { ConfettiOverlay } from "./components/ConfettiOverlay";
import { EmptyState } from "./components/EmptyState";
import { Header } from "./components/Header";
import { NotAuthorised } from "./components/NotAuthorised";
import { Podium } from "./components/Podium";
import { RankList } from "./components/RankList";
import { StaleBanner } from "./components/StaleBanner";
import { useFlipBoard } from "./hooks/useFlipBoard";
import { useLiveBoard } from "./hooks/useLiveBoard";
import { useNightlyReload } from "./hooks/useNightlyReload";
import {
  loadSoundEnabled,
  playNewSaleChime,
  playRankUpCelebration,
  saveSoundEnabled,
  unlockAudio,
} from "./lib/soundEffects";

const REDUCED_GLOW_MS = 1_500;

export function App() {
  const { authorised, payload, ranked, overtakingIds, celebration, stale } = useLiveBoard();
  const boardRef = useRef<HTMLElement | null>(null);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());
  const [confettiTriggerId, setConfettiTriggerId] = useState<number>(0);
  const [reducedGlow, setReducedGlow] = useState<boolean>(false);

  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useNightlyReload(authorised);

  const layoutSignature = ranked.map((a) => `${a.id}:${a.rank}`).join("|");
  useFlipBoard(boardRef, layoutSignature);

  // If the user previously enabled sound (e.g. kiosk with autoplay allowed), warm up AudioContext silently.
  useEffect(() => {
    if (soundEnabled) {
      void unlockAudio();
    }
  }, [soundEnabled]);

  // React to each poll's celebration event (never fires on initial load).
  useEffect(() => {
    if (!celebration) return;

    let glowTimer: number | null = null;
    if (celebration.kind === "rank-up") {
      setConfettiTriggerId((n) => n + 1);
      setReducedGlow(true);
      glowTimer = window.setTimeout(() => setReducedGlow(false), REDUCED_GLOW_MS);
      if (soundEnabledRef.current) {
        playRankUpCelebration();
      }
    } else if (celebration.kind === "new-sale") {
      if (soundEnabledRef.current) {
        playNewSaleChime();
      }
    }

    return () => {
      if (glowTimer !== null) window.clearTimeout(glowTimer);
    };
  }, [celebration]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      if (next) {
        void unlockAudio().then((ready) => {
          if (ready) playNewSaleChime();
        });
      }
      return next;
    });
  }, []);

  const podiumAgents = ranked.slice(0, 3);
  const listAgents = ranked.slice(3);
  const leaderCount = ranked[0]?.sales_count ?? 0;

  return (
    <div className={`aa-screen${reducedGlow ? " aa-screen--celebrate-reduced" : ""}`}>
      <Header
        period={authorised ? (payload?.period ?? null) : null}
        generatedAt={authorised ? (payload?.generated_at ?? null) : null}
        showSoundToggle={authorised}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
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

          <ConfettiOverlay triggerId={confettiTriggerId} />
        </>
      )}
    </div>
  );
}

export default App;
