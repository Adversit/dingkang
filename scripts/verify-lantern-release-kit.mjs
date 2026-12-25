// Reassemble the two already verified, ad-free projects. Never import a user's IDE folder.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
import { archiveLantern, packageLantern } from './build-lantern.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'outputs', 'v8', 'lantern-release');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const files = new Map([
  ['README.md', await readFile(join(root, 'specs', '010-journey', 'lantern-release-guide.md'))],
  ['check.py', await readFile(join(root, 'scripts', 'verify-lantern-release-kit.py'))],
]);
for (const pkg of await packageLantern(root, { check: true })) {
  assert.equal(pkg.ads, false);
  const bytes = await readFile(pkg.out + '.zip');
  assert.equal(digest(bytes), pkg.sha256);
  files.set(pkg.platform + '.zip', bytes);
}
files.set('SHA256SUMS.txt', Buffer.from([...files].map(([name, data]) => digest(data) + '  ' + name + '\n').join('')));
const bytes = archiveLantern(files);
const path = join(out, 'Lantern-Mobile.zip');
await mkdir(out, { recursive: true });
await writeFile(path, bytes);
const contents = unzipSync(await readFile(path));
assert.deepEqual(Object.keys(contents), [...files.keys()]);
for (const [name, data] of files) assert.ok(data.equals(contents[name]), name);
console.log(path, bytes.byteLength, 'B', digest(bytes));
