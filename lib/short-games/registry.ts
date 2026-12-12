import type {ShortDefinition} from './types';
import starfall from './starfall-creature-isles';
import campus from './jlu-campus';
import market from './xilizhuang-koutou';
import cloudrush from './cloudrush-runner';
import flags from './yourwar-battle-forge';
import letters from './mistbound-letters';
import alchemy from './moonlit-immortal-chronicle';
import drums from './yunque-sanguo';

export const shortGames: Readonly<Record<string, ShortDefinition>> = {
  'starfall-creature-isles': starfall,
  'jlu-campus': campus,
  'xilizhuang-koutou': market,
  'cloudrush-runner': cloudrush,
  'yourwar-battle-forge': flags,
  'mistbound-letters': letters,
  'moonlit-immortal-chronicle': alchemy,
  'yunque-sanguo': drums,
};
