import React from 'react';
import { Composition } from 'remotion';
import { ShortVideo, type ShortVideoProps } from './ShortVideo';
import { ScenePreview, type ScenePreviewProps } from './ScenePreview';
import { EMPTY_SCENE } from './emptyProject';
import { FPS, VIDEO_WIDTH, VIDEO_HEIGHT, TRANSITION_FRAMES } from '../lib/constants';
import type { Project } from '../types';

const emptyProject: Project = {
  id: 'empty',
  title: 'REM//SHORT',
  createdAt: 0,
  updatedAt: 0,
  status: 'ready',
  fps: FPS,
  width: VIDEO_WIDTH,
  height: VIDEO_HEIGHT,
  lengthSec: 5,
  mood: 'cinematic',
  captionStyle: 'karaoke',
  creative: null,
  scenes: [EMPTY_SCENE],
  audio: { musicFile: null, voiceFiles: [null], sfxFiles: {}, voiceDurations: [null] },
  render: { status: 'idle', progress: 0, file: null, error: null },
  events: [],
  warnings: [],
  error: null,
  revision: 0,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ShortVideo"
        component={ShortVideo}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        fps={FPS}
        defaultProps={{ project: emptyProject, assetBaseUrl: '' } satisfies ShortVideoProps}
        calculateMetadata={({ props }) => {
          const scenes = props.project?.scenes ?? [EMPTY_SCENE];
          const sum = scenes.reduce((acc, s) => acc + Math.max(1, s.durationInFrames), 0);
          const frames = Math.max(FPS, sum - Math.max(0, scenes.length - 1) * TRANSITION_FRAMES);
          return { durationInFrames: frames, fps: FPS, width: VIDEO_WIDTH, height: VIDEO_HEIGHT };
        }}
      />
      <Composition
        id="ScenePreview"
        component={ScenePreview}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        fps={FPS}
        defaultProps={{ scene: EMPTY_SCENE, captionStyle: 'karaoke' } satisfies ScenePreviewProps}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.max(FPS, props.scene?.durationInFrames ?? 150),
          fps: FPS,
          width: VIDEO_WIDTH,
          height: VIDEO_HEIGHT,
        })}
      />
    </>
  );
};
