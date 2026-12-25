import {badge} from '../fair/geo-panel.mjs';

function control(key,icon,text,hide=false){
  return '<button type="button" data-ride="'+key+'" aria-label="'+text+'" title="'+text+'">'+
    badge(icon,21)+(hide?'':'<span>'+text+'</span>')+'</button>';
}

export function dashboard() {
  return `<canvas class="ride-view" aria-label="西李庄村到口头镇，骑车赶集。左右键选货，空格暂停。" tabindex="0"></canvas>
    <header class="ride-head">
      ${control('exit','back','回村')}
      <div class="ride-order" hidden>
        <div class="ride-wish"><strong></strong><span></span></div>
        <div class="ride-slots" aria-label="当前篮子"></div>
        <b class="ride-score"></b>
      </div>
      <div class="ride-controls" hidden>
        ${control('audio','muted','打开声音',true)}
        ${control('pause','pause','停车看景',true)}
      </div>
    </header>
    <div class="ride-loading" role="status"><b>骑车赶集</b><span>正在铺开西李庄的街巷…</span></div>
    <div class="ride-toast" role="status" hidden></div>
    <section class="ride-lap" hidden>
      <div class="ride-choice">
        <p class="ride-cue" aria-live="polite"></p>
        <div class="ride-pair">
          <button type="button" data-ride="left"></button>
          <button type="button" data-ride="right"></button>
        </div>
      </div>
      <div class="ride-cruise" hidden>
        <output></output>
        ${control('skip','arrow','到下一处')}
      </div>
      <div class="ride-track">
        <span class="ride-where"></span>
        <div><i></i>${badge('bike')}</div>
        <span class="ride-meters"></span>
      </div>
    </section>
    <div class="ride-meta" hidden>
      <button type="button" data-ride="info">© OpenStreetMap · 资料</button>
      <span class="ride-level"></span>
    </div>
    <section class="ride-rest" aria-label="停车看景" hidden>
      <div class="ride-look">
        ${control('turn-back','left','向左看',true)}
        ${control('height','eye','俯瞰')}
        ${control('turn-next','right','向右看',true)}
        <button type="button" data-ride="light">随路</button>
        ${control('photo','camera','取景')}
      </div>
      <div class="ride-tools">
        <div><a target="_blank" rel="noreferrer noopener" data-satellite>Google Maps ↗</a>
        ${control('info','info','玩法与资料')}</div>
        <div class="ride-speeds" role="group" aria-label="节奏">
          <button data-pace="scenic" type="button">慢骑</button>
          <button data-pace="auto" type="button">随路骑</button>
          <button data-pace="step" type="button">逐站选</button>
        </div>
        <div>${control('exit','back','结束回村')}${control('go','play','继续赶集')}</div>
      </div>
    </section>
    <dialog class="ride-info" aria-label="玩法与资料">
      <header><h2>骑车赶集</h2>${control('dismiss','close','关闭',true)}</header>
      <p>跟着乡路去口头镇。点两侧的货物，或按左右键，每处挑一件。车会等你选好再出发。</p>
      <p>每篮挑三件。三件一样是「一色」，三件各不相同是「三彩」，都得 100 分。合了乡亲的心意，再加 50 分。散装也能送到。</p>
      <p>停车能转头、俯瞰和取景，选好的照片会印在票面上。光线随路从白天变到夜晚，点「随路」可切换白昼和灯会。选「逐站选」可直接跳到下一处。到镇后可带走自己的赶集票。离开本趟后重新开始，已有的手记照常保留。</p>
      <h3>从西李庄村到口头镇</h3>
      <p>河北省石家庄市行唐县。约 5.32 公里，按公开路网推算。中段约 3.21 公里在路网中标作 S241。道路通行和街巷完整度待当地核实，游戏不能用来导航。人物、门楼、院墙、树木、车速、集市与灯彩为创作。</p>
      <p>建筑来自遥感识别和估高，可能漏识、重叠。游戏把压路轮廓画成地面，浅色屋顶表示缺少高度。小图层、影像和道路的版本或投影可能不同。</p>
      <p>© OpenStreetMap contributors · ODbL 1.0，GeoNames，Che 等 3D-GloBFP v4、Shi 等东亚建筑、Overture Maps、ESA WorldCover 2021、Copernicus DEM GLO-30。部分模型由 Quaternius 与 Kenney 以 CC0 发布。</p>
      <nav>${[['道路与地名','data/SOURCES.txt'],['建筑','data/FOOTPRINTS.txt'],['地表','data/COVER.txt'],['高程','data/TERRAIN.txt'],['模型','fair/models/SOURCES.txt']].map(([label,url])=>'<a href="./'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>').join('')}</nav>
      <a href="./data/route.kml" download="西李庄村到口头镇.kml">保存 Google Earth 路线</a>
      <button class="ride-return" type="button" data-ride="dismiss">知道了</button>
    </dialog>
    <section class="ride-results" hidden>
      <div class="ride-receipt">
        <div><b>口头集到了</b><span></span></div>
        <button type="button" data-ride="enlarge" aria-label="放大赶集票"></button>
        <div class="ride-finish">
          ${control('save','save','保存赶集票')}
          ${control('film','film','做短片')}
          ${control('again','repeat','再来一趟')}
          ${control('market','market','去赶集')}
        </div>
      </div>
    </section>
    <dialog class="ride-large" aria-label="我的赶集票">${control('dismiss','close','关闭大图',true)}<img alt="我的赶集票，可以长按保存"></dialog>`;
}
