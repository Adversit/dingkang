'use client';

import {focusStudioTitle} from './StudioFocus';

import {useCallback, useEffect, useEffectEvent, useReducer, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent} from 'react';
import {
  ArrowLeft, ArrowUpRight, BookOpen, CircleHelp, Download, ImagePlus, Infinity as InfinityIcon,
  MonitorPlay, MousePointer2, Music2, Play, RotateCcw, Share2, Square, Video, Volume2, VolumeX, X,
} from 'lucide-react';
import {
  cueLabels, films, indigoWhite, initialInstrument, perform, printLens, shareLink, stepDelay,
  type Action, type Mode, type Target,
} from '@/lib/astra/instrument';
import {Chimes} from '@/lib/astra/music';
import {musicBoxPath} from '@/lib/astra/music-box-link';
import type {FilmTexture} from '@/lib/astra/optics';
import {beginTake, supportedVideo, type Take} from '@/lib/astra/record';
import {useHydrated} from './use-hydrated';
import AstraClip from './AstraClip';
import AstraDialog from './AstraDialog';
import AstraExhibit, {useExhibits} from './AstraExhibit';
import AstraKiosk from './AstraKiosk';
import AstraLens from './AstraLens';
import AstraWorks, {type Exhibition} from './AstraWorks';
import styles from './AstraStudio.module.css';

type Props = {entrySearch: string; onClose(): void; motion?: boolean};
type Panel = Exhibition | 'photo' | 'share' | {texture: FilmTexture};
const modes = [
  {id: 'play', label: '自由演奏', icon: Music2},
  {id: 'persistent', label: '持续编排', icon: InfinityIcon},
  {id: 'skydive', label: '口令控制', icon: MousePointer2},
] as const;
const targets: Target[] = ['film', 'tempo', 'note'];
const noteNames = ['C', 'D', 'E', 'G', 'A', 'C⁺', 'D⁺', 'E⁺'];
const reduceQuery = '(prefers-reduced-motion: reduce)';

function Guide({mode, open}: {mode: Mode; open(view: Exhibition): void}) {
  if (mode === 'persistent') return <p>
    <button type="button" aria-label="了解 Persistent 原理" onClick={() => open(mode)}>
      Persistent<CircleHelp size={16}/>
    </button> 让 Codex 围绕目标持续改进，途中可以改主意。这里模拟编完八拍并检查旋律。
  </p>;
  if (mode === 'skydive') return <p>
    <button type="button" aria-label="了解 Skydive 原理" onClick={() => open(mode)}>
      Skydive<CircleHelp size={16}/>
    </button> 让 ChatGPT 桌面端边看边操作。本站点选模拟，不录音、不读屏。
  </p>;
  return <p>拖动镜面，左右换拍，上下变调。<span>点琴键逐拍换音。</span></p>;
}

// One position per key. The existing instrument supplies both the notation and playhead.
function Melody({notes, beat}: {notes: readonly number[]; beat?: number}) {
  const heights = notes.map(pitch => 8 - pitch);
  const path = heights.map((y, i) => i
    ? `C${2*i} ${heights[i-1]} ${2*i} ${y} ${2*i+1} ${y}`
    : `M1 ${y}`).join(' ');
  return <svg className={styles.melody} viewBox="0 0 16 9" preserveAspectRatio="none" aria-hidden="true">
    <path className={styles.stave} d="M0 1H16 M0 2.75H16 M0 4.5H16 M0 6.25H16 M0 8H16"/>
    <path className={styles.tune} d={path}/>
    {heights.map((y, i) => <g key={i} data-active={beat === i}>
      <path d={`M${2*i+1} ${y}V8`}/>
      <path d={`M${2*i+1} ${y}h.001`}/>
    </g>)}
  </svg>;
}

export default function AstraStudio({entrySearch, onClose, motion = true}: Props) {
  const hydrated = useHydrated();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const music = useRef<Chimes | null>(null);
  const capture = useRef<ReturnType<typeof beginTake> | null>(null);
  const [recording, setRecording] = useState(false);
  const [take, setTake] = useState<Take | null>(null);
  const [state, dispatch] = useReducer(perform, entrySearch, search => {
    const params = new URLSearchParams(search);
    return initialInstrument(params.get('lens'), params.get('indigo'));
  });
  const {album, setAlbum} = useExhibits();
  const [muted, setMuted] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && matchMedia(reduceQuery).matches);
  const [catalog, setCatalog] = useState<Panel | null>(null);
  const [display, setDisplay] = useState<'desk' | 'wide' | 'show'>('desk');
  const [notice, setNotice] = useState('');
  const [link, setLink] = useState('');
  const {mode, lens, strike, run, message, source, indigo} = state;
  const expanded = display !== 'desk';
  const showing = display === 'show';
  const moving = motion && !reduced && !hidden && !catalog && !take;
  const running = run.kind !== 'idle';
  const labels = cueLabels(lens);
  const aim = run.kind === 'cue' ? run.target : null;
  const nextMood = run.kind === 'arrange' && run.mood === 'slow' ? 'fast' : 'slow';

  const silence = useCallback(() => {
    const previous = music.current;
    music.current = null;
    if (previous) void previous.close();
  }, []);

  const cancelRecording = useCallback(() => {
    capture.current?.cancel();
    capture.current = null;
    setRecording(false);
    dispatch({type: 'stop'});
    silence();
  }, [silence]);

  async function record() {
    setLink('');
    const mimeType = supportedVideo();
    if (!mimeType) {
      setNotice('此浏览器不支持含声短片。可以存图或分享旋律。');
      return;
    }
    if (canvas.current?.dataset.state !== 'ready') {
      setNotice('请先载入一张镜片，再录制。');
      return;
    }
    if (muted) {
      setNotice('请先点扬声器开启声音，再录制含声短片。');
      return;
    }
    act({type: 'stop'});
    setRecording(true);
    const failure = '录制未能完成。可以重试、存图或分享旋律。';
    let player: Chimes | null = null;
    try {
      player = music.current = new Chimes();
      await player.context.resume();
      if (music.current !== player || document.hidden) return;
      setAudioError(false);
      capture.current = beginTake(canvas.current!, player, mimeType, result => {
        capture.current = null;
        setRecording(false);
        silence();
        dispatch({type: 'stop'});
        if (result) setTake(result);
        else setNotice(failure);
      });
      dispatch({type: 'loop'});
    } catch {
      if (player && music.current !== player) return;
      cancelRecording();
      setNotice(failure);
    }
  }

  function startSound() {
    if (document.hidden) return;
    try {
      const player = music.current ??= new Chimes();
      if (player.context.state !== 'running') {
        void player.context.resume().catch(() => {
          if (music.current !== player) return;
          silence();
          setAudioError(true);
        });
      }
      return player;
    } catch {
      setAudioError(true);
    }
  }

  function act(action: Action) {
    setNotice('');
    setLink('');
    if (action.type === 'stop' || action.type === 'reset' || action.type === 'mode' || action.type === 'source') silence();
    else if (!muted && !audioError && action.type !== 'tempo') startSound();
    if (action.type === 'reset' && source === 'photo' && album.photo) {
      dispatch({type: 'source', source, lens: {...lens, x: 55, y: 47, notes: album.photo.notes}, message: '已恢复图片生成的八拍。'});
    } else dispatch(action);
  }

  function toggleSound() {
    if (muted || audioError) {
      setMuted(false);
      setAudioError(false);
      startSound()?.play(lens.notes[0], lens.film, 0);
    } else {
      silence();
      setMuted(true);
    }
  }

  function exhibit(view: Panel) {
    act({type: 'stop'});
    setCatalog(view);
  }

  // A one-shot fragment leaves the workbench's saved query and music recipe intact.
  useEffect(() => {
    if (location.hash !== '#issue=launch') return;
    // The shell restores heading focus after hydration. Open the modal on its first visible frame.
    const frame = requestAnimationFrame(() => {
      history.replaceState(history.state,'',location.pathname+location.search);
      setCatalog('works');
    });
    return () => cancelAnimationFrame(frame);
  },[]);

  function show() {
    if (canvas.current?.dataset.state !== 'ready') {
      setNotice('请先载入一张镜片，再开始展陈。');
      return;
    }
    canvas.current.focus({preventScroll: true});
    setDisplay('show');
    act({type: 'loop'});
  }

  function onExpand() {
    if (showing) act({type: 'stop'});
    setDisplay(display === 'wide' ? 'desk' : 'wide');
  }

  function containFocus(event: ReactKeyboardEvent) {
    if (event.key !== 'Tab' || !expanded || catalog || take) return;
    const controls = [...root.current!.querySelectorAll<HTMLElement>('button, input, canvas')]
      .filter(el => !el.closest('[inert]') && el.getClientRects().length);
    const start = controls[0], end = controls.at(-1);
    if (event.target !== (event.shiftKey ? start : end)) return;
    event.preventDefault();
    (event.shiftKey ? end : start)?.focus();
  }

  useEffect(() => {
    const host = root.current!;
    const header = host.closest('.hub-shell')?.querySelector('.hub-topbar');
    let resizeFrame = 0;
    const size = new ResizeObserver(() => {
      // A taller stage changes the scrollbar and therefore the header's
      // width. Keep geometry writes outside this ResizeObserver delivery.
      if (!header || resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        const height = header.clientHeight + 'px';
        if (height !== host.style.getPropertyValue('--nav-height')) host.style.setProperty('--nav-height', height);
      });
    });
    if (header) size.observe(header);
    const media = matchMedia(reduceQuery);
    const preference = () => setReduced(media.matches);
    function visibility() {
      setHidden(document.hidden);
      if (document.hidden) {
        setDisplay(view => view === 'show' ? 'wide' : view);
        cancelRecording();
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !host.querySelector('dialog[open]')) {
        cancelRecording();
        setDisplay('desk');
      }
    }
    media.addEventListener('change', preference);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('keydown', escape);
    return () => {
      size.disconnect();
      cancelAnimationFrame(resizeFrame);
      media.removeEventListener('change', preference);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('keydown', escape);
      capture.current?.cancel();
      capture.current = null;
      silence();
    };
  }, [cancelRecording, silence]);

  // Keep a fixed clock across repaints so the cost of redrawing each mirror
  // does not accumulate in the length of an eight-beat performance.
  const playBeat = useEffectEvent(() => {
    if (run.kind !== 'loop') return;
    if (capture.current && run.next === 0) capture.current.finish();
    else dispatch({type: 'tick'});
  });
  useEffect(() => {
    if (run.kind !== 'loop' || hidden) return;
    const timer = window.setInterval(playBeat, 60000 / lens.tempo);
    return () => window.clearInterval(timer);
  }, [run.kind, lens.tempo, hidden]);

  useEffect(() => {
    if (run.kind === 'idle' || run.kind === 'loop' || hidden) return;
    const timer = window.setTimeout(() => dispatch({type: 'tick'}), stepDelay(run, lens.tempo));
    return () => window.clearTimeout(timer);
  }, [run, lens.tempo, hidden]);

  useEffect(() => {
    if (aim) root.current?.querySelector('[data-aim="true"]')?.scrollIntoView({
      behavior: moving ? 'smooth' : 'instant', block: 'nearest', inline: 'nearest',
    });
  }, [aim, moving]);

  useEffect(() => {
    if (strike && !document.hidden) music.current?.play(strike.pitch, strike.film, strike.beat);
  }, [strike]);

  useEffect(() => {
    if (capture.current && strike?.beat === 7) music.current?.fadeLastBeat(lens.tempo);
  }, [strike, lens.tempo]);

  useEffect(() => {
    if (!notice || link) return;
    const timer = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [notice, link]);

  async function share() {
    setCatalog(null);
    const url = shareLink(location.origin, lens, source === 'indigo' ? indigo : null);
    try {
      await navigator.clipboard.writeText(url);
      setLink('');
      setNotice(source === 'photo' ? '已复制旋律链接，不含本地图片。' : '旋律链接已复制，朋友打开就能弹。');
    } catch {
      setLink(url);
      setNotice('请手动复制下方的旋律链接。');
    }
  }

  function save() {
    setLink('');
    const image = canvas.current!;
    if (image.dataset.state !== 'ready') {
      setNotice('镜片还未载入，暂时无法保存。');
      return;
    }
    image.toBlob(blob => {
      if (!blob) {
        setNotice('无法保存图片，请重试。');
        return;
      }
      const anchor = document.createElement('a');
      const url = URL.createObjectURL(blob);
      anchor.href = url;
      anchor.download = '万花琴-' + (source === 'photo' ? '我的展品' : source === 'indigo' ? '蓝印' : films[lens.film].name) + '.png';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice('已导出镜面图。分享链接可带上旋律。');
    });
  }

  const pointer = <MousePointer2 className={styles.pointer} size={26} fill="currentColor" aria-hidden="true"/>;
  return <section ref={root} className={styles.studio} aria-label="Astra 万花琴" inert={!hydrated}
    data-film={lens.film} data-motion={moving} data-run={run.kind} data-mode={mode}
    data-source={source} data-expanded={expanded} data-show={showing} onKeyDown={containFocus}>
    <header className={styles.top}>
      <button type="button" aria-label="返回" onClick={onClose}><ArrowLeft size={20}/><span>返回</span></button>
      <h1 tabIndex={-1} ref={hydrated ? focusStudioTitle : undefined}><em>Astra</em> 万花琴</h1>
      <div inert={recording}>
        {expanded ? <button type="button" title="隐藏控件并循环演奏" onClick={show}>
          <MonitorPlay size={19}/><span>循环展陈</span>
        </button> :
          <button type="button" aria-label="案例精选" title="按日期查看 GPT-6.3 Astra 作品和原作者记录" onClick={() => exhibit('works')}>
            <BookOpen size={19}/><span>案例精选</span>
          </button>}
        <button type="button" aria-label="保存图片" title="保存图片" onClick={save}>
          <Download size={19}/><span>存图</span>
        </button>
        <button type="button" aria-label="分享旋律" title="分享旋律"
          onClick={() => source === 'photo' ? exhibit('share') : void share()}>
          <Share2 size={19}/><span>分享</span>
        </button>
      </div>
      {notice && <aside role="status" aria-label="导出反馈" className={styles.notice}>
        {notice}
        <button type="button" aria-label="关闭提示" onClick={() => { setNotice(''); setLink(''); }}><X size={18}/></button>
        {link && <input readOnly aria-label="旋律链接" value={link} onFocus={event => event.target.select()}/>}
      </aside>}
    </header>
    <div className={styles.stage}>
      <AstraLens canvas={canvas} state={state} photo={album.photo?.texture} motion={moving} hidden={hidden} recording={recording}
        expanded={expanded} showing={showing} onExpand={onExpand} onAction={act}
        onKiosk={texture => exhibit({texture})}/>
      <div className={styles.desk}>
        <div className={styles.tabs} role="group" aria-label="操作方式" inert={recording}>
          {modes.map(({id, label, icon: Icon}) => <button key={id} type="button" aria-pressed={mode === id}
            onClick={() => { if (mode !== id) act({type: 'mode', mode: id}); }}>
            <Icon size={17} aria-hidden="true"/>{label}
          </button>)}
        </div>
        <div className={styles.guide} inert={recording}>
          <Guide mode={mode} open={exhibit}/>
          {mode==='play'&&<a href={musicBoxPath(lens)} target="_blank" rel="noopener noreferrer"
            title="将八拍做成打孔纸带，不带图片" onClick={()=>{dispatch({type:'stop'});silence();}}>
            手摇八音盒<ArrowUpRight size={16}/>
          </a>}
        </div>
        <div className={styles.console} inert={recording}>
          <div className={styles.films} role="group" aria-label="镜片" data-indigo={Boolean(indigo)}>
            {films.map((f, i) => <button type="button" key={f.art} aria-pressed={source === 'film' && lens.film === i}
              data-aim={aim === 'film' && i === (lens.film + 1) % films.length}
              onClick={() => act({type: 'film', film: i})}>
              <i className={styles.sample} data-sample={i}/>{f.name}
              {aim === 'film' && i === (lens.film + 1) % films.length && pointer}
            </button>)}
            {indigo && <button type="button" aria-pressed={source === 'indigo'}
              onClick={() => act({type: 'source', source: 'indigo', lens: printLens(indigo), message: '蓝印花已谱成八拍。'})}>
              <svg aria-hidden="true" className={styles.sample} viewBox="0 0 8 8">
                <rect width="8" height="8" fill="#194a84"/>
                {Array.from({length: 64}, (_, i) => <circle key={i} cx={i % 8 + .5} cy={Math.floor(i / 8) + .5}
                  r={indigoWhite(indigo, i % 8, Math.floor(i / 8)) ? .39 : .09} fill="#fff5d9"/>)}
              </svg>蓝印
            </button>}
            <button type="button" className={styles.mine} aria-pressed={source === 'photo'} onClick={() => exhibit('photo')}>
              <ImagePlus size={19}/>我的展品
            </button>
          </div>
          <div className={styles.keyboard} role="group" aria-label="八拍旋律">
            {lens.notes.map((pitch, i) => <button type="button" key={i} aria-label={'第' + (i + 1) + '拍，音高' + (pitch + 1)}
              data-aim={aim === 'note' && i === 2} data-lit={strike?.beat === i}
              onClick={() => act({type: 'note', beat: i})}>
              {noteNames[pitch]}{aim === 'note' && i === 2 && pointer}
            </button>)}
            <Melody notes={lens.notes} beat={strike?.beat}/>
          </div>
          <label className={styles.tempo} data-aim={aim === 'tempo'}>
            速度<span className={styles.slider} style={{'--fill': (lens.tempo - 60) * 100 / 84 + '%'} as CSSProperties}>
              <input type="range" aria-label="每分钟拍数" min={60} max={144} value={lens.tempo}
                onChange={e => act({type: 'tempo', tempo: e.currentTarget.valueAsNumber})}/>
              {aim === 'tempo' && pointer}
            </span>
            <span>{lens.tempo} 拍/分</span>
          </label>
        </div>
        {mode === 'skydive' && <div className={styles.cues} role="group" aria-label="模拟口令" inert={recording}>
          {targets.map(target => <button key={target} type="button" aria-pressed={aim === target}
            onClick={() => act({type: 'cue', target})}>{labels[target]}</button>)}
        </div>}
        {recording ? <div className={styles.controls}>
          <button type="button" className={styles.primary} onClick={cancelRecording}>
            <Square size={15} fill="currentColor"/>取消录制
          </button>
        </div> : <div className={styles.controls}>
          {mode === 'persistent' && run.kind !== 'loop' &&
            <button type="button" className={styles.primary} onClick={() => act({type: 'arrange', mood: nextMood})}>
              <InfinityIcon size={20}/>{run.kind === 'arrange' ? nextMood === 'fast' ? '改成快曲' : '改成慢曲' : '编一段慢曲'}
            </button>}
          {running ? <button type="button" className={run.kind === 'arrange' ? styles.stop : styles.primary}
            onClick={() => act({type: 'stop'})}>
            <Square size={15} fill="currentColor"/>{run.kind === 'cue' ? '取消口令' : '停止'}
          </button> :
            <button type="button" className={mode === 'persistent' ? styles.stop : styles.primary}
              onClick={() => act({type: 'loop'})}>
              <Play size={17} fill="currentColor"/>{mode === 'persistent' ? '回放' : '播放旋律'}
            </button>}
          {mode === 'play' && <button type="button" title="实时录制八拍，包含乐音" className={styles.record} onClick={record}>
            <Video size={18}/>录短片
          </button>}
          <button type="button" aria-label={audioError ? '重试声音' : muted ? '开启声音' : '静音'}
            title={audioError ? '重试声音' : muted ? '开启声音' : '静音'} onClick={toggleSound}>
            {muted || audioError ? <VolumeX size={21}/> : <Volume2 size={21}/>}
          </button>
          <button type="button" aria-label="重置" title="重置" onClick={() => act({type: 'reset'})}>
            <RotateCcw size={19}/>
          </button>
        </div>}
        <div className={styles.status} role="status" aria-label="演奏反馈">
          {recording ? strike ? '正在录制第 ' + (strike.beat + 1) + ' 拍，共 8 拍' : '正在连接琴声…' : message}
          {audioError && <span>声音暂不可用，可继续弹奏或点扬声器重试。</span>}
        </div>
      </div>
    </div>
    {take && <AstraClip take={take} onClose={() => setTake(null)}/>}
    {catalog && typeof catalog === 'object' ? <AstraKiosk state={state} texture={catalog.texture}
      onClose={() => setCatalog(null)}/> : catalog === 'photo' ? <AstraExhibit state={state} album={album} onClose={() => setCatalog(null)}
      onChange={(nextAlbum, nextSource, nextLens, feedback) => {
        setAlbum(nextAlbum);
        setCatalog(null);
        act({type: 'source', source: nextSource, lens: nextLens, message: feedback});
      }}/> : catalog === 'share' ?
      <AstraDialog title="仅分享旋律" closeLabel="取消分享" onClose={() => setCatalog(null)}>
        <div className={styles.importer}>
          <p>本地图片不会随链接发送。对方将用{films[lens.film].name}镜片听到这八拍。存图、录短片或制作离线展品可以保留图案。</p>
          <div className={styles.controls}>
            <button type="button" className={styles.primary} onClick={share}><Share2 size={18}/>仅分享旋律</button>
          </div>
        </div>
      </AstraDialog> :
      catalog && <AstraWorks view={catalog} paper={musicBoxPath(lens)} motion={motion && !reduced} onClose={() => setCatalog(null)}
        onTry={action => {
          setCatalog(null);
          if(action.type==='arrange'&&mode!=='persistent')dispatch({type:'mode',mode:'persistent'});
          act(action);
        }}/>}
  </section>;
}
