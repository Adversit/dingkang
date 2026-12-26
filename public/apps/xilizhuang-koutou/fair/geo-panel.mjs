import {asset,takeHome} from '../files.mjs';
import {icon} from './guide.mjs';
import {stopNames} from './geo-camera.mjs';

const images={
  film:'M3 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm13 5 6-4v12l-6-4Z',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  plus:'M12 4v16M4 12h16',
  minus:'M4 12h16',
  left:'M4 8a9 9 0 1 1 0 8M4 2v6h6',
  right:'M20 8a9 9 0 1 0 0 8m0-14v6h-6',
  play:'m7 4 13 8-13 8Z',
  pause:'M8 5v14m8-14v14',
  info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5m0-9v.2',
  cube:'m12 2 9 5v10l-9 5-9-5V7Zm0 21V12L3 7m18 0-9 5',
  compass:'m12 2 8 18-8-4-8 4Z',
  eye:'M2 12q10-16 20 0-10 16-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
};

export function badge(id,size=20) {
  if(!images[id])return icon(id,size);
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+images[id]+'"/></svg>';
}
function button(action,name,label,text=''){
  return '<button type="button" data-geo="'+action+'" title="'+label+'" aria-label="'+label+'">'+badge(name)+(text?'<span>'+text+'</span>':'')+'</button>';
}

const external=' target="_blank" rel="noreferrer noopener"';
function search(where){
  const link='https://uri.amap.com/search?keyword='+encodeURIComponent('行唐县'+where)+'&amp;city=130100&amp;view=map&amp;src=dingkang&amp;callnative=0';
  return '<a href="'+link+'"'+external+'>'+where+' ↗</a>';
}

export function mapPanel(){
  return `<div class="geo-stage" tabindex="0" role="application" aria-label="村镇路线。拖动或用方向键平移，加减键缩放，Q 和 E 旋转，空格播放。">
      <canvas data-geo-land></canvas><canvas data-geo-flat hidden></canvas><canvas data-geo-overlay></canvas>
    </div>
    <header class="geo-top">
      <div class="geo-strip geo-leave">${button('exit','back','返回故事村','回村')}</div>
      <nav class="geo-strip geo-tabs" aria-label="查看地点">
        ${Object.entries(stopNames).map(([id,name])=>'<button type="button" data-stop="'+id+'">'+name+'</button>').join('')}
      </nav>
      <div class="geo-strip geo-tools">
        ${button('mode','route','切到平面','平面')}
        ${button('clean','eye','隐藏路线标记')}
        ${button('music','muted','打开飞行配乐')}
        ${button('photo','camera','制作乡土明信片和家乡短片')}
        ${button('copy','link','复制此处的地图链接')}
        ${button('info','info','Google Maps 对照、地图来源与说明')}
      </div>
    </header>
    <aside class="geo-side" aria-label="镜头">
      <div class="geo-strip geo-scale">
        ${button('reset','compass','恢复当前地点视角')}
      </div>
      <div class="geo-strip">
        ${button('zoom-in','plus','放大')}${button('zoom-out','minus','缩小')}
      </div>
      <div class="geo-strip geo-rotations">
        ${button('left','left','向左转')}${button('right','right','向右转')}
      </div>
    </aside>
    <div class="geo-foot">
      <div class="geo-meta">
        <div class="geo-ruler" aria-hidden="true"></div>
        <button data-geo="info">© OpenStreetMap contributors<span> · 地图对照</span></button>
      </div>
      <div class="geo-player">
        <button data-geo="play" class="geo-play" type="button" aria-pressed="false">${badge('play')}<b>沿路飞</b></button>
        <div class="geo-desk">
          <div class="geo-line">
            <span class="geo-from">西李庄村</span>${badge('arrow',16)}<span>口头镇</span>
            <output class="geo-value"></output>
          </div>
          <input aria-label="沿路查看位置" type="range" min="0" step="1" value="0" data-geo="scrub">
        </div>
        <button class="geo-next" data-geo="road" aria-label="沿路走" type="button">${badge('walk')}<span>沿路走</span></button>
      </div>
      <div class="geo-source"><span><span>公开路网推算 · </span>非导航</span></div>
    </div>
    <p class="geo-status" role="status" hidden></p>
    <div class="geo-loading" role="status"><strong>西李庄村到口头镇</strong><span>正在铺开乡土地形…</span></div>
    <dialog class="geo-info" aria-labelledby="geo-caption">
      <header><h2 id="geo-caption">从西李庄村到口头镇</h2>${button('dismiss','close','关闭地图说明')}</header>
      <div class="geo-content">
        <section class="geo-check" aria-labelledby="geo-google">
          <h3 id="geo-google">地图对照</h3>
          <div class="geo-location">
            <select aria-label="对照位置"></select>
            <button type="button" data-geo="locate">看路口</button>
          </div>
          <div class="geo-sample">
            <svg aria-hidden="true" viewBox="-80 -80 160 160">
              <path class="geo-sample-water"></path><path class="geo-sample-other"></path><path class="geo-sample-main"></path>
              <circle r="8"/><path class="geo-sample-arrow" d="M-60 -66l-7 18 7-4 7 4z"/>
            </svg>
            <div>
              <output aria-live="polite"></output>
              <nav aria-label="在 Google Maps 或 Google Earth 查看">
                <a data-google="satellite"${external}>卫星图↗</a>
                <a data-google="terrain"${external}>地形图↗</a>
                <a data-earth${external}>Google Earth ↗</a>
              </nav>
            </div>
          </div>
          <p>小图上北下南。卫星图和地形图在 Google Maps 打开，地图与影像可能错位。</p>
        </section>
        <p>河北省石家庄市行唐县。橘线连接村、镇附近的两个路网节点。点地名放大街区。点橘线或拖动进度条，可以从任意一段开始「沿路飞」。</p>
        <p>拖动画面平移，双指或滚轮缩放。三维画面可以双指旋转，或按住右键拖动调整角度。按方向键移动，Q 和 E 转动，空格播放。点眼睛隐藏路线，方便看街巷。</p>
        <p>《风过枣林》为这条路而作。飞过六处信物时，配乐会响起对应的铃声。点相机能把眼前的村镇做成明信片，或录一段有配乐的家乡短片。明信片扫码回到选中的地点，短片扫码打开全程。</p>
        <section class="geo-handoff"><h3>去故事里</h3>
          <button data-geo="sandbox">${badge('route')}全程三维沙盘</button>
          <button data-geo="flight">${badge('play')}沿路飞览</button>
          <button data-geo="ride">${badge('bike')}骑车赶集</button>
          <button data-geo="village">${badge('village')}回村印花</button>
          <button data-geo="market">${badge('market')}镇上赶集</button>
          <button data-geo="lake">${badge('lake')}水边放风筝</button>
        </section>
        <h3>对照村镇布局</h3>
        <nav class="geo-links" aria-label="三维沙盘">
          <a href="./compare.html"${external}>并排看村镇 · 保存三维模型 ↗</a>
          ${takeHome}
        </nav>
        <p>用 Google Earth Pro 打开 KMZ 可分层看街巷和屋顶，双击「随乡路到口头镇」看导览。只看路线和水库可选 KML。</p>
        <nav class="geo-links" aria-label="地图与路线">
          <a href="${asset('data/atlas.kmz')}" download="行唐-西李庄村到口头镇-村镇图层.kmz">${badge('download')}下载村镇图层 KMZ</a>
          <a href="${asset('data/route.kml')}" download="西李庄村到口头镇-行唐-20261201.kml">${badge('download')}下载路线 KML</a>
          ${search('西李庄村')}${search('口头镇')}${search('口头水库')}
        </nav>
        <h3>资料与取舍</h3>
        <p data-geo-summary></p>
        <p>村镇地名点和橘线端点相隔约 30 米和 59 米。街巷、道路通行条件及当前岸线有待当地核对。此图用于游戏导览。</p>
        <p>遥感轮廓按公开估高或低屋面绘制。浅灰屋面缺少高度，临水、压路和异常细小的轮廓按薄面示意。卫星资料无法反映近期变化，门窗、屋瓦、树木与田垄为美术表现。</p>
        <p>道路及水库 © OpenStreetMap contributors · ODbL 1.0。2026 年 12 月 1 日快照，12 月 24 日复核。地名参考 GeoNames。</p>
        <p>建筑来自 Che 等的 3D-GloBFP v4 与 Overture Maps Foundation，含 Shi 等的东亚数据（CC BY 4.0 / ODbL 1.0）。地表为 ESA WorldCover 2021，高程为 Copernicus DEM GLO-30。各图层许可与改编说明见下方。</p>
        <nav class="geo-links">
          ${['SOURCES','FOOTPRINTS','COVER','TERRAIN'].map((file,i)=>'<a href="'+asset('data/'+file+'.txt')+'"'+external+'>'+['道路与地名','建筑','地表','高程'][i]+' ↗</a>').join('')}
          <a href="${asset('data/roads.json')}" download="xilizhuang-koutou-roads.json">下载路网</a>
          <a href="${asset('data/footprints.json')}" download="footprints.json">下载估高轮廓</a>
          <a href="${asset('data/footprints-extra.json')}" download="footprints-extra.json">下载补充轮廓</a>
          <a href="${asset('data/clearance.bin')}" download="clearance.bin">下载林地避让区</a>
        </nav>
      </div>
    </dialog>
    <dialog class="geo-post" aria-labelledby="geo-photo-title">
      <header><h2 id="geo-photo-title">乡土明信片</h2>${button('dismiss','close','关闭明信片')}</header>
      <div class="geo-post-paper">
        <div class="geo-post-wait" role="status">正在印制…</div>
        <img alt="西李庄到口头镇乡土明信片" hidden>
      </div>
      <footer>
        <span>长按存图 · 配乐短片约 19 秒</span>
        ${button('film','film','录制约 19 秒的家乡配乐短片','录制短片')}
        ${button('download','download','保存明信片','保存图片')}
      </footer>
    </dialog>
    <dialog class="geo-share" aria-labelledby="geo-link-title"><header><h2 id="geo-link-title">复制地图链接</h2>${button('dismiss','close','关闭复制链接')}</header>
      <input type="text" readonly aria-labelledby="geo-link-title">
    </dialog>`;
}
