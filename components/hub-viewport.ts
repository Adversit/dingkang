/** Keep embedded applications inside the area left visible by the on-screen keyboard.
 * Dynamic viewport units do not shrink for overlay keyboards on mobile browsers.
 */
export function installImmersiveViewport(shell: HTMLElement, view: Window = window) {
  const viewport = view.visualViewport;
  const keys = ['--hub-viewport-height', '--hub-viewport-top'] as const;
  const previous = keys.map(key => ({key,value:shell.style.getPropertyValue(key),priority:shell.style.getPropertyPriority(key)}));
  let frame: number | null = null;
  const update = () => {
    frame = null;
    // Pinch zoom should magnify the current layout, not continuously resize it.
    if (viewport && Math.abs(viewport.scale - 1) > .01) return;
    const height = viewport?.height ?? view.innerHeight;
    if (!Number.isFinite(height) || height <= 0) return;
    const top = Math.max(0,viewport?.offsetTop ?? 0);
    const values = [`${Math.round(height)}px`,`${Math.round(Number.isFinite(top) ? top : 0)}px`];
    keys.forEach((key,index) => {
      if (shell.style.getPropertyValue(key) !== values[index]) shell.style.setProperty(key,values[index]);
    });
  };
  const schedule = () => {if (frame === null) frame = view.requestAnimationFrame(update);};
  viewport?.addEventListener('resize',schedule);
  viewport?.addEventListener('scroll',schedule);
  view.addEventListener('resize',schedule);
  update();
  return () => {
    if (frame !== null) view.cancelAnimationFrame(frame);
    viewport?.removeEventListener('resize',schedule);
    viewport?.removeEventListener('scroll',schedule);
    view.removeEventListener('resize',schedule);
    previous.forEach(({key,value,priority}) => value ? shell.style.setProperty(key,value,priority) : shell.style.removeProperty(key));
  };
}

/** Do not steal typing or native shortcuts, or focus a field behind an open dialog. */
export function canOpenHubCommands(event: KeyboardEvent, doc: Document = document) {
  if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey) return false;
  const modifier = event.ctrlKey || event.metaKey;
  if (!(event.key === '/' && !modifier) && !(event.key.toLowerCase() === 'k' && modifier)) return false;
  const target = event.target as HTMLElement | null;
  if (target?.isContentEditable || target?.closest?.('input,textarea,select,[role="textbox"],[role="combobox"]')) return false;
  return !doc.querySelector('dialog[open],[aria-modal="true"]');
}

/** During an iframe navigation Chrome can expose a new Document before its html
 * element exists. Frame load and the embedded React-ready message retry this. */
export function applyFrameAppearance(frame: HTMLIFrameElement | null, appearance: {theme: string; motion: boolean}) {
  if (!frame?.contentWindow) return;
  const doc = frame.contentDocument;
  const root = doc?.documentElement;
  if (!doc || !root || doc.URL === 'about:blank') return;
  if (doc.location.pathname.startsWith('/m/') && !root.dataset.hubPresentationReady) return;
  root.dataset.hubEmbedded = 'true';
  root.dataset.hubMotion = appearance.motion ? 'on' : 'off';
  root.dataset.hubTheme = appearance.theme;
}
