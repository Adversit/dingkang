import type {DeskTool} from '@/lib/hub/kinetic-workstation';

// The same six silhouettes as the objects on the orbit, drawn for the flat view.
function Glyph({tool}:{tool:DeskTool}) {
  switch(tool){
    case 'music-box':return <>
      <rect x="6" y="18" width="31" height="21" rx="5" fill="#d67d32"/>
      <path d="M9 23h24m-16 9h8"/>
      <rect x="9" y="10" width="23" height="11" rx="4" fill="#ffdb7f"/>
      <path d="M14 12v6m5-6v6m5-6v6"/>
      <path className="kinetic-part" d="M32 15h7V7h4"/>
    </>;
    case 'zhizheng-research':return <>
      <rect x="7" y="5" width="27" height="34" rx="4" fill="#effffc"/>
      <path d="M13 12h14m-14 6h8m-8 6h5"/>
      <g className="kinetic-part">
        <path d="m35 34 7 8" strokeWidth="5"/>
        <circle cx="29" cy="27" r="10" fill="#7fe3dc"/>
        <path d="M24 26a5 5 0 0 1 5-4" stroke="white"/>
      </g>
    </>;
    case 'novel-studio':return <>
      <g className="kinetic-part">
        <rect x="12" y="5" width="24" height="21" rx="2" fill="white"/>
        <path d="M17 11h14m-14 5h8"/>
      </g>
      <path d="M10 20h28l5 16q1 4-4 4H9q-5 0-4-4Z" fill="#687af7"/>
      <path d="M6 20h36" strokeWidth="4"/>
      <path d="M14 27h1m5 0h1m5 0h1m5 0h1M17 33h14" stroke="white" strokeWidth="3"/>
    </>;
    case 'xilizhuang-koutou':return <>
      <path d="M4 37c8-3 13-2 21 0s12 3 19 0" stroke="#729645" strokeWidth="6"/>
      <path d="M11 19h26v18H11Z" fill="#fff6ce"/>
      <path className="kinetic-part" d="M32 16V8h6v11M5 22 24 7l19 15Z" fill="#ff935e"/>
      <path d="M21 36V26h7v10m-13-9h1m17 0h1"/>
    </>;
    case 'wandeng-evening':return <>
      <path d="M21 38 8 20 27 8m-18 32h22" strokeWidth="4"/>
      <g className="kinetic-part">
        <circle cx="31" cy="23" r="6" fill="#ffdb66"/>
        <path d="m21 12 10-6 11 10-21 11Z" fill="#ff8658"/>
        <path d="m37 32 2 3m3-8 2 1m-13 6v2" stroke="#d59a1b"/>
      </g>
      <circle cx="8" cy="20" r="4" fill="#ffc551"/>
    </>;
    case 'starfall-creature-isles':return <g className="kinetic-part">
      <path d="M15 11h18c6 0 9 7 11 20 1 8-4 10-9 5l-5-5H18l-5 5c-5 5-10 3-9-5 2-13 5-20 11-20Z" fill="#a789fe"/>
      <path d="M11 21h9m-4.5-4.5v9" stroke="white" strokeWidth="3"/>
      <circle cx="34" cy="18.5" r="2.7" fill="#fff291" stroke="none"/>
      <circle cx="29" cy="24" r="2.7" fill="#ffdfec" stroke="none"/>
    </g>;
  }
}

export function KineticIcon({tool}:{tool:DeskTool}){
  return <i aria-hidden="true"><svg viewBox="0 0 48 48" width="43" height="43" fill="none"
    stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <Glyph tool={tool}/>
  </svg></i>;
}
