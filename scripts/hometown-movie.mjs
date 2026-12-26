import {build} from 'vite';
import {fileURLToPath} from 'node:url';

// Live chunks and the offline exhibit resolve the typed source even on a clean checkout.
// Plain /apps/ requests need the same module as browser JavaScript.
export const windMovie={find:'./wind-video.mjs',
  replacement:fileURLToPath(new URL('../components/motion-studio/mp4.ts',import.meta.url))};

export async function browserEncoder(){
  const result=await build({
    configFile:false,envFile:false,publicDir:false,logLevel:'error',
    build:{write:false,target:'es2022',minify:'oxc',lib:{entry:windMovie.replacement,formats:['es']}},
  });
  const scripts=[result].flat().flatMap(x=>x.output);
  if(scripts.length!==1||scripts[0].type!=='chunk'||!scripts[0].exports.includes('encodeMp4')) {
    throw Error('纸鸢短片需要完整的工坊编码器');
  }
  return Buffer.from(scripts[0].code);
}
