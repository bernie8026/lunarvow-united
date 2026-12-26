'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto, randomBytes } = require('node:crypto');
const { encryptArchive } = require('../prepare-protected-site.cjs');
const root = path.resolve(__dirname, '../..');
const source = fs.readFileSync(path.join(root, 'protection/protected-unlock.js'), 'utf8');
const origin = 'https://fixture.test';
const base = origin + '/lunarvow-united/';
const service = 'https://fixture-auth.workers.dev';
const route = service + '/v1/portfolio/verification';
const config = { archiveId: 'synthetic-site-2026', archiveKeyB64: randomBytes(32).toString('base64') };
const settings = { ok: true, sitekey: 'fixture-public-widget', archiveId: config.archiveId, action: 'portfolio_open' };
const grant = { ok: true, archiveId: config.archiveId, key: config.archiveKeyB64 };
const envelope = encryptArchive({ version: 1, files: ['index.html', 'skills.html', 'lunarvow/index.html'].map(name =>
  ({ path: name, type: 'text/html', data: Buffer.from('Synthetic ' + name).toString('base64') })) }, config);
const response = (status, data) => Response.json(data, { status });
const languages = { 'zh-HK': 'zh-tw', en: 'en', 'zh-CN': 'zh-cn', ja: 'ja', ko: 'ko', th: 'th', ru: 'ru' };

async function until(pred) {
  const end = Date.now() + 3000;
  while (!pred() && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 5));
  assert(pred(), 'Timed out waiting for the expected gate transition');
}

// Exercise the complete runtime. Only browser APIs and the two HTTP boundaries
// are synthetic. AES-GCM, gzip decompression and path selection are real.
async function gate({ language = 'en', page = 'skills.html', hash = '#detail', sessionMarker, unlocked = false,
  getSettings, verify, archive, loadError = false, supported = true, width = 320,
  stallRegistration = false, pendingActivation = false, artwork, siteBytes = 0, archiveBlocks = 0 } = {}) {
  function element(extra = {}) {
    return {
      hidden: true, textContent: '', dataset: {}, attributes: {}, handlers: {}, clientWidth: width,
      addEventListener(name, fn) { this.handlers[name] = fn; },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; },
      style: { setProperty() {} }, replaceChildren() {}, remove() {}, close() {}, focus() {}, scrollIntoView() {},
      ...extra,
    };
  }
  const names = ['verification-panel', 'verification-retry', 'gate-challenge', 'gate-status',
    'gate-loading', 'gate-loading-title', 'gate-loading-status', 'gate-loading-amount', 'gate-loading-progress', 'gate-loading-steps',
    'gate-file-count', 'gate-transfer', 'gate-continue'];
  const elements = Object.fromEntries(names.map(name => [name, element()]));
  const reload = elements['verification-reload'] = element({ disabled: true, dataset: { gateCopy: 'reload' } });
  const helpTimers = [];
  if (artwork) elements['gate-poster'] = Object.assign(new EventTarget(), {
    src:'', naturalWidth:0, complete:false,
    hasAttribute(name) { return name === 'src' && !!this.src; },
  });
  const copies = ['title', 'heading', 'intro', 'footer'].map(gateCopy => element({ dataset: { gateCopy } }));
  elements['verification-retry'].dataset.gateCopy = 'retry';
  copies.push(elements['verification-retry'], reload);
  const buttons = Object.keys(languages).map(gateLanguage => element({ dataset: { gateLanguage } }));
  const stages = Array.from({ length: 5 }, () => element());
  const location = new URL(base + page + '?lang=' + language + hash);
  const navigations = [], requests = [], widgets = [], messages = [], scripts = [], storage = new Map();
  location.replace = href => {
    assert.notEqual(href, location.href, 'same-document fragment links must be reloaded');
    navigations.push(href);
  };
  location.reload = () => navigations.push(location.href);
  if (sessionMarker !== undefined) storage.set('portfolio-protected-ended', JSON.stringify(sessionMarker));
  const controller = Object.assign(new EventTarget(), {
    scriptURL: base + 'protected-worker.js',
    postMessage(message, [port]) {
      messages.push(message);
      port.postMessage({ ok: true, unlocked, gateArtwork:artwork === 'current', siteBytes, preloadPort:1, archiveBlocks });
    },
  });
  const registration = Object.assign(new EventTarget(), {
    scope: base, active: pendingActivation ? null : controller,
    installing: pendingActivation ? controller : null,
    update: async () => {},
  });
  class MessageChannel {
    constructor() {
      this.port1 = { close() {}, postMessage: data => queueMicrotask(() => this.port2.onmessage?.({ data })) };
      this.port2 = { close() {}, postMessage: data => queueMicrotask(() => this.port1.onmessage?.({ data })) };
    }
  }
  const context = {
    document: {
      currentScript: { src: base + 'protected-unlock.js' }, documentElement: {},
      handlers: {}, addEventListener(name, fn) { this.handlers[name] = fn; },
      getElementById: id => elements[id] || null, querySelector: () => ({ content: service }),
      querySelectorAll: selector => selector === '[data-loader-step]' ? stages : selector === '[data-gate-copy]' ? copies
        : selector === '[data-gate-language]' ? buttons : [],
      createElement: () => element(),
      head: { append(script) { scripts.push(script.src); queueMicrotask(() => loadError ? script.onerror() : script.onload()); } },
    },
    navigator: {
      serviceWorker: Object.assign(new EventTarget(), {
        controller, register: async () => stallRegistration ? new Promise(() => {}) : registration,
      }),
      get credentials() { throw new Error('Unexpected credential API access'); },
    },
    window: Object.assign(new EventTarget(), { DecompressionStream, turnstile: {
      ready: fn => fn(), render(host, options) { widgets.push(options); return String(widgets.length); }, remove() {},
    } }),
    location, history: { replaceState(_s, _t, target) { location.href = new URL(target, location).href; } },
    isSecureContext: supported, crypto: webcrypto, localStorage: { getItem() { return null; }, setItem() {} },
    sessionStorage: { getItem: key => storage.get(key) ?? null, removeItem: key => storage.delete(key) },
    fetch: async (url, options) => {
      requests.push({ url: url.href, ...options });
      if (url.href === base + 'protected-site.json') return archive ? archive() : response(200, envelope);
      assert.equal(url.href, route);
      if (options.method === 'GET') return getSettings ? getSettings() : response(200, settings);
      return verify ? verify() : response(200, grant);
    },
    requestAnimationFrame: fn => setImmediate(fn), MessageChannel, URL, URLSearchParams, DecompressionStream,
    AbortController, Uint8Array, ArrayBuffer, TextDecoder, TextEncoder, Response, Blob, DOMException, atob, btoa,
    setTimeout(fn, delay) {
      if (delay === 20000) {
        const timer = { run: fn, cancelled: false };
        helpTimers.push(timer);
        return timer;
      }
      if (stallRegistration) return queueMicrotask(fn);
      return setTimeout(fn, delay);
    },
    clearTimeout(timer) {
      if (helpTimers.includes(timer)) timer.cancelled = true;
      else clearTimeout(timer);
    },
  };
  vm.runInNewContext(source, context, { filename: 'protected-unlock.js' });
  const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(setImmediate); };
  await flush();
  return {
    elements, copies, buttons, stages, context, flush, storage, scripts, messages, widgets, requests, navigations, registration,
    reload, helpTimers,
    status: () => elements['gate-status'].textContent,
    phase: () => elements['gate-loading'].dataset.phase,
    retry: () => elements['verification-retry'].handlers.click(),
    complete: (token = 'response-token') => widgets.at(-1).callback(token),
    error: () => elements['gate-status'].dataset.kind === 'error',
  };
}

test('Tab keeps a newly focused verification frame in view without changing the check', async () => {
  const view = await gate();
  const doc = view.context.document;
  const scrolled = [];
  const frame = { scrollIntoView(options) { scrolled.push([options.block, options.inline]); } };
  view.elements['gate-challenge'].contains = node => node === frame;
  const before = view.requests.length;
  const count = view.widgets.length;
  doc.activeElement = view.reload;
  doc.handlers.keydown({key:'Tab', shiftKey:true});
  doc.activeElement = frame;
  await view.flush();
  assert.deepEqual(scrolled, [['nearest', 'nearest']]);
  for (const event of [{key:'Enter'}, {key:'Tab', ctrlKey:true}, {key:'Tab', defaultPrevented:true}]) {
    doc.handlers.keydown(event);
    await view.flush();
  }
  doc.handlers.keydown({key:'Tab'});
  doc.activeElement = view.reload;
  await view.flush();
  assert.equal(scrolled.length, 1);
  assert.equal(view.requests.length, before);
  assert.equal(view.widgets.length, count);
});

test('all published routes show the same verification panel and no credential UI', () => {
  const template = fs.readFileSync(path.join(root, 'protection/index.html'), 'utf8')
    .replaceAll('__BASE_PATH__', '/lunarvow-united/').replaceAll('__AUTH_ORIGIN__', require('../../cloudflare/deployment.json').auth_origin);
  assert.equal(fs.readFileSync(path.join(root, 'docs/protected-unlock.js'), 'utf8'), source);
  assert.doesNotMatch(source, /navigator\.credentials|\/v1\/(?:unlock|passkeys)|site-password/);
  assert.doesNotMatch(template, /<form|<input|password|passkey|密碼|通行密鑰|網站已鎖定|Private portfolio/i);
  assert.match(template, /id="gate-challenge"/);
  assert.match(template, /script-src 'self' https:\/\/challenges\.cloudflare\.com;/);
  assert.match(template, /frame-src https:\/\/challenges\.cloudflare\.com;/);
  const docs = path.join(root, 'docs');
  const pages = fs.readdirSync(docs, { recursive: true }).filter(file => file.endsWith('.html'));
  assert(pages.includes('skills.html') && pages.includes('lunarvow/index.html') && pages.includes('unlock.html'));
  for (const page of pages) assert(fs.readFileSync(path.join(docs, page), 'utf8') === template, page);
});

test('a fresh visit from a plain About URL starts on Home and retains the language', async () => {
  for (const language of ['zh-HK','en']) {
    const view = await gate({page:'about.html', language, hash:''});
    view.complete();
    await until(() => view.navigations.length);
    assert.deepEqual(view.navigations,[base + '?lang=' + language]);
  }
});

test('About section links, rechecks and internal chapter visits stay on About', async () => {
  const about = encryptArchive({version:1, files:['about.html','index.html'].map(name =>
    ({path:name,type:'text/html',data:Buffer.from('Synthetic '+name).toString('base64')}))},config);
  for (const o of [{hash:'#my-story'}, {hash:'&from=chapter'}, {hash:'',unlocked:true},
      {hash:'',sessionMarker:{reason:'ended',time:Date.now(),path:'/lunarvow-united/about.html'}}]) {
    const view = await gate({page:'about.html',archive:()=>response(200,about),...o});
    if (!o.unlocked) view.complete();
    await until(() => view.navigations.length);
    assert.deepEqual(view.navigations,[base+'about.html?lang=en'+o.hash]);
  }
});

test('verification alone opens the requested encrypted page, preserving query strings and fragments', async () => {
  for (const page of ['', 'skills.html', 'lunarvow/', 'unlock.html', 'not-present.html']) {
    const view = await gate({ page });
    assert.equal(view.requests.length, 1);
    assert.equal(view.widgets.length, 1);
    assert.equal(view.widgets[0].sitekey, settings.sitekey);
    assert.equal(view.widgets[0].cData, config.archiveId);
    assert.equal(view.widgets[0].action, settings.action);
    assert.equal(view.widgets[0]['response-field'], false);
    assert.equal(view.widgets[0].size, 'flexible');
    view.complete(); view.complete();
    await until(() => view.navigations.length);
    const expected = ['unlock.html', 'not-present.html'].includes(page) ? 'index.html' : page;
    assert.deepEqual(view.navigations, [base + expected + '?lang=en#detail']);
    assert.deepEqual(view.requests.map(r => r.url), [route, route, base + 'protected-site.json']);
    assert.deepEqual(JSON.parse(view.requests[1].body), { token: 'response-token', archiveId: config.archiveId });
    assert.equal(view.requests[1].credentials, 'omit');
    assert.equal(view.requests[1].cache, 'no-store');
    assert.deepEqual(view.messages.map(m => m.type), ['STATE', 'UNLOCK']);
    assert.equal(new TextDecoder().decode(view.messages[1].files[1].data), 'Synthetic skills.html');
    assert.equal(view.storage.size, 0);
  }
});

test('a different script, scope or inactive controller cannot receive a verification or the archive', async () => {
  for (const change of ['script', 'scope', 'inactive', 'lost']) {
    const view = await gate();
    const sw = view.context.navigator.serviceWorker;
    if (change === 'script') sw.controller.scriptURL = origin + '/unrelated.js';
    if (change === 'scope') view.registration.scope = origin + '/';
    if (change === 'inactive') sw.controller = { ...sw.controller };
    if (change === 'lost') sw.controller = null;
    view.complete();
    await until(view.error);
    assert.equal(view.requests.length, 1);
    assert.deepEqual(view.messages.map(m => m.type), ['STATE']);
  }
});

test('a current session resumes without fetching any verification code or archive', async () => {
  const view = await gate({ unlocked: true });
  assert.equal(view.requests.length, 0);
  assert.equal(view.scripts.length, 0);
  assert.deepEqual(view.navigations, [base + 'skills.html?lang=en#detail']);
});

test('no challenge is rendered until the service is ready and no token is sent automatically', async () => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const view = await gate({ getSettings: () => wait });
  assert.equal(view.phase(), 'preparing');
  assert.equal(view.scripts.length, 0);
  assert.equal(view.widgets.length, 0);
  release(response(200, settings)); await view.flush();
  assert.equal(view.phase(), 'ready');
  assert.deepEqual(view.scripts, ['https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit']);
  assert.equal(view.requests.length, 1);
});

test('failed settings, script loading and unsupported contexts do not expose content', async () => {
  for (const options of [
    { getSettings: () => { throw new TypeError('offline'); } }, { getSettings: () => response(503, {ok:false}) },
    { getSettings: () => response(200, {ok:true}) }, { getSettings: () => new Response('broken') },
    { loadError: true }, { supported: false },
  ]) {
    const view = await gate(options);
    assert(view.error());
    assert.equal(view.elements['verification-retry'].hidden, options.supported === false);
    assert.equal(view.widgets.length, 0);
    assert(!view.messages.some(m => m.type === 'UNLOCK'));
  }
});

test('a stalled service worker registration offers a retry without loading the challenge', async () => {
  const view = await gate({ stallRegistration: true });
  assert(view.error());
  assert.equal(view.elements['verification-retry'].hidden, false);
  assert.equal(view.requests.length, 0);
  assert.equal(view.scripts.length, 0);
});

test('an early controllerchange waits for activation of that exact worker', async () => {
  const view = await gate({ pendingActivation: true });
  const workers = view.context.navigator.serviceWorker;
  const pending = view.registration.installing;
  workers.dispatchEvent(new Event('controllerchange'));
  // Identical script URLs on two different controllers must never be enough.
  view.registration.active = { scriptURL: pending.scriptURL };
  pending.dispatchEvent(new Event('statechange'));
  await view.flush();
  assert.equal(view.messages.length, 0);
  assert.equal(view.requests.length, 0);
  view.registration.active = pending;
  view.registration.installing = null;
  pending.dispatchEvent(new Event('statechange'));
  await view.flush();
  assert.equal(view.phase(), 'ready');
  assert.equal(view.messages.length, 1);
  assert.equal(view.messages[0].type, 'STATE');
  assert.equal(view.widgets.length, 1);
  assert.equal(view.requests.length, 1);
  assert.equal(view.requests[0].method, 'GET');
});

test('an interrupted legacy poster recovers on takeover without replacing a loaded poster', async () => {
  const jpg = base + 'assets/anfield-anthem.jpg';
  const webp = base + 'assets/anfield-anthem.webp';
  for (const timing of ['before','during','loaded']) {
    const view = await gate({artwork:'legacy'});
    const poster = view.elements['gate-poster'];
    assert.equal(poster.src, jpg);
    if (timing === 'before') { poster.complete = true; poster.dispatchEvent(new Event('error')); }
    if (timing === 'loaded') { poster.complete = true; poster.naturalWidth = 910; }
    const workers = view.context.navigator.serviceWorker;
    view.registration.active = workers.controller = Object.assign(new EventTarget(), {
      scriptURL:workers.controller.scriptURL,
    });
    workers.dispatchEvent(new Event('controllerchange'));
    if (timing === 'during') {
      assert.equal(poster.src, jpg, 'no second download while the first is pending');
      poster.dispatchEvent(new Event('error'));
    }
    assert.equal(poster.src, timing === 'loaded' ? jpg : webp);
    poster.dispatchEvent(new Event('error'));
    assert.equal(poster.src, timing === 'loaded' ? jpg : webp);
    assert.equal(view.widgets.length, 1);
    assert.deepEqual(view.navigations, []);
  }
  const current = await gate({artwork:'current'});
  const poster = current.elements['gate-poster'];
  assert.equal(poster.src, webp);
  poster.dispatchEvent(new Event('error'));
  poster.dispatchEvent(new Event('error'));
  assert.equal(poster.src, jpg);
});

test('a new controller can answer a dropped initial state check, never the old reply', async () => {
  const view = await gate({pendingActivation:true});
  const workers = view.context.navigator.serviceWorker;
  const first = workers.controller;
  const replacement = Object.assign(new EventTarget(), {
    scriptURL:first.scriptURL,
    postMessage:first.postMessage,
  });
  let late;
  first.postMessage = (message, [port]) => {
    assert.equal(message.type, 'STATE');
    late = port;
  };
  view.registration.active = first;
  view.registration.installing = null;
  first.dispatchEvent(new Event('statechange'));
  await view.flush();
  assert(late);
  workers.controller = replacement;
  view.registration.installing = replacement;
  workers.dispatchEvent(new Event('controllerchange'));
  await view.flush();
  assert.equal(view.messages.length, 0);
  assert.equal(view.requests.length, 0);
  view.registration.active = replacement;
  view.registration.installing = null;
  replacement.dispatchEvent(new Event('statechange'));
  await view.flush();
  late.postMessage({ok:true, unlocked:true});
  await view.flush();
  assert.deepEqual(view.messages.map(m => m.type), ['STATE']);
  assert.deepEqual(view.requests.map(r => r.method), ['GET']);
  assert.equal(view.widgets.length, 1);
  assert.equal(view.phase(), 'ready');
  assert.deepEqual(view.navigations, []);
});

test('a returning locked preload worker finishes its update before a fresh challenge is shown', async () => {
  const view = await gate({pendingActivation:true,siteBytes:36617412});
  const workers = view.context.navigator.serviceWorker, previous = workers.controller;
  const next = Object.assign(new EventTarget(), {
    scriptURL:previous.scriptURL,postMessage:previous.postMessage
  });
  let updates = 0;
  view.registration.update = async () => {
    updates++;
    view.registration.installing = next;
    view.registration.dispatchEvent(new Event('updatefound'));
  };
  previous.postMessage = (message,[port]) => {
    assert.equal(message.type,'STATE');
    port.postMessage({ok:true,unlocked:false,siteBytes:36617412,preloadPort:1});
  };
  view.registration.active = previous;
  view.registration.installing = null;
  previous.dispatchEvent(new Event('statechange'));
  await view.flush();
  assert.equal(updates,1);
  assert.equal(view.requests.length,0);
  assert.equal(view.widgets.length,0);
  workers.controller = next;
  workers.dispatchEvent(new Event('controllerchange'));
  await view.flush();
  assert.equal(view.requests.length,0,'an installing worker cannot receive the archive');
  view.registration.active = next;
  view.registration.installing = null;
  next.dispatchEvent(new Event('statechange'));
  await view.flush();
  assert.deepEqual(view.messages.map(item=>item.type),['STATE']);
  assert.deepEqual(view.requests.map(item=>item.method),['GET']);
  assert.equal(view.widgets.length,1);
  assert.equal(view.phase(),'ready');
});

test('a returning block worker checks for a new asset list before the first challenge', async () => {
  const view = await gate({pendingActivation:true, siteBytes:17400, archiveBlocks:1});
  const workers = view.context.navigator.serviceWorker, active = workers.controller;
  const next = Object.assign(new EventTarget(), {
    scriptURL:active.scriptURL,
    postMessage(message, [port]) {
      assert.equal(message.type, 'STATE');
      port.postMessage({ok:true, unlocked:false, siteBytes:17600, archiveBlocks:1});
    },
  });
  let publish;
  view.registration.update = () => new Promise(resolve => { publish = resolve; });
  view.registration.active = active;
  view.registration.installing = null;
  active.dispatchEvent(new Event('statechange'));
  await view.flush();
  assert.equal(typeof publish, 'function');
  assert.equal(view.requests.length, 0);
  assert.equal(view.widgets.length, 0);
  view.registration.installing = next;
  publish(view.registration);
  await view.flush();
  assert.equal(view.widgets.length, 0);
  view.registration.installing = null;
  workers.controller = view.registration.active = next;
  workers.dispatchEvent(new Event('controllerchange'));
  await view.flush();
  assert.deepEqual(view.requests.map(r => r.method), ['GET']);
  assert.equal(view.widgets.length, 1);
  assert.equal(view.phase(), 'ready');
});

test('an unlocked visit keeps its existing worker and an unchanged one needs no takeover', async () => {
  for (const unlocked of [true, false]) {
    const view = await gate({pendingActivation:true, siteBytes:17600, archiveBlocks:1, unlocked});
    const active = view.context.navigator.serviceWorker.controller;
    let updates = 0;
    view.registration.update = async () => { updates++; return view.registration; };
    view.registration.active = active;
    view.registration.installing = null;
    active.dispatchEvent(new Event('statechange'));
    await view.flush();
    assert.equal(updates, unlocked ? 0 : 1);
    assert.deepEqual(view.messages.map(m => m.type), ['STATE']);
    assert.equal(view.widgets.length, unlocked ? 0 : 1);
    assert.equal(view.navigations.length, unlocked ? 1 : 0);
  }
});

test('an unavailable or stalled update can be retried without spending a challenge', async () => {
  for (const stalled of [false, true]) {
    const view = await gate({pendingActivation:true, siteBytes:17400, archiveBlocks:1});
    const active = view.context.navigator.serviceWorker.controller;
    const schedule = view.context.setTimeout;
    view.context.setTimeout = (fn, ms) => ms === 6000 ? setImmediate(fn) : schedule(fn, ms);
    view.registration.update = async () => {
      if (stalled) return new Promise(() => {});
      throw new Error('Network unavailable');
    };
    view.registration.active = active;
    view.registration.installing = null;
    active.dispatchEvent(new Event('statechange'));
    await view.flush();
    assert(view.error());
    assert.equal(view.requests.length, 0);
    assert.equal(view.widgets.length, 0);
    assert.equal(view.elements['verification-retry'].hidden, false);
    view.registration.update = async () => view.registration;
    view.retry();
    await view.flush();
    assert.deepEqual(view.requests.map(r => r.method), ['GET']);
    assert.equal(view.widgets.length, 1);
  }
});

test('a second controller change leaves a visible retry instead of a loop', async () => {
  const view = await gate({pendingActivation:true});
  const workers = view.context.navigator.serviceWorker;
  const first = workers.controller;
  const calls = [];
  const change = (message, [port]) => {
    calls.push(message.type);
    const next = Object.assign(new EventTarget(), {
      scriptURL:first.scriptURL,
      postMessage:calls.length === 1 ? change : firstReply,
    });
    view.registration.active = workers.controller = next;
    workers.dispatchEvent(new Event('controllerchange'));
    port.postMessage({ok:true, unlocked:true});
  };
  const firstReply = first.postMessage;
  first.postMessage = change;
  view.registration.active = first;
  view.registration.installing = null;
  first.dispatchEvent(new Event('statechange'));
  await view.flush();
  assert.deepEqual(calls, ['STATE','STATE']);
  assert(view.error());
  assert.equal(view.elements['verification-retry'].hidden, false);
  assert.equal(view.messages.length, 0);
  assert.equal(view.requests.length, 0);
  assert.deepEqual(view.navigations, []);
  view.retry();
  await view.flush();
  assert.equal(view.phase(), 'ready');
  assert.equal(view.widgets.length, 1);
});

test('controller changes while unlocking cannot replay a proof or send files to another worker', async () => {
  const view = await gate();
  const workers = view.context.navigator.serviceWorker;
  const first = workers.controller;
  const replacement = Object.assign(new EventTarget(), {
    scriptURL:first.scriptURL,
    postMessage:first.postMessage,
  });
  first.postMessage = (message, [port]) => {
    assert.equal(message.type, 'UNLOCK');
    view.registration.active = workers.controller = replacement;
    workers.dispatchEvent(new Event('controllerchange'));
    port.postMessage({ok:true});
  };
  view.complete();
  await until(view.error);
  assert.deepEqual(view.messages.map(m => m.type), ['STATE']);
  assert.deepEqual(view.requests.map(r => r.method ?? 'GET'), ['GET','POST','GET']);
  assert.deepEqual(view.navigations, []);
});

test('challenge failures, expired checks and loading failures have distinct messages', async () => {
  for (const [code, state] of [
    ['300010', 'rejected'], [600010, 'rejected'], ['110600', 'expired'], [110620, 'expired'],
    ['200500', 'unavailable'], [undefined, 'unavailable'],
  ]) {
    const view = await gate({language: 'zh-HK'});
    assert.equal(view.widgets[0]['error-callback'](code), true);
    assert.equal(view.phase(), state);
    assert(view.error());
    assert.equal(view.elements['verification-retry'].hidden, false);
    assert.equal(view.requests.length, 1);
    assert.equal(view.navigations.length, 0);
  }
});

test('expiry, timeout and widget failure require a fresh challenge and invalidate late callbacks', async () => {
  for (const event of ['expired-callback', 'timeout-callback', 'error-callback']) {
    const view = await gate();
    view.widgets[0][event]();
    assert(view.error());
    view.retry(); await view.flush();
    assert.equal(view.widgets.length, 2);
    view.widgets[0].callback('old-response'); await view.flush();
    assert.equal(view.requests.filter(r => r.method === 'POST').length, 0);
    view.complete(); await until(() => view.navigations.length);
  }
});

test('a verification rate limit uses the remaining server window without resubmitting', async () => {
  for (const language of Object.keys(languages)) {
    let attempts = 0;
    const view = await gate({language, verify: () => ++attempts === 1
      ? response(429, {ok:false, code:'rate_limited', retryAfterSeconds:17}) : response(200, grant)});
    const button = view.elements['verification-retry'];
    let clock = 5000, tick;
    view.context.Date = {now: () => clock};
    const schedule = view.context.setTimeout;
    view.context.setTimeout = (fn, delay) => {
      if (delay > 0 && delay <= 1000) { tick = fn; return; }
      return schedule(fn, delay);
    };
    view.complete();
    await until(view.error);
    assert.equal(button.attributes['aria-disabled'], 'true');
    assert.match(button.textContent, /0:17$/);
    const label = button.attributes['aria-label'], status = view.status();
    clock += 4800;
    tick();
    assert.match(button.textContent, /0:13$/);
    assert.equal(button.attributes['aria-label'], label);
    assert.equal(view.status(), status, 'the live status does not announce individual seconds');
    view.retry();
    await view.flush();
    assert.equal(view.widgets.length, 1);
    assert.equal(view.requests.length, 2);
    view.buttons.find(b => b.dataset.gateLanguage !== language).handlers.click();
    assert.match(button.textContent, /0:13$/, 'switching languages keeps the same deadline');
    assert.notEqual(button.attributes['aria-label'], label);
    clock += 12199;
    tick();
    assert.match(button.textContent, /0:01$/);
    view.retry();
    assert.equal(view.requests.length, 2);
    clock++;
    tick();
    assert.equal(button.attributes['aria-disabled'], undefined);
    assert.equal(view.elements['verification-panel'].dataset.state, 'retryReady');
    assert.equal(view.requests.length, 2, 'the timer cannot restart a challenge');
    assert.equal(view.navigations.length, 0);
    view.retry();
    await view.flush();
    assert.equal(view.widgets.length, 2);
    view.widgets[0].callback('stale');
    assert.equal(view.requests.length, 3);
    view.complete('fresh-response');
    await until(() => view.navigations.length);
    assert.equal(attempts, 2);
    assert.equal(new URL(view.navigations[0]).hash, '#detail');
  }
});

test('an absent or invalid retry duration adds no client wait', async () => {
  for (const seconds of [undefined, null, 0, -1, 61, 1.25, '12']) {
    const view = await gate({verify: () => response(429, {ok:false, code:'rate_limited', retryAfterSeconds:seconds})});
    view.complete();
    await until(view.error);
    assert.equal(view.elements['verification-retry'].attributes['aria-disabled'], undefined);
    view.retry();
    await view.flush();
    assert.equal(view.widgets.length, 2);
    assert.equal(view.requests.length, 3);
  }
});

test('a delayed wake-up does not repeat the wait or require a timer tick before a manual retry', async () => {
  const view = await gate({verify: () => Response.json({ok:false, code:'rate_limited'}, {
    status:429, headers:{'Retry-After':'60'},
  })});
  let clock = 10000;
  view.context.Date = {now: () => clock};
  view.complete();
  await until(view.error);
  assert.match(view.elements['verification-retry'].textContent, /1:00$/);
  clock += 120000;
  view.retry();
  await view.flush();
  assert.equal(view.widgets.length, 2);
  assert.equal(view.elements['verification-retry'].attributes['aria-disabled'], undefined);
  assert.deepEqual(view.requests.map(r => r.method), ['GET','POST','GET']);
});

test('malformed, denied, unavailable or wrong-archive grants never start a download', async () => {
  for (const verify of [
    () => response(403, {ok:false,code:'verification_failed'}), () => response(429, {ok:false,code:'rate_limited'}),
    () => response(503, {ok:false}), () => response(200, {...grant, archiveId:'other'}),
    () => response(200, {...grant, key:'bad'}), () => { throw new DOMException('Timed out', 'AbortError'); },
  ]) {
    const view = await gate({ verify });
    view.complete(); await until(view.error);
    assert.equal(view.elements['gate-loading'].hidden, true);
    assert.equal(view.elements['verification-retry'].hidden, false);
    assert.equal(view.requests.length, 2);
    assert.deepEqual(view.messages.map(m => m.type), ['STATE']);
    assert.equal(view.navigations.length, 0);
  }
});

test('wrong generation, modified ciphertext and archive network errors require fresh verification', async () => {
  for (const archive of [
    () => response(200, {...envelope, archiveId:'other'}), () => response(503, {}),
    () => response(200, {...envelope, ciphertext: Buffer.alloc(32).toString('base64')}),
  ]) {
    let first = true;
    const view = await gate({ archive: () => first ? archive() : response(200, envelope) });
    view.complete(); await until(view.error);
    assert.deepEqual(view.messages.map(m => m.type), ['STATE']);
    assert.equal(view.navigations.length, 0);
    first = false; view.retry(); await view.flush();
    view.complete('second-response'); await until(() => view.navigations.length);
    assert.equal(view.requests.filter(r => r.method === 'POST').length, 2);
  }
});

test('large encrypted payloads yield without handing off partial files or losing padding bytes', async () => {
  // Include whole quartets, both kinds of padding and the end of a slice.
  const lengths = [0, 98303, 98304, 98305, 196610, 410151];
  const samples = lengths.map(length => randomBytes(length));
  const files = samples.map((sample, i) => ({
    path:i ? 'assets/' + i + '.bin' : 'index.html', type:i ? 'application/octet-stream' : 'text/html',
    data:sample.toString('base64'),
  }));
  const full = encryptArchive({version:1, files}, config);
  const view = await gate({archive:() => response(200, full)});
  const pauses = [];
  let time = 0;
  view.context.window.performance = {now:() => time += 9};
  view.context.window.scheduler = {yield:async () => {
    pauses.push([view.phase(), view.messages.length, view.navigations.length]);
    await new Promise(setImmediate);
  }};
  view.complete();
  await until(() => view.navigations.length || view.error());
  assert.equal(view.navigations.length, 1);
  for (const phase of ['decrypting','unpacking']) assert(pauses.some(p => p[0] === phase));
  assert(pauses.every(([, messages, navigations]) => messages === 1 && !navigations));
  assert.deepEqual(view.messages.map(m => m.type), ['STATE','UNLOCK']);
  const result = view.messages[1].files;
  assert.equal(result.length, files.length);
  for (const [i, file] of result.entries()) {
    assert.equal(file.path, files[i].path);
    assert.deepEqual(Buffer.from(file.data), samples[i]);
  }
  assert.deepEqual(view.requests.map(r => r.url), [route, route, base + 'protected-site.json']);
  assert.equal(view.storage.size, 0);
});

test('a damaged final block or padding in the middle never opens partial content', async () => {
  const prefix = 'A'.repeat(262144);
  for (const bad of [prefix + 'A', prefix + 'AB!?', prefix.slice(0, -1) + '=AAAA', prefix + ' AA=',
    'QQ\n==', 'A\tA==', 'AAA\fA', 'A\rAA=', 'AA-A', 'AA_A', 'AB=Z', 'AB===', 'AB\u00a0==']) {
    const full = encryptArchive({version:1, files:[
      {path:'index.html', type:'text/html', data:'QUJD'},
      {path:'asset.bin', type:'application/octet-stream', data:bad},
    ]}, config);
    const view = await gate({archive:() => response(200, full)});
    view.complete();
    await until(() => view.error() || view.navigations.length);
    assert.equal(view.navigations.length, 0);
    assert.deepEqual(view.messages.map(m => m.type), ['STATE']);
    assert.equal(view.elements['verification-retry'].hidden, false);
  }
});

test('a replacement worker during unpacking receives neither files nor a replayed proof', async () => {
  const view = await gate();
  const workers = view.context.navigator.serviceWorker;
  const prior = workers.controller;
  let time = 0, changed = false;
  view.context.window.performance = {now:() => time += 9};
  view.context.window.scheduler = {yield:async () => {
    if (view.phase() !== 'unpacking' || changed) return;
    changed = true;
    view.registration.active = workers.controller = Object.assign(new EventTarget(), {
      scriptURL:prior.scriptURL,
      postMessage:prior.postMessage,
    });
    workers.dispatchEvent(new Event('controllerchange'));
  }};
  view.complete();
  await until(() => view.error() || view.navigations.length);
  assert(changed);
  assert.equal(view.navigations.length, 0);
  assert.deepEqual(view.messages.map(m => m.type), ['STATE']);
  assert.deepEqual(view.requests.map(r => r.method ?? 'GET'), ['GET','POST','GET']);
  assert.equal(view.elements['verification-retry'].hidden, false);
});

test('entry cannot hang on a suspended animation frame, and an unclaimed port never gets the archive', async () => {
  const view = await gate({siteBytes:36617412});
  const sent = [], timers = [];
  view.context.requestAnimationFrame = () => 0;
  const schedule = view.context.setTimeout;
  view.context.setTimeout = (fn,ms) => {
    if (ms === 4000) { timers.push(fn); return; }
    return schedule(fn,ms === 100 ? 1 : ms);
  };
  view.registration.active.postMessage = (message,[port,...buffers]) => {
    sent.push({message,port,buffers});
    if (message.type === 'UNLOCK') port.postMessage({ok:true});
  };
  view.complete();
  await until(() => timers.length);
  assert.equal(view.phase(),'gathering');
  assert.deepEqual(Object.keys(sent[0].message),['type']);
  assert.equal(sent[0].message.type,'PREPARE_PORT');
  assert.equal(sent[0].buffers.length,0);
  timers[0]();
  await until(() => view.navigations.length);
  sent[0].port.postMessage({type:'SITE_READY'});
  await view.flush();
  assert.equal(sent.length,2);
  assert.equal(sent[1].buffers.length,3);
  assert.equal(sent[1].message.type,'UNLOCK');
  assert.equal(view.navigations.length,1);
  assert.equal(view.requests.filter(r=>r.method==='POST').length,1);
  assert.equal(view.requests.filter(r=>r.url.endsWith('protected-site.json')).length,1);
});

test('a stalled preload reports a reconnect, resumes once when online and opens only after confirmation', async () => {
  const view = await gate({siteBytes:36617412,language:'zh-HK'});
  const offered = [], replies = [];
  let connection;
  view.registration.active.postMessage = (message,[port]) => {
    offered.push(message.type);
    connection = port;
    port.onmessage = event => replies.push(event.data);
    port.postMessage({type:'SITE_READY'});
  };
  view.complete();
  await until(() => replies.length);
  assert.deepEqual(offered,['PREPARE_PORT']);
  assert.equal(replies[0].type,'UNLOCK');
  assert.equal(replies[0].files.length,3);
  assert.equal(replies[0].windowRetry,1);
  const progress = {type:'SITE_PROGRESS',loaded:3000,total:36617412,count:2,items:174};
  connection.postMessage(progress);
  connection.postMessage({type:'SITE_RETRYING'});
  await view.flush();
  assert.equal(view.phase(),'reconnecting');
  assert.match(view.elements['gate-loading-status'].textContent,/重新連線/);
  assert.equal(view.elements['gate-file-count'].textContent,'檔案 2 / 174');
  connection.postMessage({...progress,count:3,loaded:4000});
  await view.flush();
  assert.equal(view.phase(),'gathering');
  connection.postMessage({type:'SITE_PAUSED',missing:171});
  await view.flush();
  assert.equal(view.phase(),'interrupted');
  assert.equal(view.elements['gate-continue'].hidden,false);
  assert.equal(view.navigations.length,0);
  view.context.window.dispatchEvent(new Event('online'));
  view.context.window.dispatchEvent(new Event('online'));
  view.elements['gate-continue'].handlers.click();
  await view.flush();
  assert.deepEqual(replies.slice(1),['RETRY']);
  assert.equal(view.elements['gate-continue'].hidden,true);
  connection.postMessage({...progress,count:174,loaded:progress.total});
  await view.flush();
  assert.equal(view.elements['gate-loading-amount'].textContent,'99%');
  assert.equal(view.navigations.length,0);
  connection.postMessage({ok:true});
  await until(() => view.navigations.length);
  assert.equal(view.elements['gate-loading-amount'].textContent,'100%');
  assert.equal(view.requests.filter(r=>r.method==='POST').length,1);
});

test('a lost archive block keeps the same receipt, grant and page and needs a complete reply', async () => {
  const view = await gate({siteBytes:17600,archiveBlocks:1,language:'zh-HK'});
  // Use real structured cloning so clearing the sender's scratch buffer
  // cannot affect what the receiver sees.
  view.context.MessageChannel = MessageChannel;
  const timers = [], packets = [];
  const ticket = 'd36bb3fc-d964-4adf-a540-f63ec4c07e47';
  const schedule = view.context.setTimeout;
  view.context.setTimeout = (fn,ms) => {
    if (ms === 1800) { timers.push(fn); return; }
    return schedule(fn,ms);
  };
  let connection;
  view.registration.active.postMessage = (message,ports=[]) => {
    if (message.type === 'ARCHIVE_BLOCK') {
      packets.push(message);
      assert.equal(ports.length,1);
      assert.notEqual(ports[0],connection);
      connection.close();
      connection = ports[0];
      return;
    }
    assert.equal(message.type,'OPEN_BUNDLE');
    assert.deepEqual(Object.keys(message).sort(),['page','preload','size','type','windowRetry']);
    assert.equal(message.page,'skills.html');
    assert.equal(ports.length,1);
    connection = ports[0];
    connection.onmessage = e => packets.push(e.data);
    connection.postMessage({type:'ARCHIVE_NEXT',ticket,offset:0});
  };
  view.complete();
  await until(()=>packets.length===1);
  assert.equal(view.elements['gate-file-count'].textContent,'傳送 1 / 1');
  assert.equal(packets[0].type,'ARCHIVE_BLOCK');
  assert(packets[0].block instanceof ArrayBuffer);
  assert.equal(packets[0].ticket,ticket);
  timers[0]();
  await until(()=>packets.length===2);
  assert.equal(packets[1].ticket,ticket);
  assert.equal(packets[1].offset,0);
  assert.equal(typeof packets[1].block,'string');
  assert(Buffer.from(packets[0].block).equals(Buffer.from(packets[1].block,'base64')));
  connection.postMessage({type:'ARCHIVE_RECEIVED'});
  connection.postMessage({type:'SITE_PROGRESS',loaded:0,total:17600,items:174,count:0});
  await until(()=>view.phase()==='gathering');
  assert.equal(view.elements['gate-file-count'].textContent,'檔案 0 / 174');
  assert.deepEqual(view.navigations,[]);
  connection.postMessage({ok:true,prepared:true,hasPage:true});
  await until(()=>view.navigations.length===1);
  assert.deepEqual(view.navigations,[base+'skills.html?lang=zh-HK#detail']);
  assert.deepEqual(view.requests.map(r=>r.method ?? 'GET'),['GET','POST','GET']);
  assert.equal(view.storage.size,0);
  assert.equal(view.elements['gate-loading-amount'].textContent,'100%');
  connection.close();
});

test('a stale controller, invalid offset or premature success cannot release a bundle', async () => {
  for (const cause of ['offset','success','controller','leave']) {
    const view = await gate({siteBytes:500,archiveBlocks:1});
    let connection;
    const blocks = [];
    const workers = view.context.navigator.serviceWorker;
    workers.controller.postMessage = (msg,[port]) => {
      assert.equal(msg.type,'OPEN_BUNDLE');
      connection = port;
      port.onmessage = e => blocks.push(e.data);
    };
    view.complete();
    await until(()=>connection);
    if (cause==='controller') {
      workers.controller = null;
      workers.dispatchEvent(new Event('controllerchange'));
    } else if (cause==='leave') view.context.window.dispatchEvent(new Event('pagehide'));
    else if (cause==='success') connection.postMessage({ok:true,prepared:true,hasPage:true});
    else connection.postMessage({type:'ARCHIVE_NEXT',ticket:'0'.repeat(36),offset:49152});
    await until(view.error);
    await view.flush();
    assert.deepEqual(blocks,['CANCEL']);
    assert.match(view.status(),/P04/);
    assert(!view.status().includes(config.archiveId));
    assert.equal(view.navigations.length,0);
    assert.equal(view.requests.filter(r=>r.method==='POST').length,1);
  }
});

test('a missing receipt after transferring the files fails closed without resending them', async () => {
  const view = await gate({siteBytes:36617412});
  const received = [], calls = [];
  const schedule = view.context.setTimeout;
  view.context.setTimeout = (fn,ms) => schedule(fn,ms === 10000 ? 10 : ms);
  view.registration.active.postMessage = (message,[port]) => {
    calls.push(message.type);
    port.onmessage = e => received.push(e.data.type || e.data);
    port.postMessage({type:'SITE_READY'});
  };
  view.complete();
  await until(view.error);
  assert.deepEqual(calls,['PREPARE_PORT']);
  assert.deepEqual(received,['UNLOCK','CANCEL']);
  assert.equal(view.elements['verification-retry'].hidden,false);
  assert.deepEqual(view.navigations,[]);
});

test('the loader reports verification first, then real bytes or percentages', async () => {
  for (const known of [false, true]) {
    const data = Buffer.from(JSON.stringify(envelope));
    let verify, stream;
    const view = await gate({ language: 'zh-HK', verify: () => new Promise(resolve => { verify = resolve; }),
      archive: () => new Response(new ReadableStream({start(c) { stream = c; c.enqueue(data.subarray(0, 21)); }}),
        {headers:known ? {'Content-Length': String(data.length)} : {}}) });
    view.complete();
    assert.equal(view.phase(), 'authenticating');
    assert.equal(view.elements['gate-loading'].hidden, false);
    assert.equal(view.elements['gate-loading-title'].textContent, '載入作品集');
    assert.equal(view.stages[0].attributes['aria-current'], 'step');
    verify(response(200, grant));
    const amount = view.elements['gate-loading-amount'];
    await until(() => amount.textContent === (known ? Math.floor(2100/data.length) + '%' : '21 B'));
    assert.equal(view.phase(), 'downloading');
    assert.equal(view.stages[1].attributes['aria-current'], 'step');
    assert.equal(view.elements['gate-loading-progress'].attributes['aria-valuenow'], known ? String(Math.floor(2100/data.length)) : undefined);
    stream.enqueue(data.subarray(21)); stream.close();
    await until(() => view.navigations.length);
    assert.equal(view.phase(), 'opening');
  }
});

test('bursts paint the latest byte count once and discard frames left over from an interrupted transfer', async () => {
  for (const known of [false, true]) {
    let stream;
    const view = await gate({
      archive: () => new Response(new ReadableStream({ start(controller) { stream = controller; } }),
        { headers: known ? { 'Content-Length': '200' } : {} }),
    });
    view.complete();
    await until(() => stream);
    const frames = [], original = view.context.requestAnimationFrame;
    view.context.requestAnimationFrame = draw => frames.push(draw);
    const amount = view.elements['gate-loading-amount'];
    const progress = view.elements['gate-loading-progress'];
    for (let i = 0; i < 100; i++) stream.enqueue(Uint8Array.of(65));
    await view.flush();
    assert.equal(frames.length, 1);
    frames.shift()();
    assert.equal(amount.textContent, known ? '50%' : '100 B');
    assert.equal(progress.attributes['aria-valuenow'], known ? '50' : undefined);
    stream.enqueue(Uint8Array.of(66));
    await view.flush();
    assert.equal(frames.length, 1);
    view.context.requestAnimationFrame = original;
    stream.error(new TypeError('Interrupted test stream'));
    await until(() => view.error());
    frames.shift()();
    assert.equal(view.phase(), 'failed');
    assert.equal(progress.attributes['aria-valuenow'], undefined);
    assert.equal(amount.textContent, '');
    assert.equal(view.navigations.length, 0);
    assert.equal(view.requests.filter(request => request.method === 'POST').length, 1);
  }
});

test('the forced recheck marker disappears without rewriting the original language or section', async () => {
  for (const [query,expected] of [
    ['&lv-recheck=1#drone-reference','#drone-reference'],
    ['&ref=sample%20text&lv-recheck=1#flight-lab','&ref=sample%20text#flight-lab'],
    ['&lv-recheck=10#flight-lab','&lv-recheck=10#flight-lab'],
    ['&lv-recheck=1&ref=link#flight-lab','&lv-recheck=1&ref=link#flight-lab']
  ]) {
    const view = await gate({language:'ja',page:'stem.html',hash:query});
    assert.equal(view.context.location.href,base+'stem.html?lang=ja'+expected);
    assert.equal(view.navigations.length,0);
    assert.equal(view.widgets.length,1);
    assert.equal(view.requests.length,1);
  }
});

test('seven languages update the widget, retry and status text without reusing old proofs', async () => {
  const view = await gate({ language:'zh-HK', width: 260, hash:'#passkey-setup=retired' });
  assert.equal(view.context.location.hash, '');
  for (const button of view.buttons) {
    button.handlers.click();
    const language = button.dataset.gateLanguage;
    assert.equal(view.context.document.documentElement.lang, language);
    assert.equal(view.widgets.at(-1).language, languages[language]);
    assert.equal(view.widgets.at(-1).size, 'compact');
    assert(view.status());
    assert(view.copies.every(node => node.textContent));
    assert.equal(view.buttons.filter(b => b.attributes['aria-pressed'] === 'true').length, 1);
  }
  view.widgets[0].callback('late');
  assert.equal(view.requests.length, 1);
  for (const language of ['constructor', 'toString', '__proto__', 'invalid']) {
    assert.equal((await gate({language})).context.document.documentElement.lang, 'zh-HK');
  }
});

test('help for a silent widget only restarts verification on an explicit request', async () => {
  const view = await gate({ page: 'skills.html', hash: '#detail' });
  const initial = view.context.location.href;
  const timer = view.helpTimers[0];
  assert.equal(view.reload.disabled, true);
  view.reload.handlers.click();
  assert.equal(view.helpTimers.length, 1);
  timer.run();
  assert.equal(view.reload.disabled, false);
  assert.equal(view.error(), false);
  assert.equal(view.elements['verification-retry'].hidden, true);
  assert.equal(view.widgets.length, 1);
  assert.equal(view.requests.length, 1);
  view.reload.handlers.click();
  view.reload.handlers.click();
  assert(timer.cancelled);
  assert(view.reload.disabled);
  await view.flush();
  assert.equal(view.widgets.length, 2);
  assert.equal(view.context.location.href, initial);
  assert.deepEqual(view.requests.map(r => r.method), ['GET', 'GET']);
  timer.run();
  view.widgets[0].callback('obsolete');
  view.widgets[0]['error-callback']('300005');
  assert(view.reload.disabled);
  assert.equal(view.error(), false);
  view.complete();
  await until(() => view.navigations.length);
  assert.deepEqual(view.navigations, [initial]);
  assert.equal(view.requests.filter(r => r.method === 'POST').length, 1);
});

test('a slow visitor can finish the original check and help stays hidden during the exchange', async () => {
  let reply;
  const view = await gate({ verify: () => new Promise(resolve => { reply = resolve; }) });
  const timer = view.helpTimers[0];
  timer.run();
  assert.equal(view.reload.disabled, false);
  view.complete();
  assert(view.reload.disabled && timer.cancelled);
  timer.run();
  view.reload.handlers.click();
  assert(view.reload.disabled);
  assert.equal(view.widgets.length, 1);
  assert.equal(view.requests.length, 2);
  reply(response(200, grant));
  await until(() => view.navigations.length);
  assert.equal(view.messages.filter(m => m.type === 'UNLOCK').length, 1);
});

test('all seven help labels follow the current widget and disappear on provider errors', async () => {
  const view = await gate();
  const labels = new Set();
  for (const button of view.buttons) {
    const old = view.helpTimers.at(-1);
    button.handlers.click();
    assert(old.cancelled);
    old.run();
    assert(view.reload.disabled);
    view.helpTimers.at(-1).run();
    assert(!view.reload.disabled && view.reload.textContent.trim());
    labels.add(view.reload.textContent);
  }
  assert.equal(labels.size, 7);
  view.widgets.at(-1)['expired-callback']();
  assert.equal(view.elements['verification-retry'].hidden, false);
  assert(view.reload.disabled && view.helpTimers.at(-1).cancelled);
  view.reload.handlers.click();
  assert.equal(view.requests.length, 1);
});

test('a denied history update still changes the panel and the active check together', async () => {
  const view = await gate({ language: 'en', hash: '#flight-lab' });
  const initial = view.context.location.href;
  view.context.history.replaceState = () => { throw new DOMException('Unavailable', 'SecurityError'); };
  view.buttons.find(button => button.dataset.gateLanguage === 'zh-HK').handlers.click();
  assert.equal(view.context.location.href, initial);
  assert.equal(view.context.document.documentElement.lang, 'zh-HK');
  assert.equal(view.widgets.at(-1).language, languages['zh-HK']);
  assert.equal(view.widgets.length, 2);
  view.widgets[0].callback('retired');
  assert.equal(view.requests.length, 1);
});

test('only a fresh session notice for this path is rendered and is consumed immediately', async () => {
  const good = { reason:'ended', time:Date.now(), path:'/lunarvow-united/skills.html' };
  const ended = await gate({ sessionMarker:good });
  assert.equal(ended.phase(), 'ended');
  assert.equal(ended.storage.size, 0);
  for (const sessionMarker of [null, { ...good, time:0 }, { ...good, path:'/' }, { ...good, reason:'other' }]) {
    const view = await gate({ sessionMarker });
    assert.equal(view.phase(), 'ready');
    assert.equal(view.storage.size, 0);
  }
});

test('the optional library secret becomes a non-exportable handle and never a page or file', async () => {
  const entries = [
    {path:'index.html',type:'text/html',data:Buffer.from('Home').toString('base64')},
    {path:'assets/library-access.bin',type:'application/octet-stream',data:randomBytes(32).toString('base64')},
  ];
  const archive = () => response(200, encryptArchive({version:1,files:entries}, config));
  const view = await gate({page:entries[1].path,archive});
  view.complete();
  await until(() => view.navigations.length);
  const sent = view.messages.find(m => m.type === 'UNLOCK');
  assert.deepEqual(Array.from(sent.files, f=>f.path),['index.html']);
  assert.equal(sent.libraryKey.extractable,false);
  assert.equal(sent.libraryKey.algorithm.name,'AES-GCM');
  assert.equal(sent.libraryKey.algorithm.length,256);
  assert.deepEqual(sent.libraryKey.usages,['decrypt']);
  assert(view.navigations[0].startsWith(base + 'index.html'));
  assert(!JSON.stringify(sent).includes(entries[1].data));
  entries[1].data = randomBytes(16).toString('base64');
  const invalid = await gate({archive});
  invalid.complete();
  await until(() => invalid.error());
  assert(!invalid.messages.some(m => m.type === 'UNLOCK'));
});
