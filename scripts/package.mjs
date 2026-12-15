// Package the source (git archive of HEAD) and the standalone demo into release/.
import { execFileSync } from 'node:child_process';
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const out = path.join(root, 'release');
mkdirSync(out, { recursive: true });
const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: root }).toString().trim();
if (dirty) throw new Error(`working tree not clean; commit before packaging:\n${dirty}`);
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }).toString().trim();
const base = `climate-in-motion-${pkg.version}-${commit}`;
const srcZip = path.join(out, `${base}-source.zip`);
execFileSync('git', ['archive', '--format=zip', `--prefix=${base}/`, '-o', srcZip, 'HEAD'], { cwd: root });
const demo = path.join(out, `${base}-demo.html`);
copyFileSync(path.join(root, 'dist/index.html'), demo);
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const manifest = { commit, version: pkg.version, created: new Date().toISOString(),
  files: [srcZip, demo].map((p) => ({ path: p, bytes: statSync(p).size, sha256: sha(p) })) };
writeFileSync(path.join(out, `${base}-MANIFEST.json`), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify(manifest, null, 1));
