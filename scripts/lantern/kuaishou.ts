import { createGame } from '../../lib/lantern/game';
import { mountLantern, rewardedVideo, type MiniApi } from '../../lib/lantern/platform';

declare const __AD_UNIT__: string;
declare const ks: MiniApi;

if (typeof ks === 'undefined') throw Error('请在快手小游戏环境中运行');
mountLantern(ks, createGame, {
  video: __AD_UNIT__ ? rewardedVideo(ks, __AD_UNIT__, 'kuaishou') : undefined,
});
