import type { SceneSpec } from '../types';

/** Minimal valid scene so compositions have a well-typed defaultProps. */
export const EMPTY_SCENE: SceneSpec = {
  id: 'empty',
  index: 0,
  kind: 'big-statement',
  intent: 'hook',
  headline: 'REM//SHORT',
  narration: 'One title in. A studio-grade short out.',
  keywords: ['REM', 'SHORT'],
  durationInFrames: 150,
  colors: { bg: ['#0b1026', '#1e1440'], accent: '#22d3ee', accent2: '#a78bfa', text: '#f8fafc' },
  transition: 'fade',
  sfx: 'none',
  params: { lines: ['REM//', 'SHORT'], highlight: 'SHORT' },
  codegen: { model: 'none', rationale: '', visualCode: '' },
};
