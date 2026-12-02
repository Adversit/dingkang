'use client';

import {useEffect, useRef, useState} from 'react';
import {Command} from 'cmdk';
import {ArrowUpRight, CalendarDays, Check, FolderOpen, Gamepad2, Search, Sparkles, Star, X} from 'lucide-react';
import {categories, modules, type HubModule} from '@/lib/hub/catalog';
import {hubThemes, type HubThemeId} from '@/lib/hub/theme';

type Props = {
  disabled: boolean;
  recentIds: readonly string[];
  onClose(): void;
  onLaunch(module: HubModule): void;
  onSection(section: string): void;
  currentTheme: HubThemeId;
  onTheme(theme: HubThemeId): void;
  onToday(): void;
  onMotion(): void;
  motionDisabled: boolean;
};

const actions = [
  {name: '工作台', section: 'all', icon: Search},
  {name: '我的收藏', section: 'favorites', icon: Star},
  {name: '游戏大厅', section: 'games', icon: Gamepad2},
  {name: '数据中心', section: 'data', icon: FolderOpen},
];

const themeCommands = {classic:'经典 · 日光几何', 'night-harbor':'夜航 · 海港水光', kinetic:'轨道 · 脉冲回旋', cozy:'暖居 · 可探索海岛'};
const initials: Record<string,string> = {
  'evopm-workbench':'speckit yf gzt yf gzt yfgzt', 'novel-studio':'ai xsgf xiaoshuo',
  'zhiliu-radar':'zl zhiliu', 'zhizheng-research':'zz zhizheng', 'agent-architecture-journey':'agent jgsys jiagou',
  'wandeng-evening':'wd wandeng', 'jlu-campus':'jdxymy', 'cloudrush-runner':'zfql', 'starfall-creature-isles':'xytx',
  'pocket-arcade-ten':'kdylc', 'yourwar-battle-forge':'ndzz', 'mistbound-letters':'whlx', 'moonlit-immortal-chronicle':'yxwxl',
  'yunque-sanguo':'yqsg', 'roommate-housekeeper':'tz', 'aipm-studio-dk':'aipm', 'ai-dev-collaboration-workbench':'aifyxz',
};

export default function HubCommandPalette({disabled, recentIds, currentTheme, onClose, onLaunch, onSection, onTheme, onToday, onMotion, motionDisabled}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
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
      disabled={disabled} onSelect={() => choose(() => onLaunch(module))}>
      <span>{module.name}</span><ArrowUpRight size={16} aria-hidden="true"/>
    </Command.Item>;
  }

  return <dialog ref={dialog} className="hub-command-dialog" aria-label="工作空间命令面板"
    onCancel={event => {event.preventDefault(); onClose();}}
    onClick={event => {if (event.target === dialog.current) onClose();}}>
    <Command loop label="查找应用或操作" className="hub-command-surface">
      <div className="hub-command-input">
        <Search size={22} aria-hidden="true"/>
        <Command.Input ref={input} value={query} onValueChange={setQuery} placeholder="搜索应用或操作…" />
        <button type="button" aria-label="关闭命令面板" onClick={onClose}><X size={20}/></button>
      </div>
      <Command.List label="搜索结果">
        <Command.Empty>没有匹配的应用或操作。</Command.Empty>
        {!query.trim() && recent.length > 0 && <Command.Group heading="最近使用">{recent.map(item)}</Command.Group>}
        <Command.Group heading="工作空间">{actions.map(action =>
          <Command.Item key={action.section} value={action.name} disabled={disabled}
            onSelect={() => choose(() => onSection(action.section))}>
            <span><action.icon size={16}/>{action.name}</span><ArrowUpRight size={16} aria-hidden="true"/>
          </Command.Item>)}
          <Command.Item value="记下今日计划" keywords={['日历','计划','calendar','jhrl']} disabled={disabled} onSelect={() => choose(onToday)}>
            <span><CalendarDays size={16}/>记下今日计划</span><ArrowUpRight size={16}/>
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
        {categories.map(category => {
          const entries = active.filter(module => module.category === category.id && (query.trim() || !recent.includes(module)));
          return entries.length > 0 && <Command.Group key={category.id} heading={category.name}>{entries.map(item)}</Command.Group>;
        })}
        {query.trim() && <Command.Group heading="历史归档">{modules.filter(module => module.archived).map(item)}</Command.Group>}
      </Command.List>
    </Command>
  </dialog>;
}
