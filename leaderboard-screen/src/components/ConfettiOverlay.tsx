import { useEffect, useRef, useState } from "react";

/**
 * Strictly Ammar Academy brand colours only — zero other hues.
 */
const BRAND_CONFETTI_COLORS = [
  { fill: "#F7931E", stroke: null },
  { fill: "#F7931E", stroke: null },
  { fill: "#F7931E", stroke: null },
  { fill: "#0E0F3B", stroke: null },
  { fill: "#0E0F3B", stroke: null },
  { fill: "#FFFFFF", stroke: "#0E0F3B" },
] as const;

const CONFETTI_DURATION_MS = 3_000;
const PARTICLE_COUNT = 110;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rotation: number;
  vRot: number;
  tilt: number;
  vTilt: number;
  fill: string;
  stroke: string | null;
}

interface ConfettiOverlayProps {
  /** Incrementing trigger ID; each positive change launches a ~3 s brand confetti burst. */
  triggerId: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function createBurstParticles(width: number, height: number): Particle[] {
  const scale = Math.min(width / 1920, height / 1080);
  const particles: Particle[] = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // Twin celebratory bursts from upper-left and upper-right podium flanks.
    const fromLeft = i % 2 === 0;
    const originX = fromLeft ? width * 0.18 : width * 0.82;
    const originY = height * 0.24;

    const spreadAngle = fromLeft
      ? -Math.PI * 0.35 + (Math.random() - 0.5) * 0.9
      : -Math.PI * 0.65 + (Math.random() - 0.5) * 0.9;
    const speed = (520 + Math.random() * 680) * scale;
    const palette = BRAND_CONFETTI_COLORS[i % BRAND_CONFETTI_COLORS.length]!;

    particles.push({
      x: originX + (Math.random() - 0.5) * 80 * scale,
      y: originY + (Math.random() - 0.5) * 40 * scale,
      vx: Math.cos(spreadAngle) * speed,
      vy: Math.sin(spreadAngle) * speed - 180 * scale,
      w: (11 + Math.random() * 10) * scale,
      h: (7 + Math.random() * 7) * scale,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 9,
      tilt: Math.random() * Math.PI * 2,
      vTilt: 4 + Math.random() * 6,
      fill: palette.fill,
      stroke: palette.stroke,
    });
  }

  return particles;
}

/**
 * Lightweight, non-blocking canvas confetti overlay in strict Ammar Academy brand colours
 * (#F7931E, #0E0F3B, #FFFFFF). Auto-cleans after ~3 s and skips particles when
 * prefers-reduced-motion is enabled.
 */
export function ConfettiOverlay({ triggerId }: ConfettiOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [active, setActive] = useState<boolean>(false);

  useEffect(() => {
    if (triggerId <= 0 || prefersReducedMotion()) {
      setActive(false);
      return;
    }
    setActive(true);
  }, [triggerId]);

  useEffect(() => {
    if (!active || triggerId <= 0 || prefersReducedMotion()) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scale = Math.min(width / 1920, height / 1080);
    const gravity = 1150 * scale;
    const drag = 0.985;
    const particles = createBurstParticles(width, height);

    let rafId = 0;
    const startTime = performance.now();
    let prevTime = startTime;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed >= CONFETTI_DURATION_MS) {
        ctx.clearRect(0, 0, width, height);
        setActive(false);
        return;
      }

      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const fadeProgress = elapsed > CONFETTI_DURATION_MS * 0.7
        ? 1 - (elapsed - CONFETTI_DURATION_MS * 0.7) / (CONFETTI_DURATION_MS * 0.3)
        : 1;
      const alpha = Math.max(0, Math.min(1, fadeProgress));

      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = alpha;

      for (const p of particles) {
        p.vx *= Math.pow(drag, dt * 60);
        p.vy = p.vy * Math.pow(drag, dt * 60) + gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
        p.tilt += p.vTilt * dt;

        if (p.y > height + 40 * scale) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const tiltScale = Math.cos(p.tilt);
        ctx.scale(1, Math.abs(tiltScale) < 0.2 ? 0.2 : tiltScale);

        ctx.fillStyle = p.fill;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = Math.max(1, 1.5 * scale);
          ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, triggerId]);

  if (!active || triggerId <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      className="aa-confetti"
      data-testid="confetti-overlay"
      aria-hidden="true"
    />
  );
}
