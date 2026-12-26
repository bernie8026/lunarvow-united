'use strict';
// Bind the post-verification asset list to the exact worker served by Pages.
// No plaintext private filenames or private content are part of this index.
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const placeholder = 'const sessionResources = [];';
function isSessionFile(path) {
  if (path === 'protected-session.js') return true;
  if (!path.startsWith('assets/')) return false;
  // The verification screen owns its own player. It is gone by the time
  // the portfolio is unlocked. Credits are metadata, not page resources.
  return !/^assets\/(?:gate-(?:background|video)\.js|anfield-anthem\.(?:mp4|webp|jpg)|liverpool-liver-bird-(?:source\.json|red\.svg)|references\/sources\.json)$/.test(path);
}
function workerSource(source, runtime, revision) {
  const text = source.toString();
  if (!/^[a-f0-9]{64}$/.test(revision)) throw new Error('Invalid publication revision');
  if (text.split(placeholder).length !== 2) throw new Error('A single worker resource index is required');
  const entries = [];
  for (const file of runtime) {
    const name = file.path;
    if (name === 'assets/library-access.bin') throw new Error('Private material cannot be indexed');
    if (!isSessionFile(name)) continue;
    if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:css|js|jpg|webp|svg|mp4|bin)$/.test(name)) {
      throw new Error('Unsupported session resource: ' + name);
    }
    const data = file.data ?? fs.readFileSync(file.absolute);
    if (!data.length || data.length > 16 * 1024 * 1024) throw new Error('Unsupported resource size: ' + name);
    entries.push([name, data.length, createHash('sha256').update(data).digest('hex')]);
  }
  entries.sort(([a],[b]) => a < b ? -1 : a === b ? 0 : 1);
  if (new Set(entries.map(row=>row[0])).size !== entries.length) throw new Error('Duplicate session resource');
  const index = 'const sessionResources = [\n' + entries.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n];';
  return text.replace(placeholder, () => index) + '\n// Publication: ' + revision + '\n';
}
module.exports = {isSessionFile,workerSource};
