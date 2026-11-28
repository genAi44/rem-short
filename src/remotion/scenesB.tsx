import React from 'react';
import { useCurrentFrame, useVideoConfig, spring, interpolate } from 'remotion';
import { Background, ParticleField, Grain, seedFromString } from './kit';
import { pStr, pNum, pStrArr } from './params';
import { SceneRoot } from './kit';
import { mulberry32 } from '../lib/constants';
import type { SceneSpec } from '../types';

const pad = { position: 'absolute' as const, inset: 0 };

/* ================================================================
   TIMELINE — drawing vertical spine with popping events
   ================================================================ */
export const TimelineScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { accent, accent2, text } = scene.colors;
  const events = pStrArr(scene.params.events, ['First signal', 'Evidence builds', 'Breakthrough', 'Now']).slice(0, 6);
  const draw = interpolate(frame, [6, 6 + events.length * 14], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="stars" seed={seedFromString(scene.id)} />
      <div style={{ position: 'absolute', top: 150, left: 88, right: 88 }}>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.34em', color: accent, marginBottom: 12 }}>THE TIMELINE</div>
        <div style={{ fontSize: 56, fontWeight: 900, lineHeight: 1.02, color: text, letterSpacing: '-0.03em', textTransform: 'uppercase' }}>{scene.headline}</div>
      </div>
      {/* spine */}
      <div style={{ position: 'absolute', left: 140, top: 480, bottom: 420, width: 5, background: 'rgba(255,255,255,0.12)', borderRadius: 999 }}>
        <div style={{ width: '100%', height: `${draw * 100}%`, background: `linear-gradient(180deg, ${accent}, ${accent2})`, borderRadius: 999, boxShadow: `0 0 18px ${accent}77` }} />
      </div>
      <div style={{ position: 'absolute', left: 110, right: 80, top: 480, bottom: 420, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' }}>
        {events.map((ev, i) => {
          const pop = spring({ frame: frame - 16 - i * 13, fps, config: { damping: 11, stiffness: 190 } });
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
              <div style={{ width: 62, flex: '0 0 auto', display: 'flex', justifyContent: 'center' }}>
                <div style={{ width: 26 + pop * 12, height: 26 + pop * 12, borderRadius: '50%', background: accent, boxShadow: `0 0 ${18 + pop * 22}px ${accent}`, transform: `scale(${pop})` }} />
              </div>
              <div style={{ opacity: pop, transform: `translateX(${(1 - pop) * 60}px)` }}>
                <div style={{ fontSize: 19, fontWeight: 800, color: accent, letterSpacing: '0.22em' }}>PHASE {String(i + 1).padStart(2, '0')}</div>
                <div style={{ fontSize: 33, fontWeight: 800, color: text, lineHeight: 1.12, letterSpacing: '-0.015em' }}>{ev}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   RING-PROGRESS — radial sweep + gigantic count-up number
   ================================================================ */
export const RingProgressScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { accent, accent2, text } = scene.colors;
  const percent = pNum(scene.params.percent, 73);
  const label = pStr(scene.params.label, 'of the full picture, hidden in plain sight');
  const suffix = pStr(scene.params.suffix, '%');
  const progress = interpolate(frame, [10, 80], [0, percent], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const R = 268;
  const CIRC = 2 * Math.PI * R;
  const kicker = 'BY THE NUMBERS';

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <div style={{ ...pad, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: 280 }}>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.4em', color: accent, marginBottom: 40 }}>{kicker}</div>
        <div style={{ position: 'relative', width: 640, height: 640 }}>
          <svg width={640} height={640} viewBox="-40 -40 720 720">
            <defs>
              <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={accent} />
                <stop offset="100%" stopColor={accent2} />
              </linearGradient>
              <filter id="ring-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="18" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <circle cx={320} cy={320} r={R} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={44} />
            <circle
              cx={320}
              cy={320}
              r={R}
              fill="none"
              stroke="url(#ring-grad)"
              strokeWidth={44}
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - progress / 100)}
              transform="rotate(-90 320 320)"
              filter="url(#ring-glow)"
            />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ fontSize: 190, fontWeight: 950, color: text, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums', lineHeight: 1, textShadow: `0 0 60px ${accent}55` }}>
              {Math.round(progress)}
              <span style={{ fontSize: 96 }}>{suffix}</span>
            </div>
          </div>
        </div>
        <div style={{ marginTop: 34, fontSize: 30, fontWeight: 700, color: 'rgba(255,255,255,0.82)', textAlign: 'center', maxWidth: 720, lineHeight: 1.25 }}>{label}</div>
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   WAVE-TERRAIN — layered sine ridges, sun disc, chrome tagline
   ================================================================ */
export const WaveTerrainScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { accent, accent2, text } = scene.colors;
  const tagline = pStr(scene.params.tagline, 'RIDE THE SIGNAL');
  const t = frame * 0.021;

  const ridge = (baseY: number, amp: number, f1: number, f2: number, ph: number) => {
    const pts: string[] = [];
    for (let x = 0; x <= 1080; x += 24) {
      const y =
        baseY -
        (Math.sin(x * f1 + t * 1.4 + ph) * amp +
          Math.sin(x * f2 - t * 0.9 + ph * 2.7) * amp * 0.52);
      pts.push(`${x},${y.toFixed(1)}`);
    }
    return `M0,1920 L0,${pts[0].split(',')[1]} L${pts.join(' L')} L1080,1920 Z`;
  };

  return (
    <SceneRoot scene={scene}>
      <div style={{ ...pad, background: `linear-gradient(180deg, transparent 0%, ${accent}0d 55%, transparent 100%)` }} />
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={pad}>
        <defs>
          <radialGradient id="wt-sun" cx="50%" cy="42%" r="30%">
            <stop offset="0%" stopColor="#fff8d6" />
            <stop offset="45%" stopColor={accent2} />
            <stop offset="100%" stopColor={accent} stopOpacity={0.1} />
          </radialGradient>
          <linearGradient id="wt-r1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity={0.34} />
            <stop offset="100%" stopColor="#000" stopOpacity={0.1} />
          </linearGradient>
          <linearGradient id="wt-r2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent2} stopOpacity={0.42} />
            <stop offset="100%" stopColor="#000" stopOpacity={0.15} />
          </linearGradient>
          <linearGradient id="wt-r3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#05060e" stopOpacity={0.98} />
            <stop offset="100%" stopColor="#000" stopOpacity={0.9} />
          </linearGradient>
        </defs>
        <circle cx={540} cy={780} r={330} fill="url(#wt-sun)" opacity={0.95} />
        <path d={ridge(1150, 68, 0.008, 0.021, 1.3)} fill="url(#wt-r1)" />
        <path d={ridge(1350, 88, 0.006, 0.017, 4.1)} fill="url(#wt-r2)" />
        <path d={ridge(1560, 105, 0.005, 0.013, 2.2)} fill="url(#wt-r3)" />
      </svg>
      <ParticleField count={60} seed={seedFromString(scene.id)} accent={accent2} rise={0.4} />
      <div style={{ ...pad, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 150 }}>
        <div
          style={{
            fontSize: tagline.length > 16 ? 68 : 88,
            fontWeight: 950,
            letterSpacing: '-0.02em',
            textAlign: 'center',
            textTransform: 'uppercase',
            lineHeight: 0.98,
            padding: '0 70px',
            background: `linear-gradient(180deg, #ffffff 8%, ${accent2} 34%, ${accent} 58%, #1b1030 78%, ${accent2} 96%)`,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            filter: `drop-shadow(0 0 34px ${accent}55)`,
          }}
        >
          {tagline}
        </div>
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   SYNTHWAVE-GRID — chrome sun + racing perspective floor
   ================================================================ */
export const SynthwaveGridScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { accent, accent2, text } = scene.colors;
  const tagline = pStr(scene.params.tagline, 'SIGNAL');
  const sun = pStr(scene.params.sun, 'GRID');
  const gridOffset = (frame * 0.045) % 1;

  const mountains = React.useMemo(() => {
    const rnd = mulberry32(seededMtn(scene.id));
    const left: string[] = ['0,1240'];
    const right: string[] = ['1080,1240'];
    let x = 0;
    while (x <= 560) {
      const h = 1050 + rnd() * 260;
      left.push(`${x},${h.toFixed(0)}`);
      x += 60 + rnd() * 90;
    }
    left.push('560,1240');
    x = 1080;
    while (x >= 520) {
      const h = 1050 + rnd() * 260;
      right.push(`${x},${h.toFixed(0)}`);
      x -= 60 + rnd() * 90;
    }
    right.push('520,1240');
    return { left: `M${left.join(' L')} Z`, right: `M${right.join(' L')} Z` };
  }, [scene.id]);

  return (
    <SceneRoot scene={scene}>
      {/* sky gradient */}
      <div style={{ ...pad, background: `linear-gradient(180deg, #05001a 0%, #2a0a45 34%, ${accent}33 52%, #05001a 60%, #05001a 100%)` }} />
      {/* sun */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '41%',
          width: 520,
          height: 520,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background: `linear-gradient(180deg, #ffe259 0%, ${accent2} 38%, ${accent} 72%, #ff2fd6 100%)`,
          WebkitMaskImage: 'repeating-linear-gradient(180deg, black 0px 30px, transparent 30px 36px)',
          maskImage: 'repeating-linear-gradient(180deg, black 0px 30px, transparent 30px 36px)',
          opacity: 0.98,
        }}
      />
      {/* mountains */}
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={pad}>
        <path d={mountains.left} fill="#0a0118" opacity={0.96} />
        <path d={mountains.right} fill="#0a0118" opacity={0.96} />
      </svg>
      {/* perspective grid floor */}
      <svg width="1080" height="860" viewBox="0 0 1080 860" style={{ position: 'absolute', bottom: 0 }}>
        {Array.from({ length: 13 }, (_, i) => {
          const depth = Math.pow((i + gridOffset) / 13, 2.7);
          const y = depth * 860;
          return <line key={i} x1={0} x2={1080} y1={y} y2={y} stroke={accent} strokeWidth={1.4 + depth * 4.5} strokeOpacity={0.22 + depth * 0.62} />;
        })}
        {Array.from({ length: 23 }, (_, i) => {
          const x = (i / 22) * 1080;
          return <line key={i} x1={540} x2={x} y1={0} y2={860} stroke={accent2} strokeOpacity={0.42} strokeWidth={1.6} />;
        })}
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 330, textAlign: 'center' }}>
        <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: '0.6em', color: accent, marginBottom: 8, textShadow: `0 0 18px ${accent}` }}>TODAY ON REM//SHORT</div>
        <div
          style={{
            fontSize: tagline.length > 10 ? 92 : 124,
            fontWeight: 950,
            fontStyle: 'italic',
            letterSpacing: '-0.03em',
            textTransform: 'uppercase',
            lineHeight: 0.94,
            background: 'linear-gradient(180deg, #ffffff 6%, #b9c6ff 24%, #5d6cff 44%, #1b1040 52%, #8f9bff 60%, #ffffff 88%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            filter: `drop-shadow(0 0 44px ${accent}77) drop-shadow(0 10px 24px rgba(0,0,0,0.7))`,
          }}
        >
          {tagline}
        </div>
        <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: '0.34em', color: 'rgba(255,255,255,0.72)', marginTop: 14 }}>{sun}</div>
      </div>
      <Grain opacity={0.07} />
    </SceneRoot>
  );
};

function seededMtn(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ================================================================
   KEYWORD-GALAXY — words orbiting a glowing core
   ================================================================ */
export const KeywordGalaxyScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { accent, accent2, text } = scene.colors;
  const words = pStrArr(scene.params.words, [...scene.keywords, 'PATTERN', 'SIGNAL']).slice(0, 9);
  const coreWord = scene.keywords[0] ?? words[0] ?? 'SIGNAL';

  const rings = [
    { radiusX: 205, radiusY: 150, speed: 0.008, tilt: -0.35 },
    { radiusX: 345, radiusY: 275, speed: -0.0055, tilt: 0.3 },
  ];

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="stars" seed={seedFromString(scene.id)} />
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={pad}>
        {rings.map((r, i) => (
          <ellipse key={i} cx={540} cy={880} rx={r.radiusX} ry={r.radiusY} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={1.6} strokeDasharray="3 12" transform={`rotate(${(r.tilt * 180) / Math.PI} 540 880)`} />
        ))}
      </svg>
      {/* core */}
      <div
        style={{
          position: 'absolute',
          left: 540,
          top: 880,
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          width: 340,
        }}
      >
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: 380, height: 380, transform: 'translate(-50%, -50%)', borderRadius: '50%', background: `radial-gradient(circle, ${accent}66 0%, transparent 70%)` }} />
        <div style={{ position: 'relative', fontSize: coreWord.length > 8 ? 62 : 82, fontWeight: 950, color: text, textTransform: 'uppercase', letterSpacing: '-0.03em', lineHeight: 0.96, textShadow: `0 0 50px ${accent}aa` }}>
          {coreWord}
        </div>
      </div>
      {/* orbiting words */}
      {words.map((word, i) => {
        const ring = rings[i % 2];
        const angle = frame * ring.speed + (i * Math.PI * 2) / Math.ceil(words.length / 2) + (i % 2) * 0.8;
        const x = Math.cos(angle) * ring.radiusX;
        const y = Math.sin(angle) * ring.radiusY;
        const depth = (Math.sin(angle) + 1) / 2; // 0 back → 1 front
        const scale = 0.62 + depth * 0.62;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 540 + x,
              top: 880 + y + ring.tilt * x * 0.35,
              transform: `translate(-50%, -50%) scale(${scale})`,
              opacity: 0.35 + depth * 0.65,
              fontSize: 34,
              fontWeight: 850,
              letterSpacing: '0.02em',
              textTransform: 'uppercase',
              color: depth > 0.72 ? accent : text,
              whiteSpace: 'nowrap',
              textShadow: depth > 0.72 ? `0 0 26px ${accent}88` : '0 3px 16px rgba(0,0,0,0.7)',
            }}
          >
            {word}
          </div>
        );
      })}
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   BIG-STATEMENT — stacked clipped lines, one glowing word
   ================================================================ */
export const BigStatementScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { accent, accent2, text } = scene.colors;
  const lines = pStrArr(scene.params.lines, scene.keywords.slice(0, 3)).slice(0, 4);
  const highlight = pStr(scene.params.highlight, lines[lines.length - 1] ?? '');
  // seeded micro-glitch on 4 frames
  const glitchSeed = Math.floor(frame / 7);
  const isGlitch = [3, 11, 23, 37].includes(glitchSeed % 47);
  const glitchX = isGlitch ? Math.sin(frame * 13.7) * 7 : 0;

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <div style={{ ...pad, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 76px 300px' }}>
        {lines.map((line, i) => {
          const reveal = interpolate(frame, [4 + i * 11, 26 + i * 11], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          const isHl = line.toUpperCase().includes(highlight.toUpperCase());
          return (
            <div key={i} style={{ overflow: 'hidden', paddingBottom: 8, transform: `translateX(${glitchX * (i % 2 ? 1 : -1)}px)` }}>
              <div
                style={{
                  fontSize: line.length > 12 ? 92 : 128,
                  fontWeight: 950,
                  textTransform: 'uppercase',
                  letterSpacing: '-0.04em',
                  lineHeight: 0.95,
                  color: isHl ? accent : text,
                  clipPath: `inset(0 ${100 - reveal * 100}% 0 0)`,
                  textShadow: isHl ? `0 0 55px ${accent}88` : '0 8px 34px rgba(0,0,0,0.6)',
                }}
              >
                {line}
              </div>
            </div>
          );
        })}
        <div
          style={{
            marginTop: 42,
            height: 7,
            background: `linear-gradient(90deg, ${accent}, ${accent2}, transparent)`,
            width: `${interpolate(frame, [26, 66], [0, 480], { extrapolateRight: 'clamp' })}px`,
            borderRadius: 999,
            boxShadow: `0 0 30px ${accent}`,
          }}
        />
      </div>
      <Grain opacity={0.06} />
    </SceneRoot>
  );
};

/* ================================================================
   CHECKLIST — draw-on boxes and ticks
   ================================================================ */
export const ChecklistScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { accent, accent2, text } = scene.colors;
  const items = pStrArr(scene.params.items, ['Spot the pattern', 'Ask why now', 'Test small', 'Share what works']).slice(0, 6);

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <div style={{ position: 'absolute', top: 150, left: 88, right: 88 }}>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.34em', color: accent, marginBottom: 14 }}>THE PLAYBOOK</div>
        <div style={{ fontSize: 58, fontWeight: 900, lineHeight: 1.02, color: text, letterSpacing: '-0.03em', textTransform: 'uppercase' }}>{scene.headline}</div>
      </div>
      <div style={{ position: 'absolute', left: 88, right: 88, top: 520, bottom: 400, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' }}>
        {items.map((item, i) => {
          const boxIn = spring({ frame: frame - 10 - i * 12, fps, config: { damping: 13, stiffness: 180 } });
          const tick = interpolate(frame, [22 + i * 12, 42 + i * 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 30, opacity: boxIn, transform: `translateX(${(1 - boxIn) * -80}px)` }}>
              <svg width={78} height={78} viewBox="0 0 78 78" style={{ flex: '0 0 auto' }}>
                <rect x={6} y={6} width={66} height={66} rx={17} fill="rgba(255,255,255,0.05)" stroke={accent} strokeWidth={4} strokeOpacity={0.35 + tick * 0.65} />
                <path d="M20 41 L33.5 54 L60 24" fill="none" stroke={accent} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={60} strokeDashoffset={60 * (1 - tick)} style={{ filter: tick === 1 ? `drop-shadow(0 0 10px ${accent})` : undefined }} />
              </svg>
              <div style={{ fontSize: 34, fontWeight: 760, color: text, lineHeight: 1.18, letterSpacing: '-0.01em' }}>{item}</div>
            </div>
          );
        })}
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   END-CARD — code-drawn logo + pulsing CTA pill
   ================================================================ */
export const EndCardScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { accent, accent2, text } = scene.colors;
  const cta = pStr(scene.params.cta, 'Follow for more 30-second deep dives');
  const handle = pStr(scene.params.handle, '@remshort');
  const button = pStr(scene.params.button, 'SUBSCRIBE');

  const logoPop = spring({ frame, fps, config: { damping: 11, stiffness: 160 } });
  const pulse = 1 + Math.sin(frame * 0.16) * 0.045;
  const ringR = 190 + (frame % 90) * 4.4;
  const ringO = Math.max(0, 1 - (frame % 90) / 90);

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <div style={{ ...pad, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: 260 }}>
        {/* pulsing ring */}
        <div style={{ position: 'absolute', left: '50%', top: 560, width: ringR, height: ringR, transform: 'translate(-50%, -50%)', borderRadius: '50%', border: `4px solid ${accent}`, opacity: ringO * 0.65 }} />
        {/* code-drawn hexagon logo with play triangle */}
        <svg width={240} height={240} viewBox="0 0 240 240" style={{ transform: `scale(${0.3 + logoPop * 0.7})`, filter: `drop-shadow(0 0 44px ${accent}88)` }}>
          <polygon points="120,14 215,67 215,173 120,226 25,173 25,67" fill="rgba(10,10,22,0.85)" stroke={accent} strokeWidth={7} strokeLinejoin="round" />
          <polygon points="103,82 176,120 103,158" fill={accent} />
        </svg>
        <div style={{ marginTop: 44, fontSize: 30, fontWeight: 800, letterSpacing: '0.5em', color: accent }}>REM//SHORT</div>
        <div style={{ marginTop: 18, fontSize: 46, fontWeight: 850, color: text, textAlign: 'center', maxWidth: 780, lineHeight: 1.18, letterSpacing: '-0.02em' }}>{cta}</div>
        <div
          style={{
            marginTop: 46,
            transform: `scale(${pulse})`,
            padding: '26px 74px',
            borderRadius: 999,
            background: `linear-gradient(135deg, ${accent}, ${accent2})`,
            color: '#0b0b12',
            fontSize: 40,
            fontWeight: 950,
            letterSpacing: '0.22em',
            boxShadow: `0 0 60px ${accent}88, 0 18px 50px rgba(0,0,0,0.5)`,
          }}
        >
          {button}
        </div>
        <div style={{ marginTop: 26, fontSize: 28, fontWeight: 700, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.1em' }}>{handle}</div>
      </div>
      <ParticleField count={36} seed={seedFromString(scene.id) + 3} accent={accent} rise={0.5} />
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

export const SCENES_B: Record<string, React.FC<{ scene: SceneSpec }>> = {
  timeline: TimelineScene,
  'ring-progress': RingProgressScene,
  'wave-terrain': WaveTerrainScene,
  'synthwave-grid': SynthwaveGridScene,
  'keyword-galaxy': KeywordGalaxyScene,
  'big-statement': BigStatementScene,
  checklist: ChecklistScene,
  'end-card': EndCardScene,
};
