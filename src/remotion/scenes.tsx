import type { FC } from 'react';
import type { SceneSpec } from '../types';
import { SCENES_A } from './scenesA';
import { SCENES_B } from './scenesB';
import { BigStatementScene } from './scenesB';

export const SCENE_COMPONENTS: Record<string, FC<{ scene: SceneSpec }>> = {
  ...SCENES_A,
  ...SCENES_B,
};

export const SceneRenderer: FC<{ scene: SceneSpec }> = ({ scene }) => {
  const Comp = SCENE_COMPONENTS[scene.kind] ?? BigStatementScene;
  return <Comp scene={scene} />;
};
