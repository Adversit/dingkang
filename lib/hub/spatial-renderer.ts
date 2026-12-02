import type * as Three from 'three';
import {createSpatialArt, type SpatialTheme} from './spatial-art';

/** Browser-only scene controller. The host owns layout and never receives pointer input. */
export function installSpatialRenderer(T: typeof Three, host: HTMLElement, theme: SpatialTheme, motion: boolean) {
  const renderer = new T.WebGLRenderer({alpha: true, antialias: true, powerPreference: 'low-power'});
  const canvas = renderer.domElement;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 20);
  camera.position.z = 5;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = window.matchMedia('(pointer: coarse)');
  let enabled = motion, visible = true, lost = false, alive = true;
  let width = 0, height = 0, dpr = 1, compact = false;
  let frame = 0, previous = 0, time = 0;
  let pointerX = 0, pointerY = 0, smoothX = 0, smoothY = 0;
  let pose: ReturnType<typeof createSpatialArt>;
  let resizeObserver: ResizeObserver | undefined;
  let intersection: IntersectionObserver | undefined;
  const surface = host.parentElement?.parentElement ?? host;
  const canDraw = () => alive && !lost && !document.hidden && visible && width > 0 && height > 0;
  const canMove = () => enabled && !reduced.matches && canDraw();

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = previous = 0;
  }
  function draw() {
    if (!canDraw()) return;
    pose(time, smoothX, smoothY, width / height, dpr, compact);
    renderer.render(scene, camera);
    host.dataset.renderer = 'webgl';
  }
  function tick(now: number) {
    frame = 0;
    if (!canMove()) return;
    if (!previous || now - previous >= (compact ? 32 : 16)) {
      time += previous ? Math.min(now - previous, 60) / 1000 : 0;
      previous = now;
      smoothX += (pointerX - smoothX) * .04;
      smoothY += (pointerY - smoothY) * .04;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    stop();
    host.dataset.motion = canMove() ? 'active' : canDraw() ? 'static' : 'paused';
    if (!canMove()) pointerX = pointerY = smoothX = smoothY = 0;
    if (canDraw()) draw();
    if (canMove()) frame = requestAnimationFrame(tick);
  }
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    compact = window.innerWidth < 768 || coarse.matches;
    dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.25 : 1.5);
    if (width && height && !lost) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.left = -width / height;
      camera.right = width / height;
      camera.updateProjectionMatrix();
    }
    sync();
  }
  function pointer(event: PointerEvent) {
    if (!canMove() || coarse.matches || event.pointerType === 'touch') return;
    const bounds = surface.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    pointerX = T.MathUtils.clamp((event.clientX - bounds.left) * 2 / bounds.width - 1, -1, 1);
    pointerY = T.MathUtils.clamp(1 - (event.clientY - bounds.top) * 2 / bounds.height, -1, 1);
  }
  function leave() { pointerX = pointerY = 0; }
  function contextLost(event: Event) {
    event.preventDefault();
    lost = true;
    host.dataset.renderer = 'fallback';
    sync();
  }
  function contextRestored() {
    // Three rebuilds its WebGL state before this listener. Geometries and shaders
    // retain their CPU data and upload again on the first restored render.
    lost = false;
    resize();
  }
  function dispose() {
    if (!alive) return;
    alive = false;
    stop();
    resizeObserver?.disconnect();
    intersection?.disconnect();
    window.removeEventListener('resize', resize);
    surface.removeEventListener('pointermove', pointer);
    surface.removeEventListener('pointerleave', leave);
    reduced.removeEventListener('change', sync);
    coarse.removeEventListener('change', resize);
    document.removeEventListener('visibilitychange', sync);
    canvas.removeEventListener('webglcontextlost', contextLost);
    canvas.removeEventListener('webglcontextrestored', contextRestored);
    const resources = new Set<Three.BufferGeometry | Three.Material>();
    scene.traverse(object => {
      if (object instanceof T.Mesh || object instanceof T.LineSegments || object instanceof T.Points) {
        resources.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) resources.add(material);
      }
    });
    for (const resource of resources) resource.dispose();
    scene.clear();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    host.dataset.renderer = 'fallback';
    host.dataset.motion = 'paused';
  }
  try {
    pose = createSpatialArt(T, theme, scene);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    canvas.addEventListener('webglcontextlost', contextLost);
    canvas.addEventListener('webglcontextrestored', contextRestored);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    coarse.addEventListener('change', resize);
    window.addEventListener('resize', resize, {passive: true});
    surface.addEventListener('pointermove', pointer, {passive: true});
    surface.addEventListener('pointerleave', leave);
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      intersection = new IntersectionObserver(entries => {
        visible = entries.some(entry => entry.isIntersecting);
        sync();
      });
      intersection.observe(host);
    }
    resize();
  } catch (error) {
    dispose();
    throw error;
  }
  return {setMotion(value: boolean) { enabled = value; sync(); }, dispose};
}
