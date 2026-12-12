const systemMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

export function feedbackMotionAllowed() {
  const doc = globalThis.document;
  return !systemMotion?.matches && !doc?.hidden && doc?.documentElement.dataset.hubMotion !== 'off';
}

export function animateFeedback(element, keyframes, options) {
  if (!element || !feedbackMotionAllowed()) return;
  const animation = element.animate(keyframes, options);
  const stopIfReduced = () => { if (!feedbackMotionAllowed()) animation.cancel(); };
  const observer = new MutationObserver(stopIfReduced);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-hub-motion'] });
  systemMotion?.addEventListener('change', stopIfReduced);
  document.addEventListener('visibilitychange', stopIfReduced);
  const release = () => {
    observer.disconnect();
    systemMotion?.removeEventListener('change', stopIfReduced);
    document.removeEventListener('visibilitychange', stopIfReduced);
  };
  animation.finished.then(release, release);
}
