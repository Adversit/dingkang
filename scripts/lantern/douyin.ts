import { createGame } from '../../lib/lantern/game';
import { mountLantern, rewardedVideo, type MiniApi } from '../../lib/lantern/platform';
import { drawAdIcon } from './douyin-icon';

declare const __AD_UNIT__: string;
declare const tt: MiniApi & {
  checkScene?(options: { scene: string; success(info: { isExist: boolean }): void }): void;
  navigateToScene?(options: { scene: string; success(): void; fail(): void }): void;
};

if (typeof tt === 'undefined') throw Error('请在抖音小游戏环境中运行');
mountLantern(tt, createGame, {
  video: __AD_UNIT__ ? rewardedVideo(tt, __AD_UNIT__, 'douyin') : undefined,
  drawIcon: __AD_UNIT__ ? drawAdIcon : undefined,
  checkSidebar(available) {
    if (!tt.checkScene || !tt.navigateToScene) return;
    tt.checkScene({
      scene: 'sidebar',
      success({ isExist }) {
        if (isExist) available(() => new Promise(resolve => tt.navigateToScene!({
          scene: 'sidebar',
          success: () => resolve(true),
          fail: () => resolve(false),
        })));
      },
    });
  },
});
