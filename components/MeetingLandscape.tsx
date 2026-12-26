import type {Ref} from 'react';
import type {MeetingSlot} from '@/lib/hub/calendar-openings';
import s from './MeetingLandscape.module.css';

const shades={
  am:['#428695','#a8ccc1','#f9deac','#fb7848','#859f99','#537f7a','#1e5959','#b1ccc0','#094448','#ffeeaf'],
  pm:['#955364','#ee9072','#ffce91','#ffefb4','#ae6661','#704955','#403848','#f69d73','#312f48','#ffd991'],
  night:['#0c2040','#294877','#b391ab','#fff6ca','#6c6891','#394971','#192e50','#665e87','#0a253b','#fbeac0'],
};

function Pine({x,y,k}:{x:number;y:number;k:number}) {
  return <path transform={'translate('+x+' '+y+') scale('+k+')'}
    d="M0 2l-1-19-12 4 7-7-10 2 14-12-10 3 8-9-4 1 9-18 5 14-2-1 7 10-5-1 8 9-6-1 9 10-13-4L2 2Z"/>;
}

/** A single composition crops to the central strip on a phone. Sun, ink and reflection share the same time. */
export default function MeetingLandscape({slot,ref}:{slot:MeetingSlot|null;ref?:Ref<SVGSVGElement>}) {
  const hour=slot?Number(slot.start.slice(0,2))+Number(slot.start.slice(3))/60:9;
  const period=hour<12?'am':hour<18?'pm':'night';
  const [top,sky,mist,light,far,hill,near,lake,ink,shine]=shades[period];
  const night=period==='night';
  const sunX=night?383:330+(hour-9)*15;
  const sunY=night?233:220+3*(hour-13)**2;
  const date=slot?new Date(slot.date):null;
  const shift=(date?.getUTCDay()??3)-3;
  return <svg className={s.scene} ref={ref} viewBox="0 0 600 660" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="meet-sky" gradientTransform="rotate(90 .5 .5)">
          <stop stopColor={top}/><stop offset=".68" stopColor={sky}/><stop offset="1" stopColor={mist}/>
        </linearGradient>
        <linearGradient id="meet-lake" gradientTransform="rotate(90 .5 .5)">
          <stop stopColor={mist}/><stop offset=".28" stopColor={lake}/><stop offset=".94" stopColor={ink}/>
        </linearGradient>
        <linearGradient id="meet-veil" gradientTransform="rotate(90 .5 .5)">
          <stop stopColor={hill}/><stop offset="1" stopColor={mist}/>
        </linearGradient>
        <radialGradient id="meet-halo">
          <stop stopColor={light} stopOpacity=".5"/><stop offset="1" stopColor={shine} stopOpacity="0"/>
        </radialGradient>
        <filter id="meet-paper"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>
        <path id="meet-gull" d="M-17-4q10-4 17 5 4-8 15-8Q4-3 1 5h-2q-6-8-16-9Z"/>
      </defs>
      <path fill="url(#meet-sky)" d="M0 0H600V379H0Z"/>
      <circle fill="url(#meet-halo)" cx={sunX} cy={sunY} r={night?120:200}/>
      {night&&Array.from({length:50},(_,i)=><circle key={i} cx={(i*97)%580+10} cy={(i*i*19)%239+12}
        r={i%3===0?1.6:.9} fill={shine} opacity={.2+(i%7)/10}/>)}
      <g className={s.sun} style={{transform:'translate('+sunX+'px,'+sunY+'px)'}}>
        {[109,90,68].map((radius,index)=><circle key={radius} stroke={shine} strokeWidth="1.1"
          fill="none" opacity={.42+index*.08} r={radius}/>)}
        <circle r={night?42:56} fill={light}/>
      </g>
      <g fill={mist} opacity={night ? .15 : .52}>
        <path d="M-10 141q107-27 168 4l54-3 66 7-157 4-87-4 84-5-128 1Z"/>
        <path d="M236 294l52-9 42-3 18-2 66 6-88 2 78 4 22-8 82 3-64 9Z"/>
        <path d="M437 196l46-7 41 1 37-6 40-1v13l-57 4-81 2 58-5Z"/>
      </g>
      <g fill={night?light:near} className={s.flock}>
        <use href="#meet-gull" transform="translate(240 211) rotate(9) scale(.45)"/>
        <use href="#meet-gull" transform="translate(274 226) rotate(-9) scale(.63)"/>
        <use href="#meet-gull" transform="translate(205 230) rotate(12) scale(.82)"/>
        <use href="#meet-gull" transform="translate(259 201) scale(.32)"/>
      </g>
      <path fill={far} opacity=".55" d="M0 300l82-55 48 9 70 36 10-3 51 13 38 14 55-9 46 11 62-27 42-21 51-39 47-11v164H0Z"/>
      <path fill="url(#meet-veil)" d="M0 174l65 36 51 53 43 1 72 48 31 4 53 19 64-4 61-17 35-29 39-28 31 4 55-22v136H0Z"/>
      <path fill={hill} d="M0 253l59-18 32 39 48 29 23 4 46 23 79 10 36 18H0ZM600 228l-42 13-47 55-37 12-53 26-71 18 250 13Z"/>
      <g fill={near}>
        <path d="M0 243l43 16 45 47 60 27 60 9 72 16v17H0ZM600 282l-60 21-53 36-68 4-37 16h218Z"/>
        {Array.from({length:42},(_,i)=><Pine key={i} x={421+i*4} y={347-Math.max(0,i-16)*2}
          k={.06+((i*11)%13)/54}/>)}
      </g>
      <path fill="url(#meet-lake)" d="M0 358H600V660H0Z"/>
      <g fill={hill} opacity=".36">
        <path d="M0 358h289l-61 5 17 2-89 17 16 7-94 15 73 6-151 44ZM600 358H361l68 13-5 3 40 6-24 6 62 15-19 8 117 18Z"/>
      </g>
      <g fill={light} className={s.sparkle}>
        {Array.from({length:46},(_,i)=>{
          const size=(i*7%23)+5;
          return <ellipse key={i} cx={sunX-size/2+Math.sin(i*35)*(i*.88+8)} cy={360+i**1.27}
            rx={size} ry={.55+(i%5)*.18} opacity={.86-i*.015}/>;
        })}
      </g>
      <g stroke={shine} opacity=".64">
        {Array.from({length:44},(_,i)=>{
          const x=47+i*107%515;
          return <path key={i} d={'M'+x+' '+(365+(i*i*13)%169)+'h'+(10+i*23%55)}/>;
        })}
      </g>
      <g className={s.ship}><g transform={'translate('+(345+shift*19)+' 428)'}>
        <path fill={near} opacity=".48" d="M-34 5h88L17 9l19 4h-59l26-5Z"/>
        <g className={s.boat}>
          <path stroke={ink} strokeWidth="2" d="M4 0v-65"/>
          <path fill="#ffdfa2" d="M1-64C-5-54-27-25-32-8L1-11Z"/>
          <path fill={night?'#ffdaa5':'#b44027'} d="M7-57Q19-49 32-17L7-10ZM4-66l-17 3 17 3Z"/>
          <path fill={ink} d="M-43-6Q-25-1 53-8L39 1h-68Z"/>
        </g>
      </g></g>
      <g fill={ink}>
        <path d="M0 289l32 29 23 26 18 4 23 17 16-5 62 18 13 6 38 5H0ZM0 462l88 20 57 49 150 55 114-28 35-12 16-11 35-15 32-36 73-31v209H0Z"/>
        {Array.from({length:30},(_,i)=><Pine key={i} x={27+i*5} y={335+Math.sqrt(i)*9} k={.27+((i*7)%16)*.042}/>)}
        {Array.from({length:25},(_,i)=><Pine key={i} x={465+i*5} y={543-i*3.2} k={.4+((i*11)%15)*.08}/>)}
      </g>
      <path opacity=".14" filter="url(#meet-paper)" d="M0 0H600V660H0Z"/>
    </svg>;
}
