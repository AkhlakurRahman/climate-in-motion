// Build one self-contained, offline dist/index.html (Three.js + data + CSS inlined).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = (p) => path.join(root, p);

const result = await build({
  entryPoints: [r('src/main.js')],
  bundle: true, format: 'iife', minify: true, write: false, target: ['es2020'],
  legalComments: 'eof', loader: { '.json': 'json' }, logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
});
let js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const css = readFileSync(r('src/styles.css'), 'utf8').replace(/<\/style/gi, '');
const tpl = readFileSync(r('src/index.html'), 'utf8');
if (!tpl.includes('/*__CSS__*/') || !tpl.includes('/*__JS__*/')) throw new Error('template placeholders missing');
const html = tpl.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
mkdirSync(r('dist'), { recursive: true });
writeFileSync(r('dist/index.html'), html);
const bytes = statSync(r('dist/index.html')).size;
const sha = createHash('sha256').update(html).digest('hex');
writeFileSync(r('dist/BUILD_INFO.json'), JSON.stringify({ bytes, sha256: sha, built: new Date().toISOString(), three: JSON.parse(readFileSync(r('node_modules/three/package.json'))).version }, null, 1));
console.log(`dist/index.html ${(bytes / 1024).toFixed(0)} KiB sha256 ${sha.slice(0, 16)}`);
