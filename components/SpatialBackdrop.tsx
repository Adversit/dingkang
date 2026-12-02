'use client';

import {useEffect, useRef} from 'react';
import type {SpatialTheme} from '@/lib/hub/spatial-art';
import {installSpatialRenderer} from '@/lib/hub/spatial-renderer';
import styles from './SpatialBackdrop.module.css';

export default function SpatialBackdrop({theme, motion, paused = false}: {theme: SpatialTheme; motion: boolean; paused?: boolean}) {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof installSpatialRenderer> | null>(null);
  const motionRef = useRef(motion && !paused);

  useEffect(() => {
    motionRef.current = motion && !paused;
    controller.current?.setMotion(motionRef.current);
  }, [motion, paused]);
  useEffect(() => {
    let cancelled = false;
    const element = host.current;
    if (!element) return;
    void import('three').then(T => {
      if (!cancelled) controller.current = installSpatialRenderer(T, element, theme, motionRef.current);
    }).catch(() => {
      if (!cancelled) element.dataset.renderer = 'fallback';
    });
    return () => {
      cancelled = true;
      controller.current?.dispose();
      controller.current = null;
    };
  }, [theme]);

  return <div ref={host} className={styles.field} data-theme={theme} data-renderer="fallback" data-motion="paused" aria-hidden="true">
    <div className={styles.fallback}><i/><i/><i/></div>
  </div>;
}
