import {useId} from 'react';
import type {HubThemeId} from '@/lib/hub/theme';
import s from './WorkspaceCalendarPlanner.module.css';

// All the hands and highlighted minute arcs point at the proposed start, not the device time.
function Dial({start,ink,accent}:{start:string;ink:string;accent:string}) {
  const [hour,minute]=start.split(':').map(Number);
  return <g fill="none" stroke={ink}>
    <circle r="42" opacity=".35"/>
    {Array.from({length:12},(_,i)=><path key={i} d="M0 -39v5" strokeWidth="2" transform={'rotate('+i*30+')'}/>)}
    <path d="M0 -45A45 45 0 0 1 0 45" transform={'rotate('+minute*6+')'}
      stroke={accent} strokeWidth="4" strokeLinecap="round"/>
    <g strokeLinecap="round">
      <path d="M0 3V-20" strokeWidth="4.5" transform={'rotate('+(hour*30+minute/2)+')'}/>
      <path d="M0 5V-30" strokeWidth="2.5" transform={'rotate('+minute*6+')'}/>
    </g>
    <circle r="3.8" fill={accent} strokeWidth="1.5"/>
  </g>;
}

function Blueprint({time}:{time:string}) {
  return <svg className={s.art} viewBox="0 0 180 144" fill="none" stroke="currentColor" aria-hidden="true">
    <g strokeWidth=".8" opacity=".58">
      <path d="M-12 72h200M111 0v144M6 17h179M12 127h180M56 0v144M166 0v144"/>
      <path d="M57 5H8m47-3 3 3-3 3M8 2 5 5l3 3M5 0v13M58 110 22 75v-6H0"/>
      <path d="M22 17v5m6-5v3m6-3v3m6-3v3m6-3v3M19 114h15m-15 5h12M5 117h8m-4-4v8"/>
      <circle cx="111" cy="72" r="67" strokeDasharray="12 3 1 3"/>
      <path d="m34 0 143 144m-143 0L177 0" strokeDasharray="3 3"/>
    </g>
    <g transform="translate(111 72)">
      <circle r="56" fill="#1b4883" strokeWidth="1.5"/>
      <circle r="51" strokeDasharray="1 3"/>
      <Dial start={time} ink="#f6fbff" accent="#ffb940"/>
    </g>
  </svg>;
}

function Observatory({time}:{time:string}) {
  const id=useId();
  return <svg className={s.art} viewBox="0 0 180 144" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2=".6" y2="1">
        <stop stopColor="#effaff"/><stop offset=".21" stopColor="#929ddf"/>
        <stop offset=".36" stopColor="#fafaff"/><stop offset=".57" stopColor="#bbd9f7"/>
        <stop offset=".78" stopColor="#7e81d2"/><stop offset="1" stopColor="#cedffa"/>
      </linearGradient>
      <radialGradient id={id+'p'} cx=".29" cy=".17" r=".78">
        <stop stopColor="white"/><stop offset=".55" stopColor="#ffd480"/><stop offset="1" stopColor="#ec6a28"/>
      </radialGradient>
    </defs>
    <g transform="translate(100 71) rotate(-19)" fill="none">
      <ellipse rx="93" ry="38" stroke="#a5a5e6" strokeDasharray="1 3"/>
      <ellipse rx="88" ry="26" stroke={'url(#'+id+')'} strokeWidth="5"/>
    </g>
    <g transform="translate(101 72)">
      <ellipse cx="3" cy="6" rx="54" ry="53" fill="#939adf"/>
      <circle r="57" fill={'url(#'+id+')'} stroke="#fff"/>
      <circle r="49" fill="#f6f8ff" stroke="#fff" strokeWidth="2"/>
      <Dial start={time} ink="#223993" accent="#4853ea"/>
    </g>
    <g transform="translate(100 71) rotate(-19)" fill="none">
      <path d="M-88 0a88 26 0 0 0 176 0" stroke="#4958aa" strokeWidth="8" opacity=".28"/>
      <path d="M-88 0a88 26 0 0 0 176 0" stroke={'url(#'+id+')'} strokeWidth="6"/>
      <circle cx="-71" cy="15" r="12" fill={'url(#'+id+'p)'} className={s.planet}/>
      <circle cx="84" cy="-21" r="5" fill="#39bfc1"/>
    </g>
  </svg>;
}

function Notebook({time}:{time:string}) {
  return <svg className={s.art} viewBox="0 0 180 144" fill="none" stroke="#643b26"
    strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <ellipse cx="97" cy="130" rx="78" ry="8" fill="#bd8551" opacity=".27" stroke="none"/>
    <path d="M37 105Q12 86 8 55q17 6 20 21c-7-23-1-36 5-42 9 19 2 33 2 36 3-10 12-16 18-18l-7 46"
      fill="#87aa7d" stroke="#476749"/>
    <path d="M153 96q-4-36 22-39-1 20-13 26 12-2 15 3-8 11-24 10" fill="#46674d" stroke="#37543e"/>
    <path d="M83 113l-7 13q0 4 6 3l10-10m42-4 7 11q-2 4-7 3l-11-10M100 21V9h15v12" fill="#c27b48"/>
    <path d="M56 47Q42 27 61 15 78 4 93 21zM121 18q17-14 31 0t1 28z" fill="#cb5b32"/>
    <path d="M59 26q7-10 17-9m60 0q8-1 13 7" stroke="#ffce89" strokeWidth="3"/>
    <path d="M108 18c67 1 69 107 1 108C39 126 37 19 108 18" fill="#e4a348"/>
    <circle cx="108" cy="72" r="47" fill="#fff8e0"/>
    <g transform="translate(108 72)" strokeWidth="1">
      <Dial start={time} ink="#55351f" accent="#c65e33"/>
    </g>
    <path d="M69 106q24-9 15 8-3 5-15 5m0-8q12-6 10 0-2 4-10 4" fill="#e3ba8b"/>
    <path d="M22 96h52q0 26-12 33l-29 1q-12-6-11-34" fill="#558577"/>
    <ellipse cx="48" cy="96" rx="26" ry="5" fill="#975c3e" stroke="#fcde9d" strokeWidth="3"/>
    <path d="M31 105q1 12 5 15" stroke="#aac79e" strokeWidth="3"/>
    <path className={s.steam} d="M43 86q-8-7-2-15t-2-12m15 25q-5-5-1-10t0-12" stroke="#b6764a"/>
  </svg>;
}

function Shoreline() {
  const id=useId();
  return <svg className={s.art} viewBox="0 0 326 144" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="#071a28"/><stop offset=".72" stopColor="#426c79"/>
        <stop offset=".75" stopColor="#144552"/><stop offset="1" stopColor="#0f3540"/>
      </linearGradient>
      <linearGradient id={id+'beam'}>
        <stop stopColor="#ffeead" stopOpacity="0"/><stop offset="1" stopColor="#ffe192" stopOpacity=".64"/>
      </linearGradient>
    </defs>
    <path fill={'url(#'+id+')'} d="M0 0h326v144H0z"/>
    <g className={s.moon}>
      <circle cx="143" cy="42" r="29" fill="#e8e0c4" opacity=".07"/>
      <circle cx="143" cy="42" r="18" fill="#ffe9ad"/>
      <circle cx="143" cy="42" r="15" fill="#fff8d8"/>
    </g>
    <path d="m0 68 31-14 14 7 14-4 16 12 11 4 14-7 14 5 17-2 15 7 21-15 27 7 20-11 14 6 9-9 11 5 16-16 62 10v55H0z" fill="#244955"/>
    <path d="M0 97 31 79l39 7 29-9 24 7 20 4 27 9 19-11 37-8 36 5 64-25v50H0z" fill="#102e37"/>
    <path className={s.beam} d="M255 35 62 0v74l193-38z" fill={'url(#'+id+'beam)'}/>
    <g fill="#ffedae">
      <circle cx="72" cy="24" r=".8"/><circle cx="190" cy="33" r="1.3"/>
      <circle cx="298" cy="25" r="1"/><circle cx="209" cy="14" r=".8"/>
      <circle cx="95" cy="42" r="1"/><circle cx="166" cy="17" r="1"/>
      <path d="M97 97h2v1h-2zm9 0h3v1h-3zm46-2h3v1h-3zm34-6h4v1h-4zm20-1h2v2h-2zm-37 10h3v1h-3z"/>
    </g>
    <path d="M247 43h15l5 48h-26z" fill="#fbebcb"/>
    <path d="M258 44h5l5 44h-10z" fill="#839fa3"/>
    <path d="M248 29h13v11h-13zM246 54h18l1 10h-20z" fill="#ffac57"/>
    <path d="m244 30 10-9 11 9zm0 10h21v4h-21zm6 32h4v6h-4zm0-25h4v5h-4zM237 80l-14 6h-3l13-11h13v5z" fill="#152635"/>
    <path d="M254 22v-6m-11 24v-4h23v4" stroke="#142a33"/>
    <path d="M249 31h6v7h-6zm-20 54h5v5h-5zm8-3h5v7h-5zm47-5h4v5h-4zm8 0h4v5h-4z" fill="#fff1a6"/>
    <path d="m326 72-22 11-13 4-18-2-9 3-12-2-15 6h-15l-10 8-17 1-12 7h143z" fill="#051d26"/>
    <path d="M91 115h42m-32 6h23m19 4h36m57-11h26m-53 14h29m-126 4h20m-59-4h23m70-13h18m-14 20h18" stroke="#76c6c9" opacity=".6"/>
    <g className={s.ripple} stroke="#f7d79c" strokeLinecap="round">
      <path d="M140 109h18m-25 4h14m-11 4h19m-13 6h7m-13 6h16m81-17h22m-30 5h16m5 7h8m-21 13h12"/>
    </g>
  </svg>;
}

const art={classic:Blueprint,'night-harbor':Shoreline,kinetic:Observatory,cozy:Notebook};

export default function WorkspaceClock({theme,start}:{theme:HubThemeId;start:string}) {
  const Illustration=art[theme];
  return <Illustration time={start}/>;
}
