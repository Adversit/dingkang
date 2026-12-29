// Original dusk illustration. The clock area stays dark, and the real print is never cropped.
const moods = {
  靛蓝: ['#091932','#1a4264','#6e9ca7','#ffce97','#c9887a','#575f7e','#152e4d'],
  松青: ['#061d2d','#0e4553','#5ba8a4','#ffda9c','#c28d6e','#336666','#0b3846'],
  黛紫: ['#191834','#403266','#ae7895','#ffcd9c','#c07479','#664773','#242449'],
}
const sand = '#ffdf9d'
const rust = '#a2392a'
const night = '#0c182c'

function path(c,d,fill,width=0) {
  const p = new Path2D(d)
  if (width) {
    c.strokeStyle = fill
    c.lineWidth = width
    c.stroke(p)
  } else {
    c.fillStyle = fill
    c.fill(p)
  }
}

function dot(c,x,y,r,color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fill()
}

function wash(c,y,height,colors) {
  const g = c.createLinearGradient(0,y,0,y+height)
  colors.forEach((v,i) => g.addColorStop(i/(colors.length-1),v))
  return g
}

function halo(c,x,y,r,color) {
  const light = c.createRadialGradient(x,y,0,x,y,r)
  light.addColorStop(0,color)
  light.addColorStop(1,color.slice(0,7)+'00')
  dot(c,x,y,r,light)
}

function sky(c,m,random) {
  c.fillStyle = wash(c,0,880,m.slice(0,5))
  c.fillRect(0,0,1440,2560)
  for (let i=0;i<280;i++) {
    const x = random()*1440
    const y = random()*565
    if (x>300 && x<1130 && y<375 && random()>.22) continue
    const r = random()**3*2.5+.8
    dot(c,x,y,r,'#ffefd593')
    if (r>3) {
      halo(c,x,y,18,'#ffdd9f63')
      path(c,`M${x} ${y-13}q1 12 8 13q-7 1 -8 13q-1 -12 -8 -13q7 -1 8 -13`,'#fff4d8')
    }
  }
  halo(c,1095,532,410,'#ffcc7acc')
  dot(c,1095,532,133,wash(c,400,266,['#fff7cc','#ffd298']))
  for (const [y,x,w] of [[535,965,336],[551,916,228],[576,1100,261],[638,874,100]]) {
    c.fillStyle = '#fda16d30'
    c.fillRect(x,y,w,3)
  }
  for (const [x,y,k] of [[142,532,.75],[639,454,.47],[1164,355,.37],[776,647,.29]]) {
    c.save()
    c.translate(x,y)
    c.scale(k,k)
    path(c,'M-302 14H-83C-142 -4 -79 -47 -27 -23C-94 -101 100 -93 64 -32C132 -54 153 11 94 3H253 M-179 31H386 M-51 -10Q-60 -48 0 -49Q55 -45 31 -22Q10 -10 0 -31',sand+'8e',3)
    c.restore()
  }
  for (const [x,y,k,r] of [[236,353,1.08,.13],[409,491,.73,-.29],[157,472,.53,-.09],[915,584,.36,-.18],[852,608,.22,-.33]]) {
    c.save()
    c.translate(x,y)
    c.rotate(r)
    c.scale(k,k)
    path(c,'M-17 -9Q-49 -71 -101 -67Q-56 -52 -45 -18Q-29 -8 -35 6L-79 8L-35 18L-59 51L-15 19Q5 19 30 -5L52 -11L34 -17Q20 -28 6 -18Q18 -74 67 -102Q7 -94 -17 -9',m[0])
    path(c,'M-27 8Q2 6 25 -12Q8 11 -27 14',sand)
    c.restore()
  }
}

// Mist between ridges and small groups of wind-shaped pines.
function hills(c,m,random) {
  const layers = [
    [558,485,m[4],'M0 723 Q95 608 170 656 L249 603 L290 628 L376 554 L439 581 L487 570 L568 637 L630 615 L751 683 L822 667 L868 708 L1016 631 L1100 647 L1292 525 L1320 545 L1370 523 L1440 562'],
    [652,541,m[5],'M0 634 L119 683 L155 649 L328 750 L415 718 L499 757 L608 718 L742 790 L829 753 L970 807 L1085 705 L1105 751 L1270 644 L1327 661 L1440 586'],
    [756,612,m[6],'M0 698 L94 750 L222 781 L306 871 L490 807 L681 874 L808 818 L961 930 L1080 871 L1265 929 L1370 808 L1440 782'],
    [1118,635,m[5],'M0 1030 L136 1206 L239 1118 L424 1032 L702 1370 L1134 1204 L1221 1104 L1330 1152 L1440 997'],
    [1420,665,m[6],'M0 1230 L110 1385 L233 1444 L454 1733 L805 1663 L1175 1320 L1260 1280 L1344 1180 L1440 1155'],
    [1782,475,m[5],'M0 1640 L84 1708 L222 1780 L484 1890 L861 1844 L1120 1607 L1336 1540 L1440 1600'],
    [1880,401,m[6],'M0 1746 Q114 1920 310 1890 T654 1997 Q899 1947 1018 1951 L1260 1775 L1322 1834 L1440 1723'],
  ]
  for (const [y,h,ink,d] of layers) {
    path(c,d+'V2220H0Z',wash(c,y-110,h,[ink,m[2],m[3]]))
    path(c,d,sand+'66',2)
    c.save()
    c.clip(new Path2D(d+'V2220H0Z'))
    for (let j=0; j<19; j++) {
      const x = random()*1440
      const level = y-36+h*(.42*random())
      const breadth = 45+random()*220
      const mist = c.createLinearGradient(x-breadth,0,x+breadth,0)
      mist.addColorStop(0,'#ffe3ab00')
      mist.addColorStop(.5,'#ffe3ab39')
      mist.addColorStop(1,'#ffe3ab00')
      c.fillStyle = mist
      c.fillRect(x-breadth,level,breadth*2,1+random()*6)
    }
    c.restore()
  }
  for (const [x,y,w,k] of [[0,1480,240,1],[1228,1380,212,-1],[0,1870,352,1],[1050,1910,410,-1]]) {
    for (let i=0; i<w; i+=13) {
      const u = (k>0 ? i : w-i)/w
      const scale = 115+random()*155
      const ground = y+u*160
      const top = ground-scale
      c.fillStyle = m[0]+'e6'
      c.fillRect(x+i,top,3,scale)
      for (let j=0; j<12; j++) {
        const v = top+j*(scale/13)
        const b = 7+j*1.7+Math.cos(i*4+j)*4
        path(c,`M${x+i} ${v}q-2 14 ${-b} 22l9 -1l-10 9q${b+2} -7 ${b*2} -2l-5 -9l10 2Z`,m[0]+'d6')
      }
    }
    c.fillStyle = wash(c,y,124,[m[6]+'00',m[6]+'a0',m[6]+'00'])
    c.fillRect(x,y,w,124)
  }
}

function village(c,m,random) {
  c.fillStyle = wash(c,1950,610,[m[6],m[2],m[1],m[0]])
  c.fillRect(0,2130,1440,430)
  // The opposite bank, a stone bridge and lit courtyards.
  path(c,'M0 2020Q203 1934 353 2022T790 2027T1235 1951L1440 1906V2150H0Z',m[6])
  path(c,'M0 2040L200 2030L473 2089L577 2142L640 2170H0ZM1440 2055L1098 2020L980 2117L902 2160H1440Z',night)
  for (const [x,y,k] of [
    [55,2030,.85],[238,2080,1.19],[353,2100,.91],[539,2105,.59],[821,2110,.48],
    [996,2078,.88],[1146,2022,1.04],[1287,2008,.88],[1427,2050,1.48],
    [-40,2150,1.74],[173,2140,1.17],[386,2150,1.09],[537,2152,.6],
    [992,2148,1.03],[1172,2115,1.18],[1340,2140,1.07],
  ]) {
    c.save()
    c.translate(x,y)
    c.scale(k,k)
    path(c,'M-78 -74H69V0H-78Z',m[5])
    path(c,'M13 -74H69V0H13Z',m[1])
    path(c,'M-90 -133Q-73 -121 -45 -123L25 -126Q72 -125 82 -142Q77 -100 109 -71Q45 -54 -109 -66Q-60 -107 -90 -133Z',night)
    path(c,'M-105 -68Q-57 -103 -90 -133Q-73 -121 -45 -123L25 -126Q72 -125 82 -142',m[2],4)
    path(c,'M-110 -65Q45 -55 109 -71M17 -67V-4',m[2],2)
    for (let i=-58; i<70; i+=12) path(c,`M${i} -120 l-17 47`,m[1],2)
    for (const i of [-62,-31,32]) {
      c.fillStyle = night
      c.fillRect(i-3,-53,25,42)
      if (random()>.23) {
        halo(c,i+7,-34,46,'#fba444a6')
        c.fillStyle = '#ffcd7c'
        c.fillRect(i,-49,17,34)
        c.fillStyle = '#6d302c'
        c.fillRect(i+7,-49,3,34)
        c.fillRect(i,-37,17,3)
      }
    }
    if (k>1) {
      path(c,'M83 -67 V-15',sand,2)
      halo(c,83,-40,60,'#ff702280')
      dot(c,83,-40,12,'#f4793f')
      dot(c,83,-42,8,'#ffce6e')
    }
    c.restore()
  }
  path(c,'M486 2155 Q725 1944 952 2155V2168H868 Q725 2011 588 2168H486Z',night)
  path(c,'M493 2145Q722 1946 952 2155M520 2148 Q725 1979 923 2155',m[2],6)
  for (let n=0;n<=10;n++) {
    const x=530+n*38
    const y=2048+.0021*(720-x)**2
    path(c,`M${x} ${y}v-35`,m[0],9)
    dot(c,x,y-39,6,sand)
    halo(c,x,y-39,35,'#ffb45e99')
  }
  path(c,'M0 2165Q282 2146 607 2165M837 2165Q1226 2144 1440 2163',m[0],17)

  // Ripples reflect the houses above, using a small crop instead of duplicating the full poster.
  const strip = document.createElement('canvas')
  strip.width = 1440
  strip.height = 240
  strip.getContext('2d').drawImage(c.canvas,0,1936,1440,240,0,0,1440,240)
  for (let y=0; y<365; y+=4) {
    const dx = Math.sin(y*.27)*13+random()*23-10
    c.globalAlpha = .72*(1-y/365)
    c.drawImage(strip,0,236-y*.643,1440,4,dx,2176+y,1440,4)
  }
  strip.width = 0
  c.globalAlpha = 1
  for (let i=0; i<690; i++) {
    const x=random()*1440, y=2178+random()*370
    const reflection = Math.abs(x-224)<45 || Math.abs(x-1200)<37
    c.fillStyle = reflection ? '#ffd182b3' : (i%2 ? m[0]+'60' : '#f4faef43')
    c.fillRect(x,y,random()*60+5,random()*4+1)
  }
  path(c,'M719 2321Q782 2332 959 2313L931 2341H759Z',night)
  path(c,'M805 2328V2219Q832 2260 889 2275L851 2305H805M919 2322L866 2271',night,6)
  path(c,'M805 2223Q872 2237 882 2291L812 2302Z',sand)
  halo(c,794,2300,91,'#ff994c88')
  dot(c,794,2300,12,'#ffdd86')
  for (let i=0; i<23; i++) {
    c.fillStyle = '#ffd6869b'
    c.fillRect(765+random()*55,2355+random()*106,5+random()*48,2+random()*4)
  }
}

function rod(c,y) {
  c.fillStyle = wash(c,y,34,['#683726','#c17a42','#9f5533','#3c201d'])
  c.fillRect(132,y,1176,34)
  for (const x of [111,144,187,1239,1282,1314]) {
    c.fillStyle = wash(c,y-3,40,['#79502d','#fff5ab','#e1a348','#9a4a23','#61321e'])
    c.fillRect(x-6,y-3,12,40)
  }
  for (const x of [120,1320]) {
    dot(c,x,y+17,24,night)
    dot(c,x,y+17,19,sand)
    dot(c,x,y+17,13,'#814528')
    dot(c,x-4,y+12,4,'#e9ae62')
  }
  for (const x of [248,477,720,963,1192]) {
    c.fillStyle = '#481f1b'
    c.fillRect(x-17,y-3,34,40)
    c.fillStyle = '#cf8947'
    for (let i=-11; i<=11; i+=5) c.fillRect(x+i,y-2,2,38)
  }
}

function tassel(c,x,y,k,random) {
  c.save()
  c.translate(x,y)
  c.scale(k,k)
  path(c,'M0 0 V68',night,10)
  path(c,'M0 0 V68',sand,4)
  path(c,'M0 48Q-40 62 0 98Q40 62 0 48M0 60 Q-70 111 0 92Q70 111 0 60',rust,8)
  path(c,'M0 48Q-40 62 0 98Q40 62 0 48M0 60 Q-70 111 0 92Q70 111 0 60',sand,2)
  dot(c,0,70,8,sand)
  for (let i=0; i<70; i++) {
    const dx=random()*52-26
    path(c,`M${dx*.37} 113Q${dx} 188 ${dx} ${241+random()*32}`,[rust,'#b53928','#da5935','#772629'][i%4],3)
  }
  dot(c,0,113,17,rust)
  c.fillStyle = '#faca71'
  c.fillRect(-16,120,32,8)
  c.fillRect(-16,130,32,3)
  c.restore()
}

function hanging(c,cloth,random) {
  const silk = 'M208 792L720 608L1232 792'
  path(c,silk,night,13)
  path(c,silk,sand,7)
  path(c,'M210 796L720 612L1230 796','#8b4d2e',2)
  dot(c,720,609,27,night)
  dot(c,720,609,22,sand)
  dot(c,720,609,15,rust)
  dot(c,716,603,6,'#ffc765')
  tassel(c,165,815,1.24,random)
  tassel(c,1275,815,1.24,random)
  tassel(c,165,1870,.68,random)
  tassel(c,1275,1870,.68,random)
  c.save()
  c.shadowColor = '#061321ab'
  c.shadowOffsetY = 38
  c.shadowBlur = 56
  c.fillStyle = night
  c.fillRect(208,815,1024,1024)
  c.restore()
  c.imageSmoothingQuality = 'high'
  c.drawImage(cloth,208,815,1024,1024)
  c.fillStyle = wash(c,815,1024,['#120f2755','#fffdea00','#05102700','#19142d33'])
  c.fillRect(208,815,1024,1024)
  rod(c,781)
  rod(c,1839)
}

export function paintWallpaper(canvas,cloth,dye) {
  canvas.width = 1440
  canvas.height = 2560
  const c = canvas.getContext('2d')
  if (!c) return false
  c.lineCap = c.lineJoin = 'round'
  const m = moods[dye.name]
  let seed = 670
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  sky(c,m,random)
  hills(c,m,random)
  village(c,m,random)
  hanging(c,cloth,random)
  return true
}
