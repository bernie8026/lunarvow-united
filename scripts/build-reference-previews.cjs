'use strict';
// Optional asset build. Only the four public, offscreen plates need a smaller
// source for the image picker. Keep the first image and every full view intact.
const {execFileSync} = require('node:child_process');
const {writeFileSync} = require('node:fs');
const {join} = require('node:path');
const root = join(__dirname, '..', 'protection', 'assets', 'references');
const sources = require('../protection/assets/references/sources.json');
for (const id of ['photo-costume', 'photo-prop', 'classroom', 'components']) {
  const {file} = sources[id];
  if (!/^[a-z-]+\.(?:jpg|webp)$/.test(file)) throw new Error('Unexpected public reference');
  const name = 'preview-' + file.split('.')[0] + '.webp';
  const bytes = execFileSync('ffmpeg', [
    '-v', 'error', '-nostdin', '-i', join(root, file), '-frames:v', '1',
    '-vf', 'scale=352:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '76',
    '-compression_level', '6', '-f', 'webp', 'pipe:1'
  ]);
  if (bytes.toString('ascii', 8, 12) !== 'WEBP') throw new Error('Expected WebP');
  writeFileSync(join(root, name), bytes);
  console.log(name, bytes.length);
}
