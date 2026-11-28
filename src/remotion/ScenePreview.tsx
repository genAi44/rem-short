import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SceneRenderer } from './scenes';
import { CaptionTrack } from './CaptionTrack';
import type { SceneSpec } from '../types';
import type { CaptionStyle } from '../types';

export interface ScenePreviewProps {
  scene: SceneSpec;
  captionStyle?: CaptionStyle;
  [key: string]: unknown;
}

/** Single-scene composition used by the timeline thumbnail players. */
export const ScenePreview: React.FC<ScenePreviewProps> = ({ scene, captionStyle = 'karaoke' }) => {
  return (
    <AbsoluteFill style={{ background: '#050509' }}>
      <SceneRenderer scene={scene} />
      <CaptionTrack
        narration={scene.narration}
        accent={scene.colors.accent}
        textColor={scene.colors.text}
        style={captionStyle}
      />
    </AbsoluteFill>
  );
};
