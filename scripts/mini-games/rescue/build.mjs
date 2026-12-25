import { build } from 'vite';
import { readFile, writeFile, mkdir, readdir, lstat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, relative, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { archiveLantern } from '../../build-lantern.mjs';
import { samples } from './sounds.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const root = join(dir,'../../..');
const target = join(root,'outputs/v8/rescue-mobile');
const check = process.argv.includes('--check');
const atlas = await readFile(join(root,'public/apps/starfall-creature-isles/assets/creature-atlas.webp'));
const hash = data => createHash('sha256').update(data).digest('hex');

export async function bundle(kind) {
  if (!['offline','douyin','kuaishou'].includes(kind)) throw Error('未知的星屿宿主');
  const offline=kind==='offline';
  const local=JSON.stringify(join(dir,'drawing.ts').replaceAll('\\','/'));
  const output = await build({
    root, configFile:false, publicDir:false, envFile:false, logLevel:'error',
    plugins:[{
      name:'rescue-canvas-bindings', enforce:'pre',
      transform(code,id) {
        if (id.endsWith('/short-games/rescue-island.ts')) return 'import { Trace as Path2D } from '+local+';\n'+code;
        if (!id.endsWith('/short-games/starfall-creature-isles.ts')) return;
        // Keep compatibility with SDK runtimes predating Array.at and flatMap.
        return 'import { Portrait as Image } from '+local+';\n' +
          'function expand(board, each) { return [].concat(...board.map(each)) }\n'+code
          .replace("'/apps/starfall-creature-isles/assets/creature-atlas.webp'","'creature-atlas.webp'")
          .replace('home.turns.at(-1)','home.turns[home.turns.length-1]')
          .replace('board.flatMap(', 'expand(board,');
      },
    }],
    define:{__DOUYIN__:kind==='douyin'?'true':'false',__ATLAS__:offline?JSON.stringify('data:image/webp;base64,'+atlas.toString('base64')):'""'},
    build:{target:'es2018', write:false, lib:{entry:join(dir,offline?'offline.ts':'sdk.ts'),name:'Starfall', formats:['iife']}},
  });
  const chunks = [output].flat().flatMap(r=>r.output);
  if (chunks.length!==1 || chunks[0].type!=='chunk') throw Error('预期一个独立脚本');
  const js=chunks[0].code;
  if (js.includes("/apps/") || /\.(at|flatMap)\(/.test(js)) throw Error('低版本数组方法未处理');
  if (!offline && /\b(?:document|window|fetch|localStorage|XMLHttpRequest|createRewardedVideoAd)\b|https?:\/\//.test(js)) throw Error('平台包包含禁用依赖');
  return js;
}
async function put(name,data) {
  const path=join(target,name);
  if (check) {
    if (!Buffer.from(data).equals(await readFile(path))) throw Error('构建内容变更 '+name);
  } else {
    await mkdir(dirname(path),{recursive:true}); await writeFile(path,data);
  }
}
async function inspect(path,allowed) {
  const children = await readdir(path,{withFileTypes:true}).catch(error=>{
    if (error.code==='ENOENT' && !check) return [];
    throw error;
  });
  for (const child of children) {
    const file=join(path,child.name);
    const key=relative(target,file).replaceAll('\\','/');
    if (child.isSymbolicLink()) throw Error('目录中有链接 '+key);
    if (child.isDirectory() && child.name==='audio') await inspect(file,allowed);
    else if (!child.isFile() || !allowed.has(key) || (await lstat(file)).nlink>1) throw Error('请先移出其他工程文件 '+key);
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const tracks = samples();
  const summary = {atlas:hash(atlas), files:{}};
  const deliver = new Map();
  for (const kind of ['douyin','kuaishou']) {
    const files = new Map([
      ['game.js',await bundle(kind)],['game.json',JSON.stringify({deviceOrientation:'portrait'})],
      ['creature-atlas.webp',atlas], ...tracks,
    ]);
    if (kind==='douyin') files.set('project.config.json', JSON.stringify({description:'星屿大营救',setting:{es6:true}}));
    const bytes = [...files.values()].reduce((n,f)=>n+Buffer.byteLength(f),0);
    if (bytes>=6000000) throw Error('工程超过 6 MB');
    const keys=new Set([...files.keys()].map(key=>kind+'/'+key));
    await inspect(join(target,kind),keys);
    for (const [key, data] of files) await put(kind+'/'+key,data);
    deliver.set(kind+'.zip',archiveLantern(files));
    summary[kind]={files:files.size,bytes};
  }
  const html = await readFile(join(dir,'index.html'),'utf8');
  const js = await bundle('offline');
  deliver.set('index.html',html.replace('/*BUNDLE*/',()=>js.replace(/<\/script/gi,'<\\/script')));
  deliver.set('README.md',await readFile(join(dir,'guide.md')));
  deliver.set('Starfall-Mobile.zip',archiveLantern(deliver));
  for (const [name,data] of deliver) {
    await put(name,data);
    summary.files[name]={size:Buffer.byteLength(data),sha256:hash(data)};
  }
  await put('build.json',JSON.stringify(summary,null,2)+'\n');
  console.log(JSON.stringify(summary,null,2));
}
