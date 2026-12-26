import {useCallback, useEffect, useRef, useState} from 'react';

// The quiet room and the one-minute break both use the same local, filtered rain.
export function useRain() {
  const active = useRef<AudioContext | null>(null);
  const [rain, setRain] = useState(false);
  const [soundError, setSoundError] = useState('');

  const stopRain = useCallback(() => {
    const ctx = active.current;
    if (!ctx) return;
    active.current = null;
    setRain(false);
    void ctx.close().catch(() => setSoundError('浏览器未能关闭环境声，请关闭本页。'));
  }, []);

  useEffect(() => {
    const hidden = () => { if (document.hidden) stopRain(); };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      stopRain();
    };
  }, [stopRain]);

  async function toggleRain() {
    setSoundError('');
    if (active.current) return stopRain();
    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioContext();
      active.current = ctx;
      await ctx.resume();
      if (active.current !== ctx) return;

      const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < data.length; i++) {
        previous = (previous + (Math.random() * 2 - 1) * .02) / 1.02;
        data[i] = previous * 3.5;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1600;
      const gain = ctx.createGain();
      gain.gain.value = .23;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      setRain(true);
    } catch {
      if (active.current !== ctx) return;
      stopRain();
      setSoundError('这个浏览器暂时无法播放环境声。');
    }
  }
  return {rain, toggleRain, stopRain, soundError};
}
