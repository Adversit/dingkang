'use client';

import type {CSSProperties, KeyboardEvent} from 'react';
import {House, MoonStar, Orbit, Sun} from 'lucide-react';
import {hubThemes, type HubTheme} from '@/lib/hub/theme';

const controls = {
  classic: {label:'经典', icon:Sun}, 'night-harbor': {label:'夜航', icon:MoonStar},
  kinetic: {label:'轨道', icon:Orbit}, cozy: {label:'暖居', icon:House},
};

export type HubThemeSwitcherProps = {
  theme: HubTheme;
  compact?: boolean;
  disabled?: boolean;
  onSelect(theme: HubTheme): void;
};

export default function HubThemeSwitcher({theme, compact, disabled, onSelect}: HubThemeSwitcherProps) {
  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + hubThemes.length) % hubThemes.length;
    onSelect(hubThemes[next]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  }
  return <div className="hub-theme-pill" role="radiogroup" aria-label="界面风格" data-compact={compact || undefined}
    style={{'--theme-index':hubThemes.findIndex(item=>item.id===theme.id)} as CSSProperties}>
    {hubThemes.map((item,index)=>{
      const {label,icon:Icon}=controls[item.id];
      return <button type="button" key={item.id} role="radio" aria-checked={theme.id===item.id}
        tabIndex={theme.id===item.id?0:-1} aria-label={'切换为'+item.name} title={item.name} disabled={disabled}
        onClick={()=>onSelect(item)} onKeyDown={event=>move(event,index)}><Icon size={14}/><span>{label}</span></button>;
    })}
  </div>;
}
