"use strict";

// The decrypted site lives only in this worker's memory. A stopped worker starts
// locked again; neither a key nor a decrypted response enters persistent storage.
const base = new URL(self.registration.scope);
const bootstrap = new Set([
  "protected-worker.js", "protected-unlock.js", "protected-session.js", "assets/protected-ui.js", "assets/industrial.css", "assets/transition-loading.css",
  "assets/flight-lab.css", "assets/flight-engine.js", "assets/flight-lab.js", "assets/stem-plate.svg", "assets/gate-video.js", "assets/gate-background.js", "assets/anfield-anthem.mp4", "assets/anfield-anthem.jpg",
  "protected-site.json", ".nojekyll", "robots.txt",
  "assets/protected-media.js", "assets/reference-media.css", "assets/reference-photography.js", "assets/reference-equipment.js", "assets/reference-stem.js", "assets/references/sources.json", "assets/references/studio-lighting-demo.mp4", "assets/references/drone-hover-poster.jpg", "assets/references/tello-reference.jpg", "assets/references/studio-lighting-demo-poster.jpg", "assets/references/drone-hover.mp4", "assets/references/cosplay-sword-portrait.webp", "assets/references/cosplay-keqing-prop.webp", "assets/references/studio-lighting.webp", "assets/references/drone-programming.jpg", "assets/references/tello-classroom.jpg", "assets/references/cosplay-raiden-costume.webp", "assets/references/drone-components.jpg"
]);
const shells = new Set([
  "index.html", "about.html", "experience.html", "education.html",
  "skills.html", "projects.html", "photography.html", "equipment.html", "stem.html", "contact.html", "sitemap.html", "404.html", "unlock.html"
]);
let files = null;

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
  // Capture the old documents before acknowledging the lock. A replacement
  // page may already be displaying a new challenge by the time we check back.
  const clients = (await self.clients.matchAll({type:"window", includeUncontrolled:true})).filter(inScope);
  port.postMessage({ok:true});
  for (const client of clients) {
    if (client.id !== requester) client.postMessage({type:"LOCKED"});
  }
  // A suspended tab may not react to the broadcast. Navigate only a document
  // from that snapshot that is still present and in the portfolio's scope.
  await new Promise(resolve => setTimeout(resolve, 100));
  await Promise.all(clients.map(async previous => {
    try {
      const client = await self.clients.get(previous.id);
      if (inScope(client)) await client.navigate(client.url);
    } catch {}
  }));
}

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("message", event => {
  const port = event.ports?.[0];
  if (!port) return;
  event.waitUntil((async () => {
    try {
      if (!await trustedSource(event)) { port.postMessage({ok:false, error:"Untrusted client"}); return; }
      const message = event.data;
      if (message?.type === "STATE") port.postMessage({ok:true, unlocked:files !== null});
      else if (message?.type === "UNLOCK") {
        const next = receiveFiles(message.files);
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

async function gate(request, head) {
  try {
    const source = await fetch(new URL("index.html", base), {cache:"no-store", credentials:"same-origin"});
    if (!source.ok) throw new Error("Gate unavailable");
    const body = head ? null : await source.arrayBuffer();
    return response(body, 200, "text/html; charset=utf-8", head, {"X-Portfolio-Locked":"1"});
  } catch {
    return response("<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'><title>Verification required</title><body style='background:#070d18;color:#d9f5ff;font:16px/1.6 system-ui;padding:8vw'><h1>需要人機驗證 / Verification required</h1><p>請連線後重新整理。Reconnect and reload to verify.</p>", 503, "text/html; charset=utf-8", head, {"X-Portfolio-Locked":"1"});
  }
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
    if (/^assets\/skills-0[1-8]\.bin$/.test(path)) return fetch(request);
    const file = files.get(path);
    if (!file) return response("Not found", 404, "text/plain; charset=utf-8", head);
    if (/^(?:audio|video)\//i.test(file.type)) return mediaResponse(request, file, head);
    let body = file.data;
    if (!head && path === "assets/skills-lore-scene.js") body = await skillsRenderer(body);
    if (/\.html$/i.test(path) || /^text\/html(?:;|$)/i.test(file.type)) {
      const source = new TextDecoder("utf-8", {fatal:true}).decode(body);
      const style = name => `<link rel="stylesheet" href="${new URL("assets/" + name, base).pathname}">`;
      const script = file => `<script src="${new URL(file, base).pathname}" defer></script>`;
      // The router prepares the destination's head before swapping content.
      // Other chapters never download the simulator just to display a loader.
      const workshop = path === "stem.html";
      const additions = style("industrial.css") + style("transition-loading.css") +
        (workshop ? style("flight-lab.css") : "") +
        `<script src="${new URL("protected-session.js", base).pathname}?v=human-1" defer></script>` +
        `<script src="${new URL("assets/protected-ui.js", base).pathname}?v=clarity-1" defer></script>` +
        (workshop ? script("assets/flight-engine.js") + script("assets/flight-lab.js") : "") +
        `<script src="${new URL("assets/protected-media.js", base).pathname}?v=references-1" defer></script>`;
      body = /<\/head\s*>/i.test(source) ? source.replace(/<\/head\s*>/i, additions + "</head>") : additions + source;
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
  event.respondWith(path === null ? Promise.resolve(response("Not found", 404, "text/plain; charset=utf-8", request.method === "HEAD")) : handle(request, path));
});

// Publication: 93fbec22e3e41da1b0d1c2b68a3a75eef75c85ab518969b242ddd724383fe428
