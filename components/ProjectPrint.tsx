/** Small vector illustrations drawn directly from each project's interaction. */
export default function ProjectPrint({id}:{id:string}) {
  const steps=Array.from({length:8},(_,i)=>i);
  const ink='currentColor';
  return <svg viewBox="0 0 320 160" fill="none" aria-hidden="true" className="project-print">
    <g stroke={ink} strokeWidth="1.3" strokeLinejoin="round">
      {id==='evopm-workbench' && <g transform="translate(154 82) rotate(-9)">
        {[-1,0,1].map((i)=><g key={i} transform={'translate(0 '+(i*26)+')'}>
          <path d="M-102 0 0-38 102 0 0 38Z" fill="var(--print-paper)" fillOpacity=".86"/>
          <path d="M-102 0 0 38 102 0V6L0 44-102 6Z" fill={ink} fillOpacity=".35"/>
        </g>)}
        <path d="M-58-26-10-44 36-25-11-9Z M-11-9 42-9 70-19" strokeWidth="2"/>
        {[[-58,-26],[-10,-44],[36,-25],[-11,-9],[70,-19]].map(([x,y])=><circle key={x} cx={x} cy={y} r="5" fill={ink}/>)}
      </g>}
      {id==='novel-studio' && <g transform="translate(159 86) rotate(-5)">
        {steps.map(i=><path key={i} transform={'translate(0 '+(i*2.6)+')'} d="M0-24Q-43-59-101-42L-107 24Q-45 11 0 43Q45 11 107 24L101-42Q43-59 0-24Z" fill="var(--print-paper)"/>)}
        <path d="M0-24C-41-66-60-45-83-73L-92 12Q-33-1 0 42Q22-13 86-21L66-72Q12-66 0-24Z" fill="var(--print-paper)"/>
        {steps.slice(0,5).map(i=><path key={i} transform={'translate(0 '+(i*9)+')'} d="M-72-48Q-38-38-19-20M16-20Q35-45 57-49" opacity=".62"/>)}
        <path d="M0-24V42" />
      </g>}
      {id==='zhiliu-radar' && <g transform="translate(160 80)">
        {steps.map(i=><ellipse key={i} rx={15+i*16} ry={8+i*8} transform="rotate(-13)" opacity={1-i*.08}/>)}
        <path d="M0 0 80-59Q116-45 125-19Z" fill={ink} fillOpacity=".27"/>
        <path d="M-138 31 138-31M-18-72 18 72" strokeDasharray="3 5"/>
        <circle r="5" fill={ink}/><circle cx="-61" cy="-17" r="7" fill={ink}/><circle cx="68" cy="27" r="5" fill={ink}/>
      </g>}
      {id==='zhizheng-research' && <g transform="translate(144 84) rotate(-16)">
        {steps.slice(0,4).map(i=><rect key={i} x={-80+i*9} y={-60+i*2} width="96" height="110" rx="4" fill="var(--print-paper)"/>)}
        {steps.map(i=><path key={i} d={'M-40 '+(-36+i*10)+'h'+(i%3===2?40:64)} strokeWidth={i===0?4:1.2}/>)}
        <g transform="translate(42 0)"><circle r="38" fill="var(--print-paper)" strokeWidth="3"/><circle r="30"/>
        <path d="m26 28 35 38M-22-8H18M-22 3H21M-19 14H2" strokeWidth="4"/></g>
      </g>}
      {id==='agent-architecture-journey' && <g transform="translate(160 80)">
        {steps.map(i=><g key={i} transform={'rotate('+i*45+')'}><path d="M0 0H61M60 0Q53 27 42 42" strokeDasharray="4 3"/><circle cx="61" r="9" fill="var(--print-paper)"/></g>)}
        <path d="M-26-16 0-31 26-16V16L0 31-26 16Z" fill="var(--print-paper)" strokeWidth="2"/>
        <path d="M-26-16 0 0 26-16M0 0V31" strokeWidth="2"/><path d="M-115 0H-76M76 0H115"/><circle cx="-118" r="4"/><circle cx="118" r="4"/>
      </g>}
    </g>
  </svg>;
}
