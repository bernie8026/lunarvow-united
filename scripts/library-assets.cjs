'use strict';
const fs = require('node:fs');

// Both the full build and the keyless interface sync share this allowlist.
// The marker is a packaging check. Web Crypto authenticates each file on use.
function checkPublicLibrary(runtime) {
  const assets = [];
  for (const file of runtime) {
    if (file.path === 'assets/library-access.bin') {
      throw new Error('The library key belongs inside the private archive');
    }
    if (!file.path.startsWith('assets/library/')) continue;
    const name = file.path.slice('assets/library/'.length);
    const limit = name === 'catalog.bin' ? 512 * 1024 : 2 * 1024 * 1024;
    if (!/^(catalog|[a-f0-9]{24})\.bin$/.test(name) || file.size <= 32 || file.size > limit ||
        fs.readFileSync(file.absolute).subarray(0, 4).toString() !== 'LVG1') {
      throw new Error('Unexpected file in the encrypted library directory');
    }
    assets.push(file);
  }
  if (assets.length && !assets.some(file => file.path === 'assets/library/catalog.bin')) {
    throw new Error('Missing encrypted library catalogue');
  }
  return assets;
}

module.exports = {checkPublicLibrary};
