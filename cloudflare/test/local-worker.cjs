'use strict';

const {Miniflare, Log, LogLevel, convertV4MiniflareOptions} = require('miniflare');
const {compatibility_date} = require('../deployment.json');

// The unit and browser fixtures all use single-file ESM bundles. Keep shared
// emulator settings here and run the same compatibility date as production.
module.exports = function localWorker({name, script, bindings, durableObjects, persist, outboundService}) {
  return new Miniflare(convertV4MiniflareOptions({
    name, script, modules:true, compatibilityDate:compatibility_date,
    bindings, durableObjects, outboundService,
    // Miniflare 5's adapter ignores the former per-service persistence keys.
    // The restart tests must reopen the same on-disk SQLite namespaces.
    resourcePersistencePath:persist,
    cf:false, log:new Log(LogLevel.NONE)
  }));
};
