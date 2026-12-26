"use strict";

// The decrypted site lives only in this worker's memory. A stopped worker starts
// locked again; neither a key nor a decrypted response enters persistent storage.
const base = new URL(self.registration.scope);
const sessionAsset = new URL("protected-session.js?v=human-1", base);
const packedModel = /^assets\/skills-0[1-8]\.bin$/;
const bootstrap = new Set([
  "protected-worker.js", "protected-unlock.js", "protected-session.js", "assets/protected-ui.js", "assets/industrial.css", "assets/transition-loading.css",
  "assets/portfolio-finder.js", "assets/portfolio-tools.css", "assets/chapter-tools.js",
  "assets/portfolio-layout.js", "assets/portfolio-layout.css",
  "assets/portfolio-viewer.js", "assets/portfolio-viewer.css",
  "assets/references/preview-cosplay-raiden-costume.webp", "assets/references/preview-cosplay-keqing-prop.webp",
  "assets/references/preview-tello-classroom.webp", "assets/references/preview-drone-components.webp",
  "assets/skill-view.js", "assets/skill-view.css", "assets/game-library.js", "assets/game-library.css",
  "assets/flight-lab.css", "assets/flight-engine.js", "assets/flight-lab.js", "assets/stem-plate.svg", "assets/gate-video.js", "assets/gate-background.js", "assets/anfield-anthem.mp4", "assets/anfield-anthem.jpg", "assets/anfield-anthem.webp",
  "assets/liverpool-liver-bird-red.svg", "protected-site.json", ".nojekyll", "robots.txt",
  "assets/protected-media.js", "assets/reference-film.js", "assets/reference-media.css", "assets/reference-photography.js", "assets/reference-equipment.js", "assets/reference-stem.js", "assets/references/sources.json", "assets/references/studio-lighting-demo.mp4", "assets/references/drone-hover-poster.jpg", "assets/references/tello-reference.jpg", "assets/references/studio-lighting-demo-poster.jpg", "assets/references/drone-hover.mp4", "assets/references/cosplay-sword-portrait.webp", "assets/references/cosplay-keqing-prop.webp", "assets/references/studio-lighting.webp", "assets/references/drone-programming.jpg", "assets/references/tello-classroom.jpg", "assets/references/cosplay-raiden-costume.webp", "assets/references/drone-components.jpg"
]);
const shells = new Set([
  "index.html", "about.html", "experience.html", "education.html",
  "skills.html", "projects.html", "photography.html", "equipment.html", "stem.html", "contact.html", "sitemap.html", "404.html", "unlock.html"
]);
let files = null;
// The publication builder supplies only post-check, same-origin runtime files.
// The private archive already contains every page and its original resources.
const sessionResources = [];
const prepared = new WeakMap();
const mediaTypes = {
  css:"text/css; charset=utf-8", js:"text/javascript; charset=utf-8", svg:"image/svg+xml",
  mp4:"video/mp4", jpg:"image/jpeg", webp:"image/webp", bin:"application/octet-stream"
};
let preparing = null, sessionGeneration = 0;
let blockReceiver = null;
const allBytes = sessionResources.reduce((sum, item) => sum + item[1], 0);
function invalidatePreparation() {
  sessionGeneration++;
  const active = preparing;
  preparing = null;
  active?.abort();
}
function firstPartyAsset(path) {
  return bootstrap.has(path) || packedModel.test(path) || path === "assets/skill-particles.js" || libraryAsset.test(path);
}
async function unsealResource(key, path, bytes) {
  const catalog = path === "assets/library/catalog.bin";
  if (!key || bytes.length <= 32 || bytes.length > (catalog ? 512 * 1024 : 2 * 1024 * 1024) ||
      new TextDecoder().decode(bytes.subarray(0,4)) !== "LVG1") throw new Error("Invalid gallery item");
  const data = await crypto.subtle.decrypt({
    name:"AES-GCM", iv:bytes.subarray(4,16), additionalData:new TextEncoder().encode(path), tagLength:128
  },key,bytes.subarray(16));
  const magic = String.fromCharCode(...new Uint8Array(data).subarray(0,12));
  let type;
  if (catalog) type = "application/json; charset=utf-8";
  else if (magic.slice(4,8) === "ftyp") type = "video/mp4";
  else if (magic.slice(0,4) === "RIFF" && magic.slice(8) === "WEBP") type = "image/webp";
  else throw new Error("Invalid gallery format");
  return {type,data};
}
function preparedResponse(request, item, head) {
  if (item.type === "video/mp4") return mediaResponse(request, item, head);
  // Old tabs and tools can still read the original gzip. Only an opted-in
  // renderer receives the already expanded, bounds-checked particle packet.
  if (item.packet && request.headers.get("X-Particle-Packet") === "LVP2") {
    return response(item.packet,200,item.type,head,{
      "X-Particle-Packet":"LVP2", "Content-Length":String(item.packet.byteLength),
      "Vary":"X-Particle-Packet", "Cross-Origin-Resource-Policy":"same-origin"
    });
  }
  return response(item.data,200,item.type,head,{
    "Content-Length":String(item.data.byteLength),"Cross-Origin-Resource-Policy":"same-origin"
  });
}

async function expandModel(bytes) {
  const length = 8 + 8 * 102400;
  const packet = new Uint8Array(length);
  const reader = new Response(bytes).body.pipeThrough(new DecompressionStream("gzip")).getReader();
  let at = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if (value.length > length - at) {
        reader.cancel().catch(()=>{});
        throw new Error("Invalid model size");
      }
      packet.set(value,at);
      at += value.length;
    }
  } finally { reader.releaseLock(); }
  const view = new DataView(packet.buffer);
  if (at !== length || view.getUint32(0) !== 0x4c565032 || view.getUint32(4,true) !== 102400) {
    throw new Error("Invalid model");
  }
  return packet.buffer;
}

// When the worker's network requests stall, let the same entrance window
// fetch the exact public bytes. This is a single-use, per-request channel.
// The window never receives a key, a private path or decrypted media.
const windowReads = new Map();
function readFromWindow(client, url, signal, append) {
  const {port1,port2} = new MessageChannel();
  const ticket = {id:client.id};
  windowReads.set(url.href,ticket);
  let cancel;
  return new Promise((resolve,reject) => {
    const fail = () => reject(new Error("Window transfer interrupted"));
    cancel = () => {
      try { port1.postMessage("CANCEL"); } catch {}
      fail();
    };
    signal.addEventListener("abort",cancel,{once:true});
    port1.onmessageerror = fail;
    port1.onmessage = ({data}) => {
      if (signal.aborted) return;
      if (data === "END") return resolve();
      if (!(data instanceof Uint8Array) || !data.length) return fail();
      try { append(data); } catch { cancel(); }
    };
    client.port.postMessage({type:"SITE_READ",url:url.href},[port2]);
  }).finally(() => {
    signal.removeEventListener("abort",cancel);
    if (windowReads.get(url.href) === ticket) windowReads.delete(url.href);
    port1.close();
  });
}

// The caller cannot add URLs. Validate the exact size and digest before
// retaining a file. Only public bytes or ciphertext enter the HTTP cache.
async function prepareResource(row, key, stop, announce, retry, client) {
  const [path, size, fingerprint] = row;
  if (!firstPartyAsset(path) || size < 1 || size > 16 * 1024 * 1024) throw new Error("Unknown resource");
  if (stop.aborted) throw new Error("Session ended");
  const cancel = new AbortController();
  const abort = () => cancel.abort();
  stop.addEventListener("abort",abort,{once:true});
  let timer;
  const watch = () => { clearTimeout(timer); timer = setTimeout(abort,15000); };
  try {
    const url = new URL(path,base);
    url.searchParams.set("rev",fingerprint.slice(0,16));
    if (retry) url.searchParams.set("retry","1");
    watch();
    const bytes = new Uint8Array(size);
    let pos = 0;
    function append(value) {
      if (cancel.signal.aborted || pos + value.byteLength > size) throw new Error("Invalid resource");
      bytes.set(value,pos);
      pos += value.byteLength;
      announce(pos);
      watch();
    }
    if (client) {
      await readFromWindow(client,url,cancel.signal,append);
    } else {
      const source = await fetch(url,{
        method:"GET",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
        cache:retry ? "reload" : "default",signal:cancel.signal
      });
      if (source.status !== 200) throw new Error("Missing resource");
      if (source.body?.getReader) {
        const reader = source.body.getReader();
        try {
          for (;;) {
            const {value,done} = await reader.read();
            if (done) break;
            if (value.byteLength) append(value);
          }
        } finally { reader.releaseLock(); }
      } else append(new Uint8Array(await source.arrayBuffer()));
    }
    if (pos !== size || cancel.signal.aborted) throw new Error("Incomplete resource");
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
    if (Array.from(digest,b => b.toString(16).padStart(2,"0")).join("") !== fingerprint) throw new Error("Mismatched revision");
    if (libraryAsset.test(path)) return await unsealResource(key,path,bytes);
    const type = mediaTypes[path.split(".").pop()];
    if (!type) throw new Error("Unexpected type");
    const resource = {type,data:bytes.buffer};
    if (packedModel.test(path) && typeof DecompressionStream === "function") {
      resource.packet = await expandModel(bytes);
    }
    return resource;
  } finally {
    cancel.abort();
    clearTimeout(timer);
    stop.removeEventListener("abort",abort);
  }
}

// A failed request can be retried through this same private port. Do not
// release the new session to any window until all of its bytes are ready.
async function prepareSession(session, port, abort, windowId) {
  const key = libraryKeys.get(session);
  const rows = sessionResources.filter(([path]) => key || !libraryAsset.test(path));
  const total = rows.reduce((n,row) => n + row[1], 0);
  const ready = new Map(), received = new Map();
  const signal = abort.signal;
  const cancel = e => { if (e.data === "CANCEL") abort.abort(); };
  port.onmessage = cancel;
  let loaded = 0, last = 0;
  const report = force => {
    if (signal.aborted) throw new Error("Session ended");
    if (!force && Date.now() - last < 80) return;
    last = Date.now();
    port.postMessage({type:"SITE_PROGRESS",loaded,total,count:ready.size,items:rows.length});
  };
  function waitForRetry(missing) {
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => abort.abort(), 180000);
      function finish() {
        clearTimeout(timer);
        port.onmessage = cancel;
        signal.removeEventListener("abort",finish);
        if (signal.aborted) reject(new Error("Session ended"));
        else resolve();
      }
      port.onmessage = e => { if (e.data === "RETRY") finish(); else cancel(e); };
      signal.addEventListener("abort",finish,{once:true});
      port.postMessage({type:"SITE_PAUSED",missing});
    });
  }
  let pending = rows, round = 0;
  report(true);
  while (pending.length) {
    // Stop the whole queue if nothing moves. Otherwise a stalled connection
    // spends a separate timeout on every group of files before offering help.
    const batch = new AbortController();
    const stop = () => batch.abort();
    const stopped = new Promise(resolve => batch.signal.addEventListener("abort",resolve,{once:true}));
    signal.addEventListener("abort",stop,{once:true});
    let offset = 0, failures = 0, idle;
    const parallel = round ? 4 : 6;
    const client = round % 2 && windowId ? {id:windowId,port} : null;
    const activity = () => {
      clearTimeout(idle);
      idle = setTimeout(stop,round ? 10000 : 6000);
    };
    async function collect() {
      while (offset < pending.length && !batch.signal.aborted) {
        const row = pending[offset++], name = row[0];
        const count = bytes => {
          if (batch.signal.aborted) return;
          activity();
          const previous = received.get(name) || 0;
          if (bytes > previous) {
            received.set(name,bytes); loaded += bytes - previous;
          }
          report(false);
        };
        try {
          const result = await prepareResource(row,key,batch.signal,count,round > 0,client);
          if (batch.signal.aborted) return;
          ready.set(name,result);
          failures = 0;
          count(row[1]);
        } catch {
          if (++failures >= parallel * 2) stop();
        }
      }
    }
    activity();
    try {
      // Some engines leave a read pending even after abort(). Don't wait
      // for it to reject. Its late callbacks cannot touch the next batch.
      const workers = Array.from({length:Math.min(parallel,pending.length)},collect);
      await Promise.race([Promise.all(workers),stopped]);
    } finally {
      clearTimeout(idle);
      signal.removeEventListener("abort",stop);
      stop();
    }
    report(true);
    pending = pending.filter(([name]) => !ready.has(name));
    if (!pending.length) break;
    if (++round === 1) {
      if (windowId) port.postMessage({type:"SITE_RETRYING"});
    } else await waitForRetry(pending.length);
  }
  if (signal.aborted || preparing !== abort || ready.size !== rows.length) throw new Error("Incomplete session");
  prepared.set(session,ready);
}

// Keep content reveals and explicit replay, but no second automatic arrival
// or departure loader when the complete site has already been prepared.
// Unknown archive versions continue to run unmodified.
function singleArrival(session) {
  const motion = session.get("assets/motion.js");
  if (!motion) return;
  const code = new TextDecoder().decode(motion.data);
  const intro = /if\s*\(firstArrival\)\s*showArrival\(["']intro["']\);\s*else\s*showArrival\(["']page["']\);/;
  const show = /function showArrival\(mode\s*=\s*["']intro["']\)\s*\{/;
  if (!intro.test(code) || !show.test(code) || !code.includes("function startPageMotion()") ||
      !code.includes("window.BHR_ENTRY") || !code.includes("window.BHR_LOADING")) return;
  const update = (path, text) => {
    session.set(path,{...session.get(path),data:new TextEncoder().encode(text).buffer});
  };
  const fitted = code.replace(intro, 'window.BHR_ENTRY?.release(); startPageMotion();')
    .replace(show, '$& if (mode !== "intro") return;');
  update("assets/motion.js",fitted);
  const entry = session.get("assets/page-entry.js");
  if (entry) update("assets/page-entry.js",new TextDecoder().decode(entry.data)
    .replace(/root\.classList\.add\(["']page-loading-pending["']\);/, ''));
}

let chapters = new Map();
// Only public landmarks used by the site. Match the session guard, and
// validate again here before constructing a destination for any window.
const returnSections = {
  "index.html": ["selected-work", "explore", "chapters"],
  "about.html": ["my-story", "now", "game-library", "about-approach-title"],
  "experience.html": ["overview", "shift", "practice"],
  "education.html": ["campus", "programme", "courses", "methods"],
  "projects.html": ["collection", "selected-work", "lunar", "aerovate", "photography"],
  "photography.html": ["ref-photo-title", "ref-photo-compare-title", "ref-photo-details-title", "ref-photo-workflow-title"],
  "equipment.html": ["overview", "camera-specs", "flash", "lighting", "lighting-notes"],
  "stem.html": ["overview", "flight-lab", "drone-reference", "activities", "ref-stem-flight-title"],
  "contact.html": ["contact-form"],
};

function isChapter(path) {
  return shells.has(path) && path !== "404.html" && path !== "unlock.html";
}

// A frozen window cannot reply to LOCKED. Its Client.url can still name the
// first document, even after a change of chapter. Remember only public
// route choices for the sender. Never accept a URL or a client ID.
function noteChapter(event) {
  const client = event.source, name = event.data.name;
  if (!files || event.origin !== base.origin || client?.type !== "window" ||
      !client.id || !inScope(client) || !isChapter(name) || !files.has(name)) return;
  if (!isChapter(pathFor(new URL(client.url)))) return;
  chapters.delete(client.id);
  const {language, section} = event.data;
  const entry = {name};
  if (typeof language === "string" && /^(?:zh-HK|zh-CN|en|ja|ko|th|ru)$/.test(language)) entry.language = language;
  if (returnSections[name]?.includes(section)) entry.section = section;
  chapters.set(client.id, entry);
  if (chapters.size > 64) chapters.delete(chapters.keys().next().value);
}

function gateLocation(client, entry) {
  const current = new URL(client.url), path = pathFor(current);
  if (!isChapter(path)) return client.url;
  const next = entry && entry.name !== path ? new URL(entry.name, base) : current;
  if (entry?.language) next.search = "?lang=" + entry.language;
  else if (/^\?lang=(?:zh-HK|zh-CN|en|ja|ko|th|ru)$/.test(current.search)) next.search = current.search;
  if (entry?.section) next.hash = entry.section;
  // A client URL may still point at a landmark the reader already left.
  else if (entry && returnSections[path]?.includes(next.hash.slice(1))) next.hash = "";
  // A navigation to the current document with a fragment can be handled as
  // a scroll, leaving the old document open. Force a real document load.
  // The public entrance removes this fixed flag before rendering the widget.
  if (next.hash) next.search += (next.search ? "&" : "?") + "lv-recheck=1";
  return next.href;
}

function validPath(path) {
  return typeof path === "string" && path.length > 0 && path.length < 2048 &&
    !/[\\%?#:\u0000-\u001f\u007f]/.test(path) &&
    path.split("/").every(part => part && part !== "." && part !== "..");
}

function pathFor(url) {
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return null;
  let path;
  try { path = decodeURIComponent(url.pathname.slice(base.pathname.length)); } catch { return null; }
  // Keep directory links working after unlock, including the copied Lunar Vow
  // entry point. Validate after adding the index so empty/traversal segments
  // elsewhere in the path are still rejected.
  if (path === "" || path.endsWith("/")) path += "index.html";
  return validPath(path) ? path : null;
}

function inScope(client) {
  if (!client) return false;
  try {
    const url = new URL(client.url);
    return url.origin === base.origin && url.pathname.startsWith(base.pathname);
  } catch { return false; }
}

async function trustedSource(event) {
  if (!event.source?.id || (event.origin && event.origin !== base.origin)) return false;
  return inScope(await self.clients.get(event.source.id));
}

function receiveFiles(entries) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 10000) throw new Error("Invalid archive");
  const next = new Map();
  for (const entry of entries) {
    if (!entry || !validPath(entry.path) || next.has(entry.path) || !(entry.data instanceof ArrayBuffer)) throw new Error("Invalid archive entry");
    if (typeof entry.type !== "string" || !entry.type || entry.type.length > 160 || /[\r\n\u0000]/.test(entry.type)) throw new Error("Invalid content type");
    // An older entrance might still send the reserved entry as a file.
    if (entry.path === "assets/library-access.bin") { new Uint8Array(entry.data).fill(0); continue; }
    next.set(entry.path, {type:entry.type, data:entry.data});
  }
  if (!next.has("index.html")) throw new Error("Missing index");
  return next;
}

async function closeClients(port, requester) {
  const lastChapter = chapters;
  chapters = new Map();
  // Capture the old documents before acknowledging the lock. A replacement
  // page may already be displaying a new challenge by the time we check back.
  const windows = async () =>
    (await self.clients.matchAll({type:"window", includeUncontrolled:true})).filter(inScope);
  const clients = await windows();
  // A fast page on a slow connection has already hidden its contents and
  // requested the entrance, but can still have its old client ID after 100ms.
  // Accept a receipt only from that window, on a one-use private port.
  // This never changes the lock itself. The archive was cleared before
  // notifying any window. Non-responders still get the original fallback.
  const returning = new Set(), receipts = new Map();
  const fallbackDelay = 100;
  const fallbackAt = Date.now() + fallbackDelay;
  function tell(target, message, id) {
    if (typeof MessageChannel === "function") {
      const {port1, port2} = new MessageChannel();
      port1.onmessage = event => {
        if (event.data === "RETURNING") returning.add(id);
      };
      receipts.set(id, port1);
      try { target.postMessage({...message, fallbackAt}, [port2]); return; }
      catch { port2.close(); }
    }
    // One closing tab cannot interrupt notification of the remaining windows.
    try { target.postMessage(message); } catch {}
  }
  tell(port, {ok:true}, requester);
  for (const client of clients) {
    if (client.id !== requester) tell(client, {type:"LOCKED"}, client.id);
  }
  // A suspended tab may not react to the broadcast. Navigate only a document
  // from that snapshot that is still present and in the portfolio's scope.
  await new Promise(resolve => setTimeout(resolve, fallbackDelay));
  try {
    const pending = clients.filter(client => !returning.has(client.id));
    if (!pending.length) return;
    const current = await windows().catch(() => clients);
    const remaining = new Set(current.map(client => client.id));
    await Promise.all(pending.map(async ({id}) => {
      if (returning.has(id) || !remaining.has(id)) return;
      try {
        const client = await self.clients.get(id);
        if (returning.has(id) || !inScope(client)) return;
        const next = await client.navigate(gateLocation(client, lastChapter.get(id)));
        if (next && next.id !== id) return;
      } catch {}
      // A closed document has no listener. A still-covered document whose
      // navigation failed can retry locally through its own private port.
      try { receipts.get(id)?.postMessage("RELOAD"); } catch {}
    }));
  } finally {
    for (const receipt of receipts.values()) receipt.close();
  }
}

// Keep the window's large, authenticated gzip out of a single structured
// clone. Only one block may be outstanding. An acknowledgement can be lost,
// so accept the preceding offset again without appending its contents twice.
const blockSize = 48 * 1024;
function receiveBundle(message, port, id, signal, replacePort) {
  const size = message.size;
  if (!Number.isSafeInteger(size) || size < 18 || size > 30000000 || signal.aborted) {
    throw new Error("Invalid bundle");
  }
  const packed = new Uint8Array(size);
  const ticket = crypto.randomUUID();
  let timer, offset = 0;
  return new Promise((resolve,reject) => {
    function finish(error) {
      clearTimeout(timer);
      signal.removeEventListener("abort",cancel);
      if (blockReceiver?.ticket === ticket) blockReceiver = null;
      port.onmessage = port.onmessageerror = null;
      if (error) { packed.fill(0); reject(error); }
      else resolve(packed);
    }
    function cancel() { finish(new Error("Bundle cancelled")); }
    function ask() {
      try { port.postMessage({type:"ARCHIVE_NEXT",ticket,offset}); }
      catch { cancel(); }
    }
    function reset() {
      clearTimeout(timer);
      timer = setTimeout(cancel,12000);
      ask();
    }
    const listen = e => e.data === "CANCEL" ? cancel() : append(e.data);
    function append(data, replacement) {
      if (data?.type !== "ARCHIVE_BLOCK" || data.ticket !== ticket || signal.aborted) return;
      if (replacement) {
        // The window may have lost the reply path as well as the block.
        // A delayed retransmission must not take over a later exchange.
        if (data.offset !== offset && !(offset > 0 && data.offset === offset-blockSize)) {
          replacement.close();
          return;
        }
        port.onmessage = null;
        port.close();
        port = replacement;
        replacePort(port);
        port.onmessage = listen;
      }
      // A delayed binary message can turn up after the text retry and
      // several later blocks. Never let a stale copy cancel the new work.
      if (Number.isSafeInteger(data.offset) && data.offset >= 0 && data.offset < offset &&
          data.offset % blockSize === 0) {
        if (data.offset === offset - blockSize) ask();
        return;
      }
      if (data.offset !== offset) return cancel();
      const length = Math.min(blockSize,size - offset);
      try {
        if (typeof data.block === "string") {
          if (data.block.length !== 4 * Math.ceil(length/3)) return cancel();
          const binary = atob(data.block);
          if (binary.length !== length) return cancel();
          for (let i=0; i<length; i++) packed[offset+i] = binary.charCodeAt(i);
        } else {
          if (!(data.block instanceof ArrayBuffer) || data.block.byteLength !== length) return cancel();
          const block = new Uint8Array(data.block);
          packed.set(block,offset);
          block.fill(0);
        }
        offset += length;
        if (offset === size) finish();
        else reset();
      } catch { cancel(); }
    }
    // If an engine drops binary port messages, the same window can send
    // the same block as text to the same live worker. Never route via HTTP.
    blockReceiver = {ticket,id,append};
    signal.addEventListener("abort",cancel,{once:true});
    port.onmessage = listen;
    // A failed clone is silent on some engines. The sender retries that
    // block through the alternate transport after a short acknowledgement gap.
    reset();
  });
}

// Import the optional gallery key here, in the only context which uses it.
// The entrance never needs to clone a CryptoKey across processes. No archive
// entry is served until the whole bundle and all resources have been checked.
async function unpackBundle(packed, signal) {
  const parts = [], decoder = new TextDecoder("utf-8",{fatal:true});
  let length = 0, archive;
  try {
    const stream = new Response(packed).body.pipeThrough(new DecompressionStream("gzip"));
    const reader = stream.getReader();
    try {
      for (;;) {
        const {done,value} = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (signal.aborted || length > 96000000) {
          reader.cancel().catch(()=>{});
          throw new Error("Invalid bundle size");
        }
        parts.push(decoder.decode(value,{stream:true}));
        value.fill(0);
      }
      parts.push(decoder.decode());
    } finally { reader.releaseLock(); }
    archive = JSON.parse(parts.join(""));
  } finally {
    packed.fill(0);
    parts.length = 0;
  }
  if (archive?.version !== 1 || !Array.isArray(archive.files) || archive.files.length > 4096) {
    throw new Error("Invalid archive");
  }
  const next = new Map();
  let size = 0;
  for (const entry of archive.files) {
    const {path,type,data} = entry;
    if (signal.aborted || !validPath(path) || !/^[A-Za-z0-9_./-]+$/.test(path) || next.has(path) ||
        typeof type !== "string" || !type || type.length > 160 || /[\r\n]/.test(type) ||
        typeof data !== "string" || data.length > 40000000 || /[ \t\n\f\r]/.test(data)) {
      throw new Error("Invalid archive entry");
    }
    let bytes;
    if (typeof Uint8Array.fromBase64 === "function") bytes = Uint8Array.fromBase64(data);
    else {
      const decoded = atob(data);
      bytes = new Uint8Array(decoded.length);
      for (let i=0; i<decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
    }
    entry.data = "";
    size += bytes.byteLength;
    if (size > 64000000) throw new Error("Archive too large");
    if (path === "assets/library-access.bin") {
      try {
        if (bytes.length !== 32 || type !== "application/octet-stream" || libraryKeys.has(next)) {
          throw new Error("Invalid gallery entry");
        }
        libraryKeys.set(next,await crypto.subtle.importKey("raw",bytes,{name:"AES-GCM"},false,["decrypt"]));
      } finally { bytes.fill(0); }
    } else next.set(path,{type,data:bytes.buffer});
  }
  if (!next.has("index.html") || signal.aborted) throw new Error("Incomplete archive");
  return next;
}

// Confirm that this worker is listening before the entrance transfers
// ownership of its buffers. A late response cannot survive a session change.
function acceptArchive(port) {
  let timer;
  return new Promise((resolve,reject) => {
    timer = setTimeout(() => reject(new Error("Handoff timed out")),10000);
    port.onmessageerror = reject;
    port.onmessage = event => {
      if (event.data?.type === "UNLOCK" && event.data.preload === 1) resolve(event.data);
      else reject(new Error("Handoff cancelled"));
    };
    port.postMessage({type:"SITE_READY"});
  }).finally(() => {
    clearTimeout(timer);
    port.onmessage = port.onmessageerror = null;
  });
}

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("message", event => {
  let port = event.ports?.[0];
  if (event.data?.type === "ARCHIVE_BLOCK") {
    if (blockReceiver && event.source?.id === blockReceiver.id && (!event.origin || event.origin === base.origin) &&
        event.data.ticket === blockReceiver.ticket) blockReceiver.append(event.data,port);
    else port?.close();
    return;
  }
  if (!port) {
    if (event.data?.type === "CHAPTER") noteChapter(event);
    return;
  }
  const receivedGeneration = sessionGeneration;
  event.waitUntil((async () => {
    try {
      if (!await trustedSource(event)) { port.postMessage({ok:false, error:"Untrusted client"}); return; }
      let message = event.data;
      if (message?.type === "PREPARE_PORT") {
        const generation = sessionGeneration;
        message = await acceptArchive(port);
        if (generation !== sessionGeneration) throw new Error("Session changed");
      }
      if (message?.type === "STATE") {
        port.postMessage({ok:true, unlocked:files !== null, gateArtwork:true, siteBytes:allBytes, preloadPort:1,
          archiveBlocks:typeof DecompressionStream === "function" ? 1 : 0});
      }
      else if (message?.type === "OPEN_BUNDLE") {
        if (receivedGeneration !== sessionGeneration || message.preload !== 1 || !allBytes ||
            typeof DecompressionStream !== "function") throw new Error("Unexpected handoff");
        invalidatePreparation();
        const controller = preparing = new AbortController();
        const {signal} = controller;
        try {
          const packed = await receiveBundle(message,port,event.source.id,signal,nextPort=>{port=nextPort;});
          port.onmessage = e => { if (e.data === "CANCEL") controller.abort(); };
          port.postMessage({type:"ARCHIVE_RECEIVED"});
          const next = await unpackBundle(packed,signal);
          if (signal.aborted || preparing !== controller) throw new Error("Session ended");
          await prepareSession(next,port,controller,event.source.id);
          if (signal.aborted || preparing !== controller) throw new Error("Session ended");
          singleArrival(next);
          chapters.clear();
          files = next;
          port.postMessage({ok:true,prepared:true,hasPage:next.has(message.page)});
        } finally {
          port.onmessage = null;
          if (preparing === controller) preparing = null;
        }
      }
      else if (message?.type === "UNLOCK") {
        const next = receiveFiles(message.files);
        const key = message.libraryKey;
        if (key && key.type === "secret" && key.extractable === false && key.algorithm?.name === "AES-GCM" &&
            key.algorithm.length === 256 && key.usages?.includes("decrypt")) libraryKeys.set(next, key);
        invalidatePreparation();
        if (message.preload === 1 && allBytes > 0) {
          const controller = preparing = new AbortController();
          try {
            const windowId = message.windowRetry === 1 ? event.source.id : null;
            await prepareSession(next,port,controller,windowId);
            if (controller.signal.aborted || preparing !== controller) throw new Error("Session ended");
            singleArrival(next);
          } finally {
            port.onmessage = null;
            if (preparing === controller) preparing = null;
          }
        }
        chapters.clear();
        files = next;
        port.postMessage({ok:true});
      } else if (message?.type === "LOCK") {
        invalidatePreparation();
        files = null;
        await closeClients(port, event.source.id);
      } else port.postMessage({ok:false, error:"Unknown message"});
    } catch {
      port.postMessage({ok:false, error:"The site archive could not be loaded"});
    } finally { port.close(); }
  })());
});

function response(body, status, type, head, extra = {}) {
  return new Response(head ? null : body, {status, headers:{
    "Content-Type":type, "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", ...extra
  }});
}

function mediaResponse(request, file, head) {
  const size = file.data.byteLength;
  const headers = {"Accept-Ranges":"bytes", "Content-Length":String(size)};
  // Range applies only to GET. There are no validators for the private in-memory
  // archive, so an If-Range request receives the complete current representation.
  const range = head || request.headers.has("If-Range") ? null : request.headers.get("Range");
  if (range === null) return response(file.data, 200, file.type, head, headers);
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  const invalid = () => response(null, 416, file.type, head, {
    ...headers, "Content-Length":"0", "Content-Range":`bytes */${size}`
  });
  // Serve one byte range only; malformed, multipart and impossible ranges never
  // return decrypted data or allocate a buffer based on an untrusted length.
  if (!match || (!match[1] && !match[2]) || !size) return invalid();
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return invalid();
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(match[1]); end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return invalid();
    end = Math.min(end, size - 1);
  }
  return response(file.data.slice(start, end + 1), 206, file.type, head, {
    ...headers, "Content-Length":String(end - start + 1), "Content-Range":`bytes ${start}-${end}/${size}`
  });
}

// This fallback is used only if a locked navigation cannot fetch the entry
// point. All strings are local constants. Never insert the attempted URL or
// any response from the archive in the generated document.
function offlineGate(request, head) {
  const copy = {
    "zh-HK": ["未能載入驗證頁", "請檢查網絡，再重新載入。通過人機驗證後，就可以返到原本嗰頁。", "重新載入", "正在載入驗證頁…", "裝置已重新連線，可以再試。"],
    en: ["Can’t load verification", "Check your connection and reload. After the human check, you’ll return to the page you were on.", "Reload", "Loading verification…", "Your device is back online. You can try again."],
    "zh-CN": ["无法加载验证页面", "请检查网络连接后重新加载。通过人机验证后，即可返回原来的页面。", "重新加载", "正在加载验证页面…", "设备已重新联网，可以再试一次。"],
    ja: ["認証画面を表示できません", "接続を確認し、再読み込みしてください。認証が完了すると元のページに戻ります。", "再読み込み", "認証画面を読み込んでいます…", "接続が復旧しました。もう一度お試しください。"],
    ko: ["인증 페이지를 불러올 수 없습니다", "연결을 확인하고 새로고침하세요. 사람임을 확인하면 원래 페이지로 돌아갑니다.", "새로고침", "인증 페이지를 불러오는 중…", "다시 연결되었습니다. 한 번 더 시도해 보세요."],
    th: ["โหลดหน้ายืนยันไม่ได้", "ตรวจสอบการเชื่อมต่อแล้วโหลดใหม่ เมื่อยืนยันว่าเป็นมนุษย์แล้ว ระบบจะพาคุณกลับไปยังหน้าเดิม", "โหลดใหม่", "กำลังโหลดหน้ายืนยัน…", "อุปกรณ์กลับมาออนไลน์แล้ว ลองอีกครั้งได้เลย"],
    ru: ["Проверка недоступна", "Проверьте подключение и обновите страницу. Подтвердите, что вы человек, чтобы вернуться на прежнюю страницу.", "Обновить", "Загрузка страницы проверки…", "Соединение восстановлено. Попробуйте ещё раз."],
  };
  const requested = new URL(request.url || base.href, base).searchParams.get("lang");
  const locale = request.headers?.get("Accept-Language")?.split(/[,;]/)[0].trim().toLowerCase() || "";
  const preferred = /^zh-(cn|hans|sg)/.test(locale) ? "zh-CN" : locale.split("-")[0];
  const language = Object.hasOwn(copy, requested) ? requested :
    Object.hasOwn(copy, preferred) ? preferred : "zh-HK";
  const [title, hint, retry, loading, connected] = copy[language];
  // An empty link works without JavaScript. With scripting, reload in place
  // so that even a fragment unknown to the worker survives being offline.
  // The policy below permits only this fixed handler, checked by the tests.
  const html = `<!doctype html><html lang="${language}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>${title} · Bernie Leung</title>
<style>
:root { color-scheme: light dark; font: 100%/1.6 -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
  --paper: #fafafc; --ink: #191a1d; --muted: #51525a; --accent: #aa112d; --button: white; }
* { box-sizing: border-box; }
body { display: grid; place-items: center; margin: 0; min-height: 100vh; min-height: 100svh; background: var(--paper); color: var(--ink); }
main { width: min(100%, 33rem); padding: clamp(1.25rem, 6vw, 3rem); overflow-wrap: anywhere; }
header { display: flex; align-items: center; gap: .825rem; line-height: 1.25; }
b { display: block; font-size: 1.125rem; letter-spacing: -.02em; }
small { font-size: .6875rem; color: var(--muted); font-weight: 550; letter-spacing: .15em; text-transform: uppercase; }
svg { flex: none; width: 2.5rem; height: 2.5rem; color: var(--accent); }
h1 { font-size: clamp(1.7rem, 6vw, 2.55rem); margin: 2rem 0 .85rem; line-height: 1.2; letter-spacing: -.035em; text-wrap: balance; }
p { color: var(--muted); margin: 0 0 1.55rem; text-wrap: pretty; }
a { display: inline-flex; align-items: center; min-height: 48px; padding: .55rem 1.5rem; border-radius: 2rem;
  background: var(--accent); color: var(--button); font-weight: 600; text-decoration: none; border: 1px solid transparent; }
a:hover { text-decoration: underline; } a:focus-visible { outline: 3px solid CanvasText; outline-offset: 4px; }
a[aria-busy] { cursor: progress; }
a[aria-busy]::before { content: ""; width: .95em; height: .95em; border-radius: 50%; margin-right: .6em;
  border: 2px solid currentColor; border-right-color: transparent; }
[role=status] { min-height: 3em; font-size: .875rem; line-height: 1.5; margin: .85rem 0 0; }
@media (prefers-reduced-motion: no-preference) {
  a[aria-busy]::before { animation: wait .85s linear infinite; }
  @keyframes wait { to { transform: rotate(1turn); } }
}
@media (prefers-color-scheme: dark) {
  :root { --paper: #141417; --ink: #fafafa; --muted: #cbcbd1; --accent: #ff8393; --button: #201318; }
}
@media (max-height: 440px) {
  main { padding-block: .875rem; width: min(100%, 44rem); }
  h1 { margin: .85rem 0 .25rem; font-size: 1.55rem; }
  p { margin-bottom: .8rem; } [role=status] { margin-top: .5rem; min-height: 1.5em; }
}
</style></head><body><main>
<header lang="en"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true">
<rect x="7" y="16" width="26" height="21" rx="6"/><path d="M12 16v-5a8 8 0 0 1 16 0v5M20 25v4"/></svg>
<div><b>Bernie Leung</b><small>Lunar Vow United</small></div></header>
<h1>${title}</h1><p>${hint}</p><a href="">${retry}</a>
<p role="status" data-loading="${loading}" data-connected="${connected}"></p>
</main>
<script>
const link=document.querySelector("a"),statusLine=document.querySelector("[role=status]");
let timer;
function reset(text=""){
  clearTimeout(timer);
  link.removeAttribute("aria-busy");
  statusLine.textContent=text;
}
link.addEventListener("click",event=>{
  event.preventDefault();
  if(link.hasAttribute("aria-busy"))return;
  link.setAttribute("aria-busy","true");
  statusLine.textContent=statusLine.dataset.loading;
  timer=setTimeout(reset,10000);
  location.reload();
});
addEventListener("online",()=>{if(!link.hasAttribute("aria-busy"))reset(statusLine.dataset.connected)});
addEventListener("offline",()=>reset());
addEventListener("pageshow",event=>{if(event.persisted)reset()});
</script></body></html>`;
  return response(html, 503, "text/html; charset=utf-8", head, {
    "X-Portfolio-Locked": "1",
    "Content-Security-Policy": "default-src 'none'; script-src 'sha256-bgbNapom4DW8Q2LnOEjrUbiBPDCJ1zZnhJ+lRkCbfTE='; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'",
    "Referrer-Policy": "no-referrer",
  });
}

// All concurrent locked navigations use the very same public document.
// Share only an in-flight request. Never persist a response or a failure.
let entrance = null;
async function fetchEntrance() {
  // A stalled response here would hold every locked tab on its cover.
  // Limit only this small, public HTML request, including the body read.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const source = await fetch(new URL("index.html", base), {
      cache:"no-store", credentials:"same-origin", redirect:"error", signal:controller.signal
    });
    if (source.status !== 200 || !/^text\/html(?:\s*;|$)/i.test(source.headers.get("Content-Type") || "")) {
      controller.abort();
      throw new Error("Gate unavailable");
    }
    // Some interrupted connections return a blank or partial page with a
    // successful status. Keep the local reload link usable in that case.
    const body = await source.arrayBuffer();
    const html = new TextDecoder("utf-8", {fatal:true}).decode(body);
    if (!html.includes("data-protected-gate") || !html.includes('id="gate-challenge"') ||
        !html.includes("protected-unlock.js") || !html.includes("</html>")) {
      throw new Error("Incomplete gate");
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}
async function gate(request, head) {
  try {
    entrance ||= fetchEntrance().finally(() => { entrance = null; });
    const body = await entrance;
    return response(body, 200, "text/html; charset=utf-8", head, {"X-Portfolio-Locked":"1"});
  } catch {
    return offlineGate(request, head);
  }
}

// The earlier page router moves every stylesheet on every visit. WebKit
// unloads and refetches those sheets, briefly exposing the default layout.
// Match individual statements and leave other editions untouched.
function fitPortfolioRouter(bytes) {
  const source = new TextDecoder().decode(bytes);
  if (!source.includes("function applyHead(parsed, styles)") ||
      !source.includes("const keep = new Set(styles);") ||
      !source.includes("window.PORTFOLIO_PAGES =") ||
      !source.includes("function assetURL(value)")) return bytes;
  const reorder = `document.querySelectorAll('link[rel="stylesheet"]').forEach(link => { link.media = keep.has(link) ? "all" : "not all"; });
    styles.forEach(link => document.head.append(link));`;
  // WebKit can defer link.media changes until the following frame. Activate
  // an already parsed sheet through its MediaList at the page swap, then use
  // sheet.disabled on later visits. Never apply a new chapter to the old DOM.
  const stable = `document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
      const active = keep.has(link);
      if (active && link.media === "not all") {
        const media = link.sheet?.media;
        if (!media) link.media = "all";
        else if (media.mediaText !== "all") media.mediaText = "all";
      }
      if (link.sheet) {
        if (link.sheet.disabled === active) link.sheet.disabled = !active;
      } else if (!active && link.media !== "not all") link.media = "not all";
    });
    {
      let before = null;
      for (let i = styles.length - 1; i >= 0; i--) {
        const link = styles[i];
        if (link.parentNode !== document.head || (before && !(link.compareDocumentPosition(before) & Node.DOCUMENT_POSITION_FOLLOWING))) {
          document.head.insertBefore(link, before);
        }
        before = link;
      }
    }`;
  let result = source.replace(reorder, stable);

  // A newly encountered chapter sheet also needs to stay connected. Load it
  // in cascade order while its media is still inactive. Moving it after load
  // briefly removes its rules in WebKit, changing the height of the new page.
  const loader = 'function loadStyle(href) {';
  const append = 'if (!existing) document.head.append(link);';
  if (result !== source && source.includes(loader) && source.includes(append) &&
      source.includes('link.href = href; link.media = "not all";') &&
      source.includes('const styles = await Promise.all(styleURLs.map(loadStyle));')) {
    result = result.replace(loader, 'function loadStyle(href, index, order) {')
      .replace(append, `if (!existing) {
          const later = new Set(order?.slice(index + 1));
          const next = [...document.head.querySelectorAll('link[rel="stylesheet"]')].find(item => later.has(item.href));
          document.head.insertBefore(link, next || null);
        }`);
  }

  // WebKit can terminate this older router's tab while swapping a sequence
  // of full-page snapshots, even between two text chapters. Use the router's
  // own fade/slide on WebKit and for live canvases. This only affects the
  // matched snapshot branch. The page loader and reduced motion stay intact.
  const capture = 'else if (animate && typeof document.startViewTransition === "function") {';
  if (source.includes("const parsed = parsePage(await getPage(url), url);") &&
      source.includes("activeTransition = document.startViewTransition(commit);") &&
      source.includes('routeAnimation = document.querySelector("main")?.animate(')) {
    result = result.replace(capture, `else if (animate && typeof document.startViewTransition === "function" &&
          window.navigator?.vendor !== "Apple Computer, Inc." &&
          !document.querySelector(".skills-console [data-lore-canvas]") &&
          !parsed.querySelector(".skills-console [data-lore-canvas]")) {`);
  }

  // The first router predates the document-level session module. It needs
  // the existing registration to attach the lock button to a replaced footer.
  // A new script always goes through the router's original assetURL check.
  const strict = '!url.pathname.startsWith(root.pathname + "assets/")) throw new Error("Unexpected page asset")';
  const lookup = `[...parsed.querySelectorAll('script[src]')].map(script => assetURL(script.getAttribute("src")))`;
  if (source.includes(strict) && source.includes("const loadedScripts = new Set(") &&
      source.includes("const modules = new Map(") && source.includes("modules.get(src)")) {
    const existing = `[...parsed.querySelectorAll('script[src]')].map(script => {
        const value = script.getAttribute("src");
        const registered = ${JSON.stringify(sessionAsset.href)};
        if (value === ${JSON.stringify(sessionAsset.pathname + sessionAsset.search)} &&
            loadedScripts.has(registered) && modules.has(registered)) return registered;
        return assetURL(value);
      })`;
    result = result.replace(lookup, () => existing);
  }

  // Even a video with no source can keep an entire DOMParser document
  // alive in Chromium. This router validates a copy, then parses another
  // copy to import into the live page. Release media from both inert
  // copies, including cancelled and failed visits. Never touch live media.
  const parse = 'function parsePage(source, url) {\n    const parsed = new DOMParser().parseFromString(source, "text/html");';
  const invalid = 'if (!parsed.querySelector("main") || parsed.body.dataset.page !== pageName(url))';
  const reject = 'throw new Error("Unexpected page response");';
  const check = 'parsePage(source, url); return source;';
  const start = 'try {\n      const parsed = parsePage(await getPage(url), url);';
  const end = '} finally {\n      if (ticket === sequence) { preparing = false; busy(false);';
  const clone = 'document.body.replaceChildren(...[...parsed.body.childNodes].map(node => document.importNode(node, true)));';
  if ([parse, invalid + ' ' + reject, check, start, clone, end].every(marker => source.includes(marker))) {
    result = result.replace(parse, `function releaseParsedMedia(parsed) {
    if (parsed?.defaultView === null) {
      for (const media of parsed.querySelectorAll("audio,video")) media.remove();
    }
  }
  ${parse}`)
      .replace(invalid + ' ' + reject, `${invalid} { releaseParsedMedia(parsed); ${reject} }`)
      .replace(check, 'releaseParsedMedia(parsePage(source, url)); return source;')
      .replace(start, 'let parsed;\n    try {\n      parsed = parsePage(await getPage(url), url);')
      .replace(end, '} finally {\n      releaseParsedMedia(parsed);\n      if (ticket === sequence) { preparing = false; busy(false);');
  }
  return result === source ? bytes : result;
}

// Adapt only the original, fixed-budget point renderer in the existing
// publication. Keep the source private and leave other renderer versions alone.
function fitSkillScene(bytes) {
  const source = new TextDecoder().decode(bytes);
  const budget = "const desired = mobile.matches ? 6500 : 18000;";
  const scale = "const scale = ringSize * .29;";
  const measure = "const rect = canvas.getBoundingClientRect();";
  const phoneCentre = "Math.min(220, height * .512)";
  if (![budget, scale, phoneCentre, measure].every(marker => source.includes(marker))) return bytes;

  // A 15% increase in size covers 32% more area. Add 50% more surface
  // samples and reduce the jitter to retain the finer edges during rotation.
  // Fit the widest rotor sweep inside the stage on narrower viewports.
  return source.replace(budget, "const desired = mobile.matches ? 9750 : 27000;")
    .replace(measure, `canvas.closest(".skills-console")?.classList.add("skills-fitted");
    ${measure}`)
    .replace("const grain = i % 23 === 0 ? .08 : .012;", "const grain = i % 23 === 0 ? .06 : .008;")
    .replace(scale, `const wide = active === 5;
    const limit = small ? (wide ? .78 : .85) : innerWidth <= 1000 ? (wide ? .38 : .45) : (wide ? .45 : .52);
    const scale = .29 * Math.min(ringSize * 1.15, width * limit, height * .84);`)
    .replace(phoneCentre, "height * .5");
}

const skillHook = "canvas.style.touchAction = 'pan-y';";
function acceptsSkillProgram(fitted) {
  return typeof fitted === "string" && fitted.includes(skillHook) &&
    fitted.includes("function makeScene(index, total)") &&
    fitted.includes('register("skills-lore-scene"') && fitted.includes("const themes =");
}

const skillProgramURL = new URL("assets/skill-particles.js?v=3", base);
const skillProgramTimeout = 10000;
async function downloadSkillProgram(retry) {
  const caller = retry?.signal;
  if (caller?.aborted) return "";
  // Keep both cancellation paths on browsers without AbortSignal.any
  // or AbortSignal.timeout. Include the response body in the deadline.
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, skillProgramTimeout);
  caller?.addEventListener("abort", abort, {once:true});
  try {
    const response = await fetch(retry || skillProgramURL, {
      cache:retry ? "reload" : "no-cache", signal:controller.signal
    });
    const code = response.ok ? await response.text() : "";
    if (!controller.signal.aborted && code.startsWith("// LVP2 ") && code.includes("function installSkillParticles(") &&
        code.includes("installSkillParticles.version = 3;")) return code;
  } catch { /* A scene request after a failed warm-up can try again. */ }
  finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", abort);
  }
  return "";
}

// Soft navigation waits for the stylesheet before requesting the scene.
// Share that short lead with the scene request, even when the CSS finishes
// first. A new archive or a later scene load always revalidates the program.
const skillPrograms = new WeakMap();
async function skillProgram(bytes, preparing = false) {
  const bundled = prepared.get(files)?.get("assets/skill-particles.js");
  if (bundled) return new TextDecoder().decode(bundled.data);
  let entry = skillPrograms.get(bytes);
  if (!entry || entry.expires <= Date.now() || (!preparing && entry.used)) {
    entry = {download:downloadSkillProgram(), expires:Date.now() + skillProgramTimeout, used:false};
    skillPrograms.set(bytes, entry);
  }
  const code = await entry.download;
  if (!code) entry.expires = 0;
  if (!preparing) entry.used = true;
  return code;
}

// Only extend the known, decrypted Skills renderer. Keep its route and
// registration, but never fall through to the old geometry on a slow network.
async function skillsRenderer(bytes) {
  const fitted = fitSkillScene(bytes);
  if (!acceptsSkillProgram(fitted)) return fitted;
  // The router can mount this registration again after an in-page retry
  // has successfully loaded the standalone renderer.
  const code = await skillProgram(bytes);
  const renderer = code ? code + "\n  if (installSkillParticles(scope, canvas, ctx, themes)) return;\n" :
    `if (window.installSkillParticles?.version === 3 &&
      window.installSkillParticles(scope, canvas, ctx, themes)) return;`;
  return fitted.replace(skillHook, () => renderer + `
  canvas.closest(".skills-console")?.classList.add("skills-fitted");
  canvas.dataset.pointSource = "skill";
  canvas.dataset.phase = "error";
  canvas.dataset.model = "error";
  canvas.mountSkillParticles = install => install(scope, canvas, ctx, themes);
  scope.cleanup(() => { delete canvas.mountSkillParticles; });
  return;
  ` + skillHook);
}

// No gallery secrets are entries in the virtual file system. A non-exportable
// key belongs to one unlocked Map only. A lock or another unlock invalidates
// pending responses, even if their network requests have just completed.
const libraryKeys = new WeakMap();
const libraryAsset = /^assets\/library\/(?:catalog|[a-f0-9]{24})\.bin$/;
async function libraryResponse(request, path, head) {
  const session = files, key = libraryKeys.get(session);
  const unavailable = status => response("Gallery unavailable", status, "text/plain; charset=utf-8", head);
  if (!key) return unavailable(404);
  const catalog = path === "assets/library/catalog.bin";
  const limit = catalog ? 512 * 1024 : 2 * 1024 * 1024;
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 15000);
  request.signal?.addEventListener("abort", abort, {once:true});
  try {
    // Discard the caller's headers, query string and credentials. Only the
    // encrypted bytes can enter the HTTP cache. Each path is authenticated.
    const source = await fetch(new URL(path, base), {
      credentials:"omit", redirect:"error", referrerPolicy:"no-referrer",
      cache:catalog ? "no-store" : new URL(request.url).search === "?retry=1" ? "reload" : "default",
      signal:controller.signal
    });
    if (session !== files) return unavailable(401);
    if (source.status !== 200 || Number(source.headers.get("Content-Length")) > limit) return unavailable(503);
    const bytes = new Uint8Array(await source.arrayBuffer());
    if (session !== files) return unavailable(401);
    const item = await unsealResource(key,path,bytes);
    if (session !== files || controller.signal.aborted) return unavailable(401);
    return preparedResponse(request,item,head);
  } catch {
    return unavailable(session === files ? 503 : 401);
  } finally {
    clearTimeout(timer);
    request.signal?.removeEventListener("abort", abort);
  }
}

async function handle(request, path) {
  const head = request.method === "HEAD";
  const available = prepared.get(files)?.get(path);
  if (available) return preparedResponse(request,available,head);
  // Public bootstrap code and ciphertext can never be shadowed by archive data.
  if (bootstrap.has(path)) return fetch(request, {cache:"no-store"});
  // Legacy entry links still resolve through the gate, even in an active session.
  if (path === "unlock.html") return gate(request, head);
  if (files !== null) {
    if (path === "assets/skill-particles.js") {
      if (head || request.destination !== "script" || new URL(request.url).searchParams.get("v") !== "3") {
        return fetch(request, {cache:"reload"});
      }
      // An abandoned script tag can keep a stalled request alive. Enforce
      // the same deadline and version check through the last byte on retry.
      const code = await downloadSkillProgram(request);
      return code ? response(code, 200, "text/javascript; charset=utf-8", false) :
        response("Renderer unavailable", 503, "text/plain; charset=utf-8", false);
    }
    if (libraryAsset.test(path)) return libraryResponse(request, path, head);
    if (packedModel.test(path)) return fetch(request);
    const file = files.get(path);
    if (!file) return response("Not found", 404, "text/plain; charset=utf-8", head);
    if (/^(?:audio|video)\//i.test(file.type)) return mediaResponse(request, file, head);
    let body = file.data;
    if (!head && path === "assets/navigation.js") body = fitPortfolioRouter(body);
    if (!head && path === "assets/skills-lore-scene.js") body = await skillsRenderer(body);
    if (/\.html$/i.test(path) || /^text\/html(?:;|$)/i.test(file.type)) {
      const source = new TextDecoder("utf-8", {fatal:true}).decode(body);
      const style = name => `<link rel="stylesheet" href="${new URL("assets/" + name, base).pathname}">`;
      const script = file => `<script src="${new URL(file, base).pathname}" defer></script>`;
      // The router prepares the destination's head before swapping content.
      // Other chapters never download the simulator just to display a loader.
      const library = path === "about.html" && libraryKeys.has(files);
      const workshop = path === "stem.html";
      const skills = path === "skills.html";
      const portfolio = isChapter(path);
      const chapters = ["experience.html","education.html","projects.html","contact.html"].includes(path);
      const film = ["photography.html","equipment.html","stem.html"].includes(path);
      const pictures = film || ["index.html","experience.html","education.html","projects.html"].includes(path);
      const session = `<script src="${sessionAsset.pathname + sessionAsset.search}" defer></script>`;
      // Install the history guard before the deferred router. Window-level
      // popstate listeners can otherwise process the same traversal twice.
      // Leave unrelated documents and unrecognised script names alone.
      const end = Math.max(0, source.search(/<\/head\s*>/i));
      const router = portfolio ? source.slice(0, end).search(
        /<script\b[^>]*\ssrc\s*=\s*["'](?:[^"'<>\s]*\/)?assets\/navigation\.js(?=["'?#])/i
      ) : -1;
      // A direct visit can start both files before the deferred media
      // controller runs. Soft visits prepare their own selected route.
      const reference = (name, type) =>
        `<link rel="preload" as="${type}" href="${new URL("assets/reference-" + name, base).pathname}?v=references-1">`;
      const hints = film && request.mode === "navigate"
        ? reference("media.css", "style") + reference(path.replace(/\.html$/, ".js"), "script") : "";
      const additions = style("industrial.css") + style("transition-loading.css") +
        (portfolio ? style("portfolio-tools.css") : "") +
        (pictures ? style("portfolio-viewer.css") : "") +
        (library ? style("game-library.css") : "") +
        (skills ? style("skill-view.css") : "") +
        (workshop ? style("flight-lab.css") : "") +
        (router < 0 ? session : "") +
        `<script src="${new URL("assets/protected-ui.js", base).pathname}?v=clarity-1" defer></script>` +
        (portfolio ? script("assets/portfolio-finder.js") : "") +
        (chapters ? script("assets/chapter-tools.js") : "") +
        (pictures ? script("assets/portfolio-viewer.js") : "") +
        (film ? script("assets/reference-film.js") : "") +
        (library ? script("assets/game-library.js") : "") +
        (skills ? script("assets/skill-view.js") : "") +
        (workshop ? script("assets/flight-engine.js") + script("assets/flight-lab.js") : "") +
        `<script src="${new URL("assets/protected-media.js", base).pathname}?v=references-1" defer></script>` +
        (portfolio ? style("portfolio-layout.css") + script("assets/portfolio-layout.js") : "") + hints;
      const headWithGuard = router < 0 ? source.slice(0, end) : source.slice(0, router) + session + source.slice(router, end);
      body = headWithGuard + additions + source.slice(end);
    }
    return response(body, 200, file.type, head);
  }
  if (request.mode === "navigate") return gate(request, head);
  if (shells.has(path)) {
    const source = await fetch(request, {cache:"no-store"});
    const headers = new Headers(source.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("X-Portfolio-Locked", "1");
    return new Response(head ? null : source.body, {status:source.status, statusText:source.statusText, headers});
  }
  return response("Portfolio locked", 401, "text/plain; charset=utf-8", head, {"X-Portfolio-Locked":"1"});
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" && request.method !== "HEAD") return;
  const url = new URL(request.url);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const path = pathFor(url);
  // Pass only the precise, outstanding retry through to the network. Every
  // other request still goes through normal (including locked) routing.
  const read = windowReads.get(url.href);
  if (read && read.id === event.clientId && request.method === "GET" &&
      request.mode === "same-origin" && request.credentials === "omit" && !request.destination) {
    windowReads.delete(url.href);
    return;
  }
  // Even range and image requests use the verified, session-local copies.
  // Handle these before the legacy browser-native streaming paths below.
  if (prepared.get(files)?.has(path)) {
    event.respondWith(handle(request,path));
    return;
  }
  if (path === "assets/skill-view.css" && request.method === "GET" && request.destination === "style" &&
      url.pathname === base.pathname + path) {
    const scene = files?.get("assets/skills-lore-scene.js");
    if (scene && acceptsSkillProgram(fitSkillScene(scene.data))) event.waitUntil(skillProgram(scene.data, true));
  }
  // Preserve the browser's byte ranges and native buffering for the three
  // public films. Rebuilding a no-cors request can discard its Range header.
  // Private films still use the in-memory archive and mediaResponse.
  if (bootstrap.has(path) && path.endsWith(".mp4")) return;
  // Only canonical public artwork can reuse the browser's ordinary HTTP
  // cache. Keep scripts, the archive and every private image on handle().
  if (request.method === "GET" && request.destination === "image" && bootstrap.has(path) &&
      /\.(?:jpg|webp|svg)$/.test(path) && url.pathname === base.pathname + path &&
      !url.search && !request.headers.has("range")) return;
  // While unlocked, allow the browser to cancel an in-flight model request
  // when its chapter closes. Forwarding a cancelled stream through respondWith
  // produces a spurious network failure in Firefox. Locked requests still go
  // through handle(), as do HEAD requests and all non-canonical paths.
  if (files !== null && request.method === "GET" && packedModel.test(path) && url.pathname === base.pathname + path) return;
  event.respondWith(path === null ? Promise.resolve(response("Not found", 404, "text/plain; charset=utf-8", request.method === "HEAD")) : handle(request, path));
});
