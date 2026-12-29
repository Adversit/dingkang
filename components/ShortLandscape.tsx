import {memo,useId} from 'react';
import s from './ShortGame.module.css';

export const skies:Record<string,string[]> = {
  isles:['#57a7bf','#ffeaa6','#5ebba6','#1b6562'],
  lantern:['#6fc8af','#fff5a4','#83bb58','#307046'],
  frost:['#3a80c4','#e0fcff','#75c8ed','#2866a0'],
  twins:['#372471','#ff9a9b','#9258ad','#422165'],
  dawn:['#46b8d7','#fff4b9','#3cb6b8','#165e79'],
  dusk:['#db6e76','#ffdd99','#be5971','#573066'],
  starlight:['#122b62','#7577ac','#336399','#172654'],
  mist:['#58a6ae','#efffdb','#4aafb7','#20576a'],
  kelp:['#0c8589','#acfad4','#2dd5c9','#064764'],
  lanternfish:['#543280','#ffadb3','#834994','#352065'],
  aurora:['#0c204c','#47e0c8','#2c95b4','#0b2256'],
};

const stars=Array.from({length:42},(_,i)=>[i*991%1440,11+i*67%371,.28+(i*7%11)/14]);
const groves=Array.from({length:20},(_,i)=>[i*13,Math.cos(i*.3)*8,.44+(i*7%11)/18]);
const glints=Array.from({length:37},(_,i)=>[i*731%1282,511+(i*37%302),24+i*43%120]);
const leaves=Array.from({length:14},(_,i)=>[(i*53)%305,(i*23)%83,i%3+.9]);
const seeds=Array.from({length:17},(_,i)=>[i*173%1440,55+(i*23)%668]);

// A wide layered panorama, cropped around the same horizon on a phone.
// All moving parts are small transform or opacity groups. No extra RAF.
export default memo(function ShortLandscape({id,sea,still}:{id:string;sea:boolean;still:boolean}) {
  const prefix=useId();
  const ref=(tag:string)=>'#'+prefix+tag;
  const paint=(tag:string)=>'url('+ref(tag)+')';
  const [sky,sun,water,shore]=skies[id];
  const dark=['twins','starlight','lanternfish','aurora'].includes(id);
  return <svg className={s.landscape} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice"
    aria-hidden="true" data-still={still||undefined} data-dark={dark||undefined}>
    <defs>
      <linearGradient id={prefix+'sky'} x2="0" y2="1">
        <stop className={s.skyTop} stopColor={sky}/><stop className={s.skyHaze} offset="1" stopColor={sun}/>
      </linearGradient>
      <linearGradient id={prefix+'water'} x2="0" y2="1">
        <stop stopColor={water}/><stop offset=".67" stopColor={shore}/><stop offset="1" stopColor="#09283f"/>
      </linearGradient>
      <linearGradient id={prefix+'tower'}>
        <stop stopColor="#ffedbb"/><stop offset=".45" stopColor="#fffdec"/><stop offset=".46" stopColor="#d9ccb6"/><stop offset=".79" stopColor="#e8d6b5"/><stop offset=".8" stopColor="#b59580"/>
      </linearGradient>
      <linearGradient id={prefix+'beam'}>
        <stop stopColor="#fff6ad" stopOpacity="0"/><stop offset="1" stopColor="#fff7a9" stopOpacity=".84"/>
      </linearGradient>
      <radialGradient id={prefix+'glow'}>
        <stop stopColor="#fffbd8"/><stop offset=".45" stopColor="#fff3a5" stopOpacity=".47"/>
        <stop offset="1" stopColor={sun} stopOpacity="0"/>
      </radialGradient>
      <g id={prefix+'cloud'} fill="#fffdea">
        <path d="M0 48Q10 38 42 39Q61 10 96 24Q113 0 151 7T196 33Q229 19 266 44Q222 52 152 49T0 48Z"/>
        <path d="M23 54Q61 50 123 54T216 55Q176 60 133 58T23 54Z" opacity=".55"/>
      </g>
      <path id={prefix+'bird'} d="M0 0Q9-4 15 4Q22-4 30-2" fill="none" strokeLinecap="round" strokeWidth="3"/>
      <path id={prefix+'spark'} d="M0-9 1.5-2 7 0 1.5 1.5 0 9-1.5 2-7 0-1.5-1.5Z"/>
      <g id={prefix+'pine'}>
        <path d="M-2 1V-63H2V1ZM-14-49Q0-65 0-85Q7-58 15-49L6-51Q10-37 23-31L10-33Q15-20 26-13Q8-7 0-13Q-7-8-24-12L-10-33L-20-29L-7-50Z" fill="currentColor"/>
        <path fill={sun} opacity=".32" d="M0-85-7-50-3-52-5-34-10-31-4-24-1-16Z"/>
      </g>
      <g id={prefix+'spire'}>
        <path d="M-72 0-44-101-28-106 4-161 21-141 30-127 37-113 38-74 59-32 82 0Z" fill="currentColor"/>
        <path d="M-72 0-44-101-28-106 4-161-1-107-23-87-38-14Z" fill={sun} opacity=".28"/>
        <path d="M-28-106 4-161 21-141 31-124 8-131-1-118-5-126-16-112Z" fill="#fffbed" opacity=".68"/>
        <path d="m25-87 18 46 6 28-23-16Z" fill="#061d34" opacity=".3"/>
      </g>
      <g id={prefix+'branch'}>
        <path d="M0 0C3-42 14-100 18-125M12-56 43-85M8-27-28-61" stroke="currentColor" strokeWidth="5" fill="none"/>
        <path d="M14-62Q29-98 62-97Q42-57 14-62ZM11-84Q-26-91-29-123Q9-122 11-84ZM16-105Q7-136 34-154Q43-129 16-105ZM4-23Q-25-23-38-62Q-3-66 4-23ZM5-12Q32-56 75-46Q58-16 5-12Z" fill="currentColor"/>
        <path d="M14-62 53-92M11-84-23-117M4-23-31-57M5-12 65-43" stroke="#d8ffbd" strokeWidth="2" opacity=".25"/>
      </g>
      <g id={prefix+'bloom'}>
        {[0,60,120,180,240,300].map(r=><ellipse key={r} cy="-10" rx="7.5" ry="11" fill="currentColor" transform={'rotate('+r+')'}/>)}
        <circle r="9" fill="#b45a35"/><circle cy="-2" r="7" fill="#ffde56"/>
        <circle cx="-2" cy="-4" r="2.3" fill="#fff9b6"/>
      </g>
    </defs>
    <rect width="1440" height="492" fill={paint('sky')}/>
    <g className={s.sun}>
      <circle cx="1069" cy="162" r="290" fill={paint('glow')}/>
      <circle cx="1069" cy="162" r="82" fill="#fff8ce"/>
      <circle cx="1069" cy="162" r="92" fill="none" stroke="#fff6c1" strokeWidth="2" opacity=".46"/>
    </g>
    <g className={s.stars} fill="#fff5c8">
      {stars.map(([x,y,k])=><use key={x} href={ref('spark')} transform={`translate(${x} ${y}) scale(${k})`}/>)}
      <path fill="none" stroke="#fffad5" strokeWidth="1.7" d="M9 291Q263 235 304 12M650-35Q821 78 1024 78T1440-27" opacity=".39"/>
    </g>
    <g className={s.clouds}>
      <use href={ref('cloud')} transform="translate(-46 112) scale(1.47)"/>
      <use href={ref('cloud')} transform="translate(404 25) scale(.72)"/>
      <use href={ref('cloud')} transform="translate(875 144) scale(1.05)"/>
      <use href={ref('cloud')} transform="translate(1172 31) scale(1.21)"/>
    </g>
    <g className={s.birds} stroke={shore}>
      <use href={ref('bird')} transform="translate(754 94) rotate(-8) scale(.86)"/>
      <use href={ref('bird')} transform="translate(804 107) rotate(6)"/>
      <use href={ref('bird')} transform="translate(864 72) rotate(-19) scale(.68)"/>
      <use href={ref('bird')} transform="translate(829 49) scale(.55)"/>
    </g>
    <g color={shore} opacity=".45">
      {[-15,144,286,470,690,890,1015,1187,1475].map((x,i)=>
        <use key={x} href={ref('spire')} transform={`translate(${x} 493) scale(${1.9+(i*27)%13/12} ${1+(i*8)%6/2.7})`}/>)}
    </g>
    <path d="M0 390Q122 378 237 438T514 429T765 412T1050 439T1440 392V500H0Z" fill={shore} opacity=".7"/>
    <rect y="489" width="1440" height="411" fill={paint('water')}/>
    <path d="M0 490H1440M24 509H278M819 515H1124M275 505H665" stroke={sun} strokeWidth="3" opacity=".51"/>
    <g fill={sun} className={s.waterLights}>
      {glints.map(([x,y,w])=><rect key={x} x={x} y={y} width={w} height={3+y%3} rx="3"/>)}
    </g>
    <path d="M0 379Q110 380 147 419Q224 425 350 526Q267 537 174 534L122 556H0ZM1440 361Q1345 400 1241 437Q1153 445 1002 509L1440 548Z" fill={shore}/>
    {groves.map(([x,y,k])=><use key={x} href={ref('pine')} color={shore} transform={`translate(${x} ${405+y+x*.35}) scale(${2*k})`}/>)}
    <path d="m1091 632 63-64 21-5 21-40 35-24 29-9 53-33 41 6 86 49v154h-151l-24-19Z" fill="#18354b"/>
    <path d="m1091 632 63-64 21-5 21-40 35-24 29-9-26 39-25 63-64 4Z" fill={shore}/>
    <path fill={water} d="m1231 499 56-48 68-8 44 7 41 25v59l-69-42-54-7-28 12Z"/>
    {sea?<g>
      <g transform="translate(1327 439)">
        <path d="M-83 32H90L63 6H-54Z" fill="#102940"/>
        <path d="M-83 31H90L36 55-27 43-71 54Z" fill="#243d4c"/>
        <path d="M-45 10H45L25-175H-27Z" fill={paint('tower')}/>
        <path d="m-40-41 4-43h72l4 43Zm8-82 4-40h56l4 40Z" fill="#c83d37"/>
        <path fill="#4a3540" d="M-12 10V-16Q0-34 12-16V10ZM-14-98v-17h10v17Zm14-44v-14h9v14Zm-25 121v-14h7v14ZM36-40l-4-43h4l4 43Z"/>
        <path d="m-36-162-8-14v-15h88v15l-8 14Z" fill="#263144"/>
        <path d="M-45-191H45M-43-176H43M-36-191V-176M-20-191V-176M36-191V-176M20-191V-176" fill="none" stroke="#ffd28b" strokeWidth="2.5"/>
        <path d="M-25-191v-41H25v41Z" fill="#25374d"/>
        <path d="M-20-194v-32h18v32Zm24 0v-32h14v32Z" fill="#ffe476"/>
        <path d="M-32-233 0-266 34-233Z" fill="#d94439"/>
        <path d="M-32-233 0-266-8-233Z" fill="#ffbb6e"/>
        <path stroke="#16354b" strokeWidth="4" d="M0-257v-23"/>
        <path d="M0-280q28 9 37 0-10 20-37 15Z" fill="#fc7851"/>
        <circle cy="-211" r="88" fill={paint('glow')}/>
        <path className={s.beam} d="M-12-217-556-261V-128L-12-208Z" fill={paint('beam')}/>
      </g>
      <g transform="translate(105 572)">
        <g className={s.sail}>
          <path d="M-55 0H58L27 26H-33Z" fill="#523540"/><path d="M-47 6H46L38 13H-42Z" fill="#e88658"/>
          <path d="M0 0V-111" stroke="#613840" strokeWidth="5"/>
          <path d="M-7-7V-94Q-21-36-56-7Zm14 0V-88L57-7Z" fill="#fff4c5"/>
          <path fill="#f66548" d="m8-59 12-5 8 13-20 4ZM0-111l31 6-31 9Z"/>
        </g>
        <path d="M-102 28Q-25 21 96 27M-65 41Q5 47 77 40" stroke="#d0f8ef" opacity=".72" strokeWidth="4" fill="none"/>
      </g>
    </g>:<g transform="translate(1327 453)">
      <path d="M-98 21Q-20 1-24-86L-98-162-86-180-5-120 28-270 52-261 24-112 83-166 105-149Q-6-64 56 17Z" fill="#442f41"/>
      <path d="M-100 22Q-12-14-23-88L-98-161-94-166-8-105Q2-12-58 16Z" fill="#946458"/>
      <g fill={water}>
        <ellipse cx="-55" cy="-186" rx="126" ry="65"/>
        <ellipse cx="6" cy="-252" rx="100" ry="88"/>
        <ellipse cx="90" cy="-198" rx="75" ry="72"/>
      </g>
      <path d="M-175-183Q-107-126-70-183Q15-160 37-216Q80-169 149-204Q122-118 39-150Q5-113-66-137Q-126-100-175-183Z" fill={shore}/>
      {leaves.map(([x,y,k],i)=>
        <use key={i} href={ref('bloom')} color={i%3?'#fff6ce':'#f99089'} transform={`translate(${x-155} ${y-265}) scale(${k*.43})`}/>)}
      {[-129,-72,60].map((x,i)=><g key={x} transform={`translate(${x} ${-80+i*22})`}>
        <path d="M0 0V-129" stroke="#d99055" strokeWidth="2"/>
        <circle r="43" fill={paint('glow')}/>
        <path d="M-13-4 0-22 13-4 0 19Z" fill="#f99c4f"/>
        <path d="M-8-4 0-16 7-4 0 15Z" fill="#fff190"/>
      </g>)}
    </g>}
    <path d="M0 686Q127 619 298 753T656 874Q938 750 1102 798T1440 660V900H0Z" fill="#072e46" opacity=".67"/>
    <path d="M0 718Q89 662 318 813T804 877Q1017 798 1122 843T1440 706V900H0Z" fill="#071d35" opacity=".81"/>
    {[-1,1].map(dir=><g key={dir} transform={`translate(${dir===1?0:1440} 0) scale(${dir} 1)`}>
      {leaves.map(([x,y,k],i)=>
        <use key={i} href={ref('branch')} color={i%2?shore:'#123f4c'} transform={`translate(${x} ${731+.36*x+y}) rotate(${i%2?17:-17}) scale(${k*.52})`}/>)}
      {!sea&&leaves.slice(0,7).map(([x,y,k],i)=>
        <use key={x} href={ref('bloom')} color={i%3?'#ffefbc':'#ffac94'} transform={`translate(${x} ${677+.3*x+y}) scale(${k*.62})`}/>)}
    </g>)}
    <g className={s.fireflies}>
      {seeds.map(([x,y],i)=><g key={x} transform={`translate(${x} ${y})`}>
        <circle r="15" fill={paint('glow')}/><use href={ref('spark')} fill="#fff6a9" transform={`scale(${.5+i%3*.2})`}/>
      </g>)}
    </g>
  </svg>;
});
