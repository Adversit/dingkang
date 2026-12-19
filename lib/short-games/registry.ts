import type { ShortDefinition } from './types';
import rescue from './starfall-creature-isles';
import postboat from './mistbound-letters';

export const shortGames: Readonly<Record<string, ShortDefinition>> = {
  'mistbound-letters': postboat,
  'starfall-creature-isles': rescue,
};
