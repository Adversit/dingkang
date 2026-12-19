// Rebuild the four fixed navigation thumbnails. No on-demand image service or build hook.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const sharp=createRequire(require.resolve('next/package.json'))('sharp');
const asset=path=>fileURLToPath(new URL('../public/assets/'+path,import.meta.url));

for(const [name,source] of Object.entries({
  astra:'astra/cover.webp',
  hometown:'portfolio/hometown-day.webp',
  research:'portfolio/research.png',
  agent:'portfolio/agent.png',
})){
  const info=await sharp(asset(source)).resize({width:320,withoutEnlargement:true}).webp({quality:86})
    .toFile(asset('portfolio/'+name+'-thumb.webp'));
  console.log(name,info.width,info.height,info.size);
}
