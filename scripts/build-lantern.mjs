import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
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
  const entries = Object.fromEntries([...files].map(([name, data]) => [name, Buffer.from(data)]));
  // ZIP stores local calendar fields. Fixed fields let --check reproduce all bytes.
  return zipSync(entries, { mtime: new Date(1980, 0, 1) });
}

async function inspectTarget(path, directory, required) {
  const stat = await lstat(path).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!stat) {
    if (required) throw Error(`缺少平台包文件或目录 ${path}`);
    return;
  }
  if (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1) {
    throw Error(`平台包目标类型错误或包含链接 ${path}`);
  }
  return stat;
}

async function inspectPackage({ out, files, archive }, check) {
  // Inspect each level before descending. Never follow an IDE junction into another project.
  for (const folder of ['', 'audio']) {
    const dir = join(out, folder);
    if (!await inspectTarget(dir, true, check)) continue;
    for (const entry of await readdir(dir)) {
      if (!folder && entry === 'audio') continue;
      const key = folder ? folder + '/' + entry : entry;
      if (!files.has(key)) throw Error(`平台包包含额外文件或目录 ${join(dir, entry)}`);
    }
  }
  const targets = [...files].map(([name, data]) => [join(out, name), data]);
  targets.push([out + '.zip', archive]);
  for (const [path, data] of targets) {
    const stat = await inspectTarget(path, false, check);
    if (!stat || (!check && !path.endsWith('.json'))) continue;
    if (stat.size !== Buffer.byteLength(data) || !(await readFile(path)).equals(Buffer.from(data))) {
      throw Error(check ? `平台包与当前构建不一致 ${path}` : `请先将手改工程移出打包目录，已保留 ${path}`);
    }
  }
}

export async function packageLantern(workspace, options = {}) {
  const { check = false } = options;
  const outputs = join(workspace, 'outputs');
  const target = join(outputs, 'lantern');
  await inspectTarget(outputs, true, check);
  await inspectTarget(target, true, check);
  const packages = [];
  // A conflict in either developer project must leave both distributions untouched.
  for (const platform of platforms) {
    const unit = options[platform + '-ad-unit']?.trim();
    const files = await buildLantern(platform, unit);
    const pkg = { platform, out: join(target, platform), files, archive: archiveLantern(files), ads: !!unit };
    await inspectPackage(pkg, check);
    packages.push(pkg);
  }
  if (!check) {
    for (const pkg of packages) {
      await mkdir(join(pkg.out, 'audio'), { recursive: true });
      for (const [name, data] of pkg.files) await writeFile(join(pkg.out, name), data);
      await writeFile(pkg.out + '.zip', pkg.archive);
      await inspectPackage(pkg, true);
    }
  }
  return packages.map(({ platform, out, files, archive, ads }) => ({
    platform, out, ads, count: files.size,
    bytes: [...files.values()].reduce((sum, data) => sum + Buffer.byteLength(data), 0),
    zipBytes: archive.byteLength,
    sha256: createHash('sha256').update(archive).digest('hex'),
  }));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const { values } = parseArgs({
    options: { check: { type: 'boolean' }, 'douyin-ad-unit': { type: 'string' }, 'kuaishou-ad-unit': { type: 'string' } },
  });
  for (const pkg of await packageLantern(root, values)) {
    console.log(`${pkg.platform} · ${values.check ? '只读预检通过' : '构建及读回通过'} · ${pkg.count} 个文件 · ${pkg.bytes} B · ZIP ${pkg.zipBytes} B · ${pkg.ads ? '已配置广告位' : '广告关闭'} · ${pkg.out} · SHA-256 ${pkg.sha256}`);
  }
}
