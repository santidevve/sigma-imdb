"use client";

import { useEffect, useRef } from "react";

export type ParticleWaveStatus = "idle" | "listening" | "thinking" | "speaking";

interface ParticleVoiceWaveProps {
  status: ParticleWaveStatus;
  audioLevel: number; // 0..1 live microphone amplitude
  compact?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

interface Particle {
  xNorm: number; // 0..1 horizontal position
  spread: number; // -1..1 gaussian-ish vertical offset
  layer: number; // 0, 1, 2 wave strand
  size: number;
  phase: number;
  speed: number;
  alpha: number;
}

function createParticles(count: number): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < count; i++) {
    // Box-Muller-like sum of 3 uniforms for concentrated core + soft mist edges
    const g = (Math.random() + Math.random() + Math.random()) / 3 - 0.5;
    list.push({
      xNorm: Math.random(),
      spread: g * 2.2,
      layer: i % 3,
      size: 0.7 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
      speed: 0.55 + Math.random() * 0.9,
      alpha: 0.22 + Math.random() * 0.72,
    });
  }
  return list;
}

// Interpolate gold (#f2c15a) -> emerald (#4ade80) -> cyan (#22d3ee) across xNorm
function waveColor(xNorm: number): [number, number, number] {
  if (xNorm < 0.48) {
    const t = xNorm / 0.48;
    return [
      Math.round(242 + (92 - 242) * t),
      Math.round(193 + (232 - 193) * t),
      Math.round(90 + (152 - 90) * t),
    ];
  }
  const t = (xNorm - 0.48) / 0.52;
  return [
    Math.round(92 + (24 - 92) * t),
    Math.round(232 + (216 - 232) * t),
    Math.round(152 + (245 - 152) * t),
  ];
}

export function ParticleVoiceWave({
  status,
  audioLevel,
  compact = false,
  onClick,
  ariaLabel,
}: ParticleVoiceWaveProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statusRef = useRef<ParticleWaveStatus>(status);
  const audioRef = useRef<number>(audioLevel);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    audioRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const particles = createParticles(1350);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let smoothLevel = 0.08;
    let time = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const curStatus = statusRef.current;
      const targetSpeed =
        curStatus === "thinking"
          ? 2.6
          : curStatus === "speaking"
            ? 1.9
            : curStatus === "listening"
              ? 1.45
              : 0.72;

      if (!reducedMotion) {
        time += dt * targetSpeed;
      }

      const targetLevel =
        curStatus === "listening"
          ? Math.max(0.24, Math.min(1, audioRef.current * 1.45 + 0.14))
          : curStatus === "speaking"
            ? 0.42 + 0.22 * Math.sin(time * 4.2) * Math.cos(time * 2.1)
            : curStatus === "thinking"
              ? 0.34 + 0.12 * Math.sin(time * 3.1)
              : 0.14;

      smoothLevel += (targetLevel - smoothLevel) * 0.12;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";

      const midY = height * 0.54;
      const baseAmp = height * (0.13 + smoothLevel * 0.22);
      const ribbonThickness = height * (0.13 + smoothLevel * 0.12);

      // Subtle glowing core ribbon underneath particles
      const grad = ctx.createLinearGradient(width * 0.05, 0, width * 0.95, 0);
      grad.addColorStop(0, "rgba(242, 193, 90, 0)");
      grad.addColorStop(0.18, "rgba(242, 193, 90, 0.22)");
      grad.addColorStop(0.52, "rgba(92, 232, 152, 0.32)");
      grad.addColorStop(0.84, "rgba(24, 216, 245, 0.24)");
      grad.addColorStop(1, "rgba(24, 216, 245, 0)");

      ctx.save();
      ctx.beginPath();
      const steps = 48;
      for (let s = 0; s <= steps; s++) {
        const xn = s / steps;
        const x = xn * width;
        const env = Math.sin(xn * Math.PI);
        const y =
          midY -
          Math.sin(xn * Math.PI * 1.85 - time * 1.15) * baseAmp * env -
          Math.cos(xn * Math.PI * 3.2 + time * 0.85) * (baseAmp * 0.28) * env;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = 5 + smoothLevel * 6;
      ctx.filter = "blur(8px)";
      ctx.stroke();
      ctx.restore();

      // Render luminous particle cloud along the organic wave
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const xn = (p.xNorm + time * 0.014 * p.speed) % 1;
        const x = xn * width;
        const edgeFade = Math.sin(xn * Math.PI);
        if (edgeFade <= 0.02) continue;

        const layerOffset = (p.layer - 1) * 0.35;
        const primary = Math.sin(xn * Math.PI * 1.85 - time * 1.15 + layerOffset) * baseAmp;
        const secondary =
          Math.cos(xn * Math.PI * 3.4 + time * 0.95 + p.phase * 0.3) * (baseAmp * 0.32);
        const micro = Math.sin(time * 2.2 * p.speed + p.phase) * (2.5 + smoothLevel * 7.5);

        const y =
          midY -
          (primary + secondary) * edgeFade +
          p.spread * ribbonThickness * (0.45 + 0.55 * edgeFade) +
          micro;

        const [r, g, b] = waveColor(xn);
        const coreBoost = 1 - Math.min(1, Math.abs(p.spread) * 0.72);
        const alpha =
          p.alpha *
          edgeFade *
          (0.38 + coreBoost * 0.62) *
          (0.75 + smoothLevel * 0.5);

        // Brighten near the center crest like the reference video
        const cr = Math.min(255, Math.round(r + coreBoost * 75));
        const cg = Math.min(255, Math.round(g + coreBoost * 65));
        const cb = Math.min(255, Math.round(b + coreBoost * 55));

        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
        const radius = p.size * (0.75 + coreBoost * 0.45);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`group relative block w-full cursor-pointer select-none focus:outline-none ${
        compact ? "h-28 sm:h-32" : "h-48 sm:h-60"
      }`}
    >
      <canvas ref={canvasRef} className="h-full w-full" />
    </button>
  );
}
