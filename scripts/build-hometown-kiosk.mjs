import {createHash} from 'node:crypto';
import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {dirname,extname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'vite';
import {browserEncoder,windMovie} from './hometown-movie.mjs';
import {buildAtlas} from './build-hometown-atlas.mjs';
import {zipSync,unzipSync} from 'three/addons/libs/fflate.module.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const site=join(root,'public'), home=join(site,'apps/xilizhuang-koutou');
const vendor=join(site,'apps/yourwar-battle-forge/assets/vendor');
const target=join(site,'downloads/xingtang.zip');
const atlas='data/atlas.kmz';
const hash=b=>createHash('sha256').update(b).digest('hex');
// ZIPs made from an autocrlf checkout must match the LF sources shipped on Linux.
const text=async path=>(await readFile(path,'utf8')).replaceAll('\r\n','\n');
const readText=name=>text(join(home,name));
const mime={'.mjs':'text/javascript','.json':'application/json','.bin':'application/octet-stream',
  '.html':'text/html;charset=utf-8','.txt':'text/plain;charset=utf-8','.png':'image/png','.glb':'model/gltf-binary',
  '.kml':'application/vnd.google-earth.kml+xml','.kmz':'application/vnd.google-earth.kmz'};
const sources=['SOURCES','FOOTPRINTS','TERRAIN','COVER'].map(name=>'data/'+name+'.txt');
const maps=['data/route.kml','data/roads.json','data/footprints.json','data/footprints-extra.json'];
const policy="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src blob: data:; worker-src blob:; connect-src blob: data:; media-src blob:; frame-src blob:; base-uri 'none'; form-action 'none'";

async function script(entry) {
  const result=await build({
    configFile:false,envFile:false,publicDir:false,logLevel:'error',root,
    resolve:{alias:[windMovie,
      {find:/^three$/,replacement:join(vendor,'three.module.js')},
      {find:'/apps/yourwar-battle-forge/assets/vendor',replacement:vendor},
    ]},
    build:{write:false,target:'es2022',minify:'oxc',lib:{
      entry:join(home,entry),name:'Xingtang',formats:['iife']
    }},
  });
  const outputs=[result].flat().flatMap(r=>r.output);
  if(outputs.length!==1||outputs[0].type!=='chunk')throw Error('展台需要单个内联脚本 '+outputs.map(f=>f.fileName));
  const js=outputs[0].code;
  if(js.includes('import.meta.url')||js.includes('import('))throw Error('存在未打包模块 '+entry);
  return js.replace(/<\/script/gi,'<\\/script');
}

async function page(name,entry,files,body) {
  let html=await readText(name);
  const styles=Array.from(html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)"/g),m=>m[1]);
  if(name==='index.html')styles.push('kiosk.css');
  const css=(await Promise.all(styles.map(readText))).join('\n');
  const program=await script(entry);
  if(!html.includes('src="./'+entry+'"'))throw Error('入口已变 '+entry);
  html=html.replace(/ *<link [^>]+>\s*/g,'')
    .replace(/ *<script\b[^>]*>[\s\S]*?<\/script>\s*/gi,'')
    .replace('<head>','<head>\n    <meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    .replace('</head>',()=>'<style>'+css+'</style>\n</head>');
  const table={};
  for(const key of files) {
    const type=mime[extname(key)],data=body.get(key);
    if(!type||!data)throw Error('未收录的资源 '+key);
    table[key]=[type,data.toString('base64')];
  }
  if(name==='index.html') {
    for(const id of ['village','road','market','album','journey']){
      const src='/assets/xilizhuang-koutou/'+id+'.webp';
      const image=await readFile(join(site,src));
      if(!html.includes(src))throw Error('插画引用失效 '+id);
      html=html.replaceAll(src,'data:image/webp;base64,'+image.toString('base64'));
    }
    html=html.replace(/ *<a [^>]*data-action="diorama"[^>]*>[^<]+<\/a>\s*/, '');
  }else {
    html=html.replace('/?app=xilizhuang-koutou&amp;map=route','./index.html?map=route');
  }
  if(/<script|<link|src="(?!data:)|url\(\s*['"]?https?:/i.test(html))throw Error('静态页面引用未内嵌 '+name);
  return Buffer.from(html.replace('</body>',()=>'<script id="hometown-files" type="application/json">'+
    JSON.stringify(table)+'</script>\n<script>'+program+'</script>\n</body>'));
}

export async function kioskFiles() {
  const modelInfo=await readText('fair/models/SOURCES.txt');
  const models=new Map([...modelInfo.matchAll(/\/([\w-]+\.glb)  SHA256 (\w{64})/g)]
    .map(([,id,sha])=>['fair/models/'+id,sha]));
  if(models.size!==20)throw Error('请先复核模型署名和清单');
  const common=[...sources,...maps,'fair/models/SOURCES.txt'];
  const village=[...common,'data/terrain.bin','data/cover.png','data/clearance.bin','fair/encounter-png.mjs','adventure/lantern.html',...models.keys()];
  const compare=['compare/village.bin','compare/town.bin'];
  const body=new Map();
  for(const file of [...village,...compare]){
    const bytes=/\.(?:mjs|txt|html|json|kml)$/.test(file)
      ? Buffer.from(await readText(file)) : await readFile(join(home,file));
    if(models.has(file)&&hash(bytes)!==models.get(file))throw Error('模型校验失败 '+file);
    body.set(file,bytes);
  }
  const json=name=>JSON.parse(body.get('data/'+name+'.json').toString('utf8'));
  body.set(atlas,buildAtlas(json('roads'),json('footprints'),json('footprints-extra')));
  const book=new Map();
  book.set('index.html',await page('index.html','game.mjs',[...village,atlas],body));
  book.set('compare.html',await page('compare.html','compare/view.mjs',compare,body));
  for(const name of [...common,atlas])book.set(name,body.get(name));
  book.set('START.txt',Buffer.from(await text(join(root,'scripts/hometown-kiosk/START.txt'))));
  book.set('credits/Three.txt',Buffer.from(await text(join(vendor,'THREE-LICENSE.txt'))));
  const art=await text(join(site,'assets/xilizhuang-koutou/CREDITS.md'));
  book.set('credits/illustrations.md',Buffer.from(art.replace(
    '分镜提示词和原图见[美术方案](../../../specs/006-xilizhuang-koutou/art-direction.md)。',
    '分镜提示词和原图由项目保存。')));
  const license=(await readText('fair/geo-qr.mjs')).match(/\/\*([\s\S]*?)\*\//);
  if(!license?.[1].includes('Nayuki'))throw Error('缺少二维码署名');
  book.set('credits/QR.txt',Buffer.from(license[1].trim()+'\n'));
  const checks=Array.from(book,([file,data])=>hash(data)+'  '+file).join('\n')+'\n';
  book.set('SHA256SUMS.txt',Buffer.from(checks));
  return book;
}

export async function buildKiosk({check=false}={}) {
  const files=await kioskFiles();
  const result=Buffer.from(zipSync(Object.fromEntries(files),{mtime:new Date(1980,0,1),level:6}));
  const unpacked=unzipSync(result);
  for(const [name,data] of files)if(!data.equals(unpacked[name]))throw Error('展台原件校验失败 '+name);
  for(const [file,bytes] of [[join(home,atlas),files.get(atlas)],[join(home,'corridor/wind-video.mjs'),await browserEncoder()],[target,result]]) {
    if(check) {
      if(!bytes.equals(await readFile(file)))throw Error('发布包已变化，请重新构建 '+file);
    }else {
      await mkdir(dirname(file),{recursive:true});
      const tmp=file+'.'+process.pid+'.tmp';
      await writeFile(tmp,bytes,{flag:'wx'});
      await rename(tmp,file);
    }
  }
  console.log('Xingtang · '+files.size+' files · '+result.length+' bytes · SHA-256 '+hash(result));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  await buildKiosk({check:process.argv.includes('--check')});
}
