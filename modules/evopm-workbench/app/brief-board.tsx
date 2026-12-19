import {useRef, useState} from 'react';
import {Braces, ClipboardCopy, Download, FileText, ListPlus, PencilLine} from 'lucide-react';
import {moduleSignInPath} from '@/lib/hub/auth-path';
import {renderReport} from '@/components/tool-report';
import {useToolExport} from '@/components/tool-draft';
import {groups, parseBrief, type BriefGroup} from '../lib/brief';

const example = '在地铁里离线记下灵感\n用户：通勤的写作者\n一键新建便签，自动记录时间\n验收：飞行模式下关闭再打开，原文仍在\n暂不做：跨设备同步';

export function Blueprint() {
  return <svg className="sk-blueprint" viewBox="0 0 254 152" fill="none" aria-hidden>
    <g stroke="#a2bcff" opacity=".7" strokeDasharray="3 4">
      <path d="M9 74 144 9l99 48M18 97l103 50 125-62M38 62v43m91-92v136M219 50v59"/>
      <path d="m10 35 224 107M13 131 227 18"/>
    </g>
    {[39,19,0].map((y,i) => <g key={y} transform={'translate(0 '+y+')'}>
      <path d="M47 62v6l82 37 84-39v-6" fill="#28499c" stroke="#bed1ff"/>
      <path d="m47 62 82 37 84-39-84-38Z" fill={i===2?'#e9f4ff':'#526ed8'} stroke="#dbe6ff" />
    </g>)}
    <g stroke="#224bbb" strokeWidth="3">
      <path d="m85 66 49-22m-35 28 45-21m-34 27 29-13"/>
      <path d="m151 65 17-8 10 5-17 8z" fill="#a9f4ce"/>
    </g>
    <g fill="#c9fa8b">{[[48,62],[213,60],[129,99],[129,22]].map(([x,y])=><circle key={y} cx={x} cy={y} r="3.5"/>)}</g>
  </svg>;
}

export default function BriefBoard({restricted}: {restricted: boolean}) {
  const [source, setSource] = useState('');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const {sections, markdown, count} = parseBrief(source, title);
  const name = title.trim() || '需求简报';
  const {download, report, copy, message} = useToolExport(name+'.md', markdown,
    (!!sections.length && source !== example) || !!title.trim());

  function handoff() {
    const rows = sections.flatMap(section=>section.rows.filter(row=>!row.excluded));
    const checks = rows.filter(row=>row.group === '验收').length;
    const missing = ['目标','用户','功能','验收'].filter(group=>!rows.some(row=>row.group===group));
    report(renderReport({
      design: 'brief', label: 'SpecKit 研发台 · 需求简报', title: name,
      context: missing.length ? '评审前待补充　' + missing.join('、') : '目标、用户、功能与验收均已列出，待评审。',
      facts: ['共 '+count+' 条', '验收 '+checks+' 项', source===example ? '示例需求' : '按本页原文整理'],
      rows: rows.map(row=>({
        heading: row.group, body: (row.group==='验收' ? '□　' : '') + row.value,
        reference:'原稿第 '+(row.index+1)+' 行',
      })),
    }));
  }

  function insert(group: BriefGroup) {
    setSource(source.trimEnd() + (source.trim() ? '\n' : '') + group + '：');
    editor.current?.focus();
    requestAnimationFrame(() => {
      const field = editor.current;
      if (field) field.setSelectionRange(field.value.length, field.value.length);
    });
  }
  function updateLine(index: number, excluded: boolean, line?: string) {
    const lines = source.split('\n');
    lines[index] = (excluded ? '[略] ' : '') + (line ?? lines[index].replace(/^\[略\]\s+/, ''));
    setSource(lines.join('\n'));
  }
  return <main className="sk-desk">
    <header>
      <div className="sk-brand"><Braces size={26}/><h1>SpecKit 研发台</h1></div>
      {restricted ? <span>项目同步仅对站主开放</span> :
        <a target="_top" href={moduleSignInPath('evopm-workbench')}>登录工作空间</a>}
    </header>
    <div className="sk-desk-grid">
      <section className="sk-drawing">
        <div className="sk-intro">
          <div><h2><label htmlFor="brief-source">写下需求</label></h2>
            <p>每行一条，按关键词分类。</p></div>
          <Blueprint />
        </div>
        <textarea ref={editor} id="brief-source" value={source} placeholder={'例如：让便签离线可用\n验收：关掉网络后仍能读写'}
          onChange={e=>setSource(e.target.value)} aria-describedby="brief-lifetime" />
        <div className="sk-helpers">
          {!source.trim() && <button type="button" onClick={()=>{setSource(example); editor.current?.focus();}}>
            <PencilLine size={16}/>填入示例</button>}
          {(['用户', '验收', '暂不做'] as const).map(group =>
            <button key={group} type="button" onClick={()=>insert(group)}><ListPlus size={16}/>{group}</button>)}
        </div>
        <p id="brief-lifetime">内容只留在本页，离开前请下载或复制。</p>
      </section>
      <section className="sk-sheet" aria-label="需求简报">
        <div className="sk-sheet-head">
          <label><input aria-label="项目简报标题" maxLength={70} value={title}
            placeholder="需求简报" onChange={e=>setTitle(e.target.value)}/><PencilLine aria-hidden size={17}/></label>
          <button type="button" className="sk-btn is-small" onClick={()=>setCode(!code)} aria-pressed={code}>
            {code ? <><FileText size={17}/>分组预览</> : <><Braces size={17}/>Markdown</>}
          </button>
        </div>
        <div className="sk-sheet-content">
          {!sections.length ? <div className="sk-guide">
            <h3>目标</h3><p>第一行写要解决的问题。</p>
            <h3>功能</h3><p>接着写操作，每条都能调整分类。</p>
            <h3>验收</h3><p>用「验收：」开头，生成待勾选清单。</p>
          </div> : code ? <pre>{markdown || '切换至分组预览，勾选要导出的内容。'}</pre> :
            sections.map(({group,rows})=><div key={group} className="sk-group">
              {rows.map(({index,value,excluded})=><div key={index} className={excluded?'sk-excluded':''}>
                <input aria-label={'导出第'+(index+1)+'行'} type="checkbox" checked={!excluded}
                  onChange={e=>updateLine(index,!e.target.checked)}/>
                <select aria-label={'第'+(index+1)+'行分类'} value={group}
                  onChange={e=>updateLine(index,excluded,e.target.value+'：'+value)}>
                  {groups.map(k=><option key={k}>{k}</option>)}
                </select>
                <p>{value}</p>
              </div>)}
            </div>)}
        </div>
        <footer>
          <span role="status">{message||count+' 条'}</span>
          <button className="sk-btn" disabled={!count} onClick={copy}><ClipboardCopy size={16}/>复制</button>
          <button className="sk-btn" disabled={!count} onClick={download} title="Markdown 格式"><Download size={17}/>下载简报</button>
          <button className="sk-btn is-primary" disabled={!count} onClick={handoff} title="可离线打印的网页"><FileText size={17}/>交付报告</button>
        </footer>
      </section>
    </div>
  </main>;
}
