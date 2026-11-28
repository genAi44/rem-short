import React, { Fragment } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  useVideoConfig,
} from 'remotion';
import {
  TransitionSeries,
  linearTiming,
} from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import { flip } from '@remotion/transitions/flip';
import type { TransitionPresentation } from '@remotion/transitions';
import { SceneRenderer } from './scenes';
import { CaptionTrack } from './CaptionTrack';
import { TRANSITION_FRAMES, VO_OFFSET_FRAMES } from '../lib/constants';
import type { CaptionStyle } from '../types';
import type { Project, SceneSpec } from '../types';
import type { TransitionKind } from '../lib/constants';

export interface ShortVideoProps {
  project: Project;
  assetBaseUrl: string;
  [key: string]: unknown;
}

const presentationFor = (kind: TransitionKind): TransitionPresentation<Record<string, unknown>> => {
  switch (kind) {
    case 'slide':
      return slide({ direction: 'from-right' }) as TransitionPresentation<Record<string, unknown>>;
    case 'wipe':
      return wipe({ direction: 'from-left' }) as TransitionPresentation<Record<string, unknown>>;
    case 'flip':
      return flip({}) as unknown as TransitionPresentation<Record<string, unknown>>;
    case 'fade':
    default:
      return fade() as TransitionPresentation<Record<string, unknown>>;
  }
};

/** Tiny code-drawn channel bug, top-left, above every scene. */
const LogoBug: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      top: 74,
      left: 84,
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      opacity: 0.62,
      pointerEvents: 'none',
      zIndex: 50,
    }}
  >
    <svg width="30" height="30" viewBox="0 0 30 30">
      <polygon points="15,1.5 28,9 28,21 15,28.5 2,21 2,9" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinejoin="round" />
      <polygon points="12.5,10 20.5,15 12.5,20" fill="#ffffff" />
    </svg>
    <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: '0.34em', color: '#ffffff' }}>REM//SHORT</span>
  </div>
);

const SceneContent: React.FC<{
  scene: SceneSpec;
  sceneIndex: number;
  audio: Project['audio'];
  captionStyle: CaptionStyle;
  assetBaseUrl: string;
}> = ({ scene, sceneIndex, audio, captionStyle, assetBaseUrl }) => {
  const voFile = audio?.voiceFiles?.[sceneIndex] ?? null;
  const sfxFile = scene.sfx !== 'none' ? audio?.sfxFiles?.[scene.sfx] : undefined;
  return (
    <AbsoluteFill>
      <SceneRenderer scene={scene} />
      {sfxFile ? <Audio src={`${assetBaseUrl}/${sfxFile}`} volume={0.85} /> : null}
      {voFile ? (
        <Sequence from={VO_OFFSET_FRAMES}>
          <Audio src={`${assetBaseUrl}/${voFile}`} volume={1} />
        </Sequence>
      ) : null}
      <CaptionTrack
        narration={scene.narration}
        accent={scene.colors.accent}
        textColor={scene.colors.text}
        style={captionStyle}
      />
    </AbsoluteFill>
  );
};

export const ShortVideo: React.FC<ShortVideoProps> = ({ project, assetBaseUrl }) => {
  const { durationInFrames } = useVideoConfig();
  const scenes = project.scenes ?? [];
  const captionStyle: CaptionStyle = project.captionStyle ?? 'karaoke';
  const musicSrc = project.audio?.musicFile ? `${assetBaseUrl}/${project.audio.musicFile}` : null;

  return (
    <AbsoluteFill style={{ background: '#050509' }}>
      {musicSrc ? (
        <Audio
          src={musicSrc}
          volume={(frame) =>
            interpolate(
              frame,
              [0, 22, Math.max(23, durationInFrames - 70), durationInFrames],
              [0, 0.34, 0.34, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
            )
          }
        />
      ) : null}
      <TransitionSeries>
        {scenes.map((scene, i) => (
          <Fragment key={scene.id ?? i}>
            {i > 0 && (
              <TransitionSeries.Transition
                presentation={presentationFor(scene.transition)}
                timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
              />
            )}
            <TransitionSeries.Sequence durationInFrames={Math.max(1, scene.durationInFrames)}>
              <SceneContent
                scene={scene}
                sceneIndex={i}
                audio={project.audio}
                captionStyle={captionStyle}
                assetBaseUrl={assetBaseUrl}
              />
            </TransitionSeries.Sequence>
          </Fragment>
        ))}
      </TransitionSeries>
      <LogoBug />
    </AbsoluteFill>
  );
};
