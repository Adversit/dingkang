'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, BookOpenText, Check, Download, FileImage, LoaderCircle, RotateCw, X,
} from 'lucide-react';
import { FeedbackTrigger } from '@/components/FeedbackEntry';
import { useHydrated } from '@/components/use-hydrated';
import { calendarFile } from '@/lib/hub/calendar-file';
import { downloadFile } from '@/lib/hub/tide-media';
import {
  assets, buildTemplate, cleanCard, designs, editIssue, eventForCalendar, fields,
  invitationDocument, invitationFile, lengthOf, previewCard, sampleCard, sides, type Field, type Invitation, type Side,
} from './contract';
import { Batch } from './Batch';
import css from './FoilStudio.module.css';

const faceName = {front:'正面',back:'背面'};
const prompt = [
  '给一家独立书店做一张可以私下发送的活动请柬。首帧就能读到活动、北京时间和会场，轻触翻到手写信的一面。允许改图案、称呼、寄语和署名。',
  '画一枚松鹤金墨印章。先画深松色纤维纸、重峦和水面，再把日轮、翎毛、边框和字放在独立金属版上。用 WebGL 的明暗刻出压痕。拖动时光从左上扫到右下，纸纹固定，刻线分别发亮，文字始终可读。给无 WebGL 的设备保留同一版画的平面反光。',
  '用一份排版代码制作编辑预览、离线 HTML、1440 × 2016 PNG。请柬允许收件人自己下载日历。关掉网络重新打开，验证两面、触摸、键盘、最长标题、特殊符号和时区，留三张同机位的光照对比。',
].join('\n\n');

function StudioNotes() {
  const dialog = useRef<HTMLDialogElement>(null);
  const copy = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState('');
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setMessage('已复制提示词');
    } catch {
      copy.current?.select();
      setMessage('请复制选中的文字');
    }
  }
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <BookOpenText size={18} aria-hidden="true"/><span>Astra 手记</span>
    </button>
    <dialog className={css.notes} ref={dialog} onClose={() => setMessage('')} aria-labelledby="foil-notes">
      <div className={css.notesHeading}>
        <h2 id="foil-notes">从 Astra 作品到流金请柬</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="关闭手记"><X size={20}/></button>
      </div>
      <p>GPT-6.3 Astra 的公开案例里，<a href="https://developers.openai.com/showcase/afterlight" target="_blank" rel="noreferrer">Afterlight</a> 把固定的光照烘进纹理，让反光跟着人走。
        <a href="https://developers.openai.com/showcase/the-bell-pond" target="_blank" rel="noreferrer">The Bell Pond</a> 用一次拖动控制光镜。
        <a href="https://www.reddit.com/r/ChatGPT/comments/1yncsbf/how_i_used_codex_astra_63_to_turn_an_illustration/" target="_blank" rel="noreferrer">LUNE 的创作者</a> 从一只纸蝶入手，给整条街定下纸艺质感。</p>
      <p>这次创作把这些方法用在一场读诗会。用代码画出三幅版画，分别印到纸面和金属层。手指移动时，浏览器按刻线高低计算光泽。你填的内容在本页排版，无需调用模型。</p>
      <label htmlFor="foil-prompt">试做一张自己的请柬</label>
      <textarea id="foil-prompt" rows={7} readOnly ref={copy} value={prompt}/>
      <div className={css.notesActions}>
        <span role="status">{message}</span>
        <button className={css.primary} type="button" onClick={copyPrompt}>复制提示词</button>
      </div>
    </dialog>
  </>;
}

function Emblem({ design }: { design: Invitation['design'] }) {
  return <svg width="56" height="35" viewBox="0 0 56 35" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">
    {design === 'pine' ? <>
      <circle cx="27.5" cy="14" r="10.3"/>
      <path d="M14.7 14a12.8 12.8 0 0 1 25.6 0M24 18c7-5 11-4 16-8l6 1-5 1-3 4-11 4M31 15 18 7l3 5-8-1 11 7-12 1 10 2c-2 4-6 6-10 8 8 .2 13-2 16-8l6-3M5 17h12M39 20h12M32 26h17M7 32h35" />
    </> : design === 'bloom' ? <>
      <path d="M28 19Q20 4 4 2q0 14 12 15c-8 3-4 12 2 11l4 4q5-5 6-13Q36 4 52 2q0 14-12 15c8 3 4 12-2 11l-4 4q-5-5-6-13ZM28 23v-9m0 1-4-9m4 9 4-9M8 6q6 10 20 13L18 27m30-21q-6 10-20 13l10 8"/>
      <circle cx="19" cy="22" r="1.4"/><circle cx="37" cy="22" r="1.4"/>
    </> : <>
      <circle cx="28" cy="17" r="12"/>
      <path d="M16 15C-8 27 4 30 28 21S66 3 39 10M18 24q16 0 19-14M23 28q11-2 15-11M9 5h6m-3-3v6M42 29h7m-3-4v7"/>
      <circle cx="48" cy="13" r="1.7" fill="currentColor"/>
    </>}
  </svg>;
}

type Pending = { id: number; side: Side; timer: number };

function Editor() {
  const [card,setCard] = useState(() => sampleCard());
  const [side,setSide] = useState<Side>('front');
  const [template,setTemplate] = useState('');
  const [attempt,retry] = useState(0);
  const [state,setState] = useState<'loading'|'ready'|'failed'>('loading');
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const port = useRef<MessagePort | null>(null);
  const pending = useRef<Pending | null>(null);
  const counter = useRef(0);
  const timeout = useRef(0);
  const issue = editIssue(card);
  const disabled = busy || state !== 'ready' || !!issue;

  useEffect(() => {
    const controller = new AbortController();
    timeout.current = window.setTimeout(() => {
      setState('failed');
      controller.abort();
    }, 25000);
    void Promise.all(assets.map(async name => {
      const response = await fetch('/assets/foil/' + name, {
        credentials: 'omit', redirect: 'error', signal: controller.signal,
      });
      if (!response.ok) throw Error('未能取得请柬模板');
      return response.text();
    })).then(resources => {
      if (!controller.signal.aborted) setTemplate(buildTemplate(resources));
    }).catch(() => {
      if (!controller.signal.aborted) setState('failed');
    });
    return () => {
      controller.abort();
      window.clearTimeout(timeout.current);
      if (pending.current) window.clearTimeout(pending.current.timer);
      port.current?.close();
    };
  },[attempt]);

  useEffect(() => {
    if (state === 'ready') port.current?.postMessage({type:'update', card:previewCard(card), side});
  },[card,side,state]);

  function connect(frame: HTMLIFrameElement) {
    port.current?.close();
    const channel = new MessageChannel();
    port.current = channel.port1;
    channel.port1.onmessage = ({data}) => {
      if (data.type === 'ready') {
        window.clearTimeout(timeout.current);
        setState('ready');
      } else if (data.type === 'failure') {
        if (pending.current) {
          window.clearTimeout(pending.current.timer);
          pending.current = null;
          setBusy(false);
        }
        setState('failed');
      } else if (data.type === 'side') {
        setSide(data.side);
      } else if (data.type === 'image' && pending.current && data.id === pending.current.id) {
        const {side,timer} = pending.current;
        window.clearTimeout(timer);
        pending.current = null;
        setBusy(false);
        if (data.blob?.type !== 'image/png' || !data.blob.size) {
          setError('图片生成失败，请重试或下载互动请柬。');
          return;
        }
        try {
          downloadFile(data.blob,'流金请柬-' + faceName[side] + '.png');
          setNotice('已生成' + faceName[side] + '图片，1440 × 2016 像素。');
        } catch {
          setError('无法下载图片，请允许浏览器下载后重试。');
        }
      }
    };
    // Only the port is transferred to this opaque, network-disabled sandbox.
    // No invitation or title is sent over the global message channel.
    frame.contentWindow?.postMessage('foil:connect-v1', '*', [channel.port2]);
  }

  function change(patch: Partial<Invitation>) {
    setCard(current => ({...current,...patch}));
    setError('');
    setNotice('');
  }

  function edition() {
    const final = cleanCard(card);
    return { card:final, calendar:calendarFile([eventForCalendar(final)],crypto.randomUUID()) };
  }

  function savePage() {
    if (disabled) return;
    setError('');
    try {
      downloadFile(invitationFile(template,edition()),'流金请柬.html');
      setNotice('请用浏览器打开 HTML。两面内容和日历都在文件里。');
    } catch {
      setError('无法下载请柬，请检查下载权限或先保存图片。');
    }
  }

  function saveImage() {
    if (disabled || pending.current || !port.current) return;
    setError('');
    setBusy(true);
    const id = ++counter.current;
    const timer = window.setTimeout(() => {
      pending.current = null;
      setBusy(false);
      setError('生成图片超时，请重试或下载互动请柬。');
    },25000);
    pending.current = {id,side,timer};
    port.current.postMessage({type:'image', id, side, card:cleanCard(card)});
  }

  function locate(field: Field) {
    setSide(field === 'title' || field === 'when' || field === 'venue' ? 'front' : 'back');
    requestAnimationFrame(() => document.getElementById('foil-' + field)?.focus());
  }

  return <div className={css.layout}>
    <section className={css.stage} aria-label="互动预览" aria-busy={state === 'loading'}>
      {state === 'failed' ? <div className={css.fault} role="alert">
        <p>请柬未能载入，已保留你的文字。</p>
        <button type="button" onClick={() => {
          setTemplate('');
          setState('loading');
          retry(v => v + 1);
        }}><RotateCw size={17} aria-hidden="true"/>重新载入</button>
      </div> : <>
        {state === 'loading' && <div className={css.preparing} role="status">正在铺纸…</div>}
        {template && <iframe title="请柬预览" referrerPolicy="no-referrer" sandbox="allow-scripts"
          onLoad={event => connect(event.currentTarget)} srcDoc={invitationDocument(template)}/>}
      </>}
    </section>
    <section className={css.editor} aria-label="制作请柬">
      <div className={css.patterns} role="group" aria-label="选择图案">
        {designs.map(({id,label}) => <button type="button" key={id} data-design={id} aria-pressed={card.design === id}
          onClick={() => change({design:id})} disabled={busy}>
          <Emblem design={id}/><span>{label}</span>
          {card.design === id && <Check size={17} className={css.selected} aria-hidden="true"/>}
        </button>)}
      </div>
      <div className={css.sides} role="group" aria-label="选择请柬一面">
        {(['front','back'] as const).map(face => <button key={face} type="button" aria-pressed={face === side}
          onClick={() => setSide(face)} disabled={busy}>
          {face === 'front' ? '正面 · 活动' : '背面 · 寄语'}
        </button>)}
      </div>
      <div className={css.fields}>
        {sides[side].map(key => {
          const field = fields[key];
          const optional = key === 'guest' || key === 'host';
          const input = {
            id:'foil-'+key, disabled:busy, value:card[key], 'aria-invalid':issue?.field === key,
            'aria-describedby':issue?.field === key ? 'foil-issue' : undefined,
            'aria-label': field.label, required:!optional,
            autoComplete:'off', maxLength:1536, spellCheck:false,
            onChange:(event: React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>) => change({[key]:event.target.value}),
          };
          return <label className={css.field} key={key}>
            <span>{field.label}{optional && <small>选填</small>}{key === 'when' && <small className={css.mobileTime}>北京时间</small>}</span>
            <small className={css.counter}>{key === 'when' ? '北京时间' : lengthOf(card[key]) + ' / ' + field.limit}</small>
            {key === 'note' ? <textarea {...input} rows={3}/> :
              <input {...input} type={key === 'when' ? 'datetime-local' : 'text'}/>}
          </label>;
        })}
      </div>
      <div className={css.actions}>
        <button className={css.primary} type="button" onClick={savePage} disabled={disabled}>
          <Download size={19} aria-hidden="true"/>下载互动请柬
        </button>
        <button type="button" onClick={saveImage} disabled={disabled}>
          {busy ? <LoaderCircle size={18} aria-hidden="true"/> : <FileImage size={18} aria-hidden="true"/>}
          {busy ? '生成中…' : '保存' + faceName[side] + '图'}
        </button>
        <Batch template={template} edition={edition} disabled={disabled} onSaved={count => {
          setError('');
          setNotice('已打包 ' + count + ' 份请柬。请解压后分别发送。');
        }}/>
      </div>
      {issue ? <p className={css.error} role="alert" id="foil-issue">
        <button type="button" onClick={() => locate(issue.field)}>{issue.message}点此修改</button>
      </p> : error ? <p className={css.error} role="alert">{error}</p> :
        <p className={css.caption} role="status">{notice || '文字不上传，刷新会清空。HTML 可离线翻阅。'}</p>}
    </section>
  </div>;
}

export default function FoilStudio() {
  const ready = useHydrated();
  return <main className={css.desk}>
    <header className={css.bar}>
      <Link href="/?space=portfolio" prefetch={false}><ArrowLeft size={19} aria-hidden="true"/>工作台</Link>
      <h1>流金请柬</h1>
      <StudioNotes/>
      <div data-inline-feedback=""><FeedbackTrigger/></div>
    </header>
    {ready ? <Editor/> : <div className={css.preparing} role="status">正在铺纸…</div>}
  </main>;
}
