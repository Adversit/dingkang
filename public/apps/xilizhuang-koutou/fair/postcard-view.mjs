import {frameCanvas,SETTLED,W,H} from './people-art.mjs';
import {makeCloth} from './prints.mjs';
import {FRUIT} from './rules.mjs';

// A live paper theatre when WebGL is unavailable. All actions use the same saved fair.
export function paperTown(canvas) {
  const c=canvas.getContext('2d');
  const portraits=new Map();
  let print,cloth,place,meeting=false,detail=false,u=.5,v=.76,shift=0,clock=0;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  function move(id,activity) {place=id;detail=activity==='play';meeting=activity==='meet';shift=0;u=.5;v=.76;}
  function draw({progress,dt,reduced,kite,beat}) {
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,1.7);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    if(!reduced)clock+=dt;
    if(print!==progress.print){print=progress.print;cloth=makeCloth(print);}
    const dark=progress.night;
    c.setTransform(ratio,0,0,ratio,0,0);
    function oval(color,x,y,rx,ry=rx) {
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
    }
    function rect(color,x,y,ww,hh) { c.fillStyle=color;c.fillRect(x,y,ww,hh); }
    function stroke(color,width,...points) {
      c.beginPath();c.lineWidth=width;c.strokeStyle=color;
      for(const [x,y] of points)c.lineTo(x,y);
      c.stroke();
    }
    const sky=c.createLinearGradient(0,0,0,h*.53);
    sky.addColorStop(0,dark?'#172645':'#75b9c8');sky.addColorStop(1,dark?'#775683':'#ffe8b7');
    rect(sky,0,0,w,h);
    oval(dark?'#ffecb6':'#fff1c4',w*.24,h*.26,h*.062);
    for(let j=0;j<3;j++){
      c.fillStyle=dark?['#384566','#313c60','#182e48'][j]:['#96b0a8','#709690','#397273'][j];
      c.beginPath();c.moveTo(0,h);
      for(let i=0;i<=w+4;i+=4)c.lineTo(i,h*(.34+j*.075+.05*Math.sin(i*.019+j+shift*.21)+.032*Math.sin(i*.008-j*2)));
      c.lineTo(w,h);c.fill();
    }
    rect(dark?'#3c5048':'#9eb74f',0,h*.535,w,h*.47);
    rect(dark?'#75604b':'#dfb76f',0,h*.674,w,h*.33);
    const S=Math.min(h/620,w/570);
    const tower=(x,y,k)=>{
      c.save();c.translate(x,y);c.scale(k,k);
      rect(dark?'#825a42':'#fedca5',-109,-106,218,106);
      rect('#803e2c',-25,-78,50,78);
      for(const dx of [-78,42]){
        rect('#663b2c',dx,-78,39,47);
        for(let r=0;r<3;r++)for(let b=0;b<3;b++)rect('#ffd379',dx+4+b*11,-74+r*14,9,11);
      }
      for(let i=0;i<5;i++)rect(i%2?'#3d4950':'#556066',-125+i*8,-112-i*8,250-i*16,10);
      c.restore();
    };
    for(let i=-8;i<=8;i++)tower(w*.5+S*(193*i+shift*28),h*.632,S*(.86+.12*Math.sin(i)));
    const focus=w*.5+S*shift*58;
    if(place==='lake'){
      rect(dark?'#2f4e64':'#3d999f',0,h*.48,w,h*.27);
      for(let i=0;i<48;i++){
        rect('#fffcdb60',(w*(i*.092%1))+Math.sin(i+clock)*13,h*(.5+i*.0167%.22),13+i%23,2);
      }
      const x=(kite?.x??.63)*w,y=(kite?.y??.342)*h;
      stroke('#fbf6d6',1.4,[u*w,v*h-30],[x,y]);
      stroke('#b9432e',6,[x,y],[x-3,y+40],[x+6,y+72]);
      c.save();c.translate(x,y);c.rotate(Math.PI/4);c.drawImage(cloth,-34,-34,68,68);c.restore();
    } else if(place==='orchard') {
      const fruits=FRUIT.map(f=>({x:f.x,y:.18+f.y*.65}));
      rect('#795132',focus-17*S,h*.36,S*37,h*.4);
      for(let i=0;i<18;i++){
        oval(['#42754a','#658737','#84a438'][i%3],focus+Math.sin(i*3.11)*w*.79,h*(.432+.119*Math.cos(3.6*i)),w*.225,h*.19);
      }
      for(const [i,f] of fruits.entries())if(!(progress.picked&(1<<i))){
        const x=f.x*w,y=f.y*h;
        stroke('#65381b',3,[x,y-34],[x,y]);oval('#356143',x+10,y-21,11,5);
        oval(FRUIT[i].ripe?'#b43219':'#9fc743',x,y,17,21);oval('#ffefaeab',x-7,y-8,4,5);
      }
      if(detail)return {fruits,ready:true};
    } else {
      const market=place==='market';
      c.save();c.translate(focus,h*.72);c.scale(S,S);
      for(const side of [-1,1]){
        rect('#92492c',side*114-7,-182,14,182);
        stroke('#8f3421',3,[side*89,-169],[side*89,-84]);
        oval('#cc3824',side*89,-118,19,25);
        rect('#ffcc63',side*89-10,-148,20,5);
      }
      for(let i=0;i<6;i++)rect(i%2?'#434c52':'#283847',-157+9*i,-178-8*i,314-18*i,11);
      rect('#6a2c1b',-72,-183,144,44);
      c.font='bold 29px KaiTi,serif';c.textAlign='center';c.fillStyle='#ffe194';
      c.fillText(market?'口头集':'西李庄',0,-151);
      c.drawImage(cloth,market?-73:-246,-126,market?146:102,114);
      if(market){
        rect('#883725',-119,-12,238,22);
        for(let i=0;i<4;i++)oval(beat===i?'#ffdc61':'#b93428',-54+i*36,-43,14);
      }
      c.restore();
    }
    function person(id,x,y,size) {
      const gesture=meeting&&!reduced?Math.round(1.5+Math.sin(clock*3.53)*1.49):0;
      const key=id+gesture;
      if(!portraits.has(key))portraits.set(key,frameCanvas(id,{gesture}));
      oval('#39271038',x,y,size*.28,size*.051);
      c.save();
      c.imageSmoothingEnabled=false;
      c.drawImage(portraits.get(key),Math.round(x-size*W/H/2),Math.round(y-size*.96),size*W/H,size);
      c.restore();
    }
    if(!detail) {
      if(meeting)person(SETTLED[place],w*(w<=790?.5:.29),h*(w<=790?.46:.68),Math.min(h*.33,w*.58,280));
      else person(SETTLED[place],w*.25,h*.635,Math.min(h*.168,w*.257,156));
    }
    if(!meeting)person('guest',u*w,v*h,Math.min(h*.167,w*.263,139));
    return {pin:{x:.51,y:.345},friend:{x:.25,y:.635},ready:true};
  }
  return {
    canvas,draw,move,dispose(){},
    pointer(x,y){
      if(Math.abs(x-.25)*canvas.clientWidth<Math.max(26,Math.min(canvas.clientWidth*.078,45)) && y<=.65 && (.635-y)*canvas.clientHeight<Math.min(canvas.clientHeight*.168,canvas.clientWidth*.257,156))return {kind:'meet'};
      if(y<.65)return {kind:'activity'};
      u=clamp(x,.13,.87);v=clamp(y,.7,.815);return {kind:'walk'};
    },
    step(x,z){u=clamp(u+x*.045,.12,.88);v=clamp(v+z*.03,.7,.81);},
    turn(dx){shift=clamp(shift+3*dx,-1,1);},
  };
}
