import {coordinates,crossings,earthUrl,mapsUrl} from './geo-reference.mjs';
import {stopNames} from './geo-camera.mjs';

const km = m => (m/1000).toFixed(2)+' km';

export function mapComparison(dialog, world, path, locate, signal) {
  const box = dialog.querySelector('.geo-check');
  const select = box.querySelector('select');
  const open = box.querySelector('[data-geo=locate]');
  const sample = box.querySelector('svg');
  const junctions = crossings(world,path);
  const origin = world.data.origin;
  const camera = new Option('画面中心','camera');
  const along = new Option('沿途','along');
  select.add(camera);
  select.add(along);
  const labels = new Map();
  for (const key of ['village','town']) {
    const [x,z] = world.data.places[key].xy;
    labels.set(key,{x,z,key});
    select.add(new Option(stopNames[key]+' · 地名点',key));
  }
  for (const [index,point] of junctions.entries()) {
    const label = index===0 ? '村口' : index===junctions.length-1 ? '镇上' : '路口 '+index;
    select.add(new Option(label+' · '+km(point.m),String(index)));
  }
  let center,marker;

  function selected() {
    const {value} = select;
    if (value==='camera') return center;
    if (value==='along') return marker;
    return labels.get(value) || junctions[value];
  }

  function show() {
    const {value} = select;
    const target = selected();
    const {x,z} = target;
    const [lon,lat] = coordinates([x,z],origin);
    open.hidden = value==='camera';
    open.textContent = labels.has(value)||value==='along'?'看此处':'看路口';
    box.querySelector('output').textContent = (+lat).toFixed(5)+'°N  '+(+lon).toFixed(5)+'°E';
    const zoom = value==='camera' ? Math.log2(122300/center.mpp) : 18;
    box.querySelector('[data-earth]').href=earthUrl(origin,target);
    for (const link of box.querySelectorAll('[data-google]')) {
      link.href = mapsUrl(origin,target,link.dataset.google,zoom);
    }
    // A north-up crop around the exact point being sent. Fit the overview when zoomed out.
    const scale = value==='camera'?Math.max(1,center.mpp*2):1;
    const line = p => ((p.x-x)/scale).toFixed(2)+','+((p.y-z)/scale).toFixed(2);
    const ink = ['',''];
    for (const {a,b,index} of world.edges) {
      if (Math.max(a.x,b.x)<x-80*scale || Math.min(a.x,b.x)>x+80*scale ||
          Math.max(a.y,b.y)<z-80*scale || Math.min(a.y,b.y)>z+80*scale) continue;
      const layer = +world.routeEdges.has(index);
      ink[layer] += 'M'+line(a)+'L'+line(b);
    }
    const water = sample.querySelector('.geo-sample-water');
    const shore = world.data.reservoir.rings;
    water.setAttribute('d',z-80*scale < -1300 ? shore.map(ring=>
      'M'+ring.map(([x,y])=>line({x,y})).join('L')+'Z').join(''):'');
    sample.querySelector('.geo-sample-other').setAttribute('d',ink[0]);
    sample.querySelector('.geo-sample-main').setAttribute('d',ink[1]);
  }

  select.addEventListener('change',show,{signal});
  open.addEventListener('click',()=>{
    const target = selected();
    dialog.close();
    locate(target);
  },{signal});
  return (view,progress,place) => {
    center = view;
    marker = path.locate(progress);
    camera.text = stopNames[place]+' · 画面中心';
    along.text = '沿途 · '+km(progress);
    select.value = 'camera';
    show();
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
