'use client';

import {useEffect, useRef, useState} from 'react';
import {Command,defaultFilter} from 'cmdk';
import {matchesAction,matchesPurpose} from '@/lib/hub/launchpad';
import type {CalendarShortcut} from '@/lib/hub/calendar-intent';
import {findPublication} from '@/lib/hub/public-works';
import {shortGames} from '@/lib/short-games/registry';
import {ArrowUpRight, CalendarDays, Check, FolderOpen, Gamepad2, Search, Sparkles, Star, X} from 'lucide-react';
import {hubSpaces, modules, type HubModule} from '@/lib/hub/catalog';
import {hubThemes, type HubThemeId} from '@/lib/hub/theme';

type Props = {
  disabled: boolean;
  recentIds: readonly string[];
  onClose(): void;
  onLaunch(module: HubModule,query?:string): void;
  onSection(section: string): void;
  currentTheme: HubThemeId;
  onTheme(theme: HubThemeId): void;
  calendarShortcut: CalendarShortcut;
  onToday(): void;
  onMotion(): void;
  motionDisabled: boolean;
};

const actions = [
  {name: '工作台', section: 'all', icon: Search},
  {name: '我的收藏', section: 'favorites', icon: Star},
  {name: '个人管理', section: 'personal', icon: CalendarDays},
  {name: '技术作品集', section: 'portfolio', icon: Sparkles},
  {name: '游戏与 Demo · 游戏大厅', section: 'play', icon: Gamepad2},
  {name: '潮汐灯港 · 海岛益智', section: 'lantern', icon: Gamepad2},
  {name: 'Astra 万花琴 · 图片演奏', section: 'astra', icon: Sparkles},
  {name: '手摇八音盒 · 打孔纸谱', section: 'music-box', icon: Sparkles},
  {name: '音乐瓷 · 八拍做瓷器', section: 'porcelain', icon: Sparkles},
  {name: '光蝶星云 · 光绘请柬', section: 'bloom', icon: Sparkles},
  {name: '动态工坊 · 短片与动图', section: 'motion-studio', icon: Sparkles},
  {name: '潮汐剧场 · 动画片头', section: 'tide', icon: Sparkles},
  {name: '数据中心', section: 'data', icon: FolderOpen},
];

const themeCommands = {classic:'经典 · 日光几何', 'night-harbor':'夜航 · 海港水光', kinetic:'轨道 · 脉冲回旋', cozy:'暖居 · 可探索海岛'};
const initials: Record<string,string> = {
  'evopm-workbench':'speckit yf gzt yf gzt yfgzt', 'novel-studio':'ai xsgf xiaoshuo',
  'zhiliu-radar':'zl zhiliu', 'zhizheng-research':'zz zhizheng', 'agent-architecture-journey':'agent jgsys jiagou',
  'wandeng-evening':'wd wandeng', 'jlu-campus':'jdxymy', 'xilizhuang-koutou':'xlz ktj xilizhuang koutou', 'starfall-creature-isles':'xydjy xytx',
  'pocket-arcade-ten':'xhsz kdylc', 'mistbound-letters':'dtyh whlx',
  'roommate-housekeeper':'tz', 'aipm-studio-dk':'aipm', 'ai-dev-collaboration-workbench':'aifyxz',
};

export default function HubCommandPalette({disabled, recentIds, currentTheme, onClose, onLaunch, onSection, onTheme, onToday, calendarShortcut, onMotion, motionDisabled}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const capture=calendarShortcut(query);
  const publication=capture?undefined:findPublication(query);
  const active = modules.filter(module => !module.archived);
  const recent = recentIds.flatMap(id => active.filter(module => module.id === id)).slice(0, 3);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    element.showModal();
    input.current?.focus({preventScroll: true});
    return () => {
      element.close();
      if (document.activeElement !== document.body) return;
      const opener = previous instanceof HTMLElement && previous !== document.body && previous.isConnected
        ? previous : document.querySelector<HTMLElement>('.hub-command-trigger');
      opener?.focus({preventScroll: true});
    };
  }, []);

  function choose(action: () => void) {
    if (disabled) return;
    onClose();
    action();
  }

  function item(module: HubModule) {
    return <Command.Item key={module.id} value={module.id} keywords={[module.name, module.subtitle, module.description, initials[module.id] || '']}
      disabled={disabled} onSelect={() => choose(() => onLaunch(module,query))}>
      <span>{module.name}</span><ArrowUpRight size={16} aria-hidden="true"/>
    </Command.Item>;
  }

  return <dialog ref={dialog} className="hub-command-dialog" aria-label="工作空间命令面板"
    onCancel={event => {event.preventDefault(); onClose();}}
    onClick={event => {if (event.target === dialog.current) onClose();}}>
    <Command loop filter={(value,search,keywords)=>{
      if(value==='calendar-capture'||value==='public-work')return 1;
      if(publication)return 0;
      const entry=modules.find(item=>item.id===value);
      const action=actions.find(item=>item.name===value);
      if((entry&&matchesPurpose(entry,search,shortGames))||(action&&matchesAction(action.section,search)))return 1;
      return defaultFilter(value,search,keywords);
    }} label="查找应用或操作" className="hub-command-surface">
      <div className="hub-command-input">
        <Search size={22} aria-hidden="true"/>
        <Command.Input ref={input} value={query} onValueChange={setQuery} placeholder="搜索应用或操作…" />
        <button type="button" aria-label="关闭命令面板" onClick={onClose}><X size={20}/></button>
      </div>
      <Command.List label="搜索结果">
        <Command.Empty>没有匹配的应用或操作。</Command.Empty>
        {publication&&<Command.Item value="public-work" disabled={disabled}
          onSelect={()=>choose(()=>window.open(publication.href,'_blank','noopener,noreferrer'))}>
          <span>{publication.label}</span><ArrowUpRight size={16} aria-hidden="true"/>
        </Command.Item>}
        {capture&&<Command.Item value="calendar-capture" disabled={disabled||!capture.open}
          onSelect={()=>{if(capture.open)choose(capture.open);}}>
          <span><CalendarDays size={16}/>{capture.label}</span>{capture.open&&<ArrowUpRight size={16}/>}
        </Command.Item>}
        {!query.trim() && recent.length > 0 && <Command.Group heading="最近使用">{recent.map(item)}</Command.Group>}
        <Command.Group heading="工作空间">{actions.map(action =>
          <Command.Item key={action.section} value={action.name} disabled={disabled}
            onSelect={() => choose(() => onSection(action.section))}>
            <span><action.icon size={16}/>{action.name}</span><ArrowUpRight size={16} aria-hidden="true"/>
          </Command.Item>)}
          <Command.Item value="记下今日计划" aria-label="记下今日计划" keywords={['日历','计划','calendar','jhrl']} disabled={disabled} onSelect={() => choose(onToday)}>
            <span><CalendarDays size={16}/>记下今日计划</span>{!query.trim()&&<span className="hub-calendar-example">试试「明天 9 点开会」</span>}<ArrowUpRight size={16}/>
          </Command.Item>
          <Command.Item value="切换动效" disabled={disabled || motionDisabled} onSelect={() => choose(onMotion)}>
            <span><Sparkles size={16}/>切换动效</span><ArrowUpRight size={16}/>
          </Command.Item>
        </Command.Group>
        <Command.Group heading="切换界面风格">{hubThemes.map(theme =>
          <Command.Item key={theme.id} value={themeCommands[theme.id]} keywords={['主题','风格',theme.id,theme.name]}
            disabled={disabled} onSelect={() => choose(() => onTheme(theme.id))}>
            <span>{themeCommands[theme.id]}</span>{currentTheme === theme.id && <Check size={16} aria-label="当前风格"/>}
          </Command.Item>)}</Command.Group>
        {hubSpaces.map(category => {
          const entries = active.filter(module => module.space === category.id && (query.trim() || !recent.includes(module)));
          return entries.length > 0 && <Command.Group key={category.id} heading={category.name}>{entries.map(item)}</Command.Group>;
        })}
        {query.trim() && <Command.Group heading="历史归档">{modules.filter(module => module.archived && module.category !== 'games').map(item)}</Command.Group>}
      </Command.List>
    </Command>
  </dialog>;
}
