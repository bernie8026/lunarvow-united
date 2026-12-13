"use strict";

// The decrypted site lives only in this worker's memory. A stopped worker starts
// locked again; neither a key nor a decrypted response enters persistent storage.
const base = new URL(self.registration.scope);
const sessionAsset = new URL("protected-session.js?v=human-1", base);
const packedModel = /^assets\/skills-0[1-8]\.bin$/;
const bootstrap = new Set([
  "protected-worker.js", "protected-unlock.js", "protected-session.js", "assets/protected-ui.js", "assets/industrial.css", "assets/transition-loading.css",
  "assets/portfolio-finder.js", "assets/portfolio-tools.css", "assets/chapter-tools.js",
  "assets/portfolio-viewer.js", "assets/portfolio-viewer.css",
  "assets/references/preview-cosplay-raiden-costume.webp", "assets/references/preview-cosplay-keqing-prop.webp",
  "assets/references/preview-tello-classroom.webp", "assets/references/preview-drone-components.webp",
  "assets/skill-view.js", "assets/skill-view.css",
  "assets/flight-lab.css", "assets/flight-engine.js", "assets/flight-lab.js", "assets/stem-plate.svg", "assets/gate-video.js", "assets/gate-background.js", "assets/anfield-anthem.mp4", "assets/anfield-anthem.jpg", "assets/anfield-anthem.webp",
  "assets/liverpool-liver-bird-red.svg", "protected-site.json", ".nojekyll", "robots.txt",
  "assets/protected-media.js", "assets/reference-film.js", "assets/reference-media.css", "assets/reference-photography.js", "assets/reference-equipment.js", "assets/reference-stem.js", "assets/references/sources.json", "assets/references/studio-lighting-demo.mp4", "assets/references/drone-hover-poster.jpg", "assets/references/tello-reference.jpg", "assets/references/studio-lighting-demo-poster.jpg", "assets/references/drone-hover.mp4", "assets/references/cosplay-sword-portrait.webp", "assets/references/cosplay-keqing-prop.webp", "assets/references/studio-lighting.webp", "assets/references/drone-programming.jpg", "assets/references/tello-classroom.jpg", "assets/references/cosplay-raiden-costume.webp", "assets/references/drone-components.jpg"
]);
const shells = new Set([
  "index.html", "about.html", "experience.html", "education.html",
  "skills.html", "projects.html", "photography.html", "equipment.html", "stem.html", "contact.html", "sitemap.html", "404.html", "unlock.html"
]);
let files = null;
let chapters = new Map();
// Only public landmarks used by the site. Match the session guard, and
// validate again here before constructing a destination for any window.
const returnSections = {
  "index.html": ["selected-work"],
  "education.html": ["courses"],
  "projects.html": ["lunar"],
  "photography.html": ["ref-photo-title", "ref-photo-compare-title", "ref-photo-details-title", "ref-photo-workflow-title"],
  "equipment.html": ["lighting-notes", "camera-specs"],
  "stem.html": ["drone-reference", "flight-lab"],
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

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("message", event => {
  const port = event.ports?.[0];
  if (!port) {
    if (event.data?.type === "CHAPTER") noteChapter(event);
    return;
  }
  event.waitUntil((async () => {
    try {
      if (!await trustedSource(event)) { port.postMessage({ok:false, error:"Untrusted client"}); return; }
      const message = event.data;
      if (message?.type === "STATE") port.postMessage({ok:true, unlocked:files !== null, gateArtwork:true});
      else if (message?.type === "UNLOCK") {
        const next = receiveFiles(message.files);
        chapters.clear();
        files = next;
        port.postMessage({ok:true});
      } else if (message?.type === "LOCK") {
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
    "zh-HK": ["暫時未能連線", "請檢查網絡連線，再試一次人機驗證。", "重新載入"],
    en: ["Can’t reach the portfolio", "Check your connection and reload to verify you’re human.", "Reload"],
    "zh-CN": ["暂时无法连接", "请检查网络连接，重新加载后再进行人机验证。", "重新加载"],
    ja: ["接続できません", "接続を確認し、再読み込みして認証を行ってください。", "再読み込み"],
    ko: ["연결할 수 없습니다", "인터넷 연결을 확인한 후 페이지를 새로고침해 인증을 진행하세요.", "새로고침"],
    th: ["เชื่อมต่อไม่ได้", "ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วโหลดหน้าเว็บใหม่เพื่อยืนยันว่าคุณเป็นมนุษย์", "โหลดใหม่"],
    ru: ["Нет соединения", "Проверьте подключение к интернету и обновите страницу для проверки.", "Обновить"],
  };
  const requested = new URL(request.url || base.href, base).searchParams.get("lang");
  const locale = request.headers?.get("Accept-Language")?.split(/[,;]/)[0].trim().toLowerCase() || "";
  const preferred = /^zh-(cn|hans|sg)/.test(locale) ? "zh-CN" : locale.split("-")[0];
  const language = Object.hasOwn(copy, requested) ? requested :
    Object.hasOwn(copy, preferred) ? preferred : "zh-HK";
  const [title, hint, retry] = copy[language];
  // An empty link works without JavaScript. With scripting, reload in place
  // so that even a fragment unknown to the worker survives being offline.
  // The policy below permits only this fixed handler, checked by the tests.
  const html = `<!doctype html><html lang="${language}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>${title} · Bernie Leung</title>
<style>
:root { color-scheme: light dark; font: 100%/1.6 -apple-system, system-ui, sans-serif; }
body { display: grid; place-items: center; margin: 0; min-height: 100vh; min-height: 100svh; background: #fafafc; color: #191a1d; }
main { max-width: 30rem; padding: 8vw; overflow-wrap: anywhere; }
h1 { font-size: clamp(1.75rem, 6vw, 2.7rem); margin: 1.5rem 0 .75rem; line-height: 1.22; letter-spacing: -.035em; }
a { display: inline-flex; align-items: center; min-height: 44px; padding: .2rem 1.3rem; margin-top: 1rem;
  border-radius: 2rem; background: #a80d26; color: white; font-weight: 600; text-decoration: none; }
a:hover { text-decoration: underline; } a:focus-visible { outline: 3px solid CanvasText; outline-offset: 4px; }
@media (prefers-color-scheme: dark) { body { background: #151519; color: #fafafa; } a { color: #201318; background: #ff8393; } }
</style></head><body><main><b lang="en">Bernie Leung</b><h1>${title}</h1><p>${hint}</p><a href="">${retry}</a></main>
<script>document.querySelector("a").addEventListener("click",e=>{e.preventDefault();location.reload()})</script></body></html>`;
  return response(html, 503, "text/html; charset=utf-8", head, {
    "X-Portfolio-Locked": "1",
    "Content-Security-Policy": "default-src 'none'; script-src 'sha256-q+ppom1C1DYMV7B6S6n5ne2ID8rkvJKInjkJMP4Zj/w='; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'",
    "Referrer-Policy": "no-referrer",
  });
}

// All concurrent locked navigations use the very same public document.
// Share only an in-flight request. Never persist a response or a failure.
let entrance = null;
async function fetchEntrance() {
  const source = await fetch(new URL("index.html", base), {cache:"no-store", credentials:"same-origin"});
  if (!source.ok) throw new Error("Gate unavailable");
  return source.arrayBuffer();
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

// Only extend the known, decrypted Skills renderer. Keep its original route,
// registration and geometry as the network-independent fallback.
async function skillsRenderer(bytes) {
  const fitted = fitSkillScene(bytes);
  const hook = "canvas.style.touchAction = 'pan-y';";
  if (typeof fitted !== "string" || !fitted.includes(hook) ||
      !fitted.includes("function makeScene(index, total)") ||
      !fitted.includes('register("skills-lore-scene"') || !fitted.includes("const themes =")) return fitted;
  try {
    const response = await fetch(new URL("assets/skill-particles.js?v=2", base), {
      cache:"no-cache", signal:AbortSignal.timeout(2500)
    });
    if (!response.ok) return fitted;
    const code = await response.text();
    if (!code.startsWith("// LVP2 ") || !code.includes("function installSkillParticles(")) return fitted;
    return fitted.replace(hook, () => code +
      "\n  if (installSkillParticles(scope, canvas, ctx, themes, makeScene)) return;\n  " + hook);
  } catch {
    return fitted;
  }
}

async function handle(request, path) {
  const head = request.method === "HEAD";
  // Public bootstrap code and ciphertext can never be shadowed by archive data.
  if (bootstrap.has(path)) return fetch(request, {cache:"no-store"});
  // Legacy entry links still resolve through the gate, even in an active session.
  if (path === "unlock.html") return gate(request, head);
  if (files !== null) {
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
        (skills ? style("skill-view.css") : "") +
        (workshop ? style("flight-lab.css") : "") +
        (router < 0 ? session : "") +
        `<script src="${new URL("assets/protected-ui.js", base).pathname}?v=clarity-1" defer></script>` +
        (portfolio ? script("assets/portfolio-finder.js") : "") +
        (chapters ? script("assets/chapter-tools.js") : "") +
        (pictures ? script("assets/portfolio-viewer.js") : "") +
        (film ? script("assets/reference-film.js") : "") +
        (skills ? script("assets/skill-view.js") : "") +
        (workshop ? script("assets/flight-engine.js") + script("assets/flight-lab.js") : "") +
        `<script src="${new URL("assets/protected-media.js", base).pathname}?v=references-1" defer></script>` + hints;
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

// Publication: 93fbec22e3e41da1b0d1c2b68a3a75eef75c85ab518969b242ddd724383fe428

// Publication: 93fbec22e3e41da1b0d1c2b68a3a75eef75c85ab518969b242ddd724383fe428
