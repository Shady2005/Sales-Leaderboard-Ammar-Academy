import { useEffect, useRef, useState } from "react";

const TICK_DURATION_MS = 800;

interface AnimatedCountProps {
  value: number;
  className?: string;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smoothly animates an integer sales count from its previous value to its new value over ~800 ms.
 * Respects prefers-reduced-motion by updating immediately without continuous animation.
 */
export function AnimatedCount({ value, className }: AnimatedCountProps) {
  const [displayed, setDisplayed] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startValue = currentRef.current;
    if (startValue === value) return;

    if (prefersReducedMotion()) {
      currentRef.current = value;
      setDisplayed(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const delta = value - startValue;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / TICK_DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = progress >= 1 ? value : Math.round(startValue + delta * eased);

      if (next !== currentRef.current) {
        currentRef.current = next;
        setDisplayed(next);
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [value]);

  return <span className={className}>{displayed}</span>;
}
