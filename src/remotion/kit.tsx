import React, { useMemo } from 'react';
import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
  AbsoluteFill,
} from 'remotion';
import type { CSSProperties } from 'react';
import { mulberry32, seededHash } from '../lib/constants';
import type { SceneSpec } from '../types';

/* ---------------------------------------------------------------- */
/* SceneRoot — gradient canvas + vignette + safe-area chrome         */
/* ---------------------------------------------------------------- */

export const SceneRoot: React.FC<{
  scene: SceneSpec;
  children: React.ReactNode;
  style?: CSSProperties;
}> = ({ scene, children, style }) => {
  const [from, to] = scene.colors.bg;
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(163deg, ${from} 0%, ${to} 100%)`,
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
      {/* cinematic vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(120% 90% at 50% 12%, transparent 55%, rgba(0,0,0,0.32) 100%), linear-gradient(180deg, rgba(0,0,0,0.22) 0%, transparent 12%, transparent 78%, rgba(0,0,0,0.42) 100%)',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- */
/* Background FX — aurora orbs / synthwave horizon (all code)        */
/* ---------------------------------------------------------------- */

export const Background: React.FC<{
  accent: string;
  accent2: string;
  variant?: 'aurora' | 'synthwave' | 'stars';
  seed?: number;
}> = ({ accent, accent2, variant = 'aurora', seed = 11 }) => {
  const frame = useCurrentFrame();
  const drift = frame / 30;

  if (variant === 'synthwave') {
    return (
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        {/* horizon glow */}
        <div
          style={{
            position: 'absolute',
            left: '-20%',
            right: '-20%',
            top: '52%',
            height: 6,
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
            boxShadow: `0 0 90px 24px ${accent}`,
          }}
        />
        {/* grid floor */}
        <svg width="100%" height="48%" viewBox="0 0 1080 900" style={{ position: 'absolute', bottom: 0 }}>
          {Array.from({ length: 14 }, (_, i) => {
            const base = ((i + ((frame * 0.055) % 1)) / 14) ** 2.6;
            const y = base * 900;
            return <line key={i} x1={0} x2={1080} y1={y} y2={y} stroke={accent} strokeOpacity={0.16 + base * 0.5} strokeWidth={2 + base * 4} />;
          })}
          {Array.from({ length: 24 }, (_, i) => {
            const x = (i / 23) * 1080;
            return <line key={i} x1={540} x2={x} y1={0} y2={900} stroke={accent2} strokeOpacity={0.33} strokeWidth={2} />;
          })}
        </svg>
        {/* sun with scan slits */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '30%',
            width: 560,
            height: 560,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(circle at 50% 38%, #fff7ad 0%, ${accent2} 34%, ${accent} 68%, transparent 100%)`,
            WebkitMaskImage:
              'repeating-linear-gradient(180deg, black 0px 34px, transparent 34px 40px), linear-gradient(180deg, black 62%, transparent 78%)',
            WebkitMaskComposite: 'source-in',
            maskImage:
              'repeating-linear-gradient(180deg, black 0px 34px, transparent 34px 40px), linear-gradient(180deg, black 62%, transparent 78%)',
            maskComposite: 'intersect',
            opacity: 0.96,
          }}
        />
        <StarField seed={seed} count={110} top="0%" bottom="46%" />
      </div>
    );
  }

  // Aurora / stars — slow-drifting colored orbs + starfield
  const orb1X = 50 + Math.sin(drift * 0.23 + seed) * 16;
  const orb1Y = 28 + Math.cos(drift * 0.19 + seed * 2) * 10;
  const orb2X = 50 + Math.cos(drift * 0.17 + seed * 3) * 20;
  const orb2Y = 74 + Math.sin(drift * 0.21 + seed) * 12;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div
        style={{
          position: 'absolute',
          left: `${orb1X}%`,
          top: `${orb1Y}%`,
          width: 900,
          height: 900,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accent}55 0%, transparent 68%)`,
          filter: 'blur(10px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: `${orb2X}%`,
          top: `${orb2Y}%`,
          width: 1000,
          height: 1000,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accent2}44 0%, transparent 68%)`,
          filter: 'blur(12px)',
        }}
      />
      <StarField seed={seed} count={variant === 'stars' ? 150 : 80} />
      {/* faint perspective grid for depth */}
      <svg width="100%" height="100%" viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, opacity: 0.1 }}>
        {Array.from({ length: 9 }, (_, i) => {
          const y = 1400 + ((i * i) / 80) * 60;
          return <line key={i} x1={0} x2={1080} y1={y} y2={y} stroke="#ffffff" strokeWidth={1.4} />;
        })}
        {Array.from({ length: 17 }, (_, i) => {
          const x = (i / 16) * 1080;
          return <line key={i} x1={540} x2={x} y1={1150} y2={1920} stroke="#ffffff" strokeWidth={1.2} />;
        })}
      </svg>
    </div>
  );
};

const StarField: React.FC<{ seed: number; count: number; top?: string; bottom?: string }> = ({
  seed,
  count,
  top = '0%',
  bottom = '0%',
}) => {
  const frame = useCurrentFrame();
  const stars = useMemo(() => {
    const rnd = mulberry32(seed * 1000 + 77);
    return Array.from({ length: count }, (_, i) => ({
      key: i,
      x: rnd() * 1080,
      y: rnd() * 1920,
      r: 0.7 + rnd() * 2.1,
      phase: rnd() * Math.PI * 2,
      speed: 0.6 + rnd() * 1.6,
    }));
  }, [seed, count]);
  return (
    <svg width="100%" height="100%" viewBox="0 0 1080 1920" style={{ position: 'absolute', top, bottom }}>
      {stars.map((s) => {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(frame * 0.045 * s.speed + s.phase));
        return <circle key={s.key} cx={s.x} cy={s.y} r={s.r} fill="#ffffff" opacity={tw} />;
      })}
    </svg>
  );
};

/* ---------------------------------------------------------------- */
/* ParticleField — deterministic drifting motes                      */
/* ---------------------------------------------------------------- */

export const ParticleField: React.FC<{
  count?: number;
  seed?: number;
  accent?: string;
  rise?: number;
}> = ({ count = 70, seed = 99, accent = '#ffffff', rise = 1 }) => {
  const frame = useCurrentFrame();
  const particles = useMemo(() => {
    const rnd = mulberry32(seed);
    return Array.from({ length: count }, (_, i) => ({
      key: i,
      x: rnd() * 1080,
      y0: rnd() * 1920,
      r: 1.2 + rnd() * 4.6,
      speed: (0.25 + rnd() * 0.75) * rise,
      drift: (rnd() - 0.5) * 0.35,
      phase: rnd() * Math.PI * 2,
      hueMix: rnd(),
    }));
  }, [count, seed, rise]);
  return (
    <svg width="100%" height="100%" viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      {particles.map((p) => {
        const y = ((p.y0 - frame * p.speed * 3.2) % 1920 + 1920) % 1920;
        const x = p.x + Math.sin(frame * 0.02 + p.phase) * 26 + frame * p.drift * 0.2;
        const glow = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(frame * 0.05 + p.phase * 3));
        const fill = p.hueMix > 0.72 ? accent : '#ffffff';
        return <circle key={p.key} cx={x} cy={y} r={p.r} fill={fill} opacity={glow * 0.85} />;
      })}
    </svg>
  );
};

/* ---------------------------------------------------------------- */
/* KineticWords — staggered rise-in display typography               */
/* ---------------------------------------------------------------- */

export const KineticWords: React.FC<{
  words: string[];
  startFrame?: number;
  delayPerWord?: number;
  fontSize?: number;
  color?: string;
  accent?: string;
  align?: 'left' | 'center';
  style?: CSSProperties;
}> = ({
  words,
  startFrame = 4,
  delayPerWord = 9,
  fontSize = 132,
  color = '#f8fafc',
  accent = '#22d3ee',
  align = 'center',
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: align === 'center' ? 'center' : 'flex-start',
        gap: fontSize * 0.06,
        ...style,
      }}
    >
      {words.map((word, i) => {
        const local = frame - (startFrame + i * delayPerWord);
        const progress = spring({ frame: Math.max(0, local), fps, config: { damping: 14, stiffness: 170, mass: 0.9 } });
        const opacity = interpolate(local, [0, 12], [0, 1], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
        const y = (1 - progress) * (fontSize * 0.62);
        const isAccent = i % 3 === 1;
        return (
          <div
            key={i}
            style={{
              fontSize,
              lineHeight: 0.98,
              fontWeight: 900,
              letterSpacing: '-0.035em',
              textTransform: 'uppercase',
              color: isAccent ? accent : color,
              opacity,
              transform: `translateY(${y}px)`,
              textShadow: isAccent
                ? `0 0 ${fontSize * 0.5}px ${accent}66, 0 6px 30px rgba(0,0,0,0.55)`
                : '0 6px 30px rgba(0,0,0,0.55)',
              whiteSpace: 'nowrap',
            }}
          >
            {word}
          </div>
        );
      })}
    </div>
  );
};

/* ---------------------------------------------------------------- */
/* GlowOrb                                                            */
/* ---------------------------------------------------------------- */

export const GlowOrb: React.FC<{
  x: number; // 0..1080
  y: number; // 0..1920
  size: number;
  color: string;
  opacity?: number;
}> = ({ x, y, size, color, opacity = 1 }) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: size,
      height: size,
      transform: 'translate(-50%, -50%)',
      borderRadius: '50%',
      background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
      opacity,
      filter: 'blur(6px)',
      pointerEvents: 'none',
    }}
  />
);

/* ---------------------------------------------------------------- */
/* Noise overlay (feTurbulence) — filmic grain, code-only            */
/* ---------------------------------------------------------------- */

export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.05 }) => (
  <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity }}>
    <filter id="grain-f">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
    </filter>
    <rect width="100%" height="100%" filter="url(#grain-f)" opacity={0.55} />
  </svg>
);

export function seedFromString(s: string): number {
  return seededHash(s) % 100000;
}
