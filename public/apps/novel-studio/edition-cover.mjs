// A single 2:3 cover supplies the jacket, the JPEG and the EPUB image.
const serif = '"Songti SC","STSong","Noto Serif CJK SC","SimSun",Georgia,serif';
const brush = '"STKaiti","KaiTi","Kaiti SC",' + serif;
const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter('zh-CN');
const glyphs = text => segmenter ? Array.from(segmenter.segment(text), item => item.segment) : Array.from(text);

function circle(c,x,y,r,fill) {
  c.fillStyle=fill;
  c.beginPath();
  c.arc(x,y,r,0,2*Math.PI);
  c.fill();
}

function stroke(c,path,color,width=1) {
  c.lineWidth=width;
  c.strokeStyle=color;
  c.stroke(new Path2D(path));
}

function gradient(c,colors,height=900) {
  const paint=c.createLinearGradient(0,0,0,height);
  colors.forEach((color,i)=>paint.addColorStop(i/(colors.length-1),color));
  c.fillStyle=paint;
  c.fillRect(0,0,600,900);
}

function inscription(c,text,y,width,height,maxSize,color,font=serif) {
  if (!text) return;
  const chars=glyphs(text);
  const lines=Math.max(1,Math.round(Math.sqrt(chars.length*height/(width*1.15))));
  const perLine=Math.ceil(chars.length/lines);
  const size=Math.min(maxSize,height/lines/1.15,width/perLine/1.08);
  c.fillStyle=color;
  c.font='700 '+size+'px '+font;
  c.letterSpacing=size*.055+'px';
  for (let n=0;n<lines;n++) {
    const row=chars.slice(n*perLine,(n+1)*perLine).join('');
    c.fillText(row,300,y+(n-(lines-1)/2)*size*1.15,width);
  }
  c.letterSpacing='0px';
}

// A quiet sunset, traditional right-to-left columns and a red seal.
function ferry(c,title,author,river) {
  c.drawImage(river,-12,0,624,900);
  const chars=glyphs(title);
  const columns=Math.max(1,Math.round(Math.sqrt(chars.length*.36)));
  const rows=Math.ceil(chars.length/columns);
  const size=Math.min(84,426/rows/1.1,212/columns/1.1);
  const width=columns*size*1.1+38;
  const height=rows*size*1.1+55;
  const x=525-width;
  c.fillStyle='#fffbe9f5';
  c.fillRect(x,60,width,height);
  c.strokeStyle='#426350';
  c.lineWidth=2;
  c.strokeRect(x+6,66,width-12,height-12);
  c.fillStyle='#172f2a';
  c.font='700 '+size+'px '+brush;
  chars.forEach((char,i)=>{
    const column=Math.floor(i/rows);
    c.fillText(char,506-(column+.5)*size*1.1,87+(i%rows+.5)*size*1.1,size);
  });
  c.fillStyle='#b33929';
  c.fillRect(462,46+height,39,39);
  c.save();
  c.translate(0,height);
  stroke(c,'M467 51h29v29h-29Z M473 73v-9l5 4 6-9 6 9v6h-17','#f9e9c1',2);
  c.restore();
  if (author) {
    stroke(c,'M253 753h94','#dabd7b',2);
    inscription(c,author,810,450,78,32,'#fff9e4');
  }
}

// Deep blue copperplate with a gilded astronomical chart and a bright limb.
function orbit(c,title,author) {
  gradient(c,['#060e20','#132f51','#306079','#122d43','#060f23']);
  for (let i=1;i<490;i++) {
    const x=(i*199.83)%600;
    const y=240+(i*i*76.5+i*37.71)%630;
    circle(c,x,y,(i%9+1)*.15,'#f6ebca94');
  }
  const gold='#f6cd83';
  c.save();
  c.translate(300,562);
  for (const radius of [178,195,232,239]) {
    c.beginPath();
    c.arc(0,0,radius,0,Math.PI*2);
    c.strokeStyle='#dfb775a6';
    c.lineWidth=radius===239?1.7:.9;
    c.stroke();
  }
  for (let i=0;i<120;i++) {
    c.rotate(Math.PI/60);
    stroke(c,'M0 -232v'+(i%5===0?'16':'5'),gold,i%5===0?1.5:.6);
  }
  c.rotate(-.43);
  c.strokeStyle='#ffdda7';
  c.lineWidth=1.6;
  c.beginPath();
  c.ellipse(0,0,310,68,0,0,2*Math.PI);
  c.stroke();
  const planet=c.createRadialGradient(55,-58,6,29,-20,163);
  planet.addColorStop(0,'#ffedb1');
  planet.addColorStop(.52,'#f5b556');
  planet.addColorStop(.78,'#ce7140');
  planet.addColorStop(1,'#602d31');
  circle(c,0,0,127,planet);
  c.save();
  c.clip();
  for (let i=-26;i<27;i++) stroke(c,'M-139 '+i*5+'q156 17 280 -5','#59272942',1+Math.sin(i)*.8);
  c.restore();
  c.beginPath();
  c.ellipse(0,0,310,68,0,0,Math.PI);
  c.stroke();
  circle(c,200,52,11,gold);
  circle(c,-235,-45,15,'#ffeabe');
  c.restore();
  for (const [x,y] of [[300,324],[85,432],[500,666],[370,823],[102,758]]) {
    c.save();
    c.translate(x,y);
    c.fillStyle='#fff5d7';
    c.fill(new Path2D('M0 -22Q1 0 16 0Q1 0 0 22Q-1 0 -16 0Q-1 0 0 -22'));
    c.restore();
  }
  inscription(c,title,135,490,184,83,'#fff4ce');
  inscription(c,author,265,426,66,30,'#ffde9c');
}

// Block-printed swallows crossing a vermilion sun over an ink sea.
function swallows(c,title,author) {
  gradient(c,['#fff3d7','#f9dfb1','#d79c6b']);
  const sun=c.createLinearGradient(0,295,0,770);
  sun.addColorStop(0,'#cd3423');
  sun.addColorStop(1,'#ff883a');
  circle(c,293,543,225,sun);
  for (let i=0;i<19;i++) {
    const y=590+i*9;
    stroke(c,'M0 '+y+'q155 -15 319 2t300 -1','#f4d395',1+i*.43);
  }
  const wing = new Path2D('M-4 0Q-25 -34 -104 -38Q-68 -18 -48 9L-64 10L-35 22L-12 15L-56 66L-3 28L-6 66L17 17L34 8L46 7L33 0Q24 -7 16 -5Q34 -42 99 -77Q41 -78 18 -60Q-4 -39 -4 0Z');
  for (const [x,y,size,angle] of [[152,538,.58,-.15],[343,446,.8,.14],[441,390,.39,.2],[395,584,1.35,-.18]]) {
    c.save();
    c.translate(x,y);
    c.scale(size,size);
    c.rotate(angle);
    c.fillStyle='#202d31';
    c.fill(wing);
    c.restore();
  }
  c.fillStyle='#1d3435';
  c.fill(new Path2D('M0 680Q91 652 198 713T402 736T600 682V900H0Z'));
  for (let i=0;i<38;i++) {
    const y=684+i*6;
    stroke(c,'M0 '+y+'q93 -35 198 28t204 23t198 -53',i%4?'#b18555':'#eec895',i%4?.8:2);
  }
  inscription(c,title,126,500,185,90,'#17292b',brush);
  inscription(c,author,253,430,72,31,'#8c301c');
}

export function paintCover(canvas,{title,author},style,river) {
  const c=canvas.getContext('2d',{alpha:false});
  c.setTransform(2,0,0,2,0,0);
  c.textAlign='center';
  c.textBaseline='middle';
  if (style==='ferry') ferry(c,title,author,river);
  else if (style==='orbit') orbit(c,title,author);
  else swallows(c,title,author);
  c.strokeStyle=style==='swallows'?'#a04929ab':'#f1d295a8';
  c.lineWidth=1.4;
  c.strokeRect(24,24,552,852);
}
