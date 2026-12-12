import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'vite';
import { zipSync } from 'three/addons/libs/fflate.module.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const platforms = ['douyin', 'kuaishou'];
const config = data => JSON.stringify(data, null, 2) + '\n';

/** Build an explicit file set in memory. Never copy the Web site's public directory. */
export async function buildLantern(platform, adUnit = '') {
  if (!platforms.includes(platform)) throw Error('未知游戏平台');
  const result = await build({
    root,
    configFile: false,
    publicDir: false,
    envFile: false,
    logLevel: 'error',
    define: { __AD_UNIT__: JSON.stringify(adUnit.trim()) },
    build: {
      target: 'es2018',
      write: false,
      lib: {
        entry: join(root, 'scripts', 'lantern', platform + '.ts'),
        formats: ['iife'],
        name: 'Lantern',
      },
    },
  });
  const chunks = [result].flat().flatMap(r => r.output);
  if (chunks.length !== 1 || chunks[0].type !== 'chunk') throw Error('平台包应包含一个游戏脚本');
  const files = new Map([
    ['game.js', chunks[0].code],
    ['game.json', config({ deviceOrientation: 'portrait' })],
  ]);
  if (platform === 'douyin') {
    files.set('project.config.json', config({ description: '潮汐灯港', setting: { es6: true } }));
  }
  for (const sound of ['harbor', 'turn', 'light', 'win']) {
    const name = sound + '.mp3';
    files.set('audio/' + name, await readFile(join(root, 'public', 'assets', 'lantern', name)));
  }
  return files;
}

export function archiveLantern(files) {
  return zipSync(Object.fromEntries([...files].map(([name, data]) => [name, Buffer.from(data)])));
}

async function writePackage(platform, adUnit) {
  const files = await buildLantern(platform, adUnit);
  const out = join(root, 'outputs', 'lantern', platform);
  await mkdir(join(out, 'audio'), { recursive: true });
  // Keep hand-edited IDE settings and any unrelated files out of regenerated distributions.
  for (const entry of await readdir(out, { recursive: true })) {
    const key = entry.replaceAll('\\', '/');
    if (key === 'audio') continue;
    if (!files.has(key) || (key.endsWith('.json') && await readFile(join(out, key), 'utf8') !== files.get(key))) {
      throw Error(`请先将已有开发工具工程移出打包目录，已保留 ${join(out, key)}`);
    }
  }
  let bytes = 0;
  for (const [name, data] of files) {
    await writeFile(join(out, name), data);
    bytes += Buffer.byteLength(data);
  }
  const archive = archiveLantern(files);
  await writeFile(out + '.zip', archive);
  console.log(`${platform} · ${bytes} B · ZIP ${archive.byteLength} B · ${adUnit ? '已配置广告位' : '广告关闭'} · ${out}`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const { values } = parseArgs({
    options: { 'douyin-ad-unit': { type: 'string' }, 'kuaishou-ad-unit': { type: 'string' } },
  });
  for (const platform of platforms) await writePackage(platform, values[platform + '-ad-unit']?.trim());
}
