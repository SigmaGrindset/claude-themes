import type { SceneId } from '../themes/types';
import { paper } from './paper';
import type { Scene } from './types';

export const scenes: Partial<Record<SceneId, Scene>> = { paper };
