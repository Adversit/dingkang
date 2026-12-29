import {useId} from 'react';
import type {SampleBook} from '@/lib/hub/public-works';
import s from './PublicWorks.module.css';

function Whale({id}:{id:string}) {
  return <>
    <defs>
      <linearGradient id={id} x2=".2" y2="1">
        <stop stopColor="#08253b"/><stop offset=".48" stopColor="#146079"/>
        <stop offset=".81" stopColor="#de8b64"/><stop offset="1" stopColor="#402239"/>
      </linearGradient>
      <linearGradient id={id+'fin'} x2=".2" y2="1">
        <stop stopColor="#59c9bd"/><stop offset=".2" stopColor="#16788a"/>
        <stop offset="1" stopColor="#083854"/>
      </linearGradient>
      <pattern id={id+'lights'} width="10" height="13" patternUnits="userSpaceOnUse">
        <path d="M2 2h5v7H2z" fill="#ffdc89"/>
      </pattern>
    </defs>
    <path fill={'url(#'+id+')'} d="M0 0h184v252H0z"/>
    <circle cx="70" cy="121" r="60" fill="#ffc982" opacity=".13"/>
    <circle cx="70" cy="121" r="47" fill="#ffe2a4"/>
    <path d="M0 108h26l14-3h41l9 2H33l-12 3H0zm86-15 8-3h60l-3 2h-41l-5 1zm-5 58h34l10-4h45l-10 4h-28l-8 4H67z"
      fill="#fff4ce" opacity=".52"/>
    <g fill="#fff4c1">
      <circle cx="153" cy="51" r="1.1"/><circle cx="34" cy="60" r="1"/>
      <circle cx="16" cy="101" r=".9"/><circle cx="86" cy="53" r="1.2"/>
      <path d="m124 59 1.4 5.6L131 66l-5.6 1.4L124 73l-1.4-5.6L117 66l5.6-1.4z"/>
    </g>
    <g className={s.whale}>
      <path d="M20 115Q16 89 64 92q19 1 38 16 20 16 36 3 9-8 12-18 2 30-22 35-20 3-27 1-11-3-22-1-42 11-59-13"
        fill={'url(#'+id+'fin)'}/>
      <path d="M20 109q11 23 53 15 19-4 34 2-16 7-28 9-38 9-58-16-3-5-1-10" fill="#cce4cf"/>
      <path d="M22 114q15 20 51 13m-48-7q15 17 52 10m-45-3q19 11 47 6" fill="none" stroke="#4a97a2" strokeWidth=".8"/>
      <path d="M73 119q5 16 34 24-5-12-13-18-11-9-21-6m12-22q9 0 13-3l-2 8" fill="#0d5268"/>
      <path d="M25 101q9-10 34-9 20 0 36 11" fill="none" stroke="#62cfbb" strokeWidth="1.5"/>
      <path d="M146 103q1-22-19-25 3 13 15 17-1-15 21-19-1 15-13 18l-1 12z" fill="#145b70"/>
      <circle cx="54" cy="113" r="2" fill="#ffd695"/>
      <path d="M53 85q-2-10-12-10m14 10q2-15 11-17" fill="none" stroke="#bdf0df" strokeLinecap="round"/>
      <g fill="#e6feef"><circle cx="38" cy="72" r="1.5"/><circle cx="70" cy="66" r="1.4"/><circle cx="47" cy="68" r=".9"/></g>
    </g>
    <path d="M0 176h30v-17h17v12h8v-16h24v7h6v18h5v-6h20v-15h15v9h13v-24h34v10h12v98H0z" fill="#885367"/>
    <path d="M0 148h24v-5h9v5h10v81h11v-50h45v30h17v-36h25v-36h10v-7h8v7h25v115H0z" fill="#164359"/>
    <path fill={'url(#'+id+'lights)'} d="M4 158h28v28H18v31H5zm59 29h26v13H63zm56 0h20v16h-20zm32-41h27v14h-8v24h-10v24h-9z"/>
    <path d="M0 177h17v12h11v13h26v24h25v-12h27v15h21v-37h35v-26h22v86H0z" fill="#0b2338"/>
    <path d="M0 142q63 59 184 10M8 128v26m-6-22h11m148-20v25" stroke="#0b2338" strokeWidth="1.2" fill="none"/>
    <path d="M5 195h5v8H5zm26 14h4v6h-4zm7 12h5v5h-5zm100-21h6v10h-6zm25 4h8v12h-8zm5-28h5v7h-5z" fill="#ffc477"/>
  </>;
}

function Snow({id}:{id:string}) {
  return <>
    <defs>
      <linearGradient id={id} x2=".14" y2="1">
        <stop stopColor="#121d4c"/><stop offset=".42" stopColor="#374f9b"/>
        <stop offset=".7" stopColor="#e5bbe8"/><stop offset="1" stopColor="#e6faff"/>
      </linearGradient>
      <radialGradient id={id+'earth'} cx=".1" cy=".84" r=".86">
        <stop stopColor="#edfff9"/><stop offset=".27" stopColor="#69c2fb"/>
        <stop offset=".6" stopColor="#275ba8"/><stop offset=".93" stopColor="#112966"/>
      </radialGradient>
      <pattern id={id+'snow'} width="57" height="59" patternUnits="userSpaceOnUse">
        <g fill="#fff" opacity=".95">
          <circle cx="15" cy="18" r="1.3"/><circle cx="47" cy="45" r=".6"/><circle cx="20" cy="32" r="1"/>
          <circle cx="11" cy="56" r=".7"/><circle cx="29" cy="9" r=".45"/><circle cx="38" cy="24" r="1.3"/>
        </g>
      </pattern>
    </defs>
    <path fill={'url(#'+id+')'} d="M0 0h184v252H0z"/>
    <g transform="translate(111 97) rotate(-30)">
      <circle r="44" fill={'url(#'+id+'earth)'} stroke="#b5edfe" strokeWidth="1.5"/>
      <path d="M-38-20q9-17 30-21l17 15-14-2-1 7 11 4-9 10-6 3-5 12-5-4-1-8-11-4zm14 31 6-2 12 6 14 6 2 10-14 2-4 9-7-14z"
        fill="#58c0c7" opacity=".76"/>
      <path d="M-39-16q7-4 21-1t24 3m-42 14q5 3 10 2t21-1m-13 23 18 3 8-1" fill="none" stroke="white" opacity=".86" strokeWidth="2.6"/>
      <path d="M15-41a44 44 0 0 1 3 81C45 9 27-19 15-41" fill="#151e58"/>
    </g>
    <path d="M0 140q48-29 73-12 42 14 72-2l39-17v143H0z" fill="#9caddf"/>
    <path d="m0 130 28-13 7 4 20-5 51 31 36-12 15 3 27-15v129H0z" fill="#d2e2f5"/>
    <path d="M0 164q37-7 94 9t90-22v101H0z" fill="#f1f9ff"/>
    <path d="M150 170c-12 20-82 21-119 45-22 14-17 21 3 37h112q-81-33-38-46 45-13 45-36z" fill="#accbe6"/>
    <path d="M128 184c-37 18-180 34-69 68m76-69c-29 23-137 31-22 69" stroke="#829fca" strokeWidth="2" fill="none"/>
    <path d="M18 105v71m-4-12h9" stroke="#27376a" strokeWidth="3"/>
    <circle cx="18" cy="109" r="8" fill="#ffb64a" stroke="#ffeec4" strokeWidth="2"/>
    <path d="M14 120h13v15H14z" fill="#313d73" stroke="white"/>
    <g transform="translate(40 112) rotate(-4 47 29)">
      <ellipse cx="58" cy="63" rx="58" ry="8" fill="#757aa2" opacity=".6"/>
      <path d="M13 60V9Q15 3 26 2l64 4 12 7 2 43-51 7z" fill="#901c3b"/>
      <g fill="#14264c"><circle cx="22" cy="59" r="7"/><circle cx="49" cy="60" r="8"/><circle cx="90" cy="56" r="6"/></g>
      <path d="M15 51 17 13q1-8 5-9t69 2l10 5-42-1L54 57z" fill="#f35a35"/>
      <path d="M54 10 100 13l3 30-46 3z" fill="#f9f0d8"/>
      <path d="M17 12q0-8 12-8l21 1q7 0 8 11v44H13V18z" fill="#e03733"/>
      <path d="M19 18h33l1 22H17z" fill="#14274a" stroke="#ffc584" strokeWidth="2"/>
      <path d="m18 38 11-15 19-3-9 8 11 2-12 9z" fill="#4c6f98"/>
      <path d="M24 8h22v6H24zm37 10 38 2 1 14-39 2z" fill="#ffcb64"/>
      <path d="M67 14v23m10-22v22m10-22v21m8-20v18" stroke="#203458" strokeWidth="2"/>
      <path d="M13 56h45m-25-9h9" stroke="#ede8ce" strokeWidth="4"/>
      <path d="M15 12q1-12 15-12l58 5q8 0 12 6L56 9z" fill="#f4faff"/>
      <g fill="#ffeeb5"><circle cx="21" cy="49" r="3.5"/><circle cx="50" cy="49" r="3.5"/></g>
    </g>
    <path d="M0 229q30 8 37 23H0zM109 233q27-23 75-29v48h-17z" fill="#e1f6ff"/>
    <path className={s.snowfall} fill={'url(#'+id+'snow)'} d="M0-59h184v310H0z"/>
  </>;
}

function Scale({id}:{id:string}) {
  return <>
    <defs>
      <linearGradient id={id} x2=".1" y2="1">
        <stop stopColor="#582520"/><stop offset=".5" stopColor="#c96136"/>
        <stop offset=".8" stopColor="#f3bf70"/><stop offset="1" stopColor="#743427"/>
      </linearGradient>
      <linearGradient id={id+'brass'} x2="0" y2="1">
        <stop stopColor="#ffeb9c"/><stop offset=".37" stopColor="#deb36a"/>
        <stop offset=".8" stopColor="#966035"/><stop offset="1" stopColor="#ffcf7c"/>
      </linearGradient>
    </defs>
    <path fill={'url(#'+id+')'} d="M0 0h184v252H0z"/>
    <circle cx="112" cy="133" r="68" fill="#f9b451" opacity=".83"/>
    <circle cx="112" cy="133" r="60" fill="#ffe2a2"/>
    <path d="M0 179q17-34 44-26 36 22 60-1 31-25 80 12v88H0z" fill="#c56d3f"/>
    <path d="M0 201q31-37 68-26 36 14 71-2 20-14 45-9v88H0z" fill="#8d4332"/>
    <path d="M13 173 61 150m84 10 39-15M6 183l19-8 13 6 6-2 26 10m9-31 16 2 10 4m36-7 31-16 9 3" stroke="#ffd790" opacity=".6" fill="none"/>
    <path d="M0 0h8l1 45q20 25 54 25-30 5-57-11l6 57-12 4zm184 26-37 22 37-7z" fill="#462624"/>
    <path d="M0 60q33 11 40 47-13-24-40-25zm13 16 6-34m154-1-32 23m-20-9 63-15" stroke="#411c1d" fill="none" strokeWidth="2"/>
    <path d="m133 63 4-7 4 4 8-6 9 6-5 5zm18-8 17-9 3 8-13 7zM20 94q-9 11-6 25 11-5 6-25" fill="#552827"/>
    <g fill="#f8b45e">
      <ellipse cx="129" cy="63" rx="8" ry="3" transform="rotate(24 129 63)"/>
      <ellipse cx="153" cy="71" rx="4" ry="7"/>
      <ellipse cx="27" cy="100" rx="4" ry="9" transform="rotate(-30 27 100)"/>
    </g>
    <path d="M139 175v-12h12v-10h15v6h18v93H0v-59h6v-16h17v12h16v7h21v12h25v-7h22v-6h9v-9z" fill="#523029"/>
    <path d="M0 176h33l11 17h10l19 15m25-5 21-20h22l14-30h29M90 220l12-8h37l15-11h30"
      stroke="#efb26c" strokeWidth="2" strokeLinejoin="round" fill="none"/>
    <path d="M8 186h5v9H8zm10 0h5v9h-5zm24 16h7v7h-7zm83-12h5v7h-5zm9 0h5v7h-5zm27-26h6v10h-6z" fill="#ffd188"/>
    <path d="M0 211h26v-16h11v16h26v13h30v-8h17v-11h31v-19h43v66H0z" fill="#331d20"/>
    <g stroke="#422221" strokeWidth="2" strokeLinejoin="round">
      <path d="M64 93q-5-22 7-27 15 5 7 23" fill="none"/>
      <path d="m28 96 123-19 1 8-122 18z" fill="#5a3020"/>
      <g fill={'url(#'+id+'brass)'}>
        <path d="m25 95 11-1 2 11-12 1zm116-18 12-2 2 11-13 1z"/>
        <path d="M30 104 21 146q15 10 23 0l-11-42m1 10 4 29m-7-29-4 30" fill="none"/>
        <path d="M24 143h18v11l6 13H17l7-13z"/>
      </g>
      <path d="M54 96 133 84" stroke="#ffecba" strokeWidth="2.6" strokeDasharray="1.5 5"/>
      <g className={s.pan}>
        <path d="m135 86-32 65m32-65 29 65m-29-65v69" fill="none" strokeWidth="1.5"/>
        <path d="M100 148q33-5 68 0-7 20-33 21-29-1-35-21z" fill={'url(#'+id+'brass)'}/>
        <ellipse cx="134" cy="148" rx="34" ry="4" fill="#91542e"/>
        <path d="M104 149q29 7 61 0" stroke="#ffe4a0" strokeWidth="3"/>
      </g>
    </g>
  </>;
}

const covers={whale:Whale,snow:Snow,scale:Scale};

const frames={whale:'0 36 184 144',snow:'0 50 184 144',scale:'0 56 184 144'};

export function StoryArt({book,wide=false}:{book:SampleBook;wide?:boolean}) {
  const id=useId();
  const Picture=covers[book.id];
  return <svg viewBox={wide?frames[book.id]:'0 0 184 252'} preserveAspectRatio="xMidYMid slice"
    aria-hidden="true" data-cover-art={!wide} className={wide?s.scenery:s.picture}><Picture id={id}/></svg>;
}

export default function StoryCover({book}:{book:SampleBook}) {
  return <span className={s.binding}>
    <StoryArt book={book}/>
    <span className={s.coverTitle}>{book.name}</span>
  </span>;
}
