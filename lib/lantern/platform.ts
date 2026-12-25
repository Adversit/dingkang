import { LANTERN_SAVE_KEY, type LanternGame, type LanternHost, type Sound } from './host';

type Viewport = {
  windowWidth: number;
  windowHeight: number;
  pixelRatio: number;
  safeArea?: { top: number; bottom: number };
};
type Launch = { launch_from?: string; location?: string; query?: {beacon?:unknown} };
type Touch = { touches: { clientX: number; clientY: number }[] };
type Close = { isEnded?: boolean; count?: number };
type Video = {
  onClose(callback: (result?: Close) => void): void;
  offClose(callback: (result?: Close) => void): void;
  onError(callback: () => void): void;
  offError(callback: () => void): void;
  show(): Promise<void>;
};
type Track = {
  src: string;
  loop: boolean;
  playbackRate?: number;
  onError?(listener: () => void): void;
  onPlay?(listener: () => void): void;
  play(): void;
  pause(): void;
  stop(): void;
  destroy(): void;
};
type ToneContext = Pick<AudioContext, 'decodeAudioData' | 'createBufferSource' | 'destination'>;
export type MiniApi = {
  createCanvas(): HTMLCanvasElement;
  getSystemInfoSync(): Viewport;
  getMenuButtonBoundingClientRect?(): { bottom: number };
  createInnerAudioContext(): Track;
  getAudioContext?(): ToneContext;
  getFileSystemManager?(): { readFileSync(path: string): ArrayBuffer };
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, value: string): void;
  onTouchStart(fn: (event: Touch) => void): void;
  offTouchStart(fn: (event: Touch) => void): void;
  onShow(fn: (info: Launch) => void): void;
  offShow(fn: (info: Launch) => void): void;
  onHide(fn: () => void): void;
  offHide(fn: () => void): void;
  onWindowResize?(fn: () => void): void;
  offWindowResize?(fn: () => void): void;
  getLaunchOptionsSync?(): Launch;
  shareAppMessage?(options: { query:string; success():void; fail():void }): void;
  createRewardedVideoAd?(options: { adUnitId: string }): Video;
};

// Both SDKs return a singleton. Each play owns only its own two listeners.
export function rewardedVideo(api: MiniApi, adUnitId: string, platform: 'douyin' | 'kuaishou') {
  const create = api.createRewardedVideoAd;
  if (!adUnitId || !create) return;
  let pending: (() => void) | undefined;
  return {
    cancel() { pending?.(); },
    play() {
      if (pending) return Promise.resolve(false);
      return new Promise<boolean>((resolve, reject) => {
        let ad: Video | undefined;
        function finish(earned: boolean | Error) {
          if (pending !== cancel) return;
          pending = undefined;
          ad?.offClose(close);
          ad?.offError(fail);
          if (earned instanceof Error) reject(earned);
          else resolve(earned);
        }
        function fail() { finish(Error('广告暂不可用')); }
        function cancel() { finish(false); }
        function close(result?: Close) {
          const watched = platform === 'kuaishou' && result?.count !== undefined
            ? Number.isInteger(result.count) && result.count > 0
            : result?.isEnded === true;
          finish(watched);
        }
        pending = cancel;
        try {
          ad = create.call(api, { adUnitId });
          ad.onClose(close);
          ad.onError(fail);
          // show() resolving only confirms display. Only close can grant a reward.
          ad.show().catch(fail);
        } catch {
          fail();
        }
      });
    },
  };
}

type Options = {
  video?: ReturnType<typeof rewardedVideo>;
  drawIcon?: (ctx: CanvasRenderingContext2D, x: number, y: number, height: number) => void;
  checkSidebar?: (available: (go: () => Promise<boolean>) => void) => void;
};

export function mountLantern(api: MiniApi, createGame: (host: LanternHost) => LanternGame, options: Options = {}) {
  const canvas = api.createCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('设备无法创建游戏画布');
  const tracks = new Map<Sound, Track>();
  const failed = new Set<Sound>();
  const voices = new Map<Sound, AudioBufferSourceNode>();
  let tones: {ctx: ToneContext; turn: AudioBuffer; light: AudioBuffer} | undefined;
  let requestedTones = false;
  let top = 0, shown = true, disposed = false, watching = false, deferredShow = false;

  // Douyin InnerAudioContext has no variable speed. Decode just the two bundled notes on opt-in.
  async function prepareTones() {
    if (!api.getAudioContext || !api.getFileSystemManager) return;
    try {
      const ctx = api.getAudioContext(), files = api.getFileSystemManager();
      const [turn, light] = await Promise.all([
        ctx.decodeAudioData(files.readFileSync('audio/turn.mp3')),
        ctx.decodeAudioData(files.readFileSync('audio/light.mp3')),
      ]);
      if (!disposed) {
        tones = {ctx, turn, light};
        host.simpleNotes = false;
      }
    } catch {
      if (!disposed) host.simpleNotes = true;
    }
  }
  function playTone(name: 'turn' | 'light', pitch: number) {
    if (!tones) return false;
    try {
      const voice = tones.ctx.createBufferSource();
      if (!voice.playbackRate) {
        tones = undefined;
        host.simpleNotes = true;
        return false;
      }
      voice.buffer = tones[name];
      voice.playbackRate.value = pitch;
      voice.connect(tones.ctx.destination);
      voice.onended = () => {
        if (voices.get(name) === voice) voices.delete(name);
        voice.disconnect?.();
      };
      voices.get(name)?.stop();
      voice.start();
      voices.set(name, voice);
      return true;
    } catch {
      tones = undefined;
      host.simpleNotes = true;
      return false;
    }
  }
  function unavailable(name: Sound, track?: Track) {
    if (disposed || (track && tracks.get(name) !== track)) return;
    failed.add(name);
    host.audioWarning = '音频不可用，仍可继续解谜';
    if (track) {
      tracks.delete(name);
      track.destroy();
    }
  }
  function playing(name: Sound) {
    failed.delete(name);
    if (!failed.size) host.audioWarning = '';
  }
  const host: LanternHost = {
    ctx, width: 0, height: 0,
    beacon: api.getLaunchOptionsSync?.()?.query?.beacon,
    requestFrame: fn => requestAnimationFrame(fn),
    cancelFrame: id => cancelAnimationFrame(id),
    read() {
      const value = api.getStorageSync(LANTERN_SAVE_KEY);
      if (value === '' || value == null) return null;
      if (typeof value !== 'string') throw Error('本机存档格式有误');
      return value;
    },
    write(value) {
      api.setStorageSync(LANTERN_SAVE_KEY, value);
    },
    sound(name, pitch = 1) {
      if (!shown || disposed || watching) return;
      if (!requestedTones) { requestedTones = true; void prepareTones(); }
      if ((name === 'turn' || name === 'light') && playTone(name, pitch)) {
        playing(name);
        return;
      }
      let track = tracks.get(name);
      try {
        if (!track) {
          track = api.createInnerAudioContext();
          tracks.set(name, track);
          track.onError?.(() => unavailable(name, track));
          track.onPlay?.(() => {
            if (!disposed && tracks.get(name) === track) playing(name);
          });
          track.loop = name === 'harbor';
          track.src = 'audio/' + name + '.mp3';
        } else if (!track.loop) track.stop();
        if (name === 'turn' || name === 'light') {
          host.simpleNotes = !('playbackRate' in track);
          if (!host.simpleNotes) track.playbackRate = pitch;
        }
        track.play();
        if (!track.onPlay && tracks.get(name) === track) playing(name);
      } catch { unavailable(name, track); }
    },
    silence() {
      for (const voice of voices.values()) voice.stop();
      voices.clear();
      for (const [name, track] of tracks) {
        try {
          if (track.loop) track.pause();
          else track.stop();
        } catch { unavailable(name, track); }
      }
    },
  };
  if (api.shareAppMessage) {
    host.shareChallenge = code => new Promise(resolve => api.shareAppMessage!({
      query: 'beacon=' + code,
      success: () => resolve('已调用平台分享'),
      fail: () => resolve('已取消或分享不可用，可以重试'),
    }));
  }
  const { video, drawIcon } = options;
  if (video) {
    if (drawIcon) host.drawAdIcon = (x, y, height) => drawIcon(ctx, x, y, height);
    host.reward = async () => {
      if (watching || !shown || disposed) return false;
      watching = true;
      host.silence();
      try {
        return (await video.play()) && !disposed;
      } finally {
        watching = false;
        // Native video can trigger iOS hide/show before the close callback.
        if (shown && deferredShow && !disposed) game.visible(true);
        deferredShow = false;
      }
    };
  }
  function sizeCanvas() {
    const { windowWidth, windowHeight, pixelRatio, safeArea } = api.getSystemInfoSync();
    const scale = Math.min(3, pixelRatio);
    canvas.width = Math.round(windowWidth * scale);
    canvas.height = Math.round(windowHeight * scale);
    const { ctx } = host;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#102b46';
    ctx.fillRect(0, 0, windowWidth, windowHeight);
    top = Math.ceil(Math.max(safeArea?.top ?? 0, api.getMenuButtonBoundingClientRect?.().bottom ?? 0));
    ctx.translate(0, top);
    host.width = windowWidth;
    host.height = Math.min(windowHeight, safeArea?.bottom ?? windowHeight) - top;
  }
  function resize() {
    sizeCanvas();
    game.resize(host.width, host.height);
  }
  function touch({ touches }: Touch) {
    if (!shown || watching || touches.length !== 1) return;
    const { clientX, clientY } = touches[0];
    if (clientY >= top && clientY < top + host.height) game.tap(clientX, clientY - top);
  }
  function hide() {
    shown = false;
    game.visible(false);
  }
  function show(info: Launch) {
    shown = true;
    host.fromSidebar = info?.launch_from === 'homepage' && info.location === 'sidebar_card';
    if (watching) deferredShow = true;
    else {
      game.visible(true);
      if (info?.query?.beacon !== undefined) game.invite(info.query.beacon);
    }
  }

  sizeCanvas();
  const game = createGame(host);
  // Register at game.js startup, before any asynchronous capability checks.
  api.onShow(show);
  api.onHide(hide);
  options.checkSidebar?.(go => { if (!disposed) host.sidebar = go; });
  api.onTouchStart(touch);
  api.onWindowResize?.(resize);
  return () => {
    disposed = true;
    api.offTouchStart(touch);
    api.offHide(hide);
    api.offShow(show);
    api.offWindowResize?.(resize);
    video?.cancel();
    game.dispose();
    tones = undefined;
    for (const track of tracks.values()) track.destroy();
    tracks.clear();
  };
}
