// Artwork is drawn in millimetre-like units on two plates. The metal plate carries
// its own colour and coverage, so a painted object can block the foil behind it.
export function engraving(design, side, scale) {
  const [top, middle, dark, foil, pale, brass, tint] = {
    pine:  ['#174f4d', '#0c3839', '#06292a', '#ebbe75', '#ffe5b0', '#b48445', '#367876'],
    bloom: ['#81394c', '#5b172c', '#320e21', '#f7c58a', '#ffe6c6', '#be805b', '#c4626b'],
    orbit: ['#242257', '#131d45', '#080e28', '#efd09a', '#fff0c9', '#b38860', '#4264a1'],
  }[design];
  const { PI, sin, cos } = Math;
  const tau = 2 * PI;
  let seed = 8129;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sheet = (height = 504) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(360 * scale);
    canvas.height = Math.round(height * scale);
    const brush = canvas.getContext('2d');
    brush.scale(scale, scale);
    brush.lineJoin = brush.lineCap = 'round';
    return brush;
  };
  const type = sheet();
  let ink = sheet(), gold = sheet(), foreground;

  // A second, shorter pair of transparent plates sits over the illustration.
  // The inscription remains locked to the paper even at the limit of tilt.
  function moving(draw, pose) {
    const paper = ink, metal = gold;
    ink = sheet(288);
    gold = sheet(288);
    draw();
    foreground = {paper:ink.canvas, metal:gold.canvas, pose};
    ink = paper;
    gold = metal;
  }

  function gradient(g, colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  const wash = (x0, y0, x, y, ...colors) => gradient(ink.createLinearGradient(x0, y0, x, y), colors);
  const glow = (x, y, radius, ...colors) => gradient(ink.createRadialGradient(x,y,0,x,y,radius), colors);
  const path = d => typeof d === 'string' ? new Path2D(d) : d;

  function fill(d, color, brush = gold) {
    brush.fillStyle = color;
    brush.fill(path(d));
  }
  function line(d, color = foil, width = .7, brush = gold) {
    brush.strokeStyle = color;
    brush.lineWidth = width;
    brush.stroke(path(d));
  }
  function paint(d, color, edge, weight) {
    const shape = path(d);
    gold.globalCompositeOperation = 'destination-out';
    fill(shape, '#000');
    gold.globalCompositeOperation = 'source-over';
    fill(shape, color, ink);
    if (edge) line(shape, edge, weight);
  }
  function circle(x, y, radius) {
    const d = new Path2D();
    d.arc(x, y, radius, 0, tau);
    return d;
  }
  function ellipse(x, y, rx, ry, angle = 0) {
    const d = new Path2D();
    d.ellipse(x, y, rx, ry, angle, 0, tau);
    return d;
  }
  function star(x, y, r, color = pale) {
    fill('M'+x+' '+(y-r)+'q0 '+r+' '+(.73*r)+' '+r+'q-'+(.73*r)+' 0 -'+(.73*r)+' '+r+
      'q0 -'+r+' -'+(.73*r)+' -'+r+'q'+(.73*r)+' 0 '+(.73*r)+' -'+r, color);
  }
  function place(x, y, angle, sx, sy, draw) {
    for (const c of [ink, gold]) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(sx, sy);
    }
    draw();
    ink.restore();
    gold.restore();
  }
  function clip(d, draw) {
    for (const c of [ink, gold]) {
      c.save();
      c.clip(path(d));
    }
    draw();
    ink.restore();
    gold.restore();
  }
  function field(count, y0, y1) {
    for (let i = 0; i < count; i++) {
      const x = rand() * 321 + 20, y = rand() * (y1 - y0) + y0;
      if (i % 19 === 0) star(x, y, 1 + rand() * 2.5);
      else fill(circle(x, y, .21 + rand() ** 3 * .76), i % 2 ? pale : brass);
    }
  }

  function fibres() {
    const speck = document.createElement('canvas');
    speck.width = speck.height = 256;
    const c = speck.getContext('2d');
    const dots = c.createImageData(256, 256);
    for (let i = 0; i < dots.data.length; i += 4) {
      const v = rand() < .46 ? 255 : 0;
      dots.data[i] = dots.data[i + 1] = dots.data[i + 2] = v;
      dots.data[i + 3] = rand() * (v ? 12 : 34);
    }
    c.putImageData(dots, 0, 0);
    ink.save();
    ink.scale(.455, .455);
    ink.fillStyle = ink.createPattern(speck, 'repeat');
    ink.fillRect(0, 0, 800, 1110);
    ink.restore();
    for (let i = 0; i < 560; i++) {
      const x = rand() * 360, y = rand() * 504, r = rand() * 5;
      line('M'+x+' '+y+'q'+r+' '+(rand() * 3 - 2)+' '+r+' '+(rand() * 8 - 4),
        i % 2 ? '#ffe9ab12' : '#0002', .22, ink);
    }
  }

  function border() {
    // Inset frame with clipped corners, rivets and four hand-turned fans.
    line('M21 10H339L350 21V483L339 494H21L10 483V21Z', foil, .9);
    line('M40 15H320Q328 32 345 40V464Q328 472 320 489H40Q32 472 15 464V40Q32 32 40 15Z', brass, .53);
    for (const x of [0, 360]) for (const y of [0, 504]) place(x, y, 0, x ? -1 : 1, y ? -1 : 1, () => {
      line('M12 52Q32 48 40 40Q48 32 52 12M15 72V54M72 15H54', foil, .75);
      line('M14 43Q33 39 43 14', foil, .54);
      for (let i = 0; i < 8; i++) {
        const a = .125 + i * .19;
        const rx = cos(a), ry = sin(a);
        const len = 29 + 4 * sin(2*a);
        line('M'+(14 + 7*rx)+' '+(14 + 7*ry)+'L'+(14 + len*rx)+' '+(14 + len*ry), brass, .48);
        fill(circle(14 + len*rx, 14 + len*ry, .8), pale);
      }
      star(18.7, 18.7, 5.2);
      star(42, 42, 5, foil);
      star(15, 77, 2.3);
      star(77, 15, 2.3);
    });
    for (const x of [10, 350]) for (let y = 132; y < 393; y += 4) fill(circle(x, y, .61), pale);
    line('M113 474H160M200 474H247M156 474Q170 470 180 474Q190 478 204 474', brass, .63);
    star(180,474,5.5);
    for (const x of [109,167,193,251]) fill(circle(x,474,1), foil);
  }

  function panel() {
    line('M33 301H137Q149 301 155 295L161 301H199L205 295Q211 301 223 301H327', brass, .56);
    for (const x of [0,360]) place(x,0,0,x ? -1 : 1,1,() => {
      line('M50 297H127Q145 297 150 292M32 304H61',foil,.74);
      star(29,301,3.4);
      fill('M162 297Q169 290 177 299Q168 299 162 297',foil);
    });
    star(180,297,5.7);
    line('M64 371H155M205 371H296', brass, .59);
    for (const x of [161,199]) fill(circle(x,371,1), foil);
    line('M169 371L180 368L191 371L180 374Z', foil, .72);
    fill(circle(180,371,1.45),pale);
  }

  // The receding etched ridges and the closer river share a hand-cut profile.
  function ridge(y, phase, depth, color, low) {
    const crest = x => y + depth * (
      .5 * sin(x*.028+phase) + .27 * cos(x*.077+phase) + .12 * sin(x*.162+phase) + .054 * sin(x*.29));
    const outline = new Path2D();
    const points = [];
    for (let x = -9; x <= 371; x += 1.5) {
      const h = crest(x) + rand()*2.2;
      points.push(h);
      outline.lineTo(x, h);
    }
    const hill = new Path2D(outline);
    hill.lineTo(371, 504);
    hill.lineTo(-9, 504);
    hill.closePath();
    paint(hill, wash(0,y-depth,0,y+34,color,low));
    clip(hill, () => {
      for (let k = 0; k < 16; k++) {
        const cut = new Path2D();
        for (let j = 0; j < points.length; j++) {
          const x = j*1.5 - 9;
          cut.lineTo(x-k*1.5, points[j] + k*2.6 + 2*sin(.09*x+k*.5));
        }
        line(cut,k % 4 ? '#0000003b' : '#fffabd36',.65,ink);
      }
      for (let j = 0; j < points.length; j++) {
        const x = j*1.5-9, h = points[j], distance = 2 + rand()*14;
        if (crest(x-2)>crest(x+2))
          line('M'+x+' '+h+'l'+(-distance*.75)+' '+distance, j%5 ? '#ffe7ae73' : foil, .43);
      }
    });
    line(outline,foil,.67);
  }

  function water(y, moonX, color) {
    paint('M0 '+y+'H360V311H0Z',wash(0,y,0,292,color,dark));
    for (let k = 0; k < 670; k++) {
      const x = rand()*360, z = rand()**1.5, h = z*(290-y), len = rand()*(6+z*15)+.4;
      const inBeam = Math.abs(x-moonX+rand()*18) < rand()*(12+z*43);
      const d = 'M'+x+' '+(h+y)+'q'+len*.48+' '+(.8*rand())+' '+len+' 0';
      if (inBeam || k%10===0) line(d, inBeam ? pale : brass, inBeam ? .45+rand()*.85 : .52);
      else line(d, k%4 ? '#fce6ac40' : '#03142285', .32+rand()*.43, ink);
    }
    line('M0 '+y+'H360',pale,.85);
  }

  function mist(x, y, scale) {
    place(x,y,0,scale,scale,() => {
      line('M0 5H37C33 2 41 -4 49 0C51 -11 72 -10 74 0C80 -3 86 -1 88 2H115M12 8H48C42 5 49 2 55 4C55 -6 73 -6 70 2C68 7 61 4 65 2M71 6H132M94 10H109',foil,.68);
      line('M30 12H84M88 12H91M83 0H102M20 1H29',brass,.45);
    });
  }

  // A crane seen from below, with independent layers for the two rows of
  // primary feathers, the neck, cap, bill and legs.
  function crane(x, y, size, angle) {
    place(x,y,angle,size,size,() => {
      const ivory = wash(0,-64,0,40,'#fff7ca','#fff6dd','#d8bd82');
      const black = '#103031';
      line('M-25 3L-78 9L-87 7M-75 9L-87 11M-27 6L-70 14L-81 13M-68 14L-78 17', pale, 1);
      paint('M-17 -2Q-21 -26 -43 -42Q-18 -42 -10 -40Q8 -35 14 -7L10 3Z',ivory,foil,.74);
      for (let i=0;i<9;i++) {
        const x = -37 + i*4.4, y = -34+i*.9;
        paint('M'+x+' '+y+'q-11 -5 -21 -28q13 6 27 24Z',black,foil,.63);
      }
      paint('M-41 7Q-23 -7 -3 -12Q11 -13 19 -8Q28 -7 39 -18Q55 -32 66 -26L69 -21Q54 -24 46 -13Q30 8 12 9Q-5 12 -23 6Z',ivory,foil,1);
      paint('M23 -6Q35 -9 44 -20Q55 -31 65 -25L66 -22Q54 -25 48 -16Q33 1 23 -6',black);
      paint('M57 -28Q65 -32 68 -25L63 -24Z','#ce482c');
      fill(circle(63,-24,1.2),pale);
      paint('M67 -26L98 -32L69 -21Z','#f4d596',foil,.5);
      for (let i=0;i<11;i++) {
        const j = i/10;
        const x = 9 - 4*i, y = 3 + 9*sin(j*2.8);
        const u = x - 8 - 34*j, v = y + 40 - 20*j;
        paint('M'+x+' '+y+'Q'+(x+2)+' '+(y+27)+' '+u+' '+v+
          'Q'+(u+3)+' '+(v-10)+' '+(x-10)+' '+y+'Z',black,foil,.62);
      }
      paint('M17 -4C16 24 -4 34 -45 33L-35 24Q-23 11 -15 -6Q-9 -8 0 -10Z',ivory,foil,.7);
      for (let i=0;i<8;i++) line('M'+(9-i*2)+' 1Q'+(7-i*4)+' 22 '+(2-i*6)+' '+(21+i*1.75), brass,.73);
      for (let i=0;i<4;i++) line('M'+(3-i*3)+' 3l-5 6', '#a38b53',.48,ink);
    });
  }

  function pine() {
    const needles = (x,y,r) => {
      for (let i = 0; i < 17; i++) {
        const a = -.25 - 2.62*i/16, len = r*(.63+rand()*.42);
        const d = 'M'+x+' '+y+'l'+cos(a)*len+' '+sin(a)*len;
        line(d, dark,2.6,ink);
        line(d, i%3 ? brass : pale,.46);
      }
    };
    paint('M0 276Q19 250 29 235Q45 222 63 223Q38 224 28 252L57 235Q84 214 111 237Q69 226 58 241Q32 256 7 293Z',dark,brass,.92);
    for (const [x,y,r] of [[24,249,15],[50,225,10],[68,224,15],[34,229,17],[73,231,13],[90,231,9],[107,237,12],[13,225,22],[16,207,15],[48,247,12],[32,249,13]]) {
      needles(x,y,r);
    }
  }

  function mountains() {
    const x = 138, y = 131, r = 71;
    fill(circle(x,y,152),glow(x,y,152,'#a2ae77c2','#d8ae5a2f','#d8ae5a00'),ink);
    field(295,28,185);
    for (const radius of [r+4,r+9,r+22]) line(circle(x,y,radius),brass,.44);
    for (let i=0;i<142;i++) {
      const a = i*tau/142, inner = r+10;
      const len = (i%8 ? 3 : 13)+rand()**4*16;
      line('M'+(x+cos(a)*inner)+' '+(y+sin(a)*inner)+'l'+cos(a)*len+' '+sin(a)*len,foil,.54);
    }
    paint(circle(x,y,r),wash(x,y-r,x,y+r,'#fff8c8','#f5d786','#dd9955'),pale,1.4);
    fill(circle(x,y,r),'#ffce8659');
    clip(circle(x,y,r), () => {
      for (let j=0;j<109;j++) {
        const d = new Path2D();
        for (let i=-r;i<=r;i+=1.5) {
          d.lineTo(x+i, y+j*1.49-r-3 + 1.66*sin(j*.24+i*.13)+.71*sin(i*.32+j*.11));
        }
        line(d, j%5 ? foil : pale, j%9 ? .47 : 1.4);
      }
    });
    mist(2,126,.76);
    mist(235,96,.96);
    mist(232,150,.68);
    ridge(182,2.25,24,'#68947c','#f0d18a');
    ridge(198,.18,29,'#4e8879','#a4b687');
    ridge(219,-2.49,33,'#174c48','#5f9180');
    water(238,x,'#478678');
    for (const pos of [[0,0,1],[360,20,-1]]) place(pos[0],pos[1],0,pos[2],1,pine);
    crane(91,118,.43,-.19);
    crane(272,73,.36,-.18);
    moving(() => crane(202,146,.99,-.29), (x,y) =>
      new DOMMatrix().translate(202+x*14,146+y*8).rotate(-4*x).translate(-202,-146));
    star(232,49,5.4);
    star(58,79,4.1);
    star(305,128,3.2);
  }

  function petals(x,y,r,angle) {
    place(x,y,angle,r,r,() => {
      for (let ring=0;ring<3;ring++) {
        const amount = [14,9,7][ring];
        for (let j=0;j<amount;j++) {
          const len = (1-ring*.21)*(.83+rand()*.22);
          place(0,0,tau*j/amount + ring*.5, len,len,() => {
            const color = wash(0,-1,0,-.14,ring===2?'#ffe6be':'#f7b59a',ring===2?'#d97663':'#ba5963','#6b1536');
            paint('M0 .05Q-.31 -.35 -.32 -.81Q-.32 -1.03 -.12 -.94Q.05 -1.09 .28 -.95Q.45 -.65 0 .05',color,foil,.018);
            for (let k=-2;k<=2;k++) line('M0 -.19Q'+k*.044+' -.44 '+k*.12+' -.87','#f7c888ad',.012);
          });
        }
      }
      fill(circle(0,0,.18),brass);
      for (let i=0;i<35;i++) {
        const r=rand()*.22, a=i*2.41;
        fill(circle(r*cos(a),r*sin(a),rand()*.025+.013), pale);
      }
    });
  }

  function leaf(x,y,len,angle) {
    place(x,y,angle,len,len,() => {
      paint('M0 0C-.11 -.48 .53 -.92 .82 -.95Q.65 -.82 .58 -.54Q.44 -.19 0 0',wash(0,0,.45,-.7,dark,'#96464e'),foil,.025);
      line('M0 0Q.26 -.49 .82 -.95',foil,.017);
      for (let i=1;i<=6;i++) {
        const x=i*.079, y=i*-.097;
        line('M'+x+' '+y+'q.115 -.02 .19 -.17M'+x+' '+y+'q-.05 -.08 -.02 -.18',brass,.011);
      }
    });
  }

  function garland() {
    line('M16 282C74 281 17 127 76 61C82 50 91 47 110 39M42 259C57 226 111 292 163 268',foil,1.16);
    for (const p of [[30,210,32,-1.17],[35,204,33,.64],[31,158,24,-.85],[37,123,34,-.63],[37,136,25,.65],[53,92,28,-1.53],[50,95,24,.73],[75,65,20,-.81],[80,56,16,.97],[87,260,40,.38],[133,272,27,.78],[128,272,26,1.38]]) leaf(...p);
    petals(64,71,18,.05);
    petals(30,177,21,-.3);
    petals(40,255,40,.18);
    petals(94,274,21,.42);
  }

  function butterfly() {
    // Cells of coloured enamel are separated by bright lips. A second set of
    // veins inside each cell catches the light a little later than the outline.
    const membrane = wash(10,-96,48,85,'#ffce86','#e57553','#8d2741','#fbad73');
    paint('M3 -8C18 -26 48 -40 75 -17C104 7 78 56 63 54C58 62 48 57 44 53Q22 65 16 88Q13 62 5 38Z',dark,pale,1.6);
    for (let i=0;i<7;i++) {
      const x=18+i*9, y=52-1.2*i*i;
      paint('M4 0Q'+(x*.74)+' '+(y*.23)+' '+(x+3)+' '+(y-7)+
        'Q'+(x-4)+' '+(y+6)+' '+(x-9)+' '+(y-6)+'Z',membrane,foil,.78);
      line('M5 3L'+(x-4)+' '+(y-10),pale,.43);
      fill(circle(x-2,y,1.46),pale);
    }
    for (const [x,y,r] of [[28,37,4],[47,30,7],[66,15,4]]) {
      paint(circle(x,y,r),dark,foil,1.8);
      fill(circle(x,y,r*.55),pale);
    }
    paint('M2 -9C14 -52 65 -94 122 -85Q113 -74 115 -57Q117 -41 106 -32Q106 -17 93 -13Q88 3 75 3C60 18 25 3 4 0Z',dark,pale,1.85);
    const wing = 'M6 -6C23 -51 78 -88 115 -80Q101 -54 96 -34Q86 -7 61 0Q32 5 6 -6Z';
    paint(wing,membrane,foil,1.27);
    fill(wing,'#de7e473d');
    clip(wing, () => {
      for (let i=0;i<102;i++) {
        const x=9+rand()*105, y=-rand()*80;
        line('M'+x+' '+y+'l-5 3', rand()<.5?'#fff7d34a':'#77182e7a', .54,ink);
      }
      for (let i=0;i<10;i++) {
        const x=114 - 8.6*i, y=-84+9*i;
        const d='M5 -7 Q'+(x*.59)+' '+(y*.6-9)+' '+x+' '+y+'L118 '+y;
        line(d,dark,2.7,ink);
        line(d,foil,.89);
      }
    });
    paint('M8 -7Q29 -58 72 -68Q69 -59 56 -47L38 -28Q37 -17 8 -7',wash(12,-10,72,-71,'#ec9e63','#ffdeb1'),pale,1.43);
    for (let i=1;i<9;i++) {
      const x=116-i*1.7-i*i*.56, y=-77+10*i;
      fill(ellipse(x,y,1.5,3.2,i*.15),pale);
    }
    for (let i=1;i<7;i++) {
      fill(ellipse(87-2.4*i-.56*i*i,-61+i*6,1.35,2.6,.76),pale);
    }
    line('M5 -15Q5 -46 24 -58',foil,1.3);
    fill(circle(24,-58,2),pale);
  }

  function garden() {
    fill(circle(185,139,151),glow(185,139,151,'#ca836c','#8d284933','#8d284900'),ink);
    field(345,22,289);
    for (const r of [84,87,119,121,127]) line(circle(180,148,r),r===121?foil:brass,r===121?.98:.43);
    for (let i=0;i<76;i++) {
      const a=i*tau/76;
      place(180,148,a,1,1,() => {
        line('M0 -89Q-2 -102 0 -118Q2 -102 0 -89',brass,.47);
        fill(circle(0,-124,1),pale);
        if(i%4===0) star(0,-114,3,foil);
      });
    }
    for (const x of [0,360]) place(x,0,0,x?-1:1,1,garland);
    moving(() => place(180,159,-.12,1,1,() => {
      for (const sign of [-1,1]) place(0,0,0,sign,1,butterfly);
      paint('M0 -25Q-12 -24 -4 -5Q-6 18 0 36Q6 18 4 -5Q12 -24 0 -25Z',brass,pale,1.2);
      for(let i=0;i<11;i++) line('M-3 '+(i*2.3)+'h6',pale,.69);
      paint(circle(0,-24,4),dark,pale,1.6);
      fill(ellipse(0,-14,2.8,8),pale);
    }), (x,y) => new DOMMatrix().translate(180+x*6,159+y*7)
      .rotate(4*x-6.88).scale(.8+.20*cos(x*1.93+y*.76),1-y*.038)
      .rotate(6.88).translate(-180,-159));
    for (const p of [[166,45,5],[177,246,7],[154,244,3],[211,236,3],[130,63,3],[254,66,6]]) star(...p);
  }

  function planet(x,y,r,angle) {
    place(x,y,angle,r,r,() => {
      paint(circle(0,0,1),glow(-.34,-.57,1.75,'#ffe7b5','#cd8d59','#413278'),foil,.056);
      clip(circle(0,0,1),() => {
        for(let i=-16;i<=16;i++)
          line('M-1 '+i*.075+'q1 .28 2 0',i%3===0 ? brass : pale,.024);
      });
      line('M-.99 -.12C-2.34 -.07 -1.91 .2 0 .22C1.91 .2 2.34 -.07 .99 -.12',pale,.07);
      line('M-1 -.18C-2.1 -.08 -2.8 .34 0 .34C2.85 .34 2.1 -.08 1 -.18',foil,.025);
    });
  }

  function ship() {
    const sail = wash(104,85,219,220,'#eac382','#fcf5d2','#efb66c');
    line('M76 193L177 97L266 193M126 192L177 97L214 199', foil,.85);
    line('M177 195V89M136 187V124M215 196V129', pale,2);
    paint('M180 101Q218 133 205 177Q197 157 180 161Z',sail,foil,1.24);
    paint('M175 106Q121 131 132 186Q151 171 175 181Z',sail,foil,1.35);
    paint('M133 134Q96 156 95 186Q113 176 127 183Q118 155 133 134Z',sail,foil,1.06);
    paint('M219 139Q262 165 262 186Q242 173 219 182Z',sail,foil,1.13);
    for(let i=0;i<12;i++) {
      const x=175-i*3.5,y=117+i*2.6;
      line('M'+x+' '+y+'Q'+(x-6)+' 153 '+x+' '+(178-i*.28),brass,.72);
    }
    for(let i=0;i<8;i++) {
      line('M'+(181+i*2.76)+' '+(112+i*5.1)+'L'+(181+i*2.76)+' '+(160+i*.8), brass,.67);
      line('M'+(223+i*3.24)+' '+(152+i*2.8)+'l'+(i*1.54)+' '+(28-i*3),brass,.56);
    }
    fill('M177 91L153 86L160 93L154 97L177 99Z', foil);
    paint('M70 185L110 196Q171 190 234 196L280 186L250 206Q245 219 225 220H125Q102 217 94 206Z',dark,foil,1.54);
    line('M96 197Q170 207 254 198M108 211H242',foil,.91);
    for (let i=0;i<17;i++) fill(circle(116+i*7.6,206,1.5),pale);
    star(173,207,4);
  }

  function orbits() {
    fill(circle(163,208,211),glow(163,208,211,'#eaa177','#4a5c9d','#452d6b00'),ink);
    field(592,23,242);
    const x=164,y=125;
    for(const [r,a] of [[81,-.41],[123,-.52],[134,-.48],[164,-.3],[196,-.4],[212,-.48]]) {
      line(ellipse(175,120,r,r*.46,a),r%2?brass:foil,.6);
    }
    for (let i=0;i<106;i++) {
      const a=i*tau/106;
      const u=x+cos(a)*105, v=y+sin(a)*105;
      fill(circle(u,v,i%3===0?1.07:.45),pale);
      if (i%5===0) line('M'+u+' '+v+'l'+cos(a)*4+' '+sin(a)*4,foil,.59);
    }
    for (const r of [60,69,80,84]) line(circle(x,y,r),r===69 ? foil : brass,.59);
    const disk = new Path2D();
    disk.arc(x,y,65,0,tau);
    const crescent = new Path2D();
    crescent.arc(x,y,65,-1.13,2.36,true);
    crescent.arc(x+23,y+8,61,2.69,-1.49);
    crescent.closePath();
    clip(disk, () => {
      fill(crescent,glow(x-60,y-30,125,'#fffbe2','#fbc578','#ffac53'),ink);
      clip(crescent, () => {
        for (let i=0;i<360;i++) fill(circle(x-66+rand()*116,y-67+rand()*121,rand()*1.08),pale);
      });
    });
    line(crescent,foil,1.24);
    planet(269,76,30,-.28);
    planet(65,141,12,.37);
    planet(209,61,9,-.43);
    for (const [u,v,r] of [[60,69,6],[113,38,4],[300,137,5],[224,114,7],[183,37,4],[79,192,3],[118,66,4],[241,132,2.3]]) star(u,v,r);
    for (const [u,v,len] of [[57,109,43],[291,108,25],[233,39,36],[272,159,39]]) {
      line('M'+u+' '+v+'l'+len+' '+(-.53*len),pale,.69);
      star(u,v,3.6);
    }
    ridge(203,1.15,24,'#47528b','#8987b1');
    water(211,174,'#445c9c');
    line('M88 218q17 2 50 1m85 -1q38 1 58 -2M119 222q47 2 125 -1M96 225h33m19 2h55m-5 3h36',pale,.87);
    moving(ship, (x,y) => new DOMMatrix().translate(176+10*x,203+y*2.6).rotate(3*x).translate(-176,-203));
    for(let k=0;k<3;k++) {
      const wave = new Path2D();
      for(let j=0;j<=360;j++) wave.lineTo(j,234+k*16+7*sin(j*.035+k*.43)+2*cos(j*.12));
      line(wave,foil,.72);
    }
  }
  function letter() {
    const seal = { pine: crane, bloom: petals, orbit: planet }[design];
    for(const r of [42,46]) line(circle(180,85,r),brass,.63);
    for (let i=0;i<56;i++) {
      const a=i*tau/56;
      fill(circle(180+44*cos(a),85+44*sin(a),i%4===0?1.2:.54),pale);
    }
    for(const x of [0,360]) place(x,0,0,x?-1:1,1,() => {
      line('M37 85H118M71 89H108',brass,.66);
      star(125,85,4);
      star(63,89,2.4);
    });
    seal(180,86,design==='pine'?.43:design==='bloom'?36:21,-.25);
    clip('M16 378H344V452H16Z',() => {
      if(design==='pine') {
        ridge(426,2.27,26,'#41807b',dark);
        ridge(439,.6,25,'#0e4544',dark);
        mist(27,404,.71);
        crane(224,405,.22,-.25);
      } else if(design==='bloom') {
        for (const sign of [-1,1]) place(180,423,0,sign,1,() => {
          line('M12 8Q40 23 85 4Q112 -6 129 3',foil,1);
          for(let i=0;i<6;i++) leaf(33+15*i,14-i*2.5,23,i%2?1.5:.09);
        });
        petals(180,424,24,0);
      } else {
        field(127,391,455);
        planet(180,414,16,-.22);
        line(ellipse(180,414,97,7,-.15),foil,.6);
      }
    });
    line('M29 452H331',foil,.68);
    const rule = 'M87 201H159M201 201H273M162 201L174 200L178 201L174 202Z';
    line(rule,brass,.67);
    star(180,201,4.8);
  }

  ink.fillStyle = wash(55,0,311,504,top,middle,dark);
  ink.fillRect(0,0,360,504);
  ink.fillStyle = glow(173,180,323,tint+'44',dark+'00',dark+'bb');
  ink.fillRect(0,0,360,504);
  if(side==='front') {
    clip('M16 44Q36 34 44 16H316Q324 34 344 44V289H16Z', {pine:mountains,bloom:garden,orbit:orbits}[design]);
    panel();
  } else letter();
  border();
  fibres();

  // Line breaks and spacing count graphemes, not UTF-16 code units. A name,
  // a combining accent and a family emoji each survive a line break intact.
  const segmenter = new Intl.Segmenter('zh-CN');
  const letters = text => Array.from(segmenter.segment(text), item => item.segment);
  const serif = '"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
  const sans = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';

  function typeset(glyphs, y, size, spacing, color, font = serif, weight = 500) {
    if (!glyphs.length) return;
    type.save();
    type.font = weight+' '+size+'px '+font;
    type.fillStyle = color;
    type.textAlign = 'left';
    type.textBaseline = 'middle';
    const widths = glyphs.map(g => type.measureText(g).width);
    const w = widths.reduce((sum,value) => sum+value, 0) + spacing*(widths.length-1);
    const ratio = Math.min(1, 294/w);
    type.translate(180, y);
    type.scale(ratio, ratio);
    let x = -w/2;
    glyphs.forEach((g,i) => {
      type.fillText(g,x,0);
      x += widths[i]+spacing;
    });
    type.restore();
  }
  function paragraph(value, y, limit, leading, size, font) {
    const lines = [];
    for (const block of value.split('\n')) {
      const glyphs = letters(block);
      const count = Math.max(1,Math.ceil(glyphs.length/limit));
      for(let i=0;i<count;i++) {
        let end = Math.ceil(glyphs.length/(count-i));
        if (/^[。，、；？！：”’》）；…,.?!)]$/.test(glyphs[end])) end++;
        lines.push(glyphs.splice(0,end));
      }
    }
    // A draft may be mid-edit. The studio blocks delivery past this limit.
    if (lines.length>4) {
      lines.length = 4;
      lines[3].push('…');
    }
    lines.forEach((row,i) => typeset(row,y+leading*(i-(lines.length-1)/2),size,1.16,pale,font));
  }
  function set(card) {
    type.clearRect(0,0,360,504);
    type.drawImage(gold.canvas,0,0,360,504);
    if (side==='front') {
      const title = letters(card.title);
      if (title.length>8) paragraph(card.title,336,7,29,27);
      else typeset(title,336,40, title.length>6?2.5:7,pale,serif,700);
      const time = card.when.replaceAll('-','.').replace('T','   ');
      typeset(letters(time),395,23,.86,foil,'"Times New Roman",Georgia,serif',600);
      paragraph(card.venue,434,14,24,21,sans);
    } else {
      typeset(letters(card.guest),168,25,2.9,pale,serif,600);
      paragraph(card.note,card.host?277:289,13,31,20.8,serif);
      typeset(letters(card.host),369,19,2,foil,sans);
    }
  }
  return {paper:ink.canvas, metal:type.canvas, foreground, set};
}
