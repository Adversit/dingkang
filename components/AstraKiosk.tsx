import {useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type FormEvent} from 'react';
import {ArrowUpRight, Download, MonitorPlay, PencilLine} from 'lucide-react';
import {encodeLens, films, type Instrument} from '@/lib/astra/instrument';
import {buildEdition, captions, checkTitle, kioskError, kioskExit, kioskReady, prepareEdition} from '@/lib/astra/kiosk';
import {paintLens, type FilmTexture} from '@/lib/astra/optics';
import AstraDialog from './AstraDialog';
import styles from './AstraStudio.module.css';

type Props = {state: Instrument; texture: FilmTexture; onClose(): void};
const names = ['珐琅花影', '云中有龙', '百鸟和鸣'];

export default function AstraKiosk({state, texture, onClose}: Props) {
  const {lens, source, indigo} = state;
  const photo = source === 'photo';
  const film = films[lens.film];
  const recipe = encodeLens(lens);
  const [title, setTitle] = useState(photo ? '光影拾音' : source === 'indigo' ? '蓝印回声' : names[lens.film]);
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<ReturnType<typeof buildEdition> | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const preview = useRef<HTMLIFrameElement>(null);
  const thumbnail = useRef<HTMLCanvasElement>(null);
  const pending = useRef<AbortController | null>(null);
  const exit = useEffectEvent(onClose);

  useLayoutEffect(() => {
    if (!file) paintLens(thumbnail.current!.getContext('2d')!, texture, lens, -1);
  }, [texture, lens, file]);

  useEffect(() => () => pending.current?.abort(), []);

  useLayoutEffect(() => {
    if (!file) return;
    const failed = () => {
      setFile(null);
      setReady(false);
      setProblem('预览未能打开。请重试，或使用允许本地脚本的浏览器。');
    };
    const timer = window.setTimeout(failed, 12000);
    const receive = (event: MessageEvent) => {
      if (event.origin !== 'null' || event.source !== preview.current?.contentWindow) return;
      if (event.data === kioskReady) {
        clearTimeout(timer);
        setReady(true);
      } else if (event.data === kioskError) failed();
      else if (event.data === kioskExit) exit();
    };
    window.addEventListener('message', receive);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('message', receive);
    };
  }, [file]);

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (photo && !consent)) return;
    setBusy(true);
    setProblem('');
    const task = pending.current = new AbortController();
    try {
      checkTitle(title);
      const {default: bundle} = await import('@/lib/astra/kiosk-bundle');
      if (task.signal.aborted) return;
      const edition = prepareEdition(title, recipe, source, indigo, texture, consent);
      setReady(false);
      setFile(buildEdition(edition, bundle));
    } catch (error) {
      if (!task.signal.aborted) setProblem(error instanceof Error && error.name === 'Error'
        ? error.message : '暂时无法准备展品，检查网络后可重试。');
    } finally {
      if (!task.signal.aborted) setBusy(false);
    }
  }

  function download() {
    if (!file || !ready) return;
    try {
      const anchor = document.createElement('a');
      anchor.href = URL.createObjectURL(new Blob([file.html], {type: 'text/html;charset=utf-8'}));
      anchor.download = file.name;
      window.setTimeout(() => URL.revokeObjectURL(anchor.href), 3000);
      anchor.click();
    } catch {
      setProblem('未能下载，请用支持文件下载的浏览器重试。');
    }
  }

  return <AstraDialog title={file ? '展演预览' : '离线展演'} closeLabel="关闭离线展演" onClose={onClose}>
    {file ? <div className={styles.kioskPreview}>
      <iframe ref={preview} title="互动展品预览" sandbox="allow-scripts" allowFullScreen
        referrerPolicy="no-referrer" srcDoc={file.html}/>
      <div className={styles.handoff}>
        <p>{ready ? '试弹不改原曲。把 HTML 复制到展台，用浏览器离线打开。' : '正在准备镜面和琴声…'}</p>
        <div className={styles.controls}>
          <button type="button" onClick={() => {
            setFile(null);
            setConsent(false);
            setReady(false);
            setProblem('');
          }}><PencilLine size={17}/>修改</button>
          <button type="button" className={styles.primary} disabled={!ready} onClick={download}>
            <Download size={18}/>下载 HTML<span>{Math.ceil(file.bytes / 1024)} KiB</span>
          </button>
        </div>
      </div>
    </div> :
    <form className={styles.edition} onSubmit={prepare}>
      <div className={styles.editionSource}>
        <canvas ref={thumbnail} width={244} height={244} aria-label="当前镜面" role="img"/>
        <div>
          <strong>{photo ? '我的展品' : source === 'indigo' ? '西李庄 · 蓝印花' : film.title}</strong>
          <p>八拍旋律 · 每分钟 {lens.tempo} 拍</p>
          {source === 'film' && <p className={styles.rights} title={captions[lens.film].title}>
            克利夫兰美术馆 · {film.art} · CC0 1.0
          </p>}
        </div>
      </div>
      <label className={styles.editionName}>展名
        <input disabled={busy} aria-label="展名" placeholder="1 至 24 个字" value={title} autoComplete="off"
          onChange={event => {setTitle(event.currentTarget.value); setProblem('');}}/>
        <span>{[...title].length} / 24</span>
      </label>
      <p>导出一份可离线打开的 HTML。无人操作时自动轮演，观众轻触即可接手。</p>
      {photo && <label className={styles.agreement}>
        <input type="checkbox" disabled={busy} checked={consent} onChange={event => setConsent(event.currentTarget.checked)}/>
        <span>我有权展示这张图片，同意把中心取景写入文件。拿到文件的人可以查看和提取图片。</span>
      </label>}
      <div className={styles.controls}>
        <button type="submit" className={styles.primary} disabled={busy || (photo && !consent)}>
          <MonitorPlay size={20}/>{busy ? '正在准备…' : '预览离线展品'}
        </button>
      </div>
      <div className={styles.porcelain}>
        <a target="_blank" rel="noopener noreferrer" href={'/?space=play&demo=porcelain&lens=' + recipe}>
          做件音乐瓷<ArrowUpRight size={17}/>
        </a>
        <span>只带公开镜片和旋律，不含图片</span>
      </div>
    </form>}
    {problem && <p className={styles.editionError} role="alert">{problem}</p>}
  </AstraDialog>;
}
