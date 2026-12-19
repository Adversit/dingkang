import {ArrowUpRight, Play} from 'lucide-react';
import {films, type Action} from '@/lib/astra/instrument';
import AstraDialog from './AstraDialog';
import styles from './AstraStudio.module.css';

const works = [
  {
    date: '12 月 13 日', title: '让光照进泳池', author: 'OpenAI · Thomas Ricouard',
    href: 'https://developers.openai.com/blog/building-afterlight-with-astra',
    text: 'Astra 把光的反弹写成代码。你沿着泳池走，积水里的窗影也跟着动。转动珐琅镜，看看同一束光能照亮哪些花纹。',
  },
  {
    date: '12 月 14 日', title: '把一首歌写成代码', author: 'Hacker News · jameswlepage',
    href: 'https://news.ycombinator.com/item?id=50884859',
    text: '128 的作者让 Astra 用代码作曲。拧动放大器旋钮，代码和声音一起变。点第三个琴键，听听旋律哪里变了。',
  },
  {
    date: '12 月 17 日', title: '拨动黑洞旁的光', author: 'Reddit · u/therewasgirl',
    href: 'https://www.reddit.com/r/vibecoding/comments/1yn9gr4/built_astra_xi_with_gpt63_interactive_webgl_2/',
    text: 'Astra XI 作者做了 11 版，移动视角能看到远处的星体变成弧线。在百鸟镜上划过，寻找一朵藏起来的花。',
  },
];

const lessons = {
  persistent: {
    title: 'Persistent 怎样接着做？',
    steps: [
      ['先定终点', '告诉 Codex 想得到什么、哪些事不能做、怎么算完成。这里的任务是写一段八拍慢曲。'],
      ['边做边调整', '它会检查进展，继续处理还没做完的部分。试试写到第三拍时点“改成快曲”。'],
      ['回头核对', '万花琴会按新要求补改前几拍，核对完就停。你也可以随时停止，保留已经写好的旋律。'],
    ],
    note: '实际使用 Persistent 可能更快用完额度。这里用本地乐谱模拟，无需调用模型。',
    href: 'https://learn.chatgpt.com/docs/long-running-work',
    button: '试着编一段慢曲',
    action: {type: 'arrange', mood: 'slow'},
  },
  skydive: {
    title: 'Skydive 怎么听懂口令？',
    steps: [
      ['边听边看', '电脑把连续的屏幕画面送给模型。你说话时，声音也会切成一小段一小段，同时送进去。'],
      ['边做边观察', '它可以一边听你说，一边找到目标并操作。屏幕上的变化会告诉它，下一步该做什么。'],
      ['随时接手', '点下方按钮，看它找到调速杆。拖动滑块接管，或者点“改第三拍”让它改做另一件事。'],
    ],
    note: '这里用预设口令模拟，只操作万花琴，不录音、不获取桌面画面。',
    href: 'https://openai.com/index/meet-skydive/',
    button: '试着调节速度',
    action: {type: 'cue', target: 'tempo'},
  },
} as const;

export type Exhibition = 'works' | keyof typeof lessons;
type Props = {view: Exhibition; onClose(): void; onTry(action: Action): void};

export default function AstraWorks({view, onClose, onTry}: Props) {
  const lesson = view === 'works' ? null : lessons[view];
  return <AstraDialog title={lesson?.title ?? 'GPT-6.3 Astra 本周作品'}
    closeLabel={lesson ? '关闭原理说明' : '关闭本周作品'} onClose={onClose}>
      {lesson ? <>
        <ol className={styles.steps}>{lesson.steps.map(([heading, body]) =>
          <li key={heading}><h3>{heading}</h3><p>{body}</p></li>)}
        </ol>
        <footer>{lesson.note}
          <a href={lesson.href} target="_blank" rel="noopener noreferrer">官方说明<ArrowUpRight size={15}/></a>
        </footer>
        <div className={styles.controls}>
          <button type="button" className={styles.primary} onClick={() => onTry(lesson.action)}>
            <Play size={16} fill="currentColor"/>{lesson.button}
          </button>
        </div>
      </> : <>
      <p>2026 年 12 月 13 至 19 日 · 点作者看原作，点试听载入本站旋律。</p>
      {works.map(({date, title, author, href, text}, i) =>
        <article key={href}>
          <div>
            <h3>{title}</h3>
            <p>{text}</p>
            <div className={styles.byline}>{date}
              <a href={href} target="_blank" rel="noopener noreferrer">{author}<ArrowUpRight size={15}/></a>
            </div>
          </div>
          <button type="button" onClick={() => onTry({type: 'preset', index: i})} aria-label={'试听' + films[i].name}>
            <i className={styles.sample} data-sample={i}/><Play size={14} fill="currentColor"/>试听
          </button>
        </article>)}
      <footer>镜片原图来自
        <a href="https://www.clevelandart.org/open-access" target="_blank" rel="noopener noreferrer">克利夫兰美术馆</a>（CC0）
        <div>{films.map(f => <a href={'https://www.clevelandart.org/art/' + f.art}
          key={f.art} target="_blank" rel="noopener noreferrer">{f.title}<ArrowUpRight size={14}/></a>)}</div>
      </footer>
      </>}
  </AstraDialog>;
}
