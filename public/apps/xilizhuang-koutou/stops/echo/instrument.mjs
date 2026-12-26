import {names} from './score.mjs'

export const codes=['KeyA','KeyS','KeyJ','KeyK']

const paths={
  back:'M20 12H4m7-7-7 7 7 7',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 5q7 7 0 14',
  mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  play:'M6 4v16l14-8z',
  pause:'M8 5v14m8-14v14',
  replay:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  sun:'M2 17h20M5 14a7 7 0 0 1 14 0M12 2v2m-9 1 2 2m16-2-2 2M7 21h10',
  rain:'M6 14a4 4 0 1 1 .5-8 6 6 0 0 1 11.5 1 3.5 3.5 0 0 1 .5 7M9 13l-3 7m8-7-3 7m8-3-2 4',
  moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12M17 3v6m-3-3h6',
  list:'M4 6h16M4 12h16M4 18h16'
}

export function icon(id) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="${id==='pause'?3:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`
}

function metal(id,colors) {
  return `<linearGradient id="${id}">${colors.map((color,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${color}"/>`).join('')}</linearGradient>`
}

function pipe(i,id) {
  const end=166-i*14
  const gold='url(#'+id+'gold)'
  return `<path d="M26 45Q56 30 86 45V${end}Q56 ${end+15} 26 ${end}Z" fill="url(#${id}body)" stroke="#122526" stroke-width="2"/>
    ${Array.from({length:15},(_,k)=>`<path d="M${28+k*3.9} ${48+k%4}v${end-54-k%3*4}" stroke="${k%3?'#133e36':'#e1f9bf'}" opacity=".18" stroke-width="${.4+k%4*.3}"/>`).join('')}
    <ellipse cx="56" cy="45" rx="30" ry="8" fill="#122522" stroke="#f1d499" stroke-width="3"/>
    <ellipse cx="56" cy="47" rx="24" ry="5" fill="#1c4238"/>
    <path d="M26 52q30 15 60 0v6q-30 17-60 0ZM26 ${end-15}q30 14 60 0v6q-30 14-60 0Z" fill="${gold}"/>
    <path d="M26 63q30 16 60 0M26 ${end-19}q30 13 60 0M26 ${end-4}q30 14 60 0" fill="none" stroke="#f5d997" stroke-width="1.4"/>
    <g fill="#f1d792" opacity=".78">
    <path d="M32 81q4 15 18 18-8-12-18-18M47 75q-3 16 8 24 0-15-8-24M81 79q-15 4-18 16 12-5 18-16M78 133q-17-3-20-13 15 2 20 13"/>
    </g>
    <path d="M40 39Q55 29 72 39L66 22H46Z" fill="none" stroke="${gold}" stroke-width="4"/>`
}

function bell(i,id) {
  const gold='url(#'+id+'gold)'
  return `<g transform="translate(0,${i===3?6:0})">
    <path d="M39 59C27 32 59 33 56 43C53 33 85 32 73 59" stroke="${gold}" fill="none" stroke-width="7"/>
    <path d="M9 145Q24 131 23 90Q23 53 56 51Q89 53 89 90Q88 131 103 145Q56 175 9 145Z" fill="url(#${id}body)" stroke="#57321b" stroke-width="2"/>
    <path d="M14 138q42 13 84 0l5 8q-47 17-94 0ZM24 76q32-17 64 0l-3-8q-29-17-58 0Z" fill="${gold}"/>
    <path d="M24 80q32-17 64 0M18 133q38 10 76 0M17 136q39 10 78 0" stroke="#f4cc82" stroke-width="1.7" fill="none"/>
    <path d="M31 126q4-32-2-41m52 41q-4-32 2-41" fill="none" stroke="#552712" stroke-opacity=".6" stroke-width="2"/>
    ${[0,1,2,3,4,5].map(k=>`<circle cx="${k<3?28:84}" cy="${89+k%3*15}" r="3.6" fill="${gold}" stroke="#784521"/>`).join('')}
    <ellipse cx="56" cy="147" rx="45" ry="9" fill="#502414" stroke="${gold}" stroke-width="3"/>
    <ellipse cx="56" cy="151" rx="30" ry="3.9" fill="#291919"/>
    <path d="M56 147V163" fill="none" stroke="#8d4e21" stroke-width="6"/>
    <circle cx="56" cy="163" r="8" fill="${gold}"/>
  </g>`
}

export function instrument(i) {
  const id='xt-echo-metal'+i
  const left=i<2
  const color=left?['142f30','287569','559e83','9ac69a','589379','3e7a67','285952','1a3731','48745a']
    :['663117','a95b24','ec9948','ffd58a','de9048','a05323','78361d','642820','a25828']
  return `<button type="button" data-note="${i}" aria-label="${left?'竹管':'铜铃'} · ${names[i]}，${codes[i].slice(-1)} 键" aria-keyshortcuts="${codes[i].slice(-1)}">
    <svg viewBox="0 0 112 182" preserveAspectRatio="xMidYMin meet" aria-hidden="true" class="vessel">
      <defs>
        ${metal(id+'body',color)}
        ${metal(id+'gold',['885023','edbc64','fff5ba','e7b052','af5e28','ffd589'])}
      </defs>
      <path d="M56 7V46" stroke="#4d291d" stroke-width="7"/>
      <path d="M55 7V46" stroke="#d8502d" stroke-width="3"/>
      ${left?pipe(i,id):bell(i,id)}
      <path d="M47 4h18v16l-9 9-9-9z" fill="#ac3c24" stroke="#ffb762" stroke-width="1.7"/>
      <path d="M50 4v12l6 7 6-7V4m-15 6h18m-18 4h18" fill="none" stroke="#ffc272" stroke-width="1.4"/>
      <g transform="translate(56 ${left?106:i===2?99:105})">
        <circle r="23" fill="${left?'#164136':'#653017'}" stroke="url(#${id}gold)" stroke-width="3.5"/>
        <circle r="19.7" fill="none" stroke="#fdd891" stroke-width=".9"/>
        <text y="10" font-size="28" font-weight="700" text-anchor="middle" fill="#fff1bd">${names[i]}</text>
      </g>
    </svg>
    <kbd>${codes[i].slice(-1)}</kbd>
  </button>`
}
