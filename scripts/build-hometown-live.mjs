import {mkdir,readFile,readdir,unlink,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'vite';
import {windMovie} from './hometown-movie.mjs';

const site=fileURLToPath(new URL('../public/',import.meta.url));
const home=join(site,'apps/xilizhuang-koutou');
const vendor=join(site,'apps/yourwar-battle-forge/assets/vendor');
const read=async name=>(await readFile(join(home,name),'utf8')).replaceAll('\r\n','\n');
const layers=['roads.json','terrain.bin','cover.png','clearance.bin','footprints.json','footprints-extra.json'];
const immediate=['game.mjs','scene.mjs','corridor/main.mjs','corridor/scene.mjs'];
const chunkName=/^[\w.-]+-[\w-]{8,}\.js$/;

export async function journeyFiles(){
  const output=await build({
    configFile:false,envFile:false,publicDir:false,logLevel:'error',root:site,
    resolve:{alias:[windMovie,
      {find:/^three$/,replacement:join(vendor,'three.module.js')},
      {find:'/apps/yourwar-battle-forge/assets/vendor',replacement:vendor},
    ]},
    build:{write:false,target:'es2022',minify:'oxc',
      lib:{entry:join(home,'game.mjs'),formats:['es']},
      rolldownOptions:{output:{entryFileNames:'[name]-[hash].js',chunkFileNames:'[name]-[hash].js',
        codeSplitting:{groups:[
          {name:'village',test:/\/xilizhuang-koutou\/(scene|corridor\/main|game)\.mjs$/,priority:2},
          {name:'terrain',test:/\/xilizhuang-koutou\/corridor\/scene\.mjs$/,priority:1},
        ]}}},
    },
  });
  const scripts=new Map();
  for(const item of [output].flat().flatMap(r=>r.output)){
    if(item.type!=='chunk'||!chunkName.test(item.fileName))throw Error('未识别的行唐脚本 '+item.fileName);
    scripts.set(item.fileName,item);
  }
  // Use the generated static graph. No walking into the other games' dynamic imports.
  const warm=new Set();
  function add(file){
    if(warm.has(file))return;
    warm.add(file);
    for(const child of scripts.get(file).imports)add(child);
  }
  for(const source of immediate){
    const found=[...scripts.values()].find(item=>item.moduleIds.some(id=>resolve(id)===join(home,source)));
    if(!found)throw Error('缺少首屏模块 '+source);
    add(found.fileName);
  }
  const index=await read('index.html');
  const styles=[...index.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)"/g)].map(m=>m[1]);
  const css=(await Promise.all(styles.map(read))).join('\n');
  const entry=[...scripts.values()].find(m=>m.isEntry).fileName;
  add(entry);
  // Start the existing no-store identity handshake before map downloads compete with it.
  const external='<script src="/hub-storage.js" data-module="xilizhuang-koutou"></script>';
  const bridge=(await readFile(join(site,'hub-storage.js'),'utf8')).replaceAll('\r\n','\n');
  if(index.split(external).length!==2||/<\/script/i.test(bridge))throw Error('存储脚本或标签有变，需复查启动顺序');
  const links=[
    '<script data-module="xilizhuang-koutou">'+bridge+'</script>',
    ...[...warm].map(name=>'<link rel="modulepreload" href="./live/'+name+'">'),
    ...layers.map(name=>'<link rel="preload" href="./data/'+name+'" as="fetch" crossorigin>'),
  ];
  const html=index.replace(external,'').replace(/<link rel="stylesheet"[\s\S]*?<\/head>/,
    ()=>links.join('\n  ')+'\n  <style>'+css+'</style>\n</head>')
    .replace('src="./game.mjs"','src="./live/'+entry+'"');
  if(!css||!html.includes('src="./live/'+entry+'"')||!html.includes('data-module="xilizhuang-koutou"')||
    html.includes('primeRide(')||html.includes('src="./game.mjs"'))throw Error('行唐网页入口有变，请检查打包规则');
  return {scripts,warm,html};
}

export async function buildJourney(){
  const {scripts,warm,html}=await journeyFiles();
  const dir=join(home,'live');
  await mkdir(dir,{recursive:true});
  for(const [name,{code}] of scripts)await writeFile(join(dir,name),code);
  await writeFile(join(home,'live.html'),html);
  for(const name of await readdir(dir)){
    if(chunkName.test(name)&&!scripts.has(name))await unlink(join(dir,name));
  }
  console.log('行唐全程地图预载',warm.size,'个模块，共',scripts.size,'个分包');
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await buildJourney();
