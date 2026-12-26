'use strict';
// Rebuild the public entry points and runtime assets without the archive key or plaintext.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { workerSource } = require('./preload-site.cjs');
const { walkFiles } = require('./prepare-protected-site.cjs');
const { checkPublicLibrary } = require('./library-assets.cjs');
const { auth_origin } = require('../cloudflare/deployment.json');
const root = path.resolve(__dirname, '..');
const docs = path.join(root, 'docs');
const read = name => fs.readFileSync(path.join(root, 'protection', name), 'utf8');
const template = read('index.html').replaceAll('__BASE_PATH__', '/lunarvow-united/').replaceAll('__AUTH_ORIGIN__', auth_origin);
const { version, cipher, ciphertext } = require('../docs/protected-site.json');
if (version !== 2 || cipher !== 'AES-256-GCM') throw new Error('Expected the encrypted v2 publication');
const revision = createHash('sha256').update(ciphertext).digest('hex');
const files = new Map([
  ['protected-unlock.js', read('protected-unlock.js')],
  ['protected-session.js', read('protected-session.js')],
]);
// Mirror only the published runtime files. A new asset needs an explicit entry
// here (and, when public, in the worker) before it can become part of the site.
const runtimes = [
  'portfolio-layout.css', 'portfolio-layout.js',
  'portfolio-viewer.css', 'portfolio-viewer.js', 'game-library.css', 'game-library.js',
  'gate-background.js', 'gate-video.js', 'protected-ui.js', 'portfolio-tools.css', 'portfolio-finder.js', 'chapter-tools.js', 'industrial.css', 'transition-loading.css',
  'flight-engine.js', 'flight-lab.js', 'flight-lab.css', 'skill-particles.js', 'skill-view.css', 'skill-view.js',
  'protected-media.js', 'reference-film.js', 'reference-media.css', 'reference-photography.js', 'reference-equipment.js', 'reference-stem.js',
  'anfield-anthem.mp4', 'anfield-anthem.jpg', 'anfield-anthem.webp',
  'liverpool-liver-bird-red.svg', 'liverpool-liver-bird-source.json', 'stem-plate.svg',
  ...Array.from({ length: 8 }, (_, index) => `skills-0${index + 1}.bin`),
  ...[
    'sources.json', 'cosplay-keqing-prop.webp', 'cosplay-raiden-costume.webp', 'cosplay-sword-portrait.webp',
    'studio-lighting.webp', 'studio-lighting-demo-poster.jpg', 'studio-lighting-demo.mp4',
    'drone-components.jpg', 'drone-hover-poster.jpg', 'drone-hover.mp4', 'drone-programming.jpg',
    'tello-classroom.jpg', 'tello-reference.jpg',
    'preview-cosplay-keqing-prop.webp', 'preview-cosplay-raiden-costume.webp',
    'preview-drone-components.webp', 'preview-tello-classroom.webp',
  ].map(name => 'references/' + name),
];
for (const name of runtimes) {
  files.set('assets/' + name, fs.readFileSync(path.join(root, 'protection/assets', name)));
}
for (const asset of checkPublicLibrary(walkFiles(path.join(root, 'protection')))) {
  files.set(asset.path, fs.readFileSync(asset.absolute));
}
files.set('protected-worker.js', workerSource(read('protected-worker.js'),
  Array.from(files, ([path, data]) => ({path, data:Buffer.isBuffer(data) ? data : Buffer.from(data)})), revision));
const deployed = walkFiles(docs);
for (const file of deployed) {
  if ((file.path.startsWith('assets/library/') || file.path === 'assets/library-access.bin') && !files.has(file.path)) {
    throw new Error('Unexpected deployed library file. Review it before syncing.');
  }
}
let entryCount = 0;
for (const file of deployed.filter(file => file.path.endsWith('.html'))) {
  const existing = fs.readFileSync(file.absolute, 'utf8');
  if (!existing.includes('<body data-protected-gate>')) throw new Error('Unexpected HTML file: ' + file.path);
  files.set(file.path, template);
  entryCount++;
}
if (!files.has('index.html') || !files.has('unlock.html')) throw new Error('Missing entry points');
for (const [relative, content] of files) {
  const destination = path.join(docs, relative);
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content);
  if (fs.existsSync(destination) && fs.readFileSync(destination).equals(bytes)) continue;
  if (process.argv.includes('--check')) throw new Error('Out of sync: ' + relative);
  fs.mkdirSync(path.dirname(destination), {recursive:true});
  fs.writeFileSync(destination, bytes);
}
console.log('Verified ' + entryCount + ' entry points and ' + (files.size - entryCount) + ' runtime files. The encrypted archive is unchanged.');
