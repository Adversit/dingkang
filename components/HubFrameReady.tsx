'use client';

import {useEffect} from 'react';

/** Let the parent style same-origin embedded workbenches after React has hydrated their HTML. */
export default function HubFrameReady() {
  useEffect(() => {
    if (window.parent === window) return;
    document.documentElement.dataset.hubPresentationReady = 'true';
    window.parent.postMessage({type:'hub:presentation-ready'}, location.origin);
  }, []);
  return null;
}
