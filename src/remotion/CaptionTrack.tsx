import React, { useMemo } from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, spring } from 'remotion';

export type CaptionStyle = 'karaoke' | 'pop' | 'minimal';

interface WordTiming {
  word: string;
  start: number; // in frames (scene-local)
  end: number;
}

/**
 * Word-level captions with karaoke highlighting.
 * Timing is distributed proportionally to character weight — the standard
 * approach when only total narration duration is known. Scene duration is
 * already locked to the measured voiceover, so the sweep stays in sync.
 */
export const CaptionTrack: React.FC<{
  narration: string;
  accent: string;
  textColor: string;
  style?: CaptionStyle;
  highlightFrames?: number;
}> = ({ narration, accent, textColor, style = 'karaoke' }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();

  const words = useMemo<WordTiming[]>(() => {
    const raw = narration.trim().split(/\s+/).filter(Boolean);
    const totalChars = raw.reduce((acc, w) => acc + w.length + 1, 0);
    let cursor = 0;
    return raw.map((word) => {
      const weight = (word.length + 1) / totalChars;
      const span = weight * durationInFrames;
      const timing = { word, start: cursor, end: cursor + span };
      cursor += span;
      return timing;
    });
  }, [narration, durationInFrames]);

  const groups = useMemo(() => {
    const out: WordTiming[][] = [];
    const CHUNK = style === 'minimal' ? 6 : 4;
    for (let i = 0; i < words.length; i += CHUNK) out.push(words.slice(i, i + CHUNK));
    return out;
  }, [words, style]);

  const currentIndex = words.findIndex((w) => frame >= w.start && frame < w.end);
  const activeIndex = currentIndex === -1 ? (frame >= durationInFrames ? words.length - 1 : 0) : currentIndex;
  const activeGroup = groups.find((g) => g.includes(words[activeIndex])) ?? groups[groups.length - 1];

  if (style === 'minimal') {
    return (
      <div
        style={{
          position: 'absolute',
          left: 84,
          right: 84,
          bottom: 218,
          textAlign: 'center',
          fontSize: 44,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          color: textColor,
          opacity: 0.96,
          textShadow: '0 4px 28px rgba(0,0,0,0.8)',
          lineHeight: 1.28,
        }}
      >
        {activeGroup?.map((w, i) => (
          <span key={i} style={{ marginRight: 16, opacity: w === words[activeIndex] ? 1 : 0.82 }}>
            {w.word}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: 70,
        right: 70,
        bottom: 200,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignContent: 'center',
        rowGap: 18,
        columnGap: 22,
        padding: '26px 34px',
        borderRadius: 28,
        background: 'rgba(5, 6, 14, 0.58)',
        backdropFilter: 'blur(6px)',
        border: '1px solid rgba(255,255,255,0.09)',
        boxShadow: '0 24px 70px rgba(0,0,0,0.45)',
      }}
    >
      {activeGroup?.map((w, i) => {
        const gIndex = words.indexOf(w);
        const isCurrent = gIndex === activeIndex;
        const isPast = gIndex < activeIndex;
        const local = frame - w.start;
        const pop = spring({
          frame: Math.max(0, local),
          fps,
          config: { damping: 11, stiffness: 210, mass: 0.7 },
        });
        const scale = isCurrent ? 0.82 + pop * 0.3 : 1;
        if (style === 'pop' && isCurrent) {
          return (
            <span
              key={i}
              style={{
                fontSize: 54,
                fontWeight: 850,
                textTransform: 'uppercase',
                letterSpacing: '-0.015em',
                color: '#0b0b12',
                background: accent,
                borderRadius: 16,
                padding: '2px 16px 6px',
                transform: `scale(${scale})`,
                boxShadow: `0 0 34px ${accent}88`,
                whiteSpace: 'nowrap',
              }}
            >
              {w.word}
            </span>
          );
        }
        return (
          <span
            key={i}
            style={{
              fontSize: 52,
              fontWeight: 850,
              textTransform: 'uppercase',
              letterSpacing: '-0.015em',
              color: isCurrent ? accent : textColor,
              opacity: isPast || isCurrent ? 1 : 0.34,
              transform: `scale(${scale}) translateZ(0)`,
              textShadow: isCurrent ? `0 0 26px ${accent}77` : '0 3px 18px rgba(0,0,0,0.6)',
              whiteSpace: 'nowrap',
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
};
