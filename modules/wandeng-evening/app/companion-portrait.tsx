'use client';

import {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {EXPRESSION_LABELS} from '../lib/avatar';

const atlasURL = '/assets/wandeng-evening/characters/wandeng-expressions.webp';
const reduced = '(prefers-reduced-motion: reduce)';

function subscribe(changed: () => void) {
  const query = matchMedia(reduced);
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, {attributes:true, attributeFilter:['data-hub-motion']});
  query.addEventListener('change', changed);
  document.addEventListener('visibilitychange', changed);
  return () => {
    observer.disconnect();
    query.removeEventListener('change', changed);
    document.removeEventListener('visibilitychange', changed);
  };
}

function motionState() {
  if (document.hidden) return 'hidden';
  return document.documentElement.dataset.hubMotion === 'off' || matchMedia(reduced).matches ? 'still' : 'live';
}

export function useSceneMotion() {
  return useSyncExternalStore(subscribe, motionState, () => 'still' as const);
}

export function usePortrait() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const picture = new Image();
    picture.onload = () => {
      if (document.createElement('canvas').getContext('2d')) setImage(picture);
      else setFailed(true);
    };
    picture.onerror = () => setFailed(true);
    picture.src = atlasURL + (attempt ? '?retry=' + attempt : '');
    return () => { picture.onerror = picture.onload = null; };
  }, [attempt]);

  return {image, failed, retry: () => {
    setFailed(false);
    setAttempt(value => value + 1);
  }};
}

type PortraitProps = {
  image: HTMLImageElement | null;
  frame: number;
  moving: boolean;
  speaking?: boolean;
};

export function CompanionPortrait({image, frame, moving, speaking}: PortraitProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!image || !c) return;
    const w = image.naturalWidth / 4;
    const h = image.naturalHeight / 3;
    const paint = (pose: number) => {
      c.clearRect(0, 0, w, h);
      // The lower two rows include a 4px strip from the shoulders above.
      const trim = pose >= 4 ? 4 : 0;
      c.drawImage(image, (pose % 4) * w, Math.floor(pose / 4) * h + trim, w, h-trim, 0, trim, w, h-trim);
    };
    paint(frame);

    if (!moving) return;
    if (speaking) {
      const poses = [10, 11, 0, 11];
      let index = 0;
      const speech = window.setInterval(() => paint(poses[++index % poses.length]), 170);
      return () => window.clearInterval(speech);
    }
    if (frame !== 0) return;
    let timeout = window.setTimeout(blink, 3200);
    function blink() {
      paint(1);
      timeout = window.setTimeout(() => {
        paint(0);
        timeout = window.setTimeout(blink, 3600 + Math.random() * 2600);
      }, 120);
    }
    return () => window.clearTimeout(timeout);
  }, [image, frame, moving, speaking]);

  return <canvas ref={ref} width={image ? image.naturalWidth/4 : 1} height={image ? image.naturalHeight/3 : 1}
    className={'character-canvas' + (image ? ' loaded' : '')} role="img"
    aria-label={'晚灯的原创角色，当前表情：' + EXPRESSION_LABELS[frame]}/>;
}
