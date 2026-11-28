import React from 'react';
import { useCurrentFrame, useVideoConfig, spring, interpolate } from 'remotion';
import {
  SceneRoot,
  Background,
  ParticleField,
  KineticWords,
  GlowOrb,
  Grain,
  seedFromString,
} from './kit';
import { pStr, pNum, pStrArr, pBars } from './params';
import type { SceneSpec } from '../types';

const safeCenter: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
};

/* ================================================================
   KINETIC-TITLE — impossible opening, words detonate in stack
   ================================================================ */
export const KineticTitleScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { accent, accent2, text, bg } = scene.colors;
  const words = pStrArr(scene.params.words, scene.keywords.slice(0, 3));
  const kicker = pStr(scene.params.kicker, 'DEEP DIVE');
  const zoom = interpolate(frame, [0, 150], [1.14, 1], { extrapolateRight: 'clamp' });
  return (
    <SceneRoot scene={scene}>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})` }}>
        <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
        <ParticleField count={80} seed={seedFromString(scene.id) + 5} accent={accent} />
      </div>
      <div style={{ ...safeCenter, paddingBottom: 260 }}>
        <div
          style={{
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: '0.42em',
            color: accent,
            marginBottom: 34,
            opacity: interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
            textShadow: `0 0 30px ${accent}88`,
          }}
        >
          {kicker}
        </div>
        <KineticWords words={words} fontSize={words.every((w) => w.length <= 6) ? 150 : 112} accent={accent} color={text} startFrame={6} delayPerWord={10} />
        <div
          style={{
            marginTop: 40,
            height: 5,
            borderRadius: 999,
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
            width: interpolate(frame, [10, 55], [0, 560], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
            boxShadow: `0 0 26px ${accent}`,
          }}
        />
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   PARTICLE-BURST — detonating keyword with orbiting chips
   ================================================================ */
export const ParticleBurstScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { accent, accent2, text, bg } = scene.colors;
  const centerWord = pStr(scene.params.centerWord, scene.keywords[0] ?? 'BLAM');
  const chips = pStrArr(scene.params.chips, scene.keywords.slice(1, 5));

  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 160, mass: 1.1 } });
  const ring = interpolate(frame, [2, 46], [0, 620], { extrapolateRight: 'clamp' });
  const ringOpacity = interpolate(frame, [2, 46], [0.9, 0], { extrapolateRight: 'clamp' });

  const particles = React.useMemo(() => {
    const rnd = mulberrySeed(seedFromString(scene.id) + 31);
    return Array.from({ length: 66 }, (_, i) => {
      const angle = rnd() * Math.PI * 2;
      const speed = 5.5 + rnd() * 13;
      return { key: i, angle, speed, size: 3 + rnd() * 10, hue: rnd() > 0.5 ? accent : accent2 };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.id]);

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <svg width="100%" height="100%" viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <circle cx={540} cy={830} r={ring} fill="none" stroke={accent} strokeWidth={10} opacity={ringOpacity} />
        <circle cx={540} cy={830} r={ring * 0.62} fill="none" stroke={accent2} strokeWidth={5} opacity={ringOpacity * 0.8} />
        {particles.map((p) => {
          const dist = p.speed * frame;
          const x = 540 + Math.cos(p.angle) * dist;
          const y = 830 + Math.sin(p.angle) * dist + frame * frame * 0.028;
          const opacity = interpolate(frame, [0, 6, 66], [0, 1, 0], { extrapolateRight: 'clamp' });
          return <circle key={p.key} cx={x} cy={y} r={p.size * (1 - frame / 140)} fill={p.hue} opacity={opacity} />;
        })}
      </svg>
      <div style={{ ...safeCenter, paddingBottom: 300 }}>
        <div
          style={{
            fontSize: centerWord.length > 8 ? 128 : 172,
            fontWeight: 950,
            letterSpacing: '-0.04em',
            textTransform: 'uppercase',
            lineHeight: 0.95,
            color: text,
            transform: `scale(${0.2 + pop * 0.8})`,
            textAlign: 'center',
            textShadow: `0 0 80px ${accent}66, 0 10px 40px rgba(0,0,0,0.6)`,
            maxWidth: 960,
          }}
        >
          {centerWord}
        </div>
      </div>
      {/* orbiting chips */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 380, display: 'flex', justifyContent: 'center', gap: 18, flexWrap: 'wrap', padding: '0 80px' }}>
        {chips.map((chip, i) => {
          const chipPop = spring({ frame: frame - 26 - i * 8, fps, config: { damping: 13, stiffness: 190 } });
          return (
            <div
              key={i}
              style={{
                fontSize: 26,
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: accent,
                border: `2px solid ${accent}55`,
                background: `${accent}14`,
                borderRadius: 999,
                padding: '12px 26px',
                opacity: chipPop,
                transform: `translateY(${(1 - chipPop) * 40}px) scale(${0.7 + chipPop * 0.3})`,
                boxShadow: `0 0 24px ${accent}33`,
              }}
            >
              {chip}
            </div>
          );
        })}
      </div>
      <Grain opacity={0.06} />
    </SceneRoot>
  );
};

function mulberrySeed(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ================================================================
   STAT-BARS — animated bar chart, code-drawn axes and count-ups
   ================================================================ */
export const StatBarsScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { accent, accent2, text, bg } = scene.colors;
  const bars = pBars(scene.params.bars, [
    { label: 'First signal', value: 22 },
    { label: 'Lab proof', value: 48 },
    { label: 'Field data', value: 74 },
    { label: 'Today', value: 96 },
  ]);
  const unit = pStr(scene.params.unit, '%');
  const source = pStr(scene.params.source, '');

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <div style={{ position: 'absolute', top: 150, left: 84, right: 84 }}>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.32em', color: accent, marginBottom: 12 }}>BY THE NUMBERS</div>
        <div style={{ fontSize: 58, lineHeight: 1.02, fontWeight: 900, color: text, letterSpacing: '-0.03em', textTransform: 'uppercase' }}>{scene.headline}</div>
      </div>
      {/* chart area */}
      <div style={{ position: 'absolute', left: 84, right: 84, top: 480, bottom: 400 }}>
        {/* gridlines */}
        {[0.25, 0.5, 0.75, 1].map((g, i) => (
          <div key={i} style={{ position: 'absolute', left: 0, right: 0, bottom: `${g * 100}%`, borderTop: '2px dashed rgba(255,255,255,0.12)' }} />
        ))}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-evenly', gap: 26 }}>
          {bars.map((bar, i) => {
            const grow = spring({ frame: frame - 12 - i * 11, fps, config: { damping: 15, stiffness: 110, mass: 1.15 } });
            const fill = Math.max(0.02, (bar.value / 100) * grow);
            const shown = Math.round(bar.value * grow);
            return (
              <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, height: '100%', justifyContent: 'flex-end' }}>
                <div style={{ fontSize: 46, fontWeight: 900, color: text, fontVariantNumeric: 'tabular-nums', textShadow: `0 0 26px ${accent}55` }}>
                  {shown}
                  <span style={{ fontSize: 26, color: accent }}>{unit}</span>
                </div>
                <div style={{ width: '100%', height: `${Math.max(2, (bar.value / 100) * 100)}%`, maxHeight: '78%', display: 'flex', alignItems: 'flex-end', borderRadius: '18px 18px 6px 6px', background: 'rgba(255,255,255,0.055)', overflow: 'hidden' }}>
                  <div style={{ width: '100%', height: `${fill * 100}%`, borderRadius: '18px 18px 6px 6px', background: `linear-gradient(180deg, ${accent} 0%, ${accent2} 100%)`, boxShadow: `0 0 38px ${accent}66` }} />
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: 'rgba(255,255,255,0.78)', textAlign: 'center', lineHeight: 1.15, minHeight: 54 }}>{bar.label}</div>
              </div>
            );
          })}
        </div>
      </div>
      {source ? (
        <div style={{ position: 'absolute', bottom: 262, left: 84, fontSize: 17, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em' }}>{source}</div>
      ) : null}
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   ORBIT-MAP — core concept with orbiting satellite ideas
   ================================================================ */
export const OrbitMapScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { accent, accent2, text } = scene.colors;
  const core = pStr(scene.params.core, scene.keywords[0] ?? 'CORE');
  const nodes = pStrArr(scene.params.nodes, scene.keywords.slice(0, 6)).slice(0, 6);

  const corePop = spring({ frame, fps, config: { damping: 13, stiffness: 150 } });
  const orbitAngle = frame * 0.011;

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="stars" seed={seedFromString(scene.id)} />
      <div style={{ position: 'absolute', top: 148, left: 0, right: 0, textAlign: 'center', fontSize: 26, fontWeight: 800, letterSpacing: '0.34em', color: accent }}>
        THE SYSTEM
      </div>
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <ellipse cx={540} cy={900} rx={380} ry={330} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={2} strokeDasharray="10 14" />
        <ellipse cx={540} cy={900} rx={250} ry={214} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={1.5} strokeDasharray="6 10" />
        {nodes.map((_, i) => {
          const a = orbitAngle + (i * Math.PI * 2) / nodes.length;
          const x = 540 + Math.cos(a) * 380;
          const y = 900 + Math.sin(a) * 330;
          const revealed = frame > 20 + i * 9;
          return revealed ? (
            <line key={i} x1={540} y1={900} x2={x} y2={y} stroke={accent} strokeOpacity={0.3} strokeWidth={2} strokeDasharray="4 10" />
          ) : null;
        })}
      </svg>
      {/* core */}
      <div
        style={{
          position: 'absolute',
          left: 540,
          top: 900,
          transform: `translate(-50%, -50%) scale(${0.3 + corePop * 0.7})`,
          width: 330,
          height: 330,
          borderRadius: '50%',
          background: `radial-gradient(circle at 38% 34%, ${accent}, ${accent2} 78%)`,
          boxShadow: `0 0 90px ${accent}88, inset 0 0 60px rgba(0,0,0,0.35)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: 26,
        }}
      >
        <div style={{ fontSize: core.length > 10 ? 44 : 58, fontWeight: 950, color: '#0b0b12', letterSpacing: '-0.03em', lineHeight: 0.98, textTransform: 'uppercase' }}>
          {core}
        </div>
      </div>
      {/* nodes */}
      {nodes.map((node, i) => {
        const a = orbitAngle + (i * Math.PI * 2) / nodes.length;
        const x = 540 + Math.cos(a) * 380;
        const y = 900 + Math.sin(a) * 330;
        const reveal = spring({ frame: frame - 20 - i * 9, fps, config: { damping: 12, stiffness: 180 } });
        const active = frame > (durationInFrames * (i + 1)) / (nodes.length + 1);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              transform: `translate(-50%, -50%) scale(${0.4 + reveal * 0.6})`,
              opacity: reveal,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              width: 210,
            }}
          >
            <div
              style={{
                width: 84,
                height: 84,
                borderRadius: 26,
                background: active ? accent : 'rgba(16,17,30,0.88)',
                border: `2.5px solid ${active ? accent : 'rgba(255,255,255,0.18)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 40,
                fontWeight: 900,
                color: active ? '#0b0b12' : accent,
                boxShadow: active ? `0 0 40px ${accent}77` : '0 10px 34px rgba(0,0,0,0.45)',
              }}
            >
              {String(i + 1).padStart(2, '0')}
            </div>
            <div style={{ fontSize: 21, fontWeight: 750, color: text, textAlign: 'center', lineHeight: 1.12, textShadow: '0 3px 14px rgba(0,0,0,0.75)' }}>
              {node}
            </div>
          </div>
        );
      })}
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   FLOW-DIAGRAM — vertical pipeline with drawing rail
   ================================================================ */
export const FlowDiagramScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { accent, accent2, text } = scene.colors;
  const steps = pStrArr(scene.params.steps, ['Question', 'Evidence', 'Mechanism', 'Takeaway']).slice(0, 5);
  const railHeight = interpolate(frame, [8, 8 + steps.length * 16], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <div style={{ position: 'absolute', top: 146, left: 84, right: 84 }}>
        <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: '0.34em', color: accent, marginBottom: 12 }}>THE CHAIN</div>
        <div style={{ fontSize: 56, lineHeight: 1.02, fontWeight: 900, color: text, letterSpacing: '-0.03em', textTransform: 'uppercase' }}>{scene.headline}</div>
      </div>
      {/* rail */}
      <div style={{ position: 'absolute', left: 143, top: 470, bottom: 420, width: 6, borderRadius: 999, background: 'rgba(255,255,255,0.1)' }}>
        <div style={{ position: 'absolute', top: 0, width: '100%', height: `${railHeight * 100}%`, background: `linear-gradient(180deg, ${accent}, ${accent2})`, borderRadius: 999, boxShadow: `0 0 18px ${accent}88` }} />
      </div>
      <div style={{ position: 'absolute', left: 96, right: 84, top: 480, bottom: 400, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' }}>
        {steps.map((step, i) => {
          const pop = spring({ frame: frame - 14 - i * 13, fps, config: { damping: 13, stiffness: 180 } });
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 34, opacity: pop, transform: `translateX(${(1 - pop) * -70}px)` }}>
              <div
                style={{
                  width: 96,
                  height: 96,
                  flex: '0 0 auto',
                  borderRadius: '30% 30% 30% 4px',
                  transform: 'rotate(-6deg)',
                  background: `linear-gradient(140deg, ${accent}, ${accent2})`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 44,
                  fontWeight: 950,
                  color: '#0b0b12',
                  boxShadow: `0 14px 44px ${accent}55`,
                }}
              >
                {i + 1}
              </div>
              <div style={{ fontSize: 36, fontWeight: 800, color: text, lineHeight: 1.14, letterSpacing: '-0.015em', textShadow: '0 4px 20px rgba(0,0,0,0.6)' }}>{step}</div>
            </div>
          );
        })}
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   COMPARISON — myth vs reality duel cards
   ================================================================ */
export const ComparisonScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { accent, accent2, text } = scene.colors;
  const leftTitle = pStr(scene.params.leftTitle, 'The myth');
  const rightTitle = pStr(scene.params.rightTitle, 'The reality');
  const leftItems = pStrArr(scene.params.leftItems, ['Sounds obvious', 'Feels right']).slice(0, 4);
  const rightItems = pStrArr(scene.params.rightItems, ['The evidence disagrees', 'It flips under scrutiny']).slice(0, 4);
  const vs = pStr(scene.params.vs, 'VS');

  const leftIn = spring({ frame, fps, config: { damping: 15, stiffness: 120 } });
  const rightIn = spring({ frame: frame - 10, fps, config: { damping: 15, stiffness: 120 } });
  const vsPop = spring({ frame: frame - 18, fps, config: { damping: 9, stiffness: 200, mass: 0.8 } });

  const Card: React.FC<{
    side: 'left' | 'right';
    title: string;
    items: string[];
    inAnim: number;
    tone: 'rose' | 'mint';
  }> = ({ side, title, items, inAnim, tone }) => {
    const toneColor = tone === 'rose' ? '#fb7185' : '#34d399';
    return (
      <div
        style={{
          position: 'absolute',
          [side]: 58,
          top: 480,
          bottom: 430,
          width: 436,
          borderRadius: 30,
          background: 'rgba(11,12,24,0.78)',
          border: `2px solid ${toneColor}44`,
          backdropFilter: 'blur(4px)',
          padding: '34px 30px',
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
          transform: `translateX(${(1 - inAnim) * (side === 'left' ? -520 : 520)}px)`,
          opacity: inAnim,
          boxShadow: '0 30px 70px rgba(0,0,0,0.5)',
        }}
      >
        <div
          style={{
            alignSelf: side === 'left' ? 'flex-start' : 'flex-end',
            fontSize: 24,
            fontWeight: 900,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: '#0b0b12',
            background: toneColor,
            padding: '10px 18px',
            borderRadius: 12,
            boxShadow: `0 0 30px ${toneColor}66`,
          }}
        >
          {title}
        </div>
        {items.map((item, i) => {
          const itemPop = spring({ frame: frame - 26 - i * 8 - (side === 'right' ? 6 : 0), fps, config: { damping: 14, stiffness: 190 } });
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 14, opacity: itemPop, transform: `translateY(${(1 - itemPop) * 26}px)` }}>
              <svg width={30} height={30} viewBox="0 0 30 30" style={{ flex: '0 0 auto', marginTop: 4 }}>
                {tone === 'rose' ? (
                  <path d="M7 7 L23 23 M23 7 L7 23" stroke={toneColor} strokeWidth={4.4} strokeLinecap="round" strokeDasharray={34} strokeDashoffset={34 * (1 - itemPop)} />
                ) : (
                  <path d="M5 16 L12.5 23 L25 7" stroke={toneColor} strokeWidth={4.4} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={44} strokeDashoffset={44 * (1 - itemPop)} />
                )}
              </svg>
              <div style={{ fontSize: 27, fontWeight: 700, color: text, lineHeight: 1.22 }}>{item}</div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <div style={{ position: 'absolute', top: 170, left: 60, right: 60, textAlign: 'center', fontSize: 26, fontWeight: 800, letterSpacing: '0.36em', color: 'rgba(255,255,255,0.55)' }}>
        {scene.headline}
      </div>
      <Card side="left" title={leftTitle} items={leftItems} inAnim={leftIn} tone="rose" />
      <Card side="right" title={rightTitle} items={rightItems} inAnim={rightIn} tone="mint" />
      {/* VS medallion */}
      <div
        style={{
          position: 'absolute',
          left: 540,
          top: 940,
          transform: `translate(-50%, -50%) scale(${0.2 + vsPop}) rotate(${(1 - vsPop) * -18}deg)`,
          width: 148,
          height: 148,
          borderRadius: '50%',
          background: `radial-gradient(circle at 40% 35%, #ffffff, ${accent} 70%)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 58,
          fontWeight: 950,
          color: '#0b0b12',
          fontStyle: 'italic',
          border: '6px solid #0b0b12',
          boxShadow: `0 0 70px ${accent}99, 0 12px 40px rgba(0,0,0,0.6)`,
          zIndex: 2,
        }}
      >
        {vs}
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   LIST-REVEAL — staggered numbered punch-list
   ================================================================ */
export const ListRevealScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { accent, accent2, text } = scene.colors;
  const items = pStrArr(scene.params.items, scene.keywords.slice(0, 5)).slice(0, 6);

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="aurora" seed={seedFromString(scene.id)} />
      <div style={{ position: 'absolute', top: 150, left: 88, right: 88 }}>
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '0.34em', color: accent, marginBottom: 14 }}>WHAT MATTERS</div>
        <div style={{ fontSize: 58, fontWeight: 900, lineHeight: 1.02, color: text, letterSpacing: '-0.03em', textTransform: 'uppercase' }}>{scene.headline}</div>
      </div>
      <div style={{ position: 'absolute', left: 88, right: 88, top: 520, bottom: 400, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' }}>
        {items.map((item, i) => {
          const slide = spring({ frame: frame - 10 - i * 10, fps, config: { damping: 14, stiffness: 170 } });
          const underline = interpolate(frame, [18 + i * 10, 40 + i * 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <div key={i} style={{ opacity: slide, transform: `translateX(${(1 - slide) * -120}px)` }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 26 }}>
                <span style={{ fontSize: 30, fontWeight: 900, color: accent, fontVariantNumeric: 'tabular-nums' }}>{String(i + 1).padStart(2, '0')}</span>
                <span style={{ fontSize: 37, fontWeight: 800, color: text, lineHeight: 1.14, letterSpacing: '-0.015em' }}>{item}</span>
              </div>
              <div style={{ marginLeft: 64, marginTop: 8, height: 4, width: `${underline * 72}%`, background: `linear-gradient(90deg, ${accent}, transparent)`, borderRadius: 999 }} />
            </div>
          );
        })}
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

/* ================================================================
   QUOTE-CARD — editorial quote with draw-in frame
   ================================================================ */
export const QuoteCardScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { accent, accent2, text } = scene.colors;
  const quote = pStr(scene.params.quote, 'What I cannot create, I do not understand.');
  const source = pStr(scene.params.source, 'Richard Feynman');
  const draw = interpolate(frame, [4, 60], [0, 1], { extrapolateRight: 'clamp' });
  const PERIMETER = 2 * (908 + 780); // approx of frame rect path length

  return (
    <SceneRoot scene={scene}>
      <Background accent={accent} accent2={accent2} variant="stars" seed={seedFromString(scene.id)} />
      <svg width="100%" height="100%" viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <rect
          x={86}
          y={430}
          width={908}
          height={780}
          rx={36}
          fill="rgba(10,10,22,0.45)"
          stroke={accent}
          strokeWidth={3.5}
          strokeDasharray={PERIMETER}
          strokeDashoffset={PERIMETER * (1 - draw)}
          strokeOpacity={0.85}
        />
      </svg>
      <div style={{ ...safeCenter, paddingBottom: 240, paddingLeft: 120, paddingRight: 120 }}>
        <div style={{ fontSize: 190, lineHeight: 0.6, fontWeight: 900, color: accent, opacity: 0.9, alignSelf: 'flex-start', marginBottom: 30, textShadow: `0 0 60px ${accent}66` }}>“</div>
        <div style={{ fontSize: quote.length > 120 ? 46 : 56, fontWeight: 800, lineHeight: 1.18, color: text, letterSpacing: '-0.02em', textAlign: 'left' }}>
          {quote}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 44, alignSelf: 'flex-start' }}>
          <div style={{ width: 74, height: 5, background: accent, borderRadius: 999, boxShadow: `0 0 18px ${accent}` }} />
          <div style={{ fontSize: 27, fontWeight: 800, color: accent, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{source}</div>
        </div>
      </div>
      <Grain opacity={0.05} />
    </SceneRoot>
  );
};

export const SCENES_A: Record<string, React.FC<{ scene: SceneSpec }>> = {
  'kinetic-title': KineticTitleScene,
  'particle-burst': ParticleBurstScene,
  'stat-bars': StatBarsScene,
  'orbit-map': OrbitMapScene,
  'flow-diagram': FlowDiagramScene,
  comparison: ComparisonScene,
  'list-reveal': ListRevealScene,
  'quote-card': QuoteCardScene,
};
