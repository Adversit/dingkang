import {useState} from 'react';
import {ArrowDown, ArrowUp, Copy, Download, ExternalLink, Newspaper} from 'lucide-react';
import {renderReport} from '@/components/tool-report';
import {useToolExport} from '@/components/tool-draft';
import {moduleSignInPath} from '@/lib/hub/auth-path';
import {readClips, pressMarkdown, type Clip} from '../lib/press';

const sample = [
  'MDN 网络开发指南 https://developer.mozilla.org/zh-CN/docs/Learn_web_development',
  'W3C 无障碍设计模式 https://www.w3.org/WAI/ARIA/apg/patterns/',
  'Web 平台新特性 https://web.dev/baseline',
].join('\n');

export function PressMark() {
  return <div className="zl-press-mark" aria-hidden>
          <svg viewBox="0 0 330 144" fill="none" stroke="currentColor">
            {Array.from({length: 20}, (_,i) =>
              <path key={i} d={'M-12 '+(32+i*4)+'C80 '+(175-i*3)+' 178 '+(-86+i*6)+' 346 '+(49+i*4)} strokeWidth="2"/>)}
            <circle cx="228" cy="76" r="47" fill="#ff582f" stroke="none"/>
            <path d="m195 64 41-13 28 29-42 16Z" stroke="#fffdfa" strokeWidth="3"/>
            <path d="m195 75 27 29 42-15m-69-4 27 29 42-15" stroke="#fffdfa" strokeWidth="3" transform="translate(0 -1)"/>
          </svg>
        </div>;
}

export function PressActions({selected, title, temporary = false, sample = false, onDelivered}: {
  selected: Clip[]; title: string; temporary?: boolean; sample?: boolean;
  onDelivered?: (content:string)=>void;
}) {
  const markdown = pressMarkdown(title, selected, sample);
  const name = title.trim() || '知流选读';
  const {download, report, copy, message} = useToolExport(name+'.md', markdown, temporary, onDelivered);
  function bulletin() {
    const domains = new Set(selected.flatMap(clip=>clip.sources.map(url=>new URL(url).hostname)));
    const unlinked = selected.filter(clip=>!clip.sources.length).length;
    report(renderReport({
      design:'bulletin', label:'知流 · 专题简报', title:name,
      context:sample ? '示例素材' : '',
      facts:[selected.length+' 条选读', domains.size+' 个来源站点', ...(unlinked ? [unlinked+' 条未附链接'] : [])],
      rows:selected.map(clip=>({
        heading:clip.title, body:clip.summary || '', links:clip.sources,
        reference:clip.sources.length ? '' : '未附来源链接',
      })),
    }));
  }
  return <div className="zl-press-actions">
    <span role="status">{message || ('已选 '+selected.length+' 条')}</span>
    <button type="button" disabled={!selected.length} onClick={download} title="下载 Markdown 文件"><Download size={17}/>下载</button>
    <button type="button" disabled={!selected.length} onClick={copy}><Copy size={17}/>复制简报</button>
    <button type="button" disabled={!selected.length} onClick={bulletin} title="下载可离线打印的专题简报"><Newspaper size={17}/>网页版</button>
  </div>;
}

export function Press({restricted}: {restricted:boolean}) {
  const [title, setTitle] = useState('');
  const [material, setMaterial] = useState('');
  const [omit, setOmit] = useState<string[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const demo = !material.trim();
  const clips = readClips(demo ? sample : material);
  const byKey = new Map(clips.map(c => [c.key,c]));
  const rows = [...new Set([...order, ...byKey.keys()])].flatMap(key => byKey.get(key) || []);
  const selected = rows.filter(c => !omit.includes(c.key));

  function move(position: number, offset: number) {
    const keys = rows.map(c=>c.key);
    const other = position+offset;
    [keys[position], keys[other]] = [keys[other], keys[position]];
    setOrder(keys);
  }
  return <main className="zl-press">
    <header>
      <h1 className="zl-brand-group"><Newspaper aria-hidden/>知流</h1>
      {restricted ? <span>云端信源仅对站主开放</span> :
        <a href={moduleSignInPath('zhiliu-radar')} target="_top">登录工作空间</a>}
    </header>
    <section className="zl-columns">
      <div className="zl-copydesk">
        <PressMark/>
        <label htmlFor="zl-material">粘贴素材</label>
        <p>每行一条，重复的行会自动合并。</p>
        <textarea id="zl-material" value={material}
          onChange={e=>{
            const value = e.target.value;
            setMaterial(value);
            if (demo || !value.trim()) {setOrder([]);setOmit([]);}
          }}
          placeholder={'标题｜摘要  https://…\n也可直接粘贴笔记或 Markdown 链接'} />
        <p className="zl-private">只在本页编排，不会访问链接或上传素材。</p>
      </div>
      <div className="zl-proof">
        <div className="zl-proof-title">
          <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="知流选读" aria-label="简报标题" maxLength={80}/>
          {demo && <span>示例素材</span>}
        </div>
        <ol>
          {rows.map((item,i)=>{
            const on = !omit.includes(item.key);
            return <li key={item.key} className={on?'':'is-omitted'}>
              <label>
                <input type="checkbox" checked={on} onChange={()=>setOmit(on?[...omit,item.key]:omit.filter(k=>k!==item.key))}/>
                <b>{String(i+1).padStart(2,'0')}</b>
                <span>{item.title}</span>
              </label>
              <div className="zl-sort">
                <button type="button" disabled={i===0} onClick={()=>move(i,-1)} aria-label={'上移第'+(i+1)+'条'}><ArrowUp size={18}/></button>
                <button type="button" disabled={i===rows.length-1} onClick={()=>move(i,1)} aria-label={'下移第'+(i+1)+'条'}><ArrowDown size={18}/></button>
              </div>
              {item.summary && <p className="zl-clip-summary">{item.summary}</p>}
              {item.sources.length>0 && <div className="zl-sources">{item.sources.map((source,k)=>
                <a key={k} target="_blank" rel="noopener noreferrer" href={source} title={source}>{new URL(source).hostname} <ExternalLink size={14}/></a>)}</div>}
            </li>;
          })}
        </ol>
        <PressActions title={title} selected={selected} sample={demo} temporary={!demo || !!title.trim()}/>
      </div>
    </section>
  </main>;
}
