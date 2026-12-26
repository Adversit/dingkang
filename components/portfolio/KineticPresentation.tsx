'use client';

import {Aperture, ArrowUpRight, Bike, BookOpenText, FileText, Landmark, MoveHorizontal, Share2, Workflow} from 'lucide-react';
import ProjectJump from './ProjectJump';
import ScoreButtons from './PaperScore';
import {useEffectEvent, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent} from 'react';
import {OrbitSpin} from '../hub-scenes/kinetic-spin';
import type {PresentationProps} from './types';
import styles from './KineticPresentation.module.css';

const symbols = {astra: Aperture, hometown: Landmark, research: BookOpenText, agent: Workflow};
const tau = Math.PI * 2;

export default function KineticPresentation({
  work, works, shared, motion, disabled, preview, activity, onSelect, onOpen, onBrief, onShare,
}: PresentationProps) {
  const count = works.length;
  const selected = works.findIndex(item => item.id === work.id);
  const step = tau / count;
  const shell = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const pose = useRef({angle: -selected * step, speed: 0});
  const dragged = useRef(false);
  const select = useEffectEvent((index: number) => onSelect(works[index].id));

  useLayoutEffect(() => {
    const root = shell.current!;
    const rail = track.current!;
    const keys = rail.querySelectorAll<HTMLButtonElement>('[data-work]');
    const spin = new OrbitSpin();
    spin.angle = pose.current.angle;
    spin.speed = pose.current.speed;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const options = {signal: events.signal};
    let frame = 0, inView = true, start = 0, width = 0;
    let handle: Element = rail;
    const active = () => motion && inView && !document.hidden && !reduce.matches;

    // The center preview is not transformed. Its pointer coordinates and text
    // stay accurate even when the four controls are still in flight.
    function draw() {
      const phase = spin.angle;
      rail.style.setProperty('--turn', phase + 'rad');
      rail.style.setProperty('--bank', (Math.sin(phase * 2) * 16).toFixed(2) + 'deg');
      keys.forEach((key, i) => {
        const a = i * step + phase;
        const depth = Math.cos(a);
        key.style.setProperty('--x', (41 * Math.sin(a)).toFixed(3) + 'cqw');
        key.style.setProperty('--y', (40 * depth).toFixed(3) + 'cqh');
        key.style.setProperty('--scale', (.97 + depth * .09).toFixed(3));
      });
      const displacement = Math.sin(phase + selected * step);
      rail.style.setProperty('--pull', (displacement * 11).toFixed(2) + 'px');
    }

    // Snap to the nearest equivalent turn, keeping the release speed. The
    // damped spring is evaluated at elapsed time, independent of frame rate.
    function settle() {
      cancelAnimationFrame(frame);
      const target = Math.round((spin.angle + selected * step) / tau) * tau - selected * step;
      const origin = spin.angle - target;
      const b = (spin.speed + 12 * origin) / 11;
      const started = performance.now();
      function advance(now: number) {
        const t = Math.max(0, now - started) / 1000;
        if (!active() || t >= .68 || (Math.abs(origin) < .001 && Math.abs(b) < .001)) {
          spin.angle = target;
          spin.speed = 0;
          frame = 0;
          draw();
          return;
        }
        const c = Math.cos(11 * t), s = Math.sin(11 * t), decay = Math.exp(-12 * t);
        const offset = decay * (origin * c + b * s);
        spin.angle = target + offset;
        spin.speed = 11 * decay * (b * c - origin * s) - 12 * offset;
        draw();
        frame = requestAnimationFrame(advance);
      }
      advance(started);
    }

    function releasePointer() {
      const id = spin.pointer;
      spin.cancel();
      if (id !== null) {
        dragged.current = true;
        if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
      }
      delete rail.dataset.dragging;
    }
    function cancel() {
      releasePointer();
      settle();
    }
    function visibility() {
      root.dataset.moving = String(active());
      if (!active()) cancel();
    }
    function down(event: PointerEvent) {
      if (disabled || !event.isPrimary || event.button !== 0 || spin.pointer !== null) return;
      cancelAnimationFrame(frame);
      dragged.current = false;
      start = event.clientX;
      width = rail.clientWidth;
      spin.start(event.pointerId, start, event.timeStamp);
      handle = (event.target as Element).closest('button') ?? rail;
      handle.setPointerCapture(event.pointerId);
    }
    function move(event: PointerEvent) {
      if (spin.pointer !== event.pointerId) return;
      if (!dragged.current && Math.abs(event.clientX - start) < 6) return;
      dragged.current = true;
      rail.dataset.dragging = 'true';
      spin.move(event.pointerId, event.clientX, event.timeStamp, width);
      if (active()) draw();
    }
    function release(event: PointerEvent) {
      if (spin.pointer !== event.pointerId) return;
      spin.end(event.pointerId, event.timeStamp);
      delete rail.dataset.dragging;
      if (!dragged.current) return settle();
      const landing = spin.angle + spin.speed * .11;
      const next = ((-Math.round(landing / step) % count) + count) % count;
      if (next === selected) settle();
      else select(next);
    }
    function interrupted(event: PointerEvent) {
      if (event.pointerId === spin.pointer) cancel();
    }

    const observer = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      visibility();
    });
    observer.observe(root);
    document.addEventListener('visibilitychange', visibility, options);
    window.addEventListener('blur', cancel, options);
    reduce.addEventListener('change', visibility, options);
    rail.addEventListener('pointerdown', down, options);
    rail.addEventListener('pointermove', move, options);
    rail.addEventListener('pointerup', release, options);
    rail.addEventListener('pointercancel', interrupted, options);
    rail.addEventListener('lostpointercapture', interrupted, options);
    root.dataset.moving = String(active());
    settle();
    return () => {
      observer.disconnect();
      events.abort();
      cancelAnimationFrame(frame);
      pose.current = {angle: spin.angle, speed: spin.speed};
      releasePointer();
    };
  }, [selected, count, step, motion, disabled]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = (index + 1) % count; break;
      case 'ArrowLeft': next = (index + count - 1) % count; break;
      case 'Home': next = 0; break;
      case 'End': next = count - 1; break;
      default: return;
    }
    event.preventDefault();
    track.current!.querySelectorAll<HTMLButtonElement>('[data-work]')[next].focus({preventScroll: true});
    if (next !== selected) onSelect(works[next].id);
  }

  return <section ref={shell} className={styles.gallery} data-orbit-work={work.id}>
    <header className={styles.head}>
      <h1>{shared ? '丁康的作品' : '技术作品集'}</h1>
      <ProjectJump work={work} disabled={disabled}/>
      <button type="button" className={styles.share} aria-label="分享作品集" onClick={onShare}><Share2 size={17}/><span>分享作品集</span></button>
    </header>
    <div className={styles.stage}>
      <div className={styles.caption} aria-live="polite" aria-atomic="true">
        {work.id!=='hometown'&&<p className={styles.name}>{work.name}</p>}
        <h2>{work.title}</h2>
        <p className={styles.result}>{work.result}</p>
      </div>
      <div className={styles.wheel}>
        <div ref={track} className={styles.track} role="group" aria-label="选择作品">
          <div className={styles.rings} aria-hidden="true">
            <i className={styles.metal}/><i className={styles.outer}/><i className={styles.inner}/>
            <i className={styles.comet}/><i className={styles.spark}/>
          </div>
          {works.map((item, i) => {
            const Icon = symbols[item.id];
            return <button key={item.id} className={styles.satellite} type="button" disabled={disabled}
              data-work={item.id} aria-pressed={i === selected} aria-label={item.name}
              style={{'--slot': i} as CSSProperties}
              onKeyDown={event => navigate(event, i)}
              onClick={event => {
                if (event.detail !== 0 && dragged.current) return;
                if (i !== selected) onSelect(item.id);
              }}>
              <i aria-hidden="true" className={styles.jewel}><Icon strokeWidth={1.85}/></i>
              <span>{item.short}</span>
            </button>;
          })}
          <span className={styles.handle}><MoveHorizontal size={19}/>拖动轨道切换作品</span>
        </div>
        <div className={styles.screen}>
          <div className={styles.glass}>
            {preview}
            <i key={work.id} className={styles.sheen} aria-hidden="true"/>
          </div>
        </div>
      </div>
      <div className={styles.console}>
        {activity&&<div className={styles.dials}>
          {activity.kind==='ride'
            ? <button data-enter="ride" type="button" disabled={disabled} onClick={activity.start}>
                <span className={styles.pilot}/><Bike size={21}/>骑车赶集<small>5.32 公里</small>
              </button>
            : <ScoreButtons activity={activity} disabled={disabled}/>}
        </div>}
        <div className={styles.actions}>
          <button className={styles.primary} type="button" disabled={disabled} onClick={onOpen}>
            {work.action}<ArrowUpRight size={19}/>
          </button>
          <button type="button" onClick={onBrief}><FileText size={17}/>产品方案</button>
        </div>
      </div>
    </div>
  </section>;
}
