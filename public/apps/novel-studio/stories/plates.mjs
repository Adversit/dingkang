import { box, wash } from './ink.mjs';
import { whaleScene } from './whale.mjs';
import { scaleScene } from './scale.mjs';
import { snowScene } from './snow.mjs';

const scenes={whale:whaleScene,snow:snowScene,scale:scaleScene};

export function makeScene(id,ratio=1) {
  const render=scenes[id](ratio);
  // Callers may compose the same scene into a jacket, a landscape strip or a movie.
  return (c,w,h,{t=0,x=0,y=0,chapter=0,zoom=1,pulse=0}={})=>{
    c.save();
    const scale=Math.max(w/900,h/1312)*zoom;
    c.beginPath();c.rect(0,0,w,h);c.clip();
    c.translate(w/2,h/2);
    c.scale(scale,scale);
    c.translate(-450,-(h/w<.81 ? 553:589));
    c.lineJoin='round';
    c.lineCap='round';
    render(c,{t,x,y,chapter,pulse,lift:Math.sin(pulse*3*Math.PI)*pulse});
    c.restore();
  };
}

export function paintBook(canvas,book,render) {
  const c=canvas.getContext('2d',{alpha:false});
  c.setTransform(1,0,0,1,0,0);
  render(c,canvas.width,canvas.height);
  c.scale(canvas.width/600,canvas.height/900);
  box(c,0,0,600,340,wash(c,0,340,'#071626bd','#09253100'));
  box(c,0,645,600,255,wash(c,645,900,'#03172200','#04121de6'));
  c.strokeStyle='#f6d390b7';
  c.lineWidth=1.3;c.strokeRect(20,20,560,860);
  c.fillStyle='#fff9de'; c.textAlign='center';
  c.font='700 '+(book.title.length>=5?'73':'81')+'px "STKaiti",KaiTi,SimSun,serif';
  c.letterSpacing='5px';
  c.fillText(book.title,300,153,525);
  c.font='26px "Songti SC","SimSun",serif';
  c.letterSpacing='2px';
  c.fillStyle='#fbe0ae';
  c.fillText(book.author,300,828);
}
