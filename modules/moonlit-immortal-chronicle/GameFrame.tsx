'use client';
import {useEffect, useRef} from 'react';

export default function MoonlitGameFrame() {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const host = document.documentElement;
    const game = frame.current;
    if (!game) return;
    const sync = () => {
      const inner = game.contentDocument?.documentElement;
      if (!inner) return;
      if (host.dataset.hubMotion) inner.dataset.hubMotion = host.dataset.hubMotion;
      else delete inner.dataset.hubMotion;
    };
    const observer = new MutationObserver(sync);
    observer.observe(host, {attributes: true, attributeFilter: ['data-hub-motion']});
    game.addEventListener('load', sync);
    sync();
    return () => { observer.disconnect(); game.removeEventListener('load', sync); };
  }, []);
  return <iframe ref={frame}
    src="/apps/moonlit-immortal-chronicle/index.html"
    title="月下问仙录 · 文字修仙模拟器"
    allow="autoplay; fullscreen"
    style={{ display: "block", width: "100%", height: "calc(100dvh - 64px)", minHeight: "760px", border: 0, background: "#081117" }}
  />;
}
