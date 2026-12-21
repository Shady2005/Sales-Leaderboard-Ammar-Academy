import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

const SLIDE_DURATION_MS = 800;
const FADE_DURATION_MS = 400;
const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Shared-element FLIP animation hook covering:
 *  - Podium <-> Podium swaps (e.g. rank 3 overtaking rank 2)
 *  - List <-> List rank slides
 *  - Podium <-> List transitions (entering or leaving the top 3)
 *
 * Every animated agent element carries `data-agent-id={agent.id}`.
 * Respects `prefers-reduced-motion` by cross-fading instead of sliding.
 */
export function useFlipBoard(
  containerRef: RefObject<HTMLElement | null>,
  layoutSignature: string,
): void {
  const prevRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const runningRef = useRef<Map<string, Animation>>(new Map());

  // Reset stored rects on viewport resize so resizes don't trigger false slides.
  useEffect(() => {
    const onResize = () => {
      const container = containerRef.current;
      if (!container) return;
      const fresh = new Map<string, DOMRect>();
      for (const el of container.querySelectorAll<HTMLElement>("[data-agent-id]")) {
        const id = el.dataset.agentId;
        if (id) fresh.set(id, el.getBoundingClientRect());
      }
      prevRectsRef.current = fresh;
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      for (const anim of runningRef.current.values()) {
        anim.cancel();
      }
      runningRef.current.clear();
    };
  }, [containerRef]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Cancel any in-flight animations before reading true layout coordinates.
    for (const anim of runningRef.current.values()) {
      anim.cancel();
    }
    runningRef.current.clear();

    const elements = Array.from(container.querySelectorAll<HTMLElement>("[data-agent-id]"));
    const nextRects = new Map<string, DOMRect>();
    const prevRects = prevRectsRef.current;
    const reduced = prefersReducedMotion();

    for (const el of elements) {
      const id = el.dataset.agentId;
      if (!id) continue;
      const newRect = el.getBoundingClientRect();
      nextRects.set(id, newRect);

      const oldRect = prevRects.get(id);
      if (!oldRect || typeof el.animate !== "function") continue;

      const dx = oldRect.left - newRect.left;
      const dy = oldRect.top - newRect.top;
      const sx = newRect.width > 0 ? oldRect.width / newRect.width : 1;
      const sy = newRect.height > 0 ? oldRect.height / newRect.height : 1;

      const moved =
        Math.abs(dx) > 0.5 ||
        Math.abs(dy) > 0.5 ||
        Math.abs(sx - 1) > 0.02 ||
        Math.abs(sy - 1) > 0.02;

      if (!moved) continue;

      const anim = reduced
        ? el.animate([{ opacity: 0.2 }, { opacity: 1 }], {
            duration: FADE_DURATION_MS,
            easing: "ease-out",
          })
        : el.animate(
            [
              {
                transformOrigin: "top left",
                transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
              },
              {
                transformOrigin: "top left",
                transform: "translate3d(0, 0, 0) scale(1, 1)",
              },
            ],
            {
              duration: SLIDE_DURATION_MS,
              easing: EASING,
            },
          );

      runningRef.current.set(id, anim);
      const cleanup = () => {
        if (runningRef.current.get(id) === anim) {
          runningRef.current.delete(id);
        }
      };
      anim.addEventListener("finish", cleanup, { once: true });
      anim.addEventListener("cancel", cleanup, { once: true });
    }

    prevRectsRef.current = nextRects;
  }, [containerRef, layoutSignature]);
}
