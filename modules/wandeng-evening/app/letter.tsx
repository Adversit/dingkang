'use client';

import {useRef, useState} from 'react';
import {Cloud, CloudRain, Download, Feather, LampDesk, Moon, RefreshCw, Sun, Wind} from 'lucide-react';
import {moduleSignInPath} from '@/lib/hub/auth-path';
import {useToolExport} from '@/components/tool-draft';

const moods = [
  {face:Sun, label:'很不错', prompt:'今天最想回味的一个瞬间是什么？'},
  {face:Moon, label:'还平静', prompt:'今天有什么小事，值得明天再做一遍？'},
  {face:Cloud, label:'有点累', prompt:'如果明天能少做一件事，你会放下什么？'},
  {face:CloudRain, label:'不太好', prompt:'今天有什么想说，却没机会说完的话？'},
  {face:Wind, label:'说不清', prompt:'如果用一种天气来形容今天，会是什么？'},
];

const prompts = ['今天，有哪一刻想留住？', '想给明早的自己留一句什么话？', '今天听到的哪句话还留在心里？', '有什么事，你愿意慢慢来？'];

export function localDay() {
  return new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Shanghai'}).format(new Date());
}

export function useLetter() {
  const [body, setBody] = useState('');
  const [mood, setMood] = useState('');
  const [date, setDate] = useState(localDay);
  const id = useRef('');
  const content = ['# 晚灯 · '+date, mood && '心情　'+mood, body].filter(Boolean).join('\n\n');
  const {download, message} = useToolExport('晚灯-'+date+'.md', content, !!body.trim());
  function payload() {
    id.current ||= crypto.randomUUID();
    return {
      action:'page.save', id:id.current, mood, date, sources:[],
      title: Array.from(body.trim().split('\n')[0]).slice(0,30).join(''),
      content:body,
    };
  }
  function clear() {
    setBody('');
    setMood('');
    id.current = '';
    setDate(localDay());
  }
  return {date, body, setBody, mood, setMood, download, message, payload, clear};
}

type LetterProps = {
  draft: ReturnType<typeof useLetter>;
  onSave?: () => void;
  historyEnabled?: boolean;
  saving?: boolean;
};

export function Letter({draft,onSave,historyEnabled,saving}: LetterProps) {
  const [index,setIndex] = useState(0);
  const [lit,setLit] = useState(true);
  const prompt = index ? prompts[index] : moods.find(item => item.label===draft.mood)?.prompt || prompts[0];
  const date = new Date(draft.date+'T12:00:00+08:00').toLocaleDateString('zh-CN',{
    month:'long', day:'numeric', weekday:'long', timeZone:'Asia/Shanghai',
  });
  return <div className={'wd-room'+(lit?'':' is-dim')}>
    <section className="wd-letter" aria-label="今天的手账">
      <header>
        <h1><Feather size={23}/>写一页手账</h1>
        <time dateTime={draft.date}>{date}</time>
      </header>
      <div className="wd-moods" role="group" aria-label="今天的心情，可不选">
        {moods.map(({face:Icon,label})=><button type="button" key={label}
          aria-pressed={draft.mood===label} disabled={saving}
          onClick={()=>{draft.setMood(draft.mood===label?'':label);setIndex(0);}}>
          <Icon size={23}/>{label}
        </button>)}
      </div>
      <div className="wd-prompt">
        <label htmlFor="wd-diary" aria-live="polite">{prompt}</label>
        <button type="button" onClick={()=>setIndex(i=>(i+1)%prompts.length)}><RefreshCw size={15}/>换一句</button>
      </div>
      <textarea id="wd-diary" placeholder="从这里写起…" maxLength={12000} disabled={saving} value={draft.body}
        onChange={e=>draft.setBody(e.target.value)} aria-label="手账正文" autoComplete="off" spellCheck="false"/>
      <footer>
        <p role="status">{draft.message || (onSave ?
          historyEnabled ? '保存到个人手账，不加入对话记忆。' : '手账保存已关闭，可在设置中开启。' :
          '文字只留在本页，离开前请下载。')}</p>
        <button type="button" className={onSave && historyEnabled ? 'wd-secondary' : 'wd-save'}
          onClick={draft.download} disabled={!draft.body.trim()}><Download size={17}/>{onSave && historyEnabled ? '下载' : '下载手账'}</button>
        {onSave && historyEnabled && <button type="button" className="wd-save" onClick={onSave}
          disabled={saving || !draft.body.trim()}>{saving ? '保存中…' : '保存手账'}</button>}
      </footer>
    </section>
    <button type="button" className="wd-lamp" aria-pressed={lit} onClick={()=>setLit(!lit)}>
      <LampDesk size={19}/>{lit ? '调暗灯光' : '调亮灯光'}
    </button>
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
