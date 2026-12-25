'use client';

import {focusStudioTitle} from './StudioFocus';

import {
  useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent,
} from 'react';
import {
  ArrowLeft, ChevronDown, Download, FileDown, FolderOpen, ImageDown, Maximize, Minimize, Pause, Play,
  RotateCcw, Save, Share2, Undo2, Volume2, VolumeX,
} from 'lucide-react';
import type { buildTideScene } from '@/lib/hub/tide-scene';
import {
  crossedCue, loopSeconds, marks, openingHour, panAngle, position, sampleProject, schedule, timeLabel,
} from '@/lib/hub/tide-timeline';
import {
  applyPath, cueSheet, durations, grades, initialProject, line, maxProjectBytes, paths, readProject, reveals,
  type TideProject, type TideShot,
} from '@/lib/hub/tide-project';
import { downloadFile, ring, titlePng } from '@/lib/hub/tide-media';
import styles from './TideStudio.module.css';

type Props = {motion: boolean; onBack(): void; onShare(): void};
type Source = 'loading' | 'ready' | 'video' | 'still';
type Drag = {id: number; x: number; y: number; start: number; mark: number};

function horizontal(start: Drag, event: {clientX: number; clientY: number}) {
  const dx = Math.abs(event.clientX - start.x);
  return dx >= 3 && dx > Math.abs(event.clientY - start.y);
}

function Lettering({project, svg}: {project: TideProject; svg: React.RefObject<SVGSVGElement | null>}) {
  const title = project.title.trim(), subtitle = project.subtitle.trim();
  const ink = grades[project.grade].ink;
  useLayoutEffect(() => {
    // Fit the real glyphs, including wide Latin and CJK fallback fonts. Keep
    // the measured size on the SVG so the exported PNG uses the same margins.
    for (const row of svg.current!.querySelectorAll('text')) {
      row.style.removeProperty('font-size');
      const width = row.getComputedTextLength();
      if (width > 1560) row.style.fontSize = Number(row.getAttribute('font-size')) * 1560 / width + 'px';
    }
  }, [title, subtitle, svg]);
  return <svg ref={svg} xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" aria-hidden="true">
    {(title || subtitle) && <g textAnchor="middle" fill="#fffcef" strokeLinejoin="round">
      <g fill={ink} transform="translate(960 760)">
        <path d="M-174,0Q-68,-5 -22,0Q-68,5 -174,0 M174,0Q68,-5 22,0Q68,5 174,0"/>
        <path d="M0,-20 Q1,-2 18,0 Q2,1 0,20 Q-1,2 -18,0 Q-2,-1 0,-20"/>
        <circle cx="-183" r="2.5"/><circle cx="183" r="2.5"/>
      </g>
      <text x="960" y="900" fontFamily="Songti SC, STSong, SimSun, serif" fontSize="112"
        letterSpacing=".14em" fontWeight="bold" stroke="#0a1d3540" strokeWidth="4" paintOrder="stroke">{title || subtitle}</text>
      {title && subtitle && <text x="960" y="982" fontFamily="PingFang SC, Microsoft YaHei, sans-serif"
        stroke="#0a1d3560" strokeWidth="3" paintOrder="stroke" fontSize="48"
        letterSpacing=".08em">{subtitle}</text>}
    </g>}
  </svg>;
}

export default function TideStudio({motion, onBack, onShare}: Props) {
  const [project, setProject] = useState(initialProject);
  const [previous, setPrevious] = useState<TideProject | null>(null);
  const [source, setSource] = useState<Source>('loading');
  const [manualPlay, setManualPlay] = useState<boolean>();
  const [music, setMusic] = useState(false);
  const [audioIssue, setAudioIssue] = useState('');
  const [selected, setSelected] = useState(0);
  const [stage, setStage] = useState(false);
  const [message, setMessage] = useState('');
  const [reading, setReading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const mount = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const lightbox = useRef<HTMLDialogElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const hudTimer = useRef(0);
  const letters = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const clock = useRef<HTMLOutputElement>(null);
  const seekBar = useRef<HTMLInputElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const scene = useRef<ReturnType<typeof buildTideScene> | null>(null);
  const film = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const chimes = useRef<AudioContext | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const drag = useRef<Drag | null>(null);
  const time = useRef(openingHour);
  const cursor = useRef(0);
  const score = useRef(project);
  const canPlay = source === 'ready' || source === 'video';
  const playing = canPlay && (manualPlay ?? motion);
  const shot = project.shots[selected];
  const hasTitle = Boolean(project.title.trim() || project.subtitle.trim());

  // Only the chapter change causes a React render. Both the WebGL camera and
  // the standard-film player sample the same exposure and lettering tracks.
  const draw = useCallback((value: number) => {
    const hour = time.current = value % 24;
    const sample = sampleProject(score.current, hour);
    if (cursor.current !== sample.index) {
      cursor.current = sample.index;
      setSelected(sample.index);
    }
    if (clock.current) clock.current.value = timeLabel(hour);
    if (seconds.current) seconds.current.textContent = sample.elapsed.toFixed(1);
    if (seekBar.current) {
      seekBar.current.value = String(hour);
      seekBar.current.setAttribute('aria-valuetext', timeLabel(hour));
    }
    frame.current?.style.setProperty('--exposure', sample.light.toFixed(2) + '%');
    if (letters.current) {
      letters.current.style.opacity = String(sample.opacity);
      letters.current.style.transform = 'translateY(' + (1 - sample.opacity) * 4 + '%)';
    }
    scene.current?.render(hour, sample.pan);
  }, []);

  useLayoutEffect(() => {
    score.current = project;
    draw(time.current);
  }, [draw, project]);

  useEffect(() => {
    const node = mount.current!;
    const resize = new ResizeObserver(() => {
      if (!document.hidden) { scene.current?.resize(); draw(time.current); }
    });
    let disposed = false;
    function fallback() {
      if (disposed) return;
      resize.disconnect();
      scene.current?.dispose();
      scene.current = null;
      setSource('video');
    }
    node.addEventListener('webglcontextlost', fallback, true);
    void import('@/lib/hub/tide-scene').then(({buildTideScene}) => {
      if (disposed) return;
      scene.current = buildTideScene(node);
      resize.observe(node);
      draw(time.current);
      setSource('ready');
    }).catch(fallback);
    return () => {
      disposed = true;
      node.removeEventListener('webglcontextlost', fallback, true);
      resize.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [draw]);

  useEffect(() => {
    const video = film.current;
    if (video) video.playbackRate = loopSeconds / project.duration;
    let request = 0, last: number | undefined, disposed = false;
    function tick(now: number) {
      if (last !== undefined) {
        const before = time.current;
        const next = video
          ? openingHour + (video.currentTime / loopSeconds) * 24
          : before + (now - last) * 24 / (1000 * project.duration);
        draw(next);
        const hz = crossedCue(before, time.current);
        if (hz) ring(chimes.current, hz);
      }
      last = now;
      request = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(request);
      last = undefined;
      if (!document.hidden && scene.current) { scene.current.resize(); draw(time.current); }
      if (!playing || document.hidden) { video?.pause(); return; }
      if (video) void video.play().catch((error: DOMException) => {
        if (!disposed && error.name !== 'AbortError') {
          setManualPlay(false);
          setMessage('浏览器未开始播放，请点播放重试。');
        }
      });
      request = requestAnimationFrame(tick);
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', sync);
      cancelAnimationFrame(request);
      video?.pause();
    };
  }, [draw, playing, project.duration, source]);

  useEffect(() => {
    if (!music) return;
    const ctx = chimes.current;
    const track = audio.current!;
    let disposed = false;
    function sync() {
      if (document.hidden) {
        track.pause();
        if (ctx?.state === 'running') void ctx.suspend();
        return;
      }
      if (ctx?.state === 'suspended') void ctx.resume().catch(() => {
        if (!disposed) setAudioIssue('钟声暂不可用，仍可使用背景配乐。');
      });
      void track.play().catch((error: DOMException) => {
        if (!disposed && error.name !== 'AbortError') {
          setMusic(false);
          setAudioIssue('配乐未能播放，请重新开启配乐。');
        }
      });
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', sync);
      track.pause();
      if (ctx) { void ctx.close(); chimes.current = null; }
    };
  }, [music]);

  function toggleMusic() {
    setAudioIssue('');
    if (!music && window.AudioContext) {
      try {
        const ctx = chimes.current = new AudioContext();
        void ctx.resume().then(() => ring(ctx, 220)).catch(() => {
          if (chimes.current === ctx) setAudioIssue('钟声暂不可用，仍可使用背景配乐。');
        });
      } catch { setAudioIssue('钟声暂不可用，仍可使用背景配乐。'); }
    }
    setMusic(!music);
  }

  function hold(value: number) {
    setManualPlay(false);
    time.current = value % 24;
    if (film.current) film.current.currentTime = position(value) * loopSeconds;
  }
  function seek(value: number) {
    hold(value);
    draw(value);
  }
  function jump(index: number) {
    const hour = marks[index].hour % 24;
    seek(hour);
    const hz = crossedCue(hour - .005, hour);
    if (hz) ring(chimes.current, hz);
  }
  function replay() {
    draw(openingHour);
    if (film.current) film.current.currentTime = 0;
    if (audio.current && music) audio.current.currentTime = 0;
    ring(chimes.current, 146.83);
    setManualPlay(true);
  }
  function update(change: Partial<TideProject>) {
    setMessage('');
    setProject(old => ({...old, ...change}));
  }
  function editShot(change: Partial<TideShot>, mark = selected) {
    hold(marks[mark].hour);
    update({shots: project.shots.map((s, i) => i === mark ? {...s, ...change} : s)});
  }
  function previewTitle(reveal = project.reveal) {
    seek(marks[reveal === 'dawn' ? 4 : reveal === 'crest' ? 2 : selected].hour);
  }
  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if (source !== 'ready' || stage || !e.isPrimary || e.button !== 0 || reading) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {id: e.pointerId, x: e.clientX, y: e.clientY, start: shot.pan, mark: selected};
  }
  function moveDrag(e: PointerEvent<HTMLDivElement>) {
    const move = drag.current;
    if (!move || move.id !== e.pointerId || (!horizontal(move, e) && shot.pan === move.start)) return;
    const pan = panAngle(move.start, e.clientX - move.x, e.currentTarget.clientWidth);
    if (pan !== shot.pan) editShot({pan}, move.mark);
  }
  useEffect(() => {
    const viewport = frame.current!;
    // Chromium can consume the next button tap to stop a fling. Claim only
    // horizontal one-finger pans; keep vertical scrolling and pinch-to-zoom.
    function pan(e: TouchEvent) {
      if (e.cancelable && e.touches.length === 1 && drag.current && horizontal(drag.current, e.touches[0])) e.preventDefault();
    }
    function release() {
      const id = drag.current?.id;
      drag.current = null;
      if (id !== undefined && viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
    }
    viewport.addEventListener('touchmove', pan, {passive: false});
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      viewport.removeEventListener('touchmove', pan);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
      release();
    };
  }, [source]);

  function showHud() {
    window.clearTimeout(hudTimer.current);
    player.current?.removeAttribute('data-idle');
    hudTimer.current = window.setTimeout(() => player.current?.setAttribute('data-idle', ''), 2500);
  }
  const closeStage = useCallback(() => {
    const dialog = lightbox.current!;
    if (!dialog.matches(':modal')) return;
    window.clearTimeout(hudTimer.current);
    player.current?.removeAttribute('data-idle');
    if (document.fullscreenElement === player.current) void document.exitFullscreen();
    dialog.close();
    dialog.show();
    setStage(false);
    launch.current?.focus({preventScroll: true});
  }, []);
  useEffect(() => {
    const onChange = () => { if (!document.fullscreenElement) closeStage(); };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.clearTimeout(hudTimer.current);
    };
  }, [closeStage]);
  function present() {
    const dialog = lightbox.current!;
    dialog.close();
    dialog.showModal();
    setStage(true);
    replay();
    player.current?.setAttribute('data-idle', '');
    player.current?.focus({preventScroll: true});
    // A modal remains a clean presentation surface on browsers that decline fullscreen.
    if (player.current?.requestFullscreen) void player.current.requestFullscreen().catch(() => {
      setMessage('系统全屏受限，已使用网页放映。');
    });
  }

  async function openProject(input: HTMLInputElement) {
    const selectedFile = input.files?.[0];
    input.value = '';
    if (!selectedFile) return;
    setReading(true);
    try {
      if (!/\.json$/i.test(selectedFile.name) || selectedFile.size > maxProjectBytes) {
        throw Error('请选择 16 KB 以内的剧场 JSON 文件。');
      }
      const next = readProject(await selectedFile.text());
      setPrevious(project);
      setProject(next);
      hold(openingHour);
      setMessage('已打开项目。可以撤销这次替换。');
    } catch (error) {
      setMessage(error instanceof Error && !(error instanceof DOMException)
        ? error.message : '无法读取这个文件，请重试。原项目已保留。');
    } finally { setReading(false); }
  }

  async function save(kind: 'project' | 'sheet' | 'title') {
    setExporting(true);
    try {
      if (kind === 'title') {
        const image = await titlePng(svg.current!);
        if (!svg.current) return;
        downloadFile(image, '潮汐剧场-透明片名.png');
        setMessage('已请求下载透明片名，尺寸为 1920 × 1080。');
      } else if (kind === 'sheet') {
        const html = cueSheet(project, schedule(project));
        downloadFile(new Blob([html], {type: 'text/html;charset=utf-8'}), '潮汐剧场-演出单.html');
        setMessage('已请求下载演出单。打开 HTML 即可查看或打印。');
      } else {
        downloadFile(new Blob([JSON.stringify(project, null, 2)], {type: 'application/json'}), '潮汐剧场-开场项目.json');
        setMessage('已请求下载项目。下次用「打开项目」恢复编排。');
      }
    } catch {
      setMessage(kind === 'title' ? '透明片名导出失败。可先保存项目，更换浏览器重试。' : '无法下载，请检查浏览器的下载权限。');
    } finally { setExporting(false); }
  }

  const soundButton = <button type="button" aria-label="配乐" title="配乐" aria-pressed={music} onClick={toggleMusic}>
    {music ? <Volume2 size={20}/> : <VolumeX size={20}/>}
  </button>;
  const playButton = <button type="button" className={styles.primary} onClick={() => setManualPlay(!playing)} disabled={!canPlay}>
    {playing ? <Pause size={18}/> : <Play size={18}/>}{playing ? '暂停' : '播放'}
  </button>;

  return <section className={styles.studio} aria-label="潮汐剧场" data-source={source} data-mark={selected}>
    <header className={styles.heading}>
      <button type="button" onClick={onBack} aria-label="游戏与 Demo"><ArrowLeft size={18}/><span>游戏与 Demo</span></button>
      <h1 tabIndex={-1} ref={focusStudioTitle}>潮汐剧场</h1>
      <button type="button" onClick={onShare} aria-label="分享" title="分享剧场入口，不含私人项目"><Share2 size={17}/>分享入口</button>
    </header>
    <audio ref={audio} src="/assets/lantern/harbor.mp3" loop preload="none"/>
    <div className={styles.desk}>
      <div className={styles.monitor}>
        <dialog open className={styles.lightbox} ref={lightbox} aria-label="开场预览"
          onCancel={e => {e.preventDefault(); closeStage();}}>
          <div ref={player} className={styles.player} data-stage={stage} tabIndex={-1}
            onPointerMove={stage ? showHud : undefined} onPointerDown={stage ? showHud : undefined}
            onKeyDown={stage ? e => {
              showHud();
              if (e.key === 'Escape') { e.preventDefault(); closeStage(); }
            } : undefined}>
            <div ref={frame} className={styles.screen} data-movable={source === 'ready' && !stage}
              onPointerDown={startDrag} onPointerMove={moveDrag}
              onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) drag.current = null; }}
              role="img" aria-label={'星鲸越塔，' + (source === 'ready' ? '实时三维镜头。横拖调整所选时刻的机位。' : '标准机位。') + project.title}
              style={{'--grade': grades[project.grade].filter} as CSSProperties}>
              <div className={styles.scene} ref={mount}/>
              {source === 'video' && <video ref={film} loop muted playsInline preload="auto"
                aria-label="潮汐剧场标准镜头" src="/assets/hub/tide.mp4" poster="/assets/hub/tide.webp"
                onLoadedMetadata={e => {
                  e.currentTarget.playbackRate = loopSeconds / project.duration;
                  e.currentTarget.currentTime = position(time.current) * loopSeconds;
                }}
                onError={() => { setSource('still'); setManualPlay(false); }}/>}
              {source === 'loading' && <span className={styles.loading}>正在点亮灯塔…</span>}
              <div className={styles.letters} ref={letters} hidden={!hasTitle}>
                <Lettering project={project} svg={svg}/>
              </div>
            </div>
            {stage && <div className={styles.hud}>
              {playButton}{soundButton}
              <button type="button" onClick={replay}><RotateCcw size={17}/>重播</button>
              <button type="button" onClick={closeStage}><Minimize size={17}/>退出放映</button>
            </div>}
          </div>
        </dialog>
        <div className={styles.transport}>
          {playButton}{soundButton}
          <button type="button" aria-label="重播" title="从头重播" onClick={replay} disabled={!canPlay}><RotateCcw size={18}/></button>
          <div className={styles.seconds}><span ref={seconds}>0.0</span> / {project.duration} 秒</div>
          <button type="button" ref={launch} disabled={!canPlay} onClick={present} title="从头循环放映，轻触画面或移动鼠标可唤出控制"><Maximize size={17}/>放映</button>
        </div>
        {(source === 'video' || source === 'still') && <p className={styles.warning} role="status">
          {source === 'video' ? '当前使用标准影片，镜位固定。仍可调光、改片名和放映。'
            : <>标准视频未能加载。仍可编辑和保存项目。 <button type="button" onClick={() => setSource('video')}>重试视频</button></>}
        </p>}
        {audioIssue && <p className={styles.warning} role="status">{audioIssue}</p>}
        <div className={styles.chapters} role="group" aria-label="选择画面">
          {marks.map(({name, hour}, i) => <button type="button" key={name} aria-label={name} aria-pressed={selected === i}
            title={timeLabel(hour) + ' · 第 ' + Number((position(hour) * project.duration).toFixed(3)) + ' 秒'}
            data-note={Boolean(project.shots[i].note.trim())} onClick={() => jump(i)}>
            <i aria-hidden="true"/><span>{name}</span>
          </button>)}
        </div>
        <div className={styles.time}>
          <label htmlFor="tide-hour">岛上时间</label>
          <input id="tide-hour" ref={seekBar} type="range" aria-label="时间" min={0} max={23.99} step=".01"
            defaultValue={openingHour} onChange={e => seek(+e.currentTarget.value)}/>
          <output ref={clock} aria-live="off">16:30</output>
        </div>

      </div>
      <fieldset className={styles.editor} disabled={reading} aria-label="编排开场">
        <div className={styles.subhead}>
          <h2>制作开场</h2>
          <button type="button" onClick={() => file.current?.click()}><FolderOpen size={17}/>打开项目</button>
          <input hidden ref={file} type="file" accept=".json,application/json" aria-label="项目文件"
            onChange={e => void openProject(e.currentTarget)}/>
        </div>
        <label className={styles.field}>片名
          <input type="text" placeholder="留空可隐藏" value={project.title} autoComplete="off"
            onFocus={() => previewTitle()} onChange={e => update({title: line(e.currentTarget.value, 18)})}/>
        </label>
        <label className={styles.field}>副题
          <input type="text" value={project.subtitle} placeholder="活动、日期或署名" autoComplete="off"
            onFocus={() => previewTitle()} onChange={e => update({subtitle: line(e.currentTarget.value, 36)})}/>
        </label>
        <div className={styles.choice} role="group" aria-label="片名出现时机"><span>题字</span>
          {(Object.keys(reveals) as TideProject['reveal'][]).map(key =>
            <button type="button" key={key} aria-pressed={project.reveal === key}
              onClick={() => {update({reveal: key}); previewTitle(key);}}>{reveals[key]}</button>)}
        </div>
        <div className={styles.choice} role="group" aria-label="片长"><span>片长</span>
          {durations.map(duration => <button type="button" key={duration} aria-pressed={project.duration === duration}
            onClick={() => update({duration})}>{duration} 秒</button>)}
        </div>
        <div className={styles.choice} role="group" aria-label="配色"><span>色调</span>
          {(Object.keys(grades) as TideProject['grade'][]).map(key => <button type="button" key={key}
            aria-pressed={project.grade === key} onClick={() => update({grade: key})}>{grades[key].name}</button>)}
        </div>
        <div className={styles.choice} role="group" aria-label="运镜路径"><span>运镜</span>
          {(Object.keys(paths) as Array<keyof typeof paths>).map(path => <button type="button" key={path}
            aria-pressed={project.shots.every((s, i) => s.pan === paths[path][i])}
            disabled={source !== 'ready'} title={'将六个镜位改为' + path + '路径'}
            onClick={() => update({shots: applyPath(project.shots, path)})}>{path}</button>)}
        </div>
        <div className={styles.mark}>
          <h3>{marks[selected].name}</h3>
          <span>{source === 'ready' ? '横拖画面可改此处镜位' : '镜位需实时 3D'}</span>
        </div>
        <div className={styles.control}>
          <label htmlFor="tide-pan">镜头</label>
          <input type="range" id="tide-pan" aria-label="镜头角度" min={-65} max={65}
            disabled={source !== 'ready'} value={shot.pan} onChange={e => editShot({pan: +e.currentTarget.value})}/>
          <span>{shot.pan}°</span>
          <button type="button" aria-label="重置镜头" title="重置镜头" disabled={source !== 'ready'}
            onClick={() => editShot({pan: 0})}><RotateCcw size={16}/></button>
        </div>
        <div className={styles.control}>
          <label htmlFor="tide-light">亮度</label>
          <input type="range" id="tide-light" min={60} max={140} value={shot.light}
            onChange={e => editShot({light: +e.currentTarget.value})}/>
          <span>{shot.light}%</span>
          <button type="button" aria-label="重置亮度" title="重置亮度" onClick={() => editShot({light: 100})}><RotateCcw size={16}/></button>
        </div>
        <label className={styles.field}>场记
          <input value={shot.note} type="text" placeholder={marks[selected].action} autoComplete="off"
            onFocus={() => seek(marks[selected].hour)}
            onChange={e => editShot({note: line(e.currentTarget.value, 48)})}/>
        </label>
      </fieldset>
      <div className={styles.deliver}>
        <div className={styles.export}>
          <button type="button" className={styles.primary} onClick={() => void save('project')} disabled={reading || exporting}>
            <Save size={18}/>保存项目
          </button>
          <button type="button" onClick={() => void save('sheet')} disabled={reading || exporting}>
            <FileDown size={18}/>导出演出单
          </button>
          <button type="button" onClick={() => void save('title')} disabled={!hasTitle || reading || exporting}
            title={hasTitle ? '1920 × 1080 PNG' : '请先填写片名或副题'}>
            <ImageDown size={18}/>透明片名
          </button>
        </div>
        <div className={styles.notice}>
          <p role="status">{message || (!hasTitle ? '填入片名或副题即可导出透明 PNG。' : '编排留在本页，离开前请保存项目。')}</p>
          {previous && <button type="button" disabled={reading} onClick={() => {
            setProject(previous); setPrevious(null); hold(openingHour); setMessage('已恢复打开文件前的编排。');
          }}><Undo2 size={15}/>撤销导入</button>}
        </div>
      </div>
    </div>
    <footer className={styles.original}>
      <div><h2>星鲸越塔 · 原版</h2><span>18 秒标准镜头，不含本次改动</span></div>
      <a href="/assets/hub/tide.mp4" download="潮汐剧场-星鲸越塔.mp4"><Download size={17}/>下载短片</a>
      <a href="/assets/hub/tide.gif" download="潮汐剧场-星鲸越塔.gif"><Download size={17}/>下载动图</a>
    </footer>
    <details className={styles.about}>
      <summary>制作方法与交付说明 <ChevronDown size={16}/></summary>
      <p>黄昏，星鲸从礁石后破水，20 点跃过塔尖。选择运镜路径会替换六段镜位。点击一个时刻可单独调整镜位、亮度和场记。片名最多 18 字，副题 36 字，每段场记 48 字。配乐可在暂停画面时单独试听。放映时从头循环，轻触画面或移动鼠标可唤出控制。</p>
      <p>下载 JSON 项目后，在另一台设备用「打开项目」继续排练。演出单可用浏览器打印，场记供现场人员查看。透明片名是 1920 × 1080 的 PNG 图层，可叠在剪辑画面上。分享入口只复制剧场网址。</p>
      <p>Three.js 实时驱动星鲸、浪花、灯光和运镜。项目在浏览器内处理，不调用在线模型。编排与场记参考
        <a href="https://www.theatrejs.com/docs/latest/manual/projects" target="_blank" rel="noreferrer">Theatre.js</a> 和
        <a href="https://docs.getontime.no/concepts/rundown/" target="_blank" rel="noreferrer">Ontime</a>，动画灵感见
        <a href="https://news.ycombinator.com/item?id=50858936" target="_blank" rel="noreferrer">社区讨论</a> 与
        <a href="https://openai.com/index/introducing-gpt-6-3-astra/" target="_blank" rel="noreferrer">OpenAI 案例</a>。</p>
    </details>
  </section>;
}
