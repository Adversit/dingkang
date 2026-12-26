'use client';

import Image from 'next/image';
import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Cloud, CloudRain, Download, FileDown, FolderOpen, ImageDown, LampDesk, Feather, List, Moon, RefreshCw, Sun, Wind, X} from 'lucide-react';
import {moduleSignInPath} from '@/lib/hub/auth-path';
import {downloadText, useToolExport} from '@/components/tool-draft';
import {compose, paintSheet} from './letter-art';
import {assemble, lineNames, questionsFor, type Lines} from './night-note';
import {WindowSeat} from './window-seat';
import {BookButton} from './book-app';
import type {EveningState} from './evening-state';
import {feelings, localDay, manuscript, maxBody, printBook, readLetter, validDay, type Entry} from './letter-paper';

const moods = [
  {face: Sun, prompt: '今天最想回味的一个瞬间是什么？'},
  {face: Moon, prompt: '今天有什么小事，值得明天再做一遍？'},
  {face: Cloud, prompt: '如果明天能少做一件事，你会放下什么？'},
  {face: CloudRain, prompt: '今天有什么想说，却没机会说完的话？'},
  {face: Wind, prompt: '如果用一种天气来形容今天，会是什么？'},
];
const prompts = ['今天，有哪一刻想留住？', '想给明早的自己留一句什么话？', '今天听到的哪句话还留在心里？', '有什么事，你愿意慢慢来？'];

const empty = (): Entry => ({body: '', mood: '', date: localDay()});

export function useLetter() {
  const [base, setBase] = useState(empty);
  const [lines, setLines] = useState<Lines>(['','','']);
  const [guided, setGuided] = useState(false);
  const id = useRef('');
  const {mood, date} = base;
  const body = assemble(base.body, lines);
  const entry = {...base, body};
  const {download, message} = useToolExport('晚灯-' + date + '.md', manuscript(entry), !!body.trim());

  function payload() {
    id.current ||= crypto.randomUUID();
    return {
      action: 'page.save' as const, id: id.current, mood, date, sources: [],
      title: Array.from(body.trim().split('\n')[0]).slice(0, 30).join(''),
      content: body,
    };
  }
  function replace(next: Entry) {
    id.current = '';
    setBase(next);
    setLines(['','','']);
    setGuided(false);
  }
  function edit(fields: Partial<Entry>) {
    // Changing the full text supersedes the structured lines. A view switch alone never does.
    if (fields.body !== undefined) setLines(['','','']);
    setBase(old => ({...old, ...fields}));
  }
  function answer(index: number, value: string) {
    const next: Lines = [...lines];
    next[index] = value;
    if (assemble(base.body, next).length > maxBody) return false;
    setLines(next);
    return true;
  }

  return {entry, body, download, message, payload, replace, clear: () => replace(empty()),
    edit, answer, lines, guided, setGuided, prefixLength: base.body.length};
}

function PaperDialog({entry, onClose}: {entry: Entry; onClose: () => void}) {
  const box = useRef<HTMLDialogElement>(null);
  const book = useRef<ReturnType<typeof compose> | null>(null);
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [total, setTotal] = useState(1);

  useEffect(() => {
    if (!box.current?.open) box.current?.showModal();
  }, []);

  useEffect(() => {
    let live = true;
    let src = '';
    const frame = requestAnimationFrame(async () => {
      try {
        book.current ??= compose(entry);
        const {scene, paper} = book.current;
        setTotal(paper.pages.length);
        const blob = await paintSheet(entry, scene, paper, page);
        if (!live) return;
        src = URL.createObjectURL(blob);
        setUrl(src);
      } catch {
        if (live) setError('图片暂时没能做好。原文还在，可以重试或返回下载手账。');
      }
    });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      if (src) URL.revokeObjectURL(src);
    };
  }, [entry, page, retry]);

  function change(next: number) {
    setNotice('');
    setUrl('');
    if (error) {
      setError('');
      setRetry(n => n + 1);
    }
    setPage(next);
  }

  function saveBook() {
    if (!book.current) return;
    try {
      const {scene, paper} = book.current;
      downloadText('晚灯-' + entry.date + '-整册.html', printBook(entry, paper, scene.toDataURL()), 'text/html;charset=utf-8');
      setNotice('整册已请求下载。用浏览器打开，可离线阅读和打印。');
    } catch {
      setNotice('整册下载失败。可以保存单页，或返回下载手账。');
    }
  }

  const filename = '晚灯-' + entry.date + (total > 1 ? '-' + (page + 1) : '') + '.png';
  return <dialog className="wd-print" aria-labelledby="wd-print-title" ref={box} onClose={onClose}
    onClick={e => {if (e.target === box.current) box.current.close();}}>
    <div className="wd-proof">
      <header>
        <h2 id="wd-print-title">插画信笺</h2>
        <button type="button" aria-label="关闭信笺" onClick={() => box.current?.close()}><X size={21}/></button>
      </header>
      <div className="wd-proof-image" aria-busy={!url && !error}>
        {url && <Image unoptimized src={url} width={1500} height={2000} alt={'晚灯信笺，第' + (page+1) + '页'}
          onError={() => {setUrl(''); setError('无法预览图片，请重试。');}}/>}
        {error ? <div role="alert"><p>{error}</p>
          <button type="button" onClick={() => change(page)}><RefreshCw size={17}/>重新制作</button>
        </div> : !url && <span role="status">正在排版…</span>}
      </div>
      <footer>
        {total > 1 && <nav aria-label="信笺翻页">
          <button type="button" disabled={!url || !page} aria-label="上一页" onClick={() => change(page-1)}><ArrowLeft size={19}/></button>
          <output aria-live="polite">{page+1} / {total}</output>
          <button type="button" disabled={!url || page+1 === total} aria-label="下一页" onClick={() => change(page+1)}><ArrowRight size={19}/></button>
        </nav>}
        <div className="wd-paper-actions">
          {url && <a href={url} download={filename} className="wd-save" onClick={() => setNotice('已请求下载。如未保存，请长按图片。')}>
            <ImageDown size={18}/>{total > 1 ? '保存本页' : '保存图片'}
          </a>}
          {total > 1 && <button type="button" className="wd-secondary" disabled={!url} onClick={saveBook}>
            <FileDown size={18}/>下载整册
          </button>}
        </div>
        <p role="status">{notice || (url && '可长按图片保存。信笺含正文、日期和所选心情。')}</p>
      </footer>
    </div>
  </dialog>;
}

export function PaperButton({entry, title, disabled}: {entry: Entry; title?: string; disabled?: boolean}) {
  const [snapshot, setSnapshot] = useState<Entry | null>(null);
  return <>
    <button type="button" disabled={disabled} className={title ? 'wd-card-print' : 'wd-save'}
      aria-haspopup="dialog" aria-label={title ? '做成信笺 ' + title : undefined}
      onClick={() => setSnapshot(entry)}>
      <ImageDown size={title ? 17 : 19}/>做成信笺
    </button>
    {snapshot && <PaperDialog entry={snapshot} onClose={() => setSnapshot(null)}/>}
  </>;
}

type LetterProps = {
  draft: ReturnType<typeof useLetter>;
  saved?: EveningState['pages'];
  onSave?: () => void;
  historyEnabled?: boolean;
  saving?: boolean;
};

export function Letter({draft, onSave, historyEnabled, saving, saved}: LetterProps) {
  const [index, setIndex] = useState(0);
  const [lit, setLit] = useState(true);
  const [reading, setReading] = useState(false);
  const [issue, setIssue] = useState('');
  const [feedback, setFeedback] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const diary = useRef<HTMLTextAreaElement>(null);
  const fields = useRef<(HTMLInputElement | null)[]>([]);
  const {date, body, mood} = draft.entry;
  const prompt = index ? prompts[index] : moods[feelings.findIndex(choice => choice === mood)]?.prompt || prompts[0];
  const busy = saving || reading;
  const valid = validDay(date);
  const unavailable = busy || !body.trim() || !valid;
  const online = onSave && historyEnabled;

  function edit(fields: Partial<Entry>) {
    setIssue('');
    setFeedback('');
    draft.edit(fields);
  }

  async function choose(selected?: File) {
    if (!selected || busy) return;
    setReading(true);
    setIssue('');
    try {
      const incoming = await readLetter(selected, localDay());
      // Switching tabs unmounts this picker but keeps the parent draft alive.
      if (!file.current) return;
      if ((body || mood) && !window.confirm('打开旧稿会替换正在写的内容。确定继续吗？')) return;
      draft.replace(incoming);
      setIndex(0);
      setFeedback('已在本机打开。可以继续写，或做成信笺。');
    } catch (cause) {
      setIssue(cause instanceof Error ? cause.message : '文件无法打开。请换一份手账。');
    } finally {
      setReading(false);
    }
  }

  const {guided, lines, prefixLength} = draft;
  const questions = questionsFor(mood);
  const lights = Math.min(3, body.split('\n').filter(s => s.trim()).length);

  function write() {
    if (guided) {
      const first = lines.findIndex(text => !text.trim());
      fields.current[first === -1 ? 0 : first]?.focus();
    } else {
      diary.current?.focus();
    }
  }

  function switchMode(next: boolean) {
    draft.setGuided(next);
    setIssue('');
    if (next) {
      requestAnimationFrame(() => fields.current[0]?.focus());
    } else {
      requestAnimationFrame(() => {
        const area = diary.current;
        if (!area) return;
        area.focus();
        area.setSelectionRange(area.value.length, area.value.length);
        area.scrollTop = area.scrollHeight;
      });
    }
  }

  return <div className={'wd-room' + (lit ? '' : ' is-dim')}>
    <section className="wd-letter" aria-label="今天的手账">
      <WindowSeat date={date} mood={mood} lit={lit} toggleLight={() => setLit(!lit)} lights={lights} write={write}>
        <BookButton key={online?'account':'local'} saved={online?saved:undefined} entry={draft.entry}
          disabled={!!busy} onError={setIssue}/>
      </WindowSeat>
      <div className="wd-writing">
        <header>
          <h1>写一页手账</h1>
          <input type="date" aria-label="手账日期" value={date} min="0001-01-01" max="9999-12-31" disabled={busy}
            onChange={e => edit({date: e.target.value})}/>
        </header>
        <div className="wd-moods" role="group" aria-label="今天的心情，可不选">
          {moods.map(({face: Icon}, i) => <button type="button" key={feelings[i]}
            aria-pressed={mood === feelings[i]} disabled={busy}
            onClick={() => {edit({mood: mood === feelings[i] ? '' : feelings[i]}); setIndex(0);}}>
            <Icon size={25} aria-hidden="true"/>{feelings[i]}
          </button>)}
        </div>
        <div className="wd-mode" role="group" aria-label="写法">
          <button type="button" disabled={busy} aria-pressed={!guided} onClick={() => switchMode(false)}>
            <Feather size={18}/>随手写
          </button>
          <button type="button" disabled={busy} aria-pressed={guided} onClick={() => switchMode(true)}>
            <List size={19}/>三句小记
          </button>
        </div>
        {guided ? <>
          <p className="wd-guidance">{prefixLength
            ? '保留前文 ' + prefixLength + ' 字，小记接在后面。'
            : '挑一句想写的就好，空着的不会写进手账。'}</p>
          <div className="wd-lines">
            {lineNames.map((name,i) => <label key={name}>
              <span>{name}</span>
              <input ref={el => {fields.current[i]=el;}} type="text" value={lines[i]} disabled={busy}
                placeholder={questions[i]} autoComplete="off" spellCheck="false"
                enterKeyHint={i < 2 ? 'next' : 'done'}
                onChange={e => {
                  setFeedback('');
                  setIssue(draft.answer(i,e.target.value) ? '' : '加上行名和前文超过了 12000 字。请缩短这一句或先精简前文。');
                }}
                onKeyDown={e => {
                  if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
                  e.preventDefault();
                  if (i < 2) fields.current[i+1]?.focus();
                  else switchMode(false);
                }}/>
            </label>)}
          </div>
        </> : <>
          <div className="wd-prompt">
            <label htmlFor="wd-diary" aria-live="polite">{prompt}</label>
            <button type="button" disabled={busy} onClick={() => setIndex(i => (i+1) % prompts.length)}><RefreshCw size={15}/>换一句</button>
          </div>
          <textarea ref={diary} id="wd-diary" placeholder="从这里写起…" maxLength={maxBody} disabled={busy} value={body}
            onChange={e => edit({body: e.target.value})} aria-label="手账正文" autoComplete="off" spellCheck="false"/>
        </>}
        {body.length >= maxBody - 500 && <small className="wd-count" role="status">还可输入 {maxBody - body.length} 字</small>}
        <footer>
          <input hidden type="file" ref={file} accept=".md,.txt" aria-label="选择本机手账"
            onChange={e => {const f = e.target.files?.[0]; e.target.value = ''; void choose(f);}}/>
          <button type="button" className="wd-open" disabled={busy} onClick={() => file.current?.click()} title="在本机打开 .md 或 .txt 文件">
            <FolderOpen size={18}/>{reading ? '读取中…' : '打开旧稿'}
          </button>
          <button type="button" className="wd-secondary" disabled={unavailable}
            onClick={() => {setFeedback(''); draft.download();}} title="下载可再次打开的 Markdown 手账">
            <Download size={17}/>{online ? '下载' : '下载手账'}
          </button>
          {online && <button type="button" className="wd-secondary" onClick={onSave} disabled={unavailable}>
            {saving ? '保存中…' : '保存手账'}
          </button>}
          <PaperButton entry={draft.entry} disabled={unavailable}/>
        </footer>
        <p className="wd-notice" role={issue || !valid ? 'alert' : 'status'}>
          {issue || (!valid && '请填写完整的手账日期。') || feedback || draft.message || (onSave ?
            historyEnabled ? '“保存手账”会存入账号，不加入对话记忆。' : '手账保存已关闭，可在设置中开启。' :
            '正文仅在本页。下载手账后可重开。')}
        </p>
      </div>
    </section>
  </div>;
}

export function GuestDiary() {
  const draft = useLetter();
  return <div className="wd-guest">
    <header className="wd-header">
      <strong><LampDesk size={26}/>晚灯</strong>
      <a href={moduleSignInPath('wandeng-evening')} target="_top">登录后使用个人手账</a>
    </header>
    <main><Letter draft={draft}/></main>
  </div>;
}
