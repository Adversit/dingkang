import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'vite';

const root=new URL('../components/motion-studio/sample/',import.meta.url);
const read=async name=>(await readFile(new URL(name,root),'utf8')).replaceAll('\r\n','\n');

// Build a single sandbox-compatible page, with no network imports or editor state.
export async function sampleDocument() {
  const [result,html,css,license]=await Promise.all([
    build({
      root:fileURLToPath(root),configFile:false,envFile:false,publicDir:false,logLevel:'error',
      build:{write:false,lib:{entry:fileURLToPath(new URL('main.ts',root)),formats:['iife'],name:'Shanli'},
        target:'es2022',minify:'oxc',sourcemap:false},
    }),
    read('gallery.html'),read('gallery.css'),read('../../../node_modules/three/LICENSE'),
  ]);
  const files=result.flatMap(part=>part.output);
  const [chunk]=files;
  if(files.length!==1||chunk.type!=='chunk'||chunk.imports.length||chunk.dynamicImports.length)throw Error('The sample must use one standalone script');
  const script=('/* '+license+'*/\n'+chunk.code).replaceAll('\r\n','\n');
  if(/<\/script/i.test(script))throw Error('Unexpected script end in sample code');
  const hash=createHash('sha256').update(script).digest('base64');
  return html.replace('__HASH__',hash).replace('/*__STYLE__*/',()=>css).replace('/*__VIEWER__*/',()=>script);
}

export async function buildSample(){
  const dir=new URL('../public/samples/',import.meta.url);
  const source=await sampleDocument();
  await mkdir(dir,{recursive:true});
  await writeFile(new URL('shanli.html',dir),source,'utf8');
  console.log('Shanli interactive sample ·',Buffer.byteLength(source),'bytes');
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await buildSample();
