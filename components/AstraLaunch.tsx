import {useEffect, useRef, useState} from 'react';
import {ArrowUpRight, BookOpen, Clapperboard, Copy, Mail, Check, ChevronDown, Download} from 'lucide-react';
import {books, bookInvitation, chapters, defaults, launchPlan, shots, type Assignment, type Book, type Plan} from '@/lib/astra/launch';
import {stills} from '@/lib/astra/launch-art';
import {downloadFile} from '@/lib/hub/tide-media';
import {designs, sampleCard} from './foil/contract';
import Player from './foil/Player';
import AstraSample from './AstraSample';
import css from './AstraLaunch.module.css';

const tasks = {
  shelf:{
    label:'试读原文', icon:BookOpen, option:'选择章节', choices:chapters,
    hint:'从这句话所在的章节读起，也可以下载全书。',
    day:24, author:'2600th',
    url:'https://www.reddit.com/r/aigamedev/comments/1yskilz/i_made_a_christmas_game_for_my_kids_using_gpt63/',
    method:'作者用 Astra 和 Three.js，让绘本的读者当上游戏主角。这次由你选一句话，走进它所在的章节。',
  },
  trailer:{
    label:'剪预告片', icon:Clapperboard, option:'预演分镜', choices:shots.map(shot => shot.label),
    hint:'剪辑台从试读原句开场，后两镜是本站的分镜建议。',
    day:23, author:'skyrams1894',
    url:'https://www.reddit.com/r/ChatGPT/comments/1yrkdb6/made_a_short_film_about_growing_up_in_india_using/',
    method:'作者用 Astra 为印度童年短片排分镜、写 Blender 运镜脚本。先选一句悬念，再让镜头靠近它。',
  },
  foil:{
    label:'做请柬', icon:Mail, option:'选择图案', choices:designs.map(design => design.label),
    hint:'轻触请柬看背面。带着书名和寄语继续编辑，改好示例时间和地点再发送。',
    day:27, author:'SanderGi',
    url:'https://www.reddit.com/r/codex/comments/1yv535o/i_gave_skydive_and_gpt63_astra_a_robot_arm_and/',
    method:'作者用可拖动的模型控制机械臂，让 Skydive 和 Astra 各试一次。这里也让物件本身当控件，拖动纸卡就能调光。',
  },
};

function Recipe({prompt,check}:{prompt:string; check:string}) {
  const details = useRef<HTMLDetailsElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [copied,setCopied] = useState<{text:string; ok:boolean} | null>(null);
  const feedback = copied?.text === prompt ? copied : null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied({text:prompt,ok:true});
    } catch {
      if (!details.current || area.current?.value !== prompt) return;
      details.current.open = true;
      area.current.focus();
      area.current.select();
      setCopied({text:prompt,ok:false});
    }
  }
  return <div className={css.recipe}>
    <button type="button" onClick={copy} aria-label="复制提示词" aria-live="polite">
      {feedback?.ok ? <><Check size={17}/>已复制</> : <><Copy size={16}/>复制提示词</>}
    </button>
    <details ref={details}>
      <summary>提示词与验收<ChevronDown size={15}/></summary>
      <p>{check}</p>
      {feedback?.ok === false && <p role="status">请手动复制选中的文字。</p>}
      <textarea aria-label="本站创作提示词" rows={7} ref={area} value={prompt} readOnly/>
    </details>
  </div>;
}

type Options = {motion:boolean; onClose():void};

function BookCard({book,pick,motion,onClose}:Options & {book:Book; pick:number}) {
  const [base] = useState(() => sampleCard());
  const card = {...base,...bookInvitation(book),design:designs[pick].id};
  return <Player card={card} className={css.paper} motion={motion} onEscape={onClose}/>;
}

function Takeaway({plan}:{plan:Plan}) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const version = useRef(0);
  useEffect(() => () => { version.current++; },[]);
  async function save() {
    const request = ++version.current;
    setBusy(true);
    setMessage('');
    try {
      const [{launchSheet},images] = await Promise.all([
        import('@/lib/astra/launch-sheet'),
        stills(plan.book,plan.choice.shelf).catch(() => undefined),
      ]);
      if (version.current !== request) return;
      const file = launchSheet(plan,window.location.origin,images);
      downloadFile(file,plan.book.title+'-首发方案.html');
      setMessage(images ? '已生成两页方案，含分镜和三份提示词。' : '插图暂不可用，已生成文字版。可重新下载图文版。');
    } catch {
      setMessage('方案生成失败。请检查网络和下载权限后重试。');
    } finally {
      if (version.current === request) setBusy(false);
    }
  }
  return <div className={css.takeaway}>
    <p role="status">{message || '方案收录所选章节、三镜草稿、请柬寄语和三份创作提示。'}</p>
    <button type="button" onClick={save} disabled={busy}><Download size={17}/>{busy?'正在装订…':'下载首发方案'}</button>
  </div>;
}

export default function AstraLaunch({motion,onClose}:Options) {
  const [book,setBook] = useState<Book>(books[0]);
  const [task,setTask] = useState<Assignment>('shelf');
  const [choice,setChoice] = useState(() => defaults(books[0],designs));
  const pick = choice[task];
  const current = tasks[task];
  const plan = launchPlan(book,choice,designs);
  const brief = plan[task];

  function choose(next:Book) {
    setBook(next);
    setChoice(defaults(next,designs));
  }

  return <section className={css.launch} aria-label="办一场新书首发">
    <div className={css.heading}>
      <h3>办一场新书首发</h3>
      <label>
        <select aria-label="选择作品" value={book.id}
          onChange={e => choose(books[e.target.selectedIndex])}>
          {books.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
        <ChevronDown size={18}/>
      </label>
    </div>
    <div className={css.tasks} role="group" aria-label="制作首发作品">
      {(Object.keys(tasks) as Assignment[]).map(id => {
        const {label,icon:Icon} = tasks[id];
        return <button type="button" key={id} onClick={() => setTask(id)} aria-pressed={task === id}>
          <Icon size={18}/>{label}
        </button>;
      })}
    </div>
    <div className={css.spread}>
      {task === 'foil' ? <BookCard book={book} pick={pick} motion={motion} onClose={onClose}/> :
        <AstraSample key={book.id+String(motion)} book={book} pick={pick} chapter={choice.shelf} motion={motion}
          subtitle={task==='trailer' ? brief.caption : undefined}/>}
      <div className={css.desk}>
        <div className={css.options} role="group" aria-label={current.option}>
          {current.choices.map((label,index) => <button type="button" key={label}
            aria-pressed={pick === index} onClick={() => setChoice({...choice,[task]:index})}>{label}</button>)}
        </div>
        <p className={css.caption} aria-live="polite">
          {task === 'trailer' ? plan.chapter+' · '+plan.shot.direction+'。' : brief.caption}
        </p>
        <p className={css.hint}>{current.hint}</p>
        <a className={css.action} target="_blank" rel="noopener noreferrer" href={brief.href}>
          {brief.button}<ArrowUpRight size={18}/>
        </a>
        <Recipe prompt={brief.prompt} check={brief.check}/>
        <div className={css.source}>
          <a href={current.url} target="_blank" rel="noopener noreferrer">
            12 月 {current.day} 日 · u/{current.author}<ArrowUpRight size={15}/>
          </a>
          {task === 'shelf' && <a href="https://developers.openai.com/showcase/the-plot-thickens"
            target="_blank" rel="noopener noreferrer">OpenAI 书店案例<ArrowUpRight size={15}/></a>}
          <p>{current.method}</p>
        </div>
      </div>
    </div>
    <Takeaway key={[book.id,choice.shelf,choice.trailer,choice.foil].join('-')} plan={plan}/>
    <p className={css.credit}>案例来自作者自述。本站由浏览器绘制样稿，预览无需调用模型。</p>
  </section>;
}
