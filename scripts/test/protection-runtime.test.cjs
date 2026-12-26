'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');
const { encryptArchive, prepareProtectedSite } = require('../prepare-protected-site.cjs');

const root = path.resolve(__dirname, '../..');
const origin = 'https://bernie8026.github.io';
const basePath = '/lunarvow-united/';
const cli = path.join(root, 'scripts/prepare-protected-site.cjs');

function entranceFixture(label) {
  return '<html><head><script src="protected-unlock.js" defer></script></head>' +
    '<body data-protected-gate><main id="gate-challenge">' + label + '</main></body></html>';
}

function loadWorker(relative) {
  const listeners = {};
  const context = vm.createContext({
    URL, Response, Headers, TextDecoder, TextEncoder, ArrayBuffer, AbortController, atob, setTimeout, clearTimeout,
    self: {
      registration: { scope: origin + basePath },
      addEventListener(name, handler) { listeners[name] = handler; },
      listeners,
    },
    fetch: async () => new Response(entranceFixture('Locked fixture'), {
      headers: { 'Content-Type': 'text/html' },
    }),
  });
  vm.runInContext(fs.readFileSync(path.join(root, relative), 'utf8'), context, { filename: relative });
  return context;
}

function setSkillFixture(worker, known = true) {
  const scene = 'assets/skills-lore-scene.js';
  const source = `window.PORTFOLIO_PAGES.register("skills-lore-scene", document.currentScript.src, scope => {
  const themes = [], canvas = scope.canvas, ctx = {};
  canvas.style.touchAction = 'pan-y';
  function makeScene(index, total) {}
  function size(mobile, height, ringSize) {
    const rect = canvas.getBoundingClientRect();
    const desired = mobile.matches ? 6500 : 18000;
    const scale = ringSize * .29;
    return Math.min(220, height * .512);
  }
});`;
  worker.fixtureFiles = ['index.html',scene].map(path => ({
    path, type:path===scene?'text/javascript':'text/html',
    data:new TextEncoder().encode(known ? source : source.replace('18000', '28000')).buffer,
  }));
  vm.runInContext('files = receiveFiles(fixtureFiles)',worker);
}

function observePreparation(workerFile, loaded = [], vendor = '') {
  const nodes = [], listeners = new Map();
  const base = origin + basePath + 'assets/';
  const document = {
    currentScript: { src: base + 'protected-media.js?v=references-1' },
    scripts: loaded.map(name => ({ src: base + name })),
    head: { append(node) { nodes.push(node); } },
    createElement(tag) {
      return { tag, setAttribute() {}, remove() { nodes.splice(nodes.indexOf(this), 1); } };
    },
    addEventListener(type, listener) { listeners.set(type, listener); },
  };
  const window = { navigator: { vendor }, PORTFOLIO_PAGES: { register() {} } };
  const filename = path.join(root, path.dirname(workerFile), 'assets/protected-media.js');
  const timers = new Set();
  const setTimeout = (fn, ms) => {
    const timer = {fn, ms};
    timers.add(timer);
    return timer;
  };
  const clearTimeout = timer => timers.delete(timer);
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), { URL, document, window, setTimeout, clearTimeout }, { filename });
  const to = url => listeners.get('portfolio:navigation-start')({ detail: { to: url } });
  const urls = () => nodes.map(node => node.href || node.src).sort();
  return { nodes, to, urls, timers, document, register: window.PORTFOLIO_REFERENCE_MEDIA.register };
}

for (const relative of ['protection/protected-worker.js', 'docs/protected-worker.js']) {
  test(relative + ': only the verified About page gets the optional library', async () => {
    const worker = loadWorker(relative);
    const records = ['about.html','index.html','skills.html'].map(path => ({
      path,type:'text/html',data:new TextEncoder().encode('<html><head></head><body></body></html>').buffer
    }));
    const raw = crypto.randomBytes(32);
    const key = await crypto.webcrypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
    worker.self.clients = {get:async () => ({id:'owner',url:origin+basePath,type:'window'})};
    async function unlock(libraryKey, files = records) {
      let pending, response;
      worker.self.listeners.message({origin,source:{id:'owner'},data:{type:'UNLOCK',files,libraryKey},
        ports:[{postMessage:x=>{response=x;},close(){}}],waitUntil:p=>{pending=p;}});
      await pending;
      assert(response.ok);
    }
    const read = async path => (await worker.handle({method:'GET'},path)).text();
    await unlock();
    assert(!(await read('about.html')).includes('game-library'));
    const path = 'assets/library-access.bin';
    const entry = {path,type:'application/octet-stream',data:Uint8Array.from(raw).buffer};
    await unlock(undefined,records.concat(entry));
    assert(new Uint8Array(entry.data).every(n=>n===0));
    assert.equal((await worker.handle({method:'GET'},path)).status,404);
    assert(!(await read('about.html')).includes('game-library'));
    await unlock(key);
    const about = await read('about.html');
    assert(about.includes('assets/game-library.js') && about.includes('assets/game-library.css'));
    for (const name of ['index.html','skills.html']) assert(!(await read(name)).includes('game-library'));
    assert.equal((await worker.handle({method:'GET'},path)).status,404);
    await unlock();
    assert(!(await read('about.html')).includes('game-library'));
  });

  test(relative + ': library responses authenticate the requested path and never survive a lock', async () => {
    const worker = loadWorker(relative);
    worker.crypto = crypto.webcrypto;
    const raw = crypto.randomBytes(32);
    worker.key = await crypto.webcrypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
    const unlock = () => vm.runInContext('files = new Map(); libraryKeys.set(files, key);', worker);
    const address = 'assets/library/', catalog = address+'catalog.bin';
    const art = address + '2'.repeat(24) + '.bin';
    const request = (path = catalog, method = 'GET', query = '') =>
      worker.handle(new Request(origin+basePath+path+query,{method}),path);
    let blob, network = 0, last;
    worker.fetch = async (url,init) => {
      network++;
      assert.equal(init.credentials,'omit');
      assert.equal(init.referrerPolicy,'no-referrer');
      assert.equal(init.redirect,'error');
      assert(!url.search);
      last = init.cache;
      return new Response(blob);
    };
    const payload = (path, value) => {
      const iv = crypto.randomBytes(12);
      const c = crypto.createCipheriv('aes-256-gcm', raw, iv);
      c.setAAD(Buffer.from(path));
      return Buffer.concat([Buffer.from('LVG1'),iv,c.update(value),c.final(),c.getAuthTag()]);
    };
    const example = '{"version":1}';
    blob = payload(catalog, example);
    assert.equal((await request()).status,401);
    assert.equal(network,0);
    unlock();
    assert.equal((await request(address+'private.bin')).status,404);
    assert.equal(network,0);
    const result = await request(catalog,'GET','?ignored=1');
    assert.equal(last,'no-store');
    assert.equal(result.status,200);
    assert.equal(result.headers.get('Cache-Control'),'no-store');
    assert.equal(result.headers.get('Cross-Origin-Resource-Policy'),'same-origin');
    assert.match(result.headers.get('Content-Type'), /application\/json/);
    assert.equal(await result.text(),example);
    assert.equal(await (await request(catalog,'HEAD')).text(),'');
    assert.equal((await request(art)).status,503);
    blob = payload(art,'sample illustration');
    assert.equal((await request(art)).status,503,'unsupported formats are rejected after authentication');
    const sampleImage = Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvB8ABAAdQqI4Ur/+BiOh/AAA=','base64');
    blob = payload(art,sampleImage);
    const image = await request(art);
    assert.equal(image.headers.get('Content-Type'),'image/webp');
    assert.equal(image.headers.get('Cache-Control'),'no-store');
    assert.deepEqual(Buffer.from(await image.arrayBuffer()),sampleImage);
    assert.equal(last,'default');
    blob[blob.length-1] ^= 1;
    const invalid = await request(art,'GET','?retry=1');
    assert.equal(last,'reload');
    assert.equal(invalid.status,503);
    assert(!Buffer.from(await invalid.arrayBuffer()).includes(sampleImage));
    const video = address + '3'.repeat(24) + '.bin';
    const track = Buffer.from('000000146674797069736f6d0000020069736f6d','hex');
    blob = payload(video,track);
    const range = await worker.handle(new Request(origin+basePath+video,{headers:{Range:'bytes=4-7'}}),video);
    assert.equal(range.status,206);
    assert.equal(range.headers.get('Content-Type'),'video/mp4');
    assert.equal(range.headers.get('Content-Range'),'bytes 4-7/20');
    assert.equal(range.headers.get('Cache-Control'),'no-store');
    assert.equal(await range.text(),'ftyp');
    blob = Buffer.from('Plaintext error page');
    assert.equal((await request(art)).status,503);
    blob = payload(art,sampleImage);
    for (const change of [() => vm.runInContext('files = null', worker), unlock]) {
      unlock();
      let finish;
      worker.fetch = () => new Promise(resolve => { finish=resolve; });
      const response = request(art);
      change();
      finish(new Response(blob));
      assert.equal((await response).status,401);
    }
  });

  test(relative + ': soft routes only prepare the resources their direct chapters actually use', async () => {
    const pages = ['index', 'about', 'experience', 'education', 'skills', 'projects', 'photography',
      'equipment', 'stem', 'contact', 'sitemap', 'lunarvow/stem', '404'];
    const worker = loadWorker(relative);
    const get = async (page, mode) => (await worker.handle({ method: 'GET', mode }, page + '.html')).text();
    assert.doesNotMatch(await get('stem', 'navigate'), /rel="preload"/);
    worker.fixtureFiles = pages.map(page => ({
      path: page + '.html', type: 'text/html',
      data: new TextEncoder().encode('<html><head></head><body><main></main></body></html>').buffer,
    }));
    vm.runInContext('files = receiveFiles(fixtureFiles)', worker);

    for (const page of pages) {
      const direct = await get(page, 'navigate');
      const soft = await get(page, 'cors');
      assert.doesNotMatch(soft, /rel="preload"/);
      const portfolio = !['lunarvow/stem', '404'].includes(page);
      for (const html of [direct, soft]) {
        for (const file of ['portfolio-layout.css', 'portfolio-layout.js']) {
          assert.equal(html.split('assets/' + file).length - 1, Number(portfolio), page + ' ' + file);
        }
        if (portfolio) assert(html.indexOf('assets/portfolio-layout.js') > html.indexOf('assets/protected-media.js'));
      }
      const hints = [...direct.matchAll(/<link rel="preload" as="(script|style)" href="([^"]+)"/g)];
      assert.equal(hints.length, ['photography', 'equipment', 'stem'].includes(page) ? 2 : 0);
      // The shared layout is already mounted on every top-level page.
      const controllers = [...direct.matchAll(/<script src="([^"]+\/assets\/[^"]+)"/g)]
        .map(match => match[1]).filter(url => !/\/(?:protected-ui|protected-media|portfolio-finder|portfolio-layout)\.js/.test(url));
      const expected = [...controllers, ...hints.map(match => match[2])].map(value => origin + value).sort();
      const { nodes, to, urls } = observePreparation(relative);
      assert.equal(nodes.length, 0, 'initialisation never prepares a second chapter');
      to(origin + basePath + page + '.html?lang=zh-HK#target');
      to(page === 'index' ? './' : page + '.html');
      assert.deepEqual(urls(), expected, page + ' should prepare each dependency once');
      assert(!nodes.some(node => node.rel === 'stylesheet'), 'the chosen layout cannot block the outgoing page');
      for (const node of nodes.filter(node => node.rel === 'preload')) {
        assert.equal(node.as, node.href.includes('reference-media.css?') ? 'style' : 'script');
      }
    }
  });

  test(relative + ': cancelled or unavailable chapters allow a fresh attempt without duplicate controllers', () => {
    const { nodes, to, urls, register } = observePreparation(relative, ['portfolio-viewer.js']);
    for (const invalid of [null, '', 'https://other.test' + basePath + 'stem.html', 'https://[',
      '/lunarvow/stem.html', 'lunarvow/photography.html', 'stem.php', 'constructor.html']) to(invalid);
    assert.deepEqual(urls(), []);
    to('photography.html');
    assert.equal(nodes.length, 3);
    const first = urls();
    assert(!first.some(url => url.endsWith('portfolio-viewer.js')));
    for (const node of [...nodes]) {
      if (node.tag === 'script') node.onload(); // A response without the expected factory.
      else node.onerror();
    }
    assert.deepEqual(urls(), []);
    to('photography.html');
    assert.deepEqual(urls(), first.map(url => url.includes('references-1') ? url + '&retry=1' : url));
    register('photography', () => assert.fail('preparation may not mount anything'));
    for (const node of nodes) node.onload?.();
    to('equipment.html');
    to('photography.html');
    assert.equal(nodes.length, 4);
    assert.equal(nodes.filter(node => node.rel === 'preload' && node.as === 'style').length, 1);
    const webkit = observePreparation(relative, [], 'Apple Computer, Inc.');
    webkit.to('stem.html');
    assert.deepEqual(webkit.urls(), [
      origin + basePath + 'assets/reference-media.css?v=references-1',
      origin + basePath + 'assets/reference-stem.js?v=references-1',
    ]);
  });

  test(relative + ': a timed-out chapter cannot replace a newer module or cancel its timer', () => {
    const { nodes, to, timers, document, register } = observePreparation(relative);
    const target = 'photography.html';
    to(target);
    const stale = nodes.find(node => node.tag === 'script');
    const [first] = timers;
    assert.equal(first.ms, 12000);
    first.fn();
    assert.equal(timers.size, 0);
    assert(!nodes.includes(stale));
    to(target);
    const second = nodes.find(node => node.tag === 'script');
    assert.match(second.src, /retry=1$/);
    document.currentScript = stale;
    register('photography', () => {});
    second.onload();
    assert(!nodes.includes(second), 'the late registration cannot satisfy the pending request');
    assert.equal(timers.size, 0);
    to(target);
    const current = nodes.find(node => node.tag === 'script');
    assert.match(current.src, /retry=2$/);
    document.currentScript = current;
    register('photography', () => {});
    current.onload();
    assert.equal(timers.size, 0);
    to(target);
    assert.deepEqual(nodes.filter(node => node.tag === 'script'), [current]);
  });

  test(`${relative}: only ordinary image requests for known public artwork can use the browser cache`, async () => {
    const worker = loadWorker(relative);
    const requests = [];
    worker.fetch = async (request, options) => {
      requests.push(options.cache);
      return new Response('public');
    };
    function dispatch(name, { destination = 'image', ...init } = {}) {
      const request = new Request(origin + basePath + name, init);
      Object.defineProperty(request, 'destination', { value: destination });
      let result;
      worker.self.listeners.fetch({ request, respondWith(value) { result = value; } });
      return result;
    }
    const cover = 'assets/references/tello-reference.jpg';
    const privateImage = 'assets/references/portrait.jpg';
    assert.equal((await dispatch(privateImage)).status, 401);
    worker.fixtureFiles = ['index.html', privateImage].map(path => ({
      path, type: path === privateImage ? 'image/jpeg' : 'text/html',
      data: new TextEncoder().encode('in memory').buffer,
    }));
    for (const locked of [true, false]) {
      if (!locked) vm.runInContext('files = receiveFiles(fixtureFiles)', worker);
      for (const name of [cover, 'assets/anfield-anthem.webp', 'assets/liverpool-liver-bird-red.svg',
        'assets/references/preview-tello-classroom.webp', 'assets/references/preview-drone-components.webp',
        'assets/references/preview-cosplay-raiden-costume.webp', 'assets/references/preview-cosplay-keqing-prop.webp']) {
        assert.equal(dispatch(name), undefined);
      }
      assert.equal((await dispatch('assets/references/preview-portrait.webp')).status, locked ? 401 : 404);
      for (const [name, init] of [
        [cover, { destination: '' }], [cover, { method: 'HEAD' }],
        [cover, { headers: { Range: 'bytes=0-1' } }],
        [cover + '?v=2'], [cover.replace('tello', '%74ello')],
        ['assets/protected-ui.js'], ['protected-site.json'],
      ]) {
        assert.equal((await dispatch(name, init)).status, 200);
      }
      const image = await dispatch(privateImage);
      assert.equal(image.status, locked ? 401 : 200);
      assert.equal(image.headers.get('Cache-Control'), 'no-store');
      if (!locked) assert.equal(await image.text(), 'in memory');
    }
    assert.deepEqual(requests, Array(14).fill('no-store'));
  });

  test(`${relative}: only public films use native video range requests`, async () => {
    const worker = loadWorker(relative);
    function dispatch(name, method = 'GET') {
      let response;
      const request = new Request(origin + basePath + name, { method, headers: { Range: 'bytes=4-10' } });
      worker.self.listeners.fetch({ request, respondWith(result) { response = result; } });
      return response;
    }
    for (const video of ['assets/anfield-anthem.mp4', 'assets/references/drone-hover.mp4', 'assets/references/studio-lighting-demo.mp4']) {
      assert.equal(dispatch(video + '?v=2'), undefined);
      assert.equal(dispatch(video, 'HEAD'), undefined);
    }
    for (const video of ['assets/private.mp4', 'assets/references/private.mp4', 'private/assets/anfield-anthem.mp4', 'private.mp4?file=assets/anfield-anthem.mp4']) {
      assert.equal((await dispatch(video)).status, 401);
    }
    assert.equal((await dispatch('assets/anfield-anthem.jpg')).status, 200);
  });

  test(`${relative}: reverification does not reload a fresh gate or an unrelated tab`, async () => {
    const worker = loadWorker(relative);
    const acknowledgements = [], broadcasts = [], navigated = [];
    const client = (id, url = origin + basePath) => ({
      id, url,
      postMessage(message) { broadcasts.push([id, message.type]); },
      async navigate() { navigated.push(id); },
    });
    const windows = new Map(['requester', 'responsive', 'suspended', 'leaving'].map(id => [id, client(id)]));
    windows.set('otherSite', client('otherSite', origin + '/lunarvow/'));
    windows.set('differentOrigin', client('differentOrigin', 'https://other.test' + basePath));
    worker.self.clients = {
      matchAll: async () => Array.from(windows.values()),
      get: async id => windows.get(id),
    };
    worker.setTimeout = callback => {
      windows.delete('responsive');
      windows.set('leaving', client('leaving', origin + '/lunarvow/'));
      callback();
    };
    await worker.closeClients({
      postMessage(message) {
        acknowledgements.push(message.ok);
        windows.delete('requester');
        windows.set('freshGate', client('freshGate'));
      },
    }, 'requester');
    assert.deepEqual(acknowledgements, [true]);
    assert.deepEqual(broadcasts, [['responsive','LOCKED'], ['suspended','LOCKED'], ['leaving','LOCKED']]);
    assert.deepEqual(navigated, ['suspended']);
  });

  test(`${relative}: slow gate loads do not trigger a second navigation in a responsive tab`, async () => {
    const worker = loadWorker(relative);
    const navigated = [], closed = [], receivers = [];
    worker.MessageChannel = class {
      constructor() {
        this.port1 = { close: () => closed.push(this.port1) };
        this.port2 = { postMessage: data => this.port1.onmessage({data}), close() {} };
        receivers.push(this.port1);
      }
    };
    const client = (id, acknowledge) => ({
      id, url:origin + basePath + 'about.html',
      postMessage(message, ports) {
        if (id==='closing') throw new Error('Client went away');
        if (acknowledge) ports[0].postMessage(acknowledge);
      },
      async navigate() { navigated.push(id); }
    });
    const clients = [client('requester'),client('responsive','RETURNING'),client('closing'),
      client('suspended'),client('unknown','OTHER')];
    worker.self.clients = {
      matchAll:async () => clients,
      get:async id => id==='closing' ? undefined : clients.find(client=>client.id===id)
    };
    worker.setTimeout = (fn, ms) => { assert.equal(ms,100); fn(); };
    await worker.closeClients(client('reply','RETURNING'),'requester');
    assert.deepEqual(navigated,['suspended','unknown']);
    assert.deepEqual(closed,receivers,'the private receipt ports are short-lived');
  });

  test(`${relative}: responsive windows need only the original lock snapshot`, async () => {
    const worker = loadWorker(relative);
    let snapshots = 0, closures = 0, lookups = 0;
    worker.MessageChannel = class {
      constructor() {
        this.port1 = { close() { closures++; } };
        this.port2 = { postMessage: data => this.port1.onmessage({data}), close() {} };
      }
    };
    const client = id => ({
      id, url:origin + basePath + 'projects.html',
      postMessage(message, [reply]) { reply.postMessage('RETURNING'); }
    });
    worker.self.clients = {
      async matchAll() { snapshots++; return [client('requester'),client('reader')]; },
      async get() { lookups++; }
    };
    worker.setTimeout = (fn, ms) => { assert.equal(ms,100); fn(); };
    await worker.closeClients(client('requester'),'requester');
    assert.deepEqual([snapshots,lookups,closures],[1,0,2]);
  });


  test(`${relative}: a busy tab can acknowledge its current chapter while the worker checks open windows`, async () => {
    const worker = loadWorker(relative);
    const ports = [], replies = new Map(), navigated = [], lookedUp = [];
    worker.MessageChannel = class {
      constructor() {
        const port = this.port1 = { closed:false, close() { this.closed = true; } };
        this.port2 = {
          postMessage(data) { if (!port.closed) port.onmessage({data}); },
          close() {}
        };
        ports.push(port);
      }
    };
    // The browser still reports contact.html after a history.pushState to
    // photography. A forced reload here would cancel the correct navigation.
    const client = id => ({
      id, url:origin + basePath + 'contact.html',
      postMessage(message, [port]) { replies.set(id,port); },
      async navigate() { navigated.push(id); }
    });
    const before = ['requester','busy','gone','sleeping'].map(client);
    let scans = 0;
    worker.self.clients = {
      async matchAll() {
        if (++scans === 1) return before;
        replies.get('requester').postMessage('RETURNING');
        return [before[0],before[1],before[3],client('newDocument')];
      },
      async get(id) {
        lookedUp.push(id);
        if (id === 'busy') replies.get(id).postMessage('RETURNING');
        return before.find(item => item.id === id);
      }
    };
    worker.setTimeout = (fn, ms) => { assert.equal(ms,100); fn(); };
    await worker.closeClients(client('requester'),'requester');
    assert.deepEqual(navigated,['sleeping']);
    assert.deepEqual(lookedUp.sort(),['busy','sleeping']);
    assert.equal(scans,2);
    assert.equal(ports.length,before.length);
    assert(ports.every(port => port.closed));
  });

  test(`${relative}: a failed recheck still covers suspended windows and never follows a tab out of scope`, async () => {
    const worker = loadWorker(relative);
    let scans = 0;
    const navigated = [];
    const client = (id, url = origin + basePath) => ({
      id, url, postMessage() {}, async navigate() { navigated.push(id); }
    });
    worker.self.clients = {
      async matchAll() {
        if (++scans > 1) throw new Error('Window list unavailable');
        return [client('requester'),client('sleeping'),client('leaving'),client('gone')];
      },
      async get(id) {
        if (id === 'gone') throw new Error('Window closed');
        if (id === 'requester') return undefined;
        if (id === 'leaving') return client(id,origin + '/lunarvow/');
        return client(id);
      }
    };
    worker.setTimeout = (fn, ms) => { assert.equal(ms,100); fn(); };
    await worker.closeClients({postMessage(){}},'requester');
    assert.equal(scans,2);
    assert.deepEqual(navigated,['sleeping']);
  });


  test(`${relative}: a frozen client returns to its own latest chapter, only until lock`, async () => {
    const worker = loadWorker(relative);
    const navigations = [];
    const client = id => ({
      type:'window', id, url:origin + basePath + 'contact.html?lang=zh-HK#old',
      postMessage() {},
      async navigate(url) { navigations.push([id, url.slice(origin.length)]); }
    });
    const reader = client('reader'), other = client('other');
    const send = (source, name, extra = {}) => worker.self.listeners.message({
      origin, source, data:{type:'CHAPTER', name, ...extra}
    });
    worker.self.clients = {
      matchAll:async () => [reader, other],
      get:async id => id === reader.id ? reader : other
    };
    worker.setTimeout = (fn, ms) => { assert.equal(ms,100); fn(); };
    const command = async data => {
      let done, ok;
      worker.self.listeners.message({
        origin, data, source:other, ports:[{postMessage: m => { ok=m.ok; }, close(){}}],
        waitUntil(promise) { done=promise; }
      });
      await done;
      assert.equal(ok,true);
    };
    const unlock = () => command({type:'UNLOCK', files:
      ['index.html','contact.html','photography.html','stem.html'].map(path => ({
        path, type:'text/html', data:new ArrayBuffer(1)
      }))});
    send(reader,'stem.html');
    assert.equal(vm.runInContext('chapters.size',worker),0);
    await unlock();
    send(reader,'photography.html');
    send(reader,'stem.html',{id:'other'});
    assert.equal(vm.runInContext('chapters.size',worker),1);
    await command({type:'LOCK'});
    assert.equal(vm.runInContext('files === null && chapters.size === 0',worker),true);
    assert.deepEqual(navigations,[
      ['reader',basePath + 'stem.html?lang=zh-HK'],
      ['other',basePath + 'contact.html?lang=zh-HK&lv-recheck=1#old']
    ]);
    await unlock();
    send(reader,'photography.html');
    await unlock();
    assert.equal(vm.runInContext('chapters.size',worker),0);
  });

  test(`${relative}: chapter notices are scoped, bounded and limited to known public choices`, () => {
    const worker = loadWorker(relative);
    vm.runInContext("files = new Map(['index.html','stem.html','404.html','unlock.html','assets/demo.png'].map(key=>[key,true]))",worker);
    const source = { type:'window', id:'reader', url:origin+basePath+'index.html' };
    const send = (name, client = source, sender = origin) => worker.self.listeners.message({
      origin:sender, source:client, data:{type:'CHAPTER',name}
    });
    for (const name of ['404.html','unlock.html','assets/demo.png','unknown.html','skills.html',
        'stem.html?lang=ja','stem.html#section','nested/stem.html','',null]) send(name);
    send('stem.html',{...source,type:'worker'});
    send('stem.html',{...source,url:origin+'/lunarvow/'});
    send('stem.html',{...source,url:origin+basePath+'lunarvow/'});
    send('stem.html',source,'https://other.test');
    assert.equal(vm.runInContext('chapters.size',worker),0);
    for(let i=0;i<70;i++) send('stem.html',{...source,id:String(i)});
    assert.equal(vm.runInContext('chapters.size',worker),64);
    assert.equal(vm.runInContext('chapters.has("0")',worker),false);
    assert.deepEqual({...vm.runInContext('chapters.get("69")',worker)},{name:'stem.html'});
  });

  test(`${relative}: a forced return carries only a validated language and chapter landmark`, () => {
    const worker = loadWorker(relative);
    vm.runInContext("files = new Map([['index.html',true],['stem.html',true],['contact.html',true]])",worker);
    const source = {type:'window',id:'tab',url:origin + basePath + 'contact.html?lang=en#old'};
    const send = packet => {
      worker.self.listeners.message({
        origin,source,data:{type:'CHAPTER',name:'stem.html',...packet}
      });
      return vm.runInContext('chapters.get("tab")',worker);
    };
    const entry = send({language:'ko',section:'flight-lab',query:'sample',id:'ignored'});
    assert.deepEqual({...entry},{name:'stem.html',language:'ko',section:'flight-lab'});
    assert.equal(worker.gateLocation(source,entry),origin + basePath + 'stem.html?lang=ko&lv-recheck=1#flight-lab');
    for (const [language,section] of [['en&test=1','contact-form'],['#en','arbitrary'],[['ru'],['flight-lab']],['en?','constructor']]) {
      const ignored = send({language,section});
      assert.deepEqual({...ignored},{name:'stem.html'});
      assert.equal(worker.gateLocation(source,ignored),origin + basePath + 'stem.html?lang=en');
    }
    const other = {url:origin + '/lunarvow/index.html#other'};
    assert.equal(worker.gateLocation(other,entry),other.url);
    const direct = {url:origin + basePath + 'stem.html#flight-lab'};
    assert.equal(worker.gateLocation(direct),origin + basePath + 'stem.html?lv-recheck=1#flight-lab');
    assert.equal(worker.gateLocation(direct,send({})),origin + basePath + 'stem.html');
    assert.equal(worker.gateLocation(direct,send({section:'drone-reference'})),
      origin + basePath + 'stem.html?lv-recheck=1#drone-reference');
    // Keep shareable views after a forced return, without accepting an
    // arbitrary fragment or a landmark from a different chapter.
    for (const [name, section] of [
      ['about.html', 'game-library'], ['projects.html', 'aerovate'],
      ['education.html', 'programme'], ['experience.html', 'practice'],
      ['equipment.html', 'lighting'], ['stem.html', 'activities'],
    ]) {
      vm.runInContext("files.set('" + name + "',true)", worker);
      const chosen = send({name, section, language:'en'});
      assert.deepEqual({...chosen}, {name, section, language:'en'});
      assert.equal(worker.gateLocation(source, chosen), origin + basePath + name + '?lang=en&lv-recheck=1#' + section);
    }
    assert.deepEqual({...send({name:'about.html',section:'aerovate'})}, {name:'about.html'});
    const page = fs.readFileSync(path.join(root,path.dirname(relative),'protected-session.js'),'utf8');
    const landmarks = page.match(/const returnSections = (\{[\s\S]*?\});/);
    assert(landmarks);
    assert.equal(vm.runInContext('JSON.stringify(returnSections)',worker),
      vm.runInNewContext('JSON.stringify('+landmarks[1]+')'));
  });

  test(`${relative}: a failed or same-document takeover asks only that original tab to reload`, async () => {
    const worker = loadWorker(relative);
    const attempts = [], handoffs = [], closed = [];
    worker.MessageChannel = class {
      constructor() {
        let owner;
        this.port1 = {
          postMessage(value) { handoffs.push([owner,value]); },
          close() { closed.push(owner); }
        };
        this.port2 = {
          claim(id) { owner=id; },
          postMessage: data => this.port1.onmessage({data}), close() {}
        };
      }
    };
    const client = id => ({
      id, url:origin + basePath + 'projects.html',
      postMessage(message,[port]) {
        assert(Number.isFinite(message.fallbackAt));
        port.claim(id);
        if (id==='requester') port.postMessage('RETURNING');
      },
      async navigate() {
        attempts.push(id);
        if (id==='error') throw new Error('Window is busy');
        if (id==='same') return this;
        if (id==='closed') return null;
        return client('new');
      }
    });
    const windows = ['requester','successful','error','same','closed'].map(client);
    worker.self.clients = {matchAll:async()=>windows,get:async id=>windows.find(w=>w.id===id)};
    worker.setTimeout = (callback,ms) => { assert.equal(ms,100); callback(); };
    await worker.closeClients(windows[0],'requester');
    assert.deepEqual(attempts.sort(),['closed','error','same','successful']);
    assert.deepEqual(handoffs.sort(),[['closed','RELOAD'],['error','RELOAD'],['same','RELOAD']]);
    assert.deepEqual(closed.sort(),windows.map(w=>w.id).sort());
  });


  test(`${relative}: simultaneous returns share only the in-flight public entrance`, async () => {
    const worker = loadWorker(relative);
    const requests = [];
    worker.fetch = async (url,options) => {
      requests.push([url.href,options.cache]);
      return new Response(entranceFixture('gate '+requests.length), {headers:{'Content-Type':'text/html'}});
    };
    const request = {method:'GET',mode:'navigate',headers:new Headers()};
    const [one,two,head]=await Promise.all([
      worker.handle(request,'index.html'),worker.handle(request,'skills.html'),
      worker.handle({...request,method:'HEAD'},'about.html')
    ]);
    assert.deepEqual(requests,[[origin+basePath+'index.html','no-store']]);
    assert.equal(await one.text(),entranceFixture('gate 1'));
    assert.equal(await two.text(),entranceFixture('gate 1'));
    assert.equal(await head.text(),'');
    assert.equal(one.headers.get('X-Portfolio-Locked'),'1');
    assert.equal(two.headers.get('Cache-Control'),'no-store');
    assert.equal(await (await worker.handle(request,'index.html')).text(),entranceFixture('gate 2'));
    const fetch = worker.fetch;
    worker.fetch = async () => { throw Error('Offline'); };
    const failed=await worker.handle(request,'index.html');
    assert.equal(failed.status,503);
    worker.fetch=fetch;
    assert.equal(await (await worker.handle(request,'index.html')).text(),entranceFixture('gate 3'));
  });

  test(`${relative}: a stalled public request or body releases all waiting tabs and permits a fresh retry`, async () => {
    for (const stage of ['headers','body']) {
      const worker = loadWorker(relative);
      const normal = worker.fetch;
      let expire, reads = 0, aborts = 0, cleared = 0, elapsed;
      let started;
      const pending = new Promise(resolve => { started = resolve; });
      worker.setTimeout = (fn, ms) => { expire = fn; elapsed = ms; return 14; };
      worker.clearTimeout = id => { assert.equal(id,14); cleared++; };
      worker.fetch = async (url, options) => {
        reads++;
        assert.equal(url.href,origin + basePath + 'index.html');
        assert.equal(options.cache,'no-store');
        assert.equal(options.redirect,'error');
        const hang = () => new Promise((resolve,reject) => {
          options.signal.addEventListener('abort', () => { aborts++; reject(new Error('Closed')); });
          started();
        });
        return stage === 'headers' ? hang() : {
          status:200, headers:new Headers({'Content-Type':'text/html'}), arrayBuffer:hang
        };
      };
      const navigate = lang => worker.handle({
        method:'GET',mode:'navigate',url:origin + basePath + 'stem.html?lang=' + lang
      },'stem.html');
      const first = navigate('en'), second = navigate('ko');
      await pending;
      assert.equal(elapsed,7500);
      expire();
      for (const [result,lang] of [[await first,'en'],[await second,'ko']]) {
        assert.equal(result.status,503);
        assert.equal(result.headers.get('X-Portfolio-Locked'),'1');
        assert((await result.text()).includes('<html lang="' + lang + '">'));
      }
      assert.deepEqual([reads,aborts,cleared],[1,1,1]);
      worker.fetch = normal;
      assert.equal((await navigate('en')).status,200);
      assert.equal(cleared,2);
    }
  });

  test(`${relative}: incomplete or unrelated documents never replace the locked recovery view`, async () => {
    const worker = loadWorker(relative);
    const valid = entranceFixture('complete');
    const navigate = () => worker.handle({method:'GET',mode:'navigate'},'skills.html');
    for (const [text,mime = 'text/html',status = 200] of [
      ['', 'text/html'], [valid, 'text/plain'], [valid, 'text/html', 206],
      [valid.replace('protected-unlock.js','unrelated.js')], [valid.replace('id="gate-challenge"','')],
      [valid.replace('data-protected-gate','')], [valid.slice(0,-3)],
      ['<html><main>UNEXPECTED CONTENT</main></html>']
    ]) {
      worker.fetch = async () => new Response(text,{status,headers:{'Content-Type':mime}});
      const result = await navigate();
      assert.equal(result.status,503);
      assert.equal(result.headers.get('Cache-Control'),'no-store');
      assert.doesNotMatch(await result.text(), /UNEXPECTED CONTENT|protected-unlock\.js/);
    }
    worker.fetch = async () => new Response(valid,{headers:{'Content-Type':'Text/HTML; charset=utf-8'}});
    assert.equal(await (await navigate()).text(),valid);
  });

  test(`${relative}: native model loads apply only to the eight canonical paths while unlocked`, async () => {
    const worker = loadWorker(relative);
    function dispatch(name, method = 'GET') {
      let response;
      const request = new Request(origin + basePath + name, {method});
      worker.self.listeners.fetch({request,respondWith(value) { response = value; }});
      return response;
    }
    const models = Array.from({length:8}, (_,i) => 'assets/skills-0'+(i+1)+'.bin?v=2');
    for (const name of models) assert.equal((await dispatch(name)).status,401);
    worker.fixtureFiles = [{path:'index.html',type:'text/html',data:new TextEncoder().encode('<main></main>').buffer}];
    vm.runInContext('files = receiveFiles(fixtureFiles)',worker);
    for (const name of models) assert.equal(dispatch(name),undefined);
    assert(await dispatch(models[0],'HEAD'));
    for (const name of ['assets/skills-00.bin','assets/skills-09.bin','assets/other.bin']) {
      assert.equal((await dispatch(name)).status,404);
    }
    vm.runInContext('files = null',worker);
    for (const name of models) assert.equal((await dispatch(name)).status,401);
  });

  test(`${relative}: reuse matched router styles and registered document controls only`, async () => {
    const worker = loadWorker(relative);
    const path = 'assets/navigation.js';
    const request = { method:'GET' };
    assert.equal((await worker.handle(request, path)).status, 401);
    const fixture = `const modules = new Map();
const loadedScripts = new Set();
window.PORTFOLIO_PAGES = {};
function assetURL(value) {
  const url = new URL(value, root);
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname + "assets/")) throw new Error("Unexpected page asset");
  return url.href;
}
function register(src) { modules.set(src, true); return modules.get(src); }
function mark(src) { loadedScripts.add(src); }
function resources(parsed) {
  return [...parsed.querySelectorAll('script[src]')].map(script => assetURL(script.getAttribute("src")));
}
function applyHead(parsed, styles) {
    const keep = new Set(styles);
    document.querySelectorAll('link[rel="stylesheet"]').forEach(link => { link.media = keep.has(link) ? "all" : "not all"; });
    styles.forEach(link => document.head.append(link));
}`;
    const file = (path, source) => ({path,type:path.endsWith('.html') ? 'text/html' : 'text/javascript',
      data:new TextEncoder().encode(source).buffer});
    async function serve(source) {
      worker.fixtureFiles = [file('index.html','<main></main>'), file(path,source), file('assets/other.js',source)];
      vm.runInContext('files = receiveFiles(fixtureFiles)', worker);
      return (await worker.handle(request, path)).text();
    }
    const otherEdition = fixture.replace('function applyHead(', 'function applyDifferentHead(');
    assert.equal(await serve(otherEdition), otherEdition);
    const animation = `
async function navigate(animate, url) {
  const parsed = parsePage(await getPage(url), url);
  let activeTransition, routeAnimation;
  const commit = () => {};
  if (!animate) return 'still';
  else if (animate && typeof document.startViewTransition === "function") {
    activeTransition = document.startViewTransition(commit);
    return 'snapshot';
  } else {
    routeAnimation = document.querySelector("main")?.animate([]);
    return 'fade';
  }
}`;
    const transition = vm.createContext({
      window:{}, document:{startViewTransition() {},querySelector:() => null},
      getPage: target => target, parsePage: target => target
    });
    vm.runInContext(await serve(fixture + animation),transition);
    const scene = selector => selector === '.skills-console [data-lore-canvas]' ? {} : null;
    const plain = {querySelector:() => null};
    assert.equal(await transition.navigate(true,plain),'snapshot');
    transition.window.navigator = {vendor:'Apple Computer, Inc.'};
    assert.equal(await transition.navigate(true,plain),'fade');
    assert.equal(await transition.navigate(false,plain),'still');
    transition.window.navigator = {vendor:'Google Inc.'};
    assert.equal(await transition.navigate(true,plain),'snapshot');
    assert.equal(await transition.navigate(true,{querySelector:scene}),'fade');
    transition.document.querySelector = scene;
    assert.equal(await transition.navigate(true,plain),'fade');
    assert.equal(await transition.navigate(false,plain),'still');
    assert((await serve(fixture + animation.replace('?.animate(', '?.otherAnimation(')))
      .includes('else if (animate && typeof document.startViewTransition === "function") {'));
    const source = await serve(fixture);
    assert.equal(await (await worker.handle(request,'assets/other.js')).text(), fixture);
    const root = new URL(origin + basePath);
    const links = [];
    let moves = 0;
    const head = {
      insertBefore(link, before) {
        moves++;
        links.splice(links.indexOf(link), 1);
        links.splice(before ? links.indexOf(before) : links.length, 0, link);
      }
    };
    for (const name of ['shared','detail','entry','late']) links.push({
      name, parentNode:head, media:'', sheet:{disabled:false},
      compareDocumentPosition(other) { return links.indexOf(other) > links.indexOf(this) ? 4 : 2; },
    });
    const [shared,detail,entry,late] = links;
    late.media = 'not all';
    const router = vm.createContext({ URL, root, window:{}, Node:{DOCUMENT_POSITION_FOLLOWING:4},
      document:{head,querySelectorAll:() => links} });
    vm.runInContext(source,router);
    router.applyHead(null,[shared,detail]);
    assert.equal(moves,0);
    assert.equal(entry.sheet.disabled,true);
    assert.equal(detail.sheet.disabled,false);
    router.applyHead(null,[shared,late,entry]);
    assert.equal(moves,1);
    assert.deepEqual(links.filter(n => !n.sheet.disabled).map(n => n.name),['shared','late','entry']);
    assert.equal(late.media,'all');
    assert.equal(shared.media,'','an active sheet is left connected and unmodified');
    router.applyHead(null,[shared,detail]);
    assert.equal(moves,1);
    assert.equal(detail.sheet.disabled,false);
    const lookup = value => router.resources({querySelectorAll:() => [{getAttribute:() => value}]})[0];
    assert.equal(lookup('assets/detail.js'), origin + basePath + 'assets/detail.js');
    const session = basePath + 'protected-session.js?v=human-1';
    assert.throws(() => lookup(session), /Unexpected page asset/);
    router.mark(origin + session);
    assert.throws(() => lookup(session), /Unexpected page asset/);
    router.register(origin + session);
    assert.equal(lookup(session), origin + session);
    for (const value of [basePath+'other.js', session+'-other', 'https://other.invalid/assets/page.js']) {
      assert.throws(() => lookup(value), /Unexpected page asset/);
    }
  });

  test(`${relative}: first visit loads chapter styles in order without detaching a loaded sheet`, async () => {
    const worker = loadWorker(relative);
    const fit = source => Buffer.from(worker.fitPortfolioRouter(Buffer.from(source))).toString('utf8');
    const source = `window.PORTFOLIO_PAGES = {};
  function assetURL(value) { return value; }
  function loadStyle(href) {
    const existing = [...document.querySelectorAll('link[rel="stylesheet"]')].find(link => link.href === href);
    if (existing?.sheet) return existing;
    const link = existing || document.createElement("link");
    link.href = href; link.media = "not all";
    if (!existing) document.head.append(link);
    return link;
  }
  async function prepare(styleURLs) {
    const styles = await Promise.all(styleURLs.map(loadStyle));
    return styles;
  }
  function applyHead(parsed, styles) {
    const keep = new Set(styles);
    document.querySelectorAll('link[rel="stylesheet"]').forEach(link => { link.media = keep.has(link) ? "all" : "not all"; });
    styles.forEach(link => document.head.append(link));
  }`;
    const links = [];
    const head = {
      querySelectorAll:() => links,
      insertBefore(link, before) {
        assert(!links.includes(link), 'keep existing sheets connected');
        link.parentNode = head;
        links.splice(before ? links.indexOf(before) : links.length,0,link);
      }
    };
    const document = {head,querySelectorAll:head.querySelectorAll,createElement:() => ({
      compareDocumentPosition(other) { return links.indexOf(other) > links.indexOf(this) ? 4 : 2; }
    })};
    const router = vm.createContext({document, window:{}, Node:{DOCUMENT_POSITION_FOLLOWING:4}});
    vm.runInContext(fit(source),router);
    const first = await router.prepare(['base','education','theme']);
    for (const link of first) link.sheet = {disabled:false};
    router.applyHead(null,first);
    const order = ['base','gallery','equipment','theme','viewer'];
    const project = await router.prepare(order);
    assert.deepEqual(links.filter(link => link.media === 'all').map(link => link.href), ['base','education','theme']);
    for (const link of project) link.sheet ??= {disabled:false,media:{mediaText:link.media}};
    const active = () => links
      .filter(link => !link.sheet.disabled && (link.sheet.media?.mediaText ?? link.media) === 'all')
      .map(link => link.href);
    assert.deepEqual(active(),['base','education','theme'], 'the outgoing page keeps its own rules');
    router.applyHead(null,project);
    assert.deepEqual(active(),order,'activate the loaded rules before measuring the new layout');
    router.applyHead(null,first);
    assert.deepEqual(active(),['base','education','theme']);
    router.applyHead(null,project);
    assert.deepEqual(active(),order);
    const unrelated = source.replace('styleURLs.map(loadStyle)', 'styleURLs.map(url => loadStyle(url))');
    assert(fit(unrelated).includes('if (!existing) document.head.append(link);'));
  });

  test(`${relative}: release media in discarded router documents without touching imported players`, async () => {
    const worker = loadWorker(relative);
    const fit = source => Buffer.from(worker.fitPortfolioRouter(Buffer.from(source))).toString('utf8');
    const fixture = `window.PORTFOLIO_PAGES = {};
  function assetURL(value) { return value; }
  function applyHead(parsed, styles) { const keep = new Set(styles); }
  function parsePage(source, url) {
    const parsed = new DOMParser().parseFromString(source, "text/html");
    if (!parsed.querySelector("main") || parsed.body.dataset.page !== pageName(url)) throw new Error("Unexpected page response");
    return parsed;
  }
  function validate(source, url) { parsePage(source, url); return source; }
  async function navigate(url, ticket) {
    try {
      const parsed = parsePage(await getPage(url), url);
      if (ticket !== sequence) return;
      if (url === 'failed') throw new Error('Failed to prepare');
      document.body.replaceChildren(...[...parsed.body.childNodes].map(node => document.importNode(node, true)));
    } finally {
      if (ticket === sequence) { preparing = false; busy(false); }
    }
  }`;
    for (const changed of ['document.importNode', 'parsePage(source, url); return source;', 'busy(false);']) {
      const variant = fixture.replace(changed, 'otherEdition');
      assert.equal(fit(variant), variant);
    }
    const copies = [], visible = [];
    const router = vm.createContext({
      window:{}, sequence:1, busy() {}, getPage:value => value, pageName:value => value,
      document:{
        body:{replaceChildren(...nodes) { visible.splice(0, visible.length, ...nodes); }},
        importNode(node, deep) {
          assert(deep && !node.removed);
          return {...node};
        },
      },
      DOMParser:class {
        parseFromString(page) {
          const nodes = ['audio','video'].map(type => ({type, remove() { this.removed = true; }}));
          copies.push(nodes);
          return {
            defaultView:page === 'active' ? {} : null,
            body:{dataset:{page}, childNodes:nodes},
            querySelector:() => page !== 'invalid',
            querySelectorAll(selector) { assert.equal(selector,'audio,video'); return nodes; },
          };
        }
      }
    });
    vm.runInContext(fit(fixture), router);
    assert.equal(router.validate('probe','probe'), 'probe');
    await router.navigate('complete',1);
    await router.navigate('superseded',0);
    await assert.rejects(router.navigate('failed',1), /Failed to prepare/);
    await assert.rejects(router.navigate('invalid',1), /Unexpected page response/);
    assert.equal(copies.length,5);
    assert(copies.flat().every(node => node.removed));
    assert.equal(visible.length,2);
    assert(visible.every(node => !node.removed));
    router.validate('active','active');
    assert(copies.at(-1).every(node => !node.removed));
  });

  test(`${relative}: only the unlocked legacy Skills renderer gets the fitted projection`, async () => {
    const worker = loadWorker(relative);
    const scene = 'assets/skills-lore-scene.js';
    const request = { method: 'GET' };
    assert.equal((await worker.handle(request, scene)).status, 401);
    const source = `function project(canvas, mobile, active, innerWidth, ringSize) {
      const rect = canvas.getBoundingClientRect();
      const small = mobile.matches, {width, height} = rect;
      const desired = mobile.matches ? 6500 : 18000;
      const scale = ringSize * .29;
      const y = small ? Math.min(220, height * .512) : height * .445;
      return {desired, scale, y};
    }`;
    const fixture = (path, value) => ({
      path, type: path === 'index.html' ? 'text/html' : 'text/javascript',
      data: new TextEncoder().encode(value).buffer,
    });
    worker.fixtureFiles = [fixture('index.html', '<main></main>'), fixture(scene, source),
      fixture('assets/other.js', source)];
    vm.runInContext('files = receiveFiles(fixtureFiles)', worker);
    const opened = await worker.handle(request, scene);
    assert.match(opened.headers.get('Cache-Control'), /no-store/);
    assert.equal(opened.headers.get('Content-Type'), 'text/javascript');
    const render = vm.runInContext(`(${await opened.text()})`, worker);
    const sample = (width, height, ring, active = 0) => render({
      closest: () => ({classList: {add: value => assert.equal(value, 'skills-fitted')}}),
      getBoundingClientRect: () => ({width, height}),
    }, { matches: width <= 760 }, active, width, ring);
    const full = sample(2047, 1109, 630);
    assert.equal(full.desired, 27000);
    assert.equal(full.scale, .29 * (630 * 1.15));
    const phone = sample(390, 398, 390 * .74);
    assert.equal(phone.desired, 9750);
    assert.equal(phone.y, 199);
    assert(sample(390, 398, 390 * .74, 5).scale < phone.scale);
    assert.equal(await (await worker.handle({method:'HEAD'}, scene)).text(), '');
    assert.equal(await (await worker.handle(request, 'assets/other.js')).text(), source);
    const revised = source.replace('18000', '28000');
    worker.fixtureFiles[1] = fixture(scene, revised);
    vm.runInContext('files = receiveFiles(fixtureFiles)', worker);
    assert.equal(await (await worker.handle(request, scene)).text(), revised);
  });

  test(`${relative}: Skills CSS overlaps the same renderer request only for a recognised, unlocked scene`, async () => {
    const worker = loadWorker(relative);
    const program = fs.readFileSync(path.join(root,'protection/assets/skill-particles.js'));
    let now = 1000, requests = 0, finish;
    worker.Date = {now:() => now};
    worker.fetch = async (url, options) => {
      if (url instanceof Request) return new Response('style');
      assert.equal(url.href, origin + basePath + 'assets/skill-particles.js?v=3');
      assert.equal(options.cache,'no-cache');
      requests++;
      return new Promise(resolve => { finish = body => resolve(new Response(body)); });
    };
    async function style(method = 'GET', destination = 'style') {
      const request = new Request(origin + basePath + 'assets/skill-view.css', {method});
      Object.defineProperty(request, 'destination', {value:destination});
      let response, pending;
      worker.self.listeners.fetch({
        request, respondWith(p) { response = p; }, waitUntil(p) { pending = p; },
      });
      // The stylesheet must be readable before the program finishes.
      assert.equal(await (await response).text(), 'style');
      return {pending};
    }
    const scene = () => worker.handle({method:'GET'},'assets/skills-lore-scene.js').then(r => r.text());
    await style();
    setSkillFixture(worker, false);
    await style();
    setSkillFixture(worker);
    await style('HEAD');
    await style('GET','');
    assert.equal(requests,0);
    const first = await style();
    assert.ok(first.pending);
    const joined = scene();
    await style();
    assert.equal(requests,1);
    finish(program);
    assert.match(await joined,/if \(installSkillParticles\(/);
    await first.pending;
    await style(); // Late CSS cannot start a second transfer.
    assert.equal(requests,1);

    // Neither a failed warm-up nor another publication may supply the next scene.
    setSkillFixture(worker);
    const failed = await style();
    assert.equal(requests,2);
    finish('stale');
    await failed.pending;
    const retry = scene();
    assert.equal(requests,3);
    finish(program);
    assert.match(await retry,/if \(installSkillParticles\(/);
    now += 11000;
    const fresh = await style();
    assert.equal(requests,4);
    finish(program);
    await fresh.pending;
    assert.match(await scene(),/if \(installSkillParticles\(/);
    assert.equal(requests,4);
  });

  test(`${relative}: renderer retries validate the entire script and stop stalled transfers`, async () => {
    const worker = loadWorker(relative);
    const pathName = 'assets/skill-particles.js';
    const request = new Request(origin + basePath + pathName + '?v=3&retry=2');
    Object.defineProperty(request, 'destination', {value:'script'});
    const retry = () => worker.handle(request, pathName);
    assert.equal((await retry()).status, 401);
    setSkillFixture(worker);
    let limit, transfer, deadline;
    worker.setTimeout = (fn, ms) => { limit = ms; deadline = fn; return fn; };
    worker.clearTimeout = id => { assert.equal(id, deadline); deadline = null; };
    worker.fetch = async (url, options) => {
      transfer = {url, options};
      return new Response(new ReadableStream({
        start(stream) {
          stream.enqueue(new TextEncoder().encode('// LVP2 incomplete'));
          options.signal.addEventListener('abort', () => stream.error(Error('Timeout')), {once:true});
        },
      }));
    };
    const stalled = retry();
    assert.equal(limit, 10000);
    assert.equal(transfer.url, request);
    assert.equal(transfer.options.cache, 'reload');
    deadline();
    assert.equal((await stalled).status, 503);
    assert.equal(deadline, null);
    assert.equal(transfer.options.signal.aborted, true);

    // Closing the view can also cancel a partial body. Do not require
    // AbortSignal.any or let a cancelled retry start another transfer.
    const caller = new AbortController();
    const leaving = new Request(request.url, {signal:caller.signal});
    Object.defineProperty(leaving, 'destination', {value:'script'});
    const interrupted = worker.handle(leaving, pathName);
    assert.equal(transfer.url, leaving);
    assert.equal(transfer.options.signal.aborted, false);
    caller.abort();
    assert.equal((await interrupted).status, 503);
    assert.equal(transfer.options.signal.aborted, true);
    assert.equal(deadline, null);
    transfer = null;
    assert.equal((await worker.handle(leaving, pathName)).status, 503);
    assert.equal(transfer, null);

    worker.fetch = async () => new Response('// LVP2 obsolete program');
    assert.equal((await retry()).status, 503);
    assert.equal(deadline, null);
    const program = fs.readFileSync(path.join(root,'protection',pathName),'utf8');
    worker.fetch = async () => new Response(program);
    const recovered = await retry();
    assert.equal(recovered.status, 200);
    assert.equal(recovered.headers.get('Cache-Control'), 'no-store');
    assert.match(recovered.headers.get('Content-Type'), /javascript/);
    assert.equal(await recovered.text(), program);
    assert.equal(deadline, null);
  });

  test(`${relative}: Skills models stay separate from private scripts and fail gracefully`, async () => {
    const worker = loadWorker(relative);
    const scene = 'assets/skills-lore-scene.js';
    const get = {method:'GET'};
    let loads = 0;
    worker.fetch = async url => {
      loads++;
      if (url instanceof URL && url.pathname.endsWith('/skill-particles.js')) {
        return new Response(fs.readFileSync(path.join(root,'protection/assets/skill-particles.js')));
      }
      return new Response('model');
    };
    assert.equal((await worker.handle(get, scene)).status, 401);
    assert.equal((await worker.handle(get,'assets/skills-01.bin')).status, 401);
    assert.equal((await worker.handle(get,'assets/skill-particles.js')).status, 401);
    assert.equal(loads, 0);
    setSkillFixture(worker);
    const merged = await (await worker.handle(get,scene)).text();
    assert.match(merged,/if \(installSkillParticles\(/);
    assert.doesNotMatch(merged,/themes, makeScene\)/);
    new vm.Script(merged);
    assert.equal(loads,1);
    for (const path of ['assets/skills-01.bin','assets/skills-08.bin']) {
      assert.equal(await (await worker.handle(get,path)).text(),'model');
    }
    for (const path of ['assets/skills-00.bin','assets/skills-09.bin','assets/skills-01.bin.map']) {
      assert.equal((await worker.handle(get,path)).status,404);
    }
    worker.fetch = async () => { throw Error('Offline'); };
    const backup = await (await worker.handle(get,scene)).text();
    // Failure to fetch the renderer must stop before the archive's
    // procedural code. A stale renderer must take the same path.
    worker.fetch = async () => new Response('// LVP2\nfunction installSkillParticles() { throw Error("stale"); }');
    assert.equal(await (await worker.handle(get,scene)).text(),backup);
    const canvas = {dataset:{},closest:() => null};
    let cleanup, mount;
    const window = {PORTFOLIO_PAGES:{register:(_,src,run) => { mount = run; }}};
    new vm.Script(backup).runInNewContext({
      document:{currentScript:{src:scene}},window
    });
    mount({canvas,cleanup:fn => { cleanup = fn; }});
    assert.equal(canvas.dataset.model,'error');
    assert.equal(canvas.mountSkillParticles((scope, target) => target),canvas);
    cleanup();
    assert.equal(canvas.mountSkillParticles,undefined);
    // A soft return reuses this registration and the successful retry.
    window.installSkillParticles = Object.assign((scope,target) => {
      target.dataset.model = 'cloud';
      return true;
    }, {version:3});
    mount({canvas});
    assert.equal(canvas.dataset.model,'cloud');
    worker.fetch = async (request, options) => new Response(options.cache);
    assert.equal(await (await worker.handle(get,'assets/skill-particles.js')).text(),'reload');
  });

  test(`${relative}: UI enhancements are injected only into decrypted HTML after the session guard`, async () => {
    const worker = loadWorker(relative);
    const uiScript = `<script src="${basePath}assets/protected-ui.js?v=clarity-1" defer></script>`;
    const sessionScript = `<script src="${basePath}protected-session.js?v=human-1" defer></script>`;
    const locked = await worker.handle({ method: 'GET', mode: 'navigate' }, 'index.html');
    assert.equal(locked.headers.get('X-Portfolio-Locked'), '1');
    assert(!(await locked.text()).includes('protected-ui.js'), 'locked gates must not execute the UI enhancer');

    const entry = (path, type, text) => ({ path, type, data: new TextEncoder().encode(text).buffer });
    worker.fixtureFiles = [
      entry('index.html', 'text/html', '<!doctype html><html><head></head><body><main>Synthetic private home</main></body></html>'),
      entry('about.html', 'text/html', '<!doctype html><html><head><meta charset="utf-8"><script defer src="./assets/navigation.js?v=4"></script></head><body><main>About</main></body></html>'),
      entry('projects.html', 'text/html', '<!doctype html><html><head><script src="assets/navigation.js.map" defer></script></head><body><main>Projects</main></body></html>'),
      entry('skills.html', 'text/html', '<!doctype html><html><head><script src="assets/skills-console.js" defer></script></head><body><main>Skills</main></body></html>'),
      ...['photography','equipment','stem','education','contact','experience'].map(name => entry(name+'.html','text/html','<html><head></head></html>')),
      entry('lunarvow/index.html', 'text/html', '<!doctype html><head></head><main>Synthetic nested page</main>'),
      entry('assets/example.css', 'text/css', '.synthetic-example{color:blue}'),
    ];
    vm.runInContext('files = receiveFiles(fixtureFiles)', worker);
    for (const path of ['index.html', 'lunarvow/index.html']) {
      const opened = await worker.handle({ method: 'GET' }, path);
      const html = await opened.text();
      assert.equal(opened.status, 200);
      assert.equal(opened.headers.get('Cache-Control'), 'no-store');
      assert.equal(html.split(uiScript).length - 1, 1, 'one versioned UI script per decrypted response');
      assert.equal(html.split(sessionScript).length - 1, 1);
      assert.equal(html.split('assets/protected-media.js?v=references-1').length - 1, 1, 'reference media loads only after unlock');
      assert(!html.includes('gate-video.js') && !html.includes('gate-background.js'), 'the gate video controller is never injected into private pages');
      assert(html.indexOf(sessionScript) < html.indexOf(uiScript), 'session guard executes before UI enhancements');
      assert(html.indexOf(uiScript) < html.indexOf('</head>'));
      const topLevel = path === 'index.html';
      assert.equal(html.includes('assets/portfolio-tools.css'), topLevel);
      assert.equal(html.includes('assets/portfolio-finder.js'), topLevel);
      assert.equal(html.includes('assets/portfolio-layout.js'), topLevel);
      assert.equal(html.includes('assets/portfolio-layout.css'), topLevel);
      assert.equal(html.includes('assets/portfolio-viewer.js'), topLevel);
      assert.equal(html.includes('assets/portfolio-viewer.css'), topLevel);
      assert(!html.includes('assets/reference-film.js'));
      if (topLevel) assert(html.indexOf(uiScript) < html.indexOf('assets/portfolio-finder.js'));
      const head = await worker.handle({ method: 'HEAD' }, path);
      assert.equal(await head.text(), '');
    }
    const about = await (await worker.handle({ method:'GET' }, 'about.html')).text();
    assert(!about.includes('portfolio-viewer.'), 'unrelated chapters do not fetch the image viewer');
    assert(!about.includes('skill-view.'), 'model controls load only for Skills');
    assert(!about.includes('chapter-tools.'), 'page-specific tools are not global');
    for (const chapter of ['experience','education','projects','contact']) {
      const page=await (await worker.handle({method:'GET'},chapter+'.html')).text();
      assert.equal(page.split('assets/chapter-tools.js').length,2);
    }
    for (const chapter of ['education','projects','experience','contact']) {
      const page=await (await worker.handle({method:'GET'},chapter+'.html')).text();
      assert.equal(page.includes('assets/portfolio-viewer.js'),chapter !== 'contact');
      assert.equal(page.includes('assets/portfolio-viewer.css'),chapter !== 'contact');
    }
    assert(!about.includes('reference-film.'), 'unrelated chapters do not load the film controls');
    for (const chapter of ['photography','equipment','stem']) {
      const article=await (await worker.handle({method:'GET'},chapter+'.html')).text();
      assert.equal(article.split('assets/reference-film.js').length,2);
      assert(article.indexOf('assets/reference-film.js')<article.indexOf('assets/protected-media.js'));
    }
    const skills = await (await worker.handle({ method: 'GET' }, 'skills.html')).text();
    assert(skills.includes('assets/skill-view.css') && skills.includes('assets/skill-view.js'));
    assert(skills.indexOf('assets/skills-console.js') < skills.indexOf('assets/skill-view.js'));
    assert(!skills.includes('portfolio-viewer.'));
    const router = about.indexOf('<script defer src="./assets/navigation.js?v=4"');
    assert.equal(about.split(sessionScript).length - 1, 1);
    assert(about.indexOf('<meta charset="utf-8">') < about.indexOf(sessionScript));
    assert(about.indexOf(sessionScript) < router && router < about.indexOf(uiScript),
      'install the history guard before the page router, then mount the UI');
    const projects = await (await worker.handle({ method:'GET' }, 'projects.html')).text();
    assert(projects.indexOf('assets/navigation.js.map') < projects.indexOf(sessionScript),
      'a similarly named file is not the page router');
    const css = await worker.handle({ method: 'GET' }, 'assets/example.css');
    assert.equal(await css.text(), '.synthetic-example{color:blue}', 'non-HTML private files are unchanged');
    const invitation = await worker.handle({ method: 'GET', mode: 'navigate' }, 'unlock.html');
    assert.equal(invitation.headers.get('X-Portfolio-Locked'), '1');
    assert(!(await invitation.text()).includes('protected-ui.js'), 'legacy verification URL stays separate');
  });

  test(`${relative}: public UI/video code and ciphertext cannot be shadowed by decrypted archive entries`, async () => {
    const worker = loadWorker(relative), requests = [];
    const publicBodies = {
      'assets/protected-ui.js': '/* Synthetic public UI code */',
      'assets/gate-video.js': '/* Synthetic public video controller */',
      'assets/gate-background.js': '/* Synthetic public background controller */',
      'assets/protected-media.js': '/* Synthetic reference media runtime */',
      'assets/portfolio-tools.css': '/* Synthetic shared controls */',
      'assets/portfolio-finder.js': '/* Synthetic finder */',
      'assets/portfolio-layout.js': '/* Synthetic layout controller */',
      'assets/portfolio-layout.css': '/* Synthetic layout styles */',
      'assets/chapter-tools.js': '/* Synthetic chapter helpers */',
      'assets/portfolio-viewer.js': '/* Synthetic photo viewer */',
      'assets/portfolio-viewer.css': '/* Synthetic photo viewer styles */',
      'assets/game-library.js': '/* Synthetic library interface */',
      'assets/game-library.css': '/* Synthetic library styles */',
      'assets/skill-view.css': '/* Synthetic skills controls */',
      'assets/skill-view.js': '/* Synthetic skills interface */',
      'assets/reference-film.js': '/* Synthetic film controls */',
      'assets/reference-media.css': '/* Synthetic reference styles */',
      'assets/reference-photography.js': '/* Synthetic photo module */',
      'assets/reference-equipment.js': '/* Synthetic equipment module */',
      'assets/reference-stem.js': '/* Synthetic STEM module */',
      'assets/references/cosplay-sword-portrait.webp': 'synthetic-public-photo',
      'assets/references/drone-hover.mp4': 'synthetic-public-flight-video',
      'assets/anfield-anthem.mp4': 'synthetic-public-video',
      'assets/anfield-anthem.jpg': 'synthetic-public-poster',
      'assets/anfield-anthem.webp': 'synthetic-efficient-poster',
      'assets/liverpool-liver-bird-red.svg': 'synthetic-mark',
      'protected-site.json': '{"ciphertext":"synthetic-public-ciphertext"}',
    };
    worker.fetch = async (request, options) => {
      const url = new URL(request.url || request.href || request);
      const name = url.pathname.slice(basePath.length);
      requests.push({ name, cache: options?.cache });
      assert(Object.hasOwn(publicBodies, name), 'only expected public fixture URLs may be requested');
      return new Response(publicBodies[name]);
    };
    const request = name => new Request(origin + basePath + name + '?v=clarity-1');
    for (const name of Object.keys(publicBodies)) {
      const response = await worker.handle(request(name), name);
      assert.equal(await response.text(), publicBodies[name], 'public bootstrap works while locked');
    }
    for (const name of ['assets/private-example.js', 'assets/gate-video-private.js', 'assets/gate-video.js.map', 'assets/private.mp4', 'assets/anfield-anthem-private.mp4', 'assets/anfield-anthem.mp4.map', 'assets/references/private.jpg', 'assets/reference-private.js']) {
      const privateAsset = await worker.handle(request(name), name);
      assert.equal(privateAsset.status, 401, 'public helpers do not expose neighbouring private assets');
      assert.equal(privateAsset.headers.get('X-Portfolio-Locked'), '1');
    }
    worker.fixtureFiles = ['index.html', ...Object.keys(publicBodies)].map(path => ({
      path, type: path.endsWith('.html') ? 'text/html' : 'text/plain',
      data: new TextEncoder().encode('PRIVATE ARCHIVE ENTRY MUST NOT SHADOW BOOTSTRAP').buffer,
    }));
    vm.runInContext('files = receiveFiles(fixtureFiles)', worker);
    for (const name of Object.keys(publicBodies)) {
      const response = await worker.handle(request(name), name);
      assert.equal(await response.text(), publicBodies[name], 'decrypted entries cannot replace public bootstrap files');
    }
    assert.equal(requests.length, Object.keys(publicBodies).length * 2);
    assert(requests.every(request => request.cache === 'no-store'));
  });

  test(`${relative}: offline navigation stays locked, localizes its retry and never echoes a URL`, async () => {
    const worker = loadWorker(relative);
    worker.fetch = async () => { throw new Error('Offline'); };
    for (const [query, language, expected] of [
      ['zh-HK', 'en', 'zh-HK'], ['en', 'zh-HK', 'en'], ['ru', 'en', 'ru'],
      ['th', 'ru', 'th'], ['ko', 'en', 'ko'], ['ja', 'en', 'ja'], ['zh-CN', 'en', 'zh-CN'],
      ['unknown', 'zh-Hans', 'zh-CN'], ['__proto__', 'en-GB', 'en'], ['invalid', 'und', 'zh-HK'],
    ]) {
      const request = {
        method: 'GET', mode: 'navigate', headers: new Headers({ 'Accept-Language': language }),
        url: origin + basePath + 'projects.html?lang=' + query + '&private=DO_NOT_REFLECT',
      };
      const result = await worker.handle(request, 'projects.html');
      assert.equal(result.status, 503);
      assert.equal(result.headers.get('X-Portfolio-Locked'), '1');
      assert.equal(result.headers.get('Cache-Control'), 'no-store');
      assert.match(result.headers.get('Content-Security-Policy'), /default-src 'none'/);
      const content = await result.text();
      assert(content.includes('<html lang="' + expected + '">'));
      assert.match(content, /<a href="">[^<]+<\/a>/);
      assert.doesNotMatch(content, /<script\s|<iframe|<input|protected-site|DO_NOT_REFLECT/i);
      const scripts = [...content.matchAll(/<script>([^<]*)<\/script>/g)];
      assert.equal(scripts.length, 1);
      assert.match(scripts[0][1], /location\.reload\(\)/);
      const hash = crypto.createHash('sha256').update(scripts[0][1]).digest('base64');
      assert(result.headers.get('Content-Security-Policy').includes("script-src 'sha256-" + hash + "';"));
      assert.equal(await (await worker.handle({ ...request, method: 'HEAD' }, 'projects.html')).text(), '');
    }
  });

  test(`${relative}: reconnecting updates the local hint and only one deliberate reload starts`, async () => {
    const worker = loadWorker(relative);
    const result = worker.offlineGate({url:origin + basePath + 'index.html?lang=en'},false);
    const html = await result.text();
    const events = {}, attrs = new Map();
    const link = {
      addEventListener: (type,listener) => { events[type] = listener; },
      setAttribute: (key,value) => attrs.set(key,value),
      hasAttribute: key => attrs.has(key),
      removeAttribute: key => attrs.delete(key)
    };
    const status = {textContent:'',dataset:{
      loading:html.match(/data-loading="([^"]+)"/)[1],
      connected:html.match(/data-connected="([^"]+)"/)[1]
    }};
    let reloads = 0, timer = null;
    vm.runInNewContext(html.match(/<script>([^<]*)<\/script>/)[1], {
      document:{querySelector:selector => selector === 'a' ? link : status},
      addEventListener:(type,listener) => { events[type] = listener; },
      location:{reload:() => { reloads++; }},
      setTimeout:listener => { timer = listener; return 3; },
      clearTimeout:() => { timer = null; }
    });
    events.online();
    assert.equal(status.textContent,status.dataset.connected);
    events.offline();
    assert.equal(status.textContent,'');
    assert.equal(reloads,0);
    const click = () => events.click({preventDefault() {}});
    click(); click(); events.online();
    assert.equal(status.textContent,status.dataset.loading);
    assert.equal(reloads,1);
    assert.equal(attrs.get('aria-busy'),'true');
    timer();
    assert.equal(attrs.size,0);
    click();
    assert.equal(reloads,2);
    events.pageshow({persisted:true});
    assert.equal(timer,null);
    assert.equal(attrs.size,0);
  });

  test(`${relative}: directory links resolve and serve the nested index after unlock`, async () => {
    const worker = loadWorker(relative);
    for (const [route, expected] of [
      ['', 'index.html'],
      ['lunarvow/', 'lunarvow/index.html'],
      ['lunarvow/index.html', 'lunarvow/index.html'],
      ['projects.html', 'projects.html'],
    ]) {
      assert.equal(worker.pathFor(new URL(origin + basePath + route)), expected, route);
    }

    const locked = await worker.handle({ method: 'GET', mode: 'navigate' }, 'lunarvow/index.html');
    assert.equal(locked.headers.get('X-Portfolio-Locked'), '1');
    assert.match(await locked.text(), /Locked fixture/);

    worker.fixtureFiles = [
      { path: 'index.html', type: 'text/html', data: new TextEncoder().encode('<h1>Home fixture</h1>').buffer },
      { path: 'lunarvow/index.html', type: 'text/html', data: new TextEncoder().encode('<h1>Nested fixture</h1>').buffer },
    ];
    vm.runInContext('files = receiveFiles(fixtureFiles)', worker);
    const nestedPath = worker.pathFor(new URL(origin + basePath + 'lunarvow/'));
    const unlocked = await worker.handle({ method: 'GET' }, nestedPath);
    assert.equal(unlocked.status, 200);
    assert.match(await unlocked.text(), /Nested fixture/);
    const missing = await worker.handle({ method: 'GET' }, worker.pathFor(new URL(origin + basePath + 'missing/')));
    assert.equal(missing.status, 404);
  });

  test(`${relative}: invalid, traversal and out-of-scope paths stay rejected`, () => {
    const worker = loadWorker(relative);
    // Plain URL records retain suspicious segments that URL() would normalise
    // before a browser ever dispatches them to a worker.
    for (const relativePath of ['lunarvow//', '../', './', 'lunarvow/../', '%2e%2e%2f', '%252e%252e/', '%ZZ/', 'lunarvow/%5c/', 'lunarvow/%00/', 'lunarvow/%3f/']) {
      assert.equal(worker.pathFor({ origin, pathname: basePath + relativePath }), null, relativePath);
    }
    assert.equal(worker.pathFor({ origin: 'https://example.com', pathname: basePath }), null);
    assert.equal(worker.pathFor({ origin, pathname: '/lunarvow/' }), null);
    assert.equal(worker.pathFor({ origin, pathname: '/lunarvow-united-other/' }), null);
  });
}

test('preparation checks each digest, reuses good files and discards a cancelled handoff', async () => {
  const worker = loadWorker('protection/protected-worker.js');
  worker.crypto = crypto.webcrypto;
  const assets = new Map([['assets/game-library.css','one'],['assets/game-library.js','two']]);
  const rows = Array.from(assets, ([name,value]) => [
    name, value.length, crypto.createHash('sha256').update(value).digest('hex')
  ]);
  vm.runInContext('sessionResources',worker).push(...rows);
  const counts = new Map();
  let corrupt = true;
  worker.fetch = async (url,init) => {
    const name = url.pathname.slice(basePath.length);
    const row = rows.find(e=>e[0]===name);
    assert.equal(url.origin,origin);
    assert.equal(url.searchParams.get('rev'),row[2].slice(0,16));
    assert.equal(init.credentials,'omit');
    assert.equal(init.redirect,'error');
    counts.set(name,1+(counts.get(name)||0));
    return new Response(name.endsWith('.js') && corrupt ? 'bad' : assets.get(name));
  };
  async function stage(retry) {
    const controller = vm.runInContext('preparing = new AbortController()',worker);
    const next = new Map(), ready = vm.runInContext('prepared',worker);
    let paused;
    const stalled = new Promise(done => { paused = done; });
    const events = [];
    const port = {postMessage(value) {
      if (value.type === 'SITE_PAUSED') paused(value.missing);
      else events.push(value.loaded);
    }};
    const pending = worker.prepareSession(next,port,controller);
    assert.equal(await stalled,1);
    assert.equal(ready.has(next),false,'no partially prepared session');
    assert.equal(counts.get(rows[0][0]),1);
    assert.equal(counts.get(rows[1][0]),2);
    if (retry) {
      corrupt = false;
      port.onmessage({data:'RETRY'});
      await pending;
      assert.deepEqual(Array.from(counts.values()).sort(),[1,3]);
      assert.equal(events.at(-1),6);
      assert(events.every((n,i) => !i || n>=events[i-1]));
      assert.equal(ready.get(next).size,2);
      assert.equal(new TextDecoder().decode(ready.get(next).get(rows[1][0]).data),'two');
    } else {
      port.onmessage({data:'CANCEL'});
      await assert.rejects(pending,/Session ended/);
      assert(controller.signal.aborted);
      assert(!ready.has(next));
    }
  }
  await stage(false);
  counts.clear();
  await stage(true);
});

test('a silent queue stops after two idle periods even when fetch ignores its abort signal', async () => {
  const worker = loadWorker('protection/protected-worker.js');
  worker.crypto = crypto.webcrypto;
  const names = ['assets/industrial.css','assets/game-library.js','assets/skill-view.css',
    'assets/portfolio-tools.css','assets/flight-lab.js','assets/flight-lab.css',
    'assets/protected-media.js','assets/game-library.css','protected-session.js'];
  const digest = crypto.createHash('sha256').update('ok').digest('hex');
  vm.runInContext('sessionResources',worker).push(...names.map(name=>[name,2,digest]));
  const timers = new Set(), stalled = [], reports = [];
  worker.setTimeout = (run,ms) => {
    const entry = {run,ms};
    timers.add(entry);
    return entry;
  };
  worker.clearTimeout = entry => timers.delete(entry);
  const fireIdle = async ms => {
    const timer = [...timers].find(t=>t.ms===ms);
    assert(timer,'missing idle limit of '+ms+' ms');
    timer.run();
    await new Promise(setImmediate);
  };
  let connected = false;
  worker.fetch = async (url,{signal}) => {
    if (connected) return new Response('ok');
    return new Promise(resolve=>stalled.push({resolve,signal}));
  };
  const session = new Map(), ready = vm.runInContext('prepared',worker);
  const controller = vm.runInContext('preparing = new AbortController()',worker);
  const port = {postMessage:data=>reports.push(data)};
  const pending = worker.prepareSession(session,port,controller);
  assert.equal(stalled.length,6);
  await fireIdle(6000);
  assert.equal(stalled.length,10);
  assert(stalled.slice(0,6).every(request=>request.signal.aborted));
  await fireIdle(10000);
  assert(stalled.every(request=>request.signal.aborted));
  assert.equal(reports.at(-1).type,'SITE_PAUSED');
  assert.equal(reports.at(-1).missing,names.length);
  assert.equal(ready.has(session),false);
  const previous = reports.length;
  for (const request of stalled) request.resolve(new Response('ok'));
  await new Promise(setImmediate);
  assert.equal(reports.length,previous,'late completions must not move progress');
  assert.equal(ready.has(session),false);
  connected = true;
  port.onmessage({data:'RETRY'});
  await pending;
  assert.equal(ready.get(session).size,names.length);
  assert.equal(reports.at(-1).loaded,names.length*2);
  assert.equal(timers.size,0);
});

test('the fallback request is limited to one client and one exact URL, and its bytes must still match', async () => {
  const worker = loadWorker('protection/protected-worker.js');
  worker.crypto = crypto.webcrypto;
  worker.Uint8Array = Uint8Array;
  worker.MessageChannel = MessageChannel;
  const name = 'assets/library/catalog.bin';
  const digest = crypto.createHash('sha256').update('ok').digest('hex');
  const abort = new AbortController();
  let channel, address;
  const client = {id:'entrance',port:{postMessage(data,[port]) {
    address = data.url;
    channel = port;
  }}};
  const attempt = worker.prepareResource([name,2,digest],null,abort.signal,()=>{},true,client);
  assert.equal(address,origin+basePath+name+'?rev='+digest.slice(0,16)+'&retry=1');
  const intercept = (clientId,url) => {
    let response;
    const request = new Request(url,{mode:'same-origin',credentials:'omit'});
    worker.self.listeners.fetch({request,clientId,respondWith:r=>{response=r;}});
    return response;
  };
  assert.equal((await intercept('other',address)).status,401);
  assert.equal((await intercept(client.id,address+'&x')).status,401);
  assert.equal(intercept(client.id,address),undefined,'only ciphertext is requested from the static server');
  assert.equal((await intercept(client.id,address)).status,401);
  channel.postMessage(Uint8Array.of(1,2));
  channel.postMessage('END');
  await assert.rejects(attempt,/Mismatched revision/);
  channel.close();
  assert.equal(vm.runInContext('windowReads.size',worker),0);
});

test('only the originating tab can retry a block and a duplicate cannot advance the offset', async () => {
  const worker = loadWorker('protection/protected-worker.js');
  worker.crypto = crypto.webcrypto;
  const replies = [], controller = new AbortController();
  const port = {postMessage:value=>replies.push(value),close(){this.closed=true;}};
  const part = 48 * 1024;
  let active = port;
  const incoming = worker.receiveBundle({size:2*part+3},port,'owner',controller.signal,p=>{active=p;});
  const {ticket} = replies[0];
  const data = {type:'ARCHIVE_BLOCK',ticket,offset:0,block:new ArrayBuffer(part)};
  new Uint8Array(data.block).fill(47);
  port.onmessage({data});
  assert(new Uint8Array(data.block).every(b=>b===0));
  assert.deepEqual(replies.map(x=>x.offset),[0,part]);
  const direct = (id,body,from=origin) => worker.self.listeners.message({origin:from,source:{id},data:body,ports:[]});
  const last = {...data,offset:part*2,block:'YWJj'};
  direct('stranger',last);
  direct('owner',last,'https://unrelated.test');
  direct('owner',{...last,ticket:'expired'});
  const fresh = {postMessage:value=>replies.push(value),close(){this.closed=true;}};
  worker.self.listeners.message({origin,source:{id:'owner'},ports:[fresh],
    data:{...data,block:Buffer.alloc(part,99).toString('base64')}});
  assert(port.closed);
  assert.equal(active,fresh);
  assert.deepEqual(replies.map(x=>x.offset),[0,part,part]);
  direct('owner',{...data,offset:part,block:Buffer.alloc(part,23).toString('base64')});
  fresh.onmessage({data});
  assert.deepEqual(replies.map(x=>x.offset),[0,part,part,part*2]);
  direct('owner',last);
  const bytes = await incoming;
  assert(bytes.subarray(0,part).every(b=>b===47));
  assert(bytes.subarray(part,part*2).every(b=>b===23));
  assert.equal(Buffer.from(bytes.subarray(part*2)).toString(),'abc');
  assert.equal(vm.runInContext('blockReceiver',worker),null);
  assert.equal(port.onmessage,null);
  assert.equal(fresh.onmessage,null);
  assert.equal(vm.runInContext('files',worker),null);
});

test('invalid lengths, out-of-order chunks and cancelled uploads leave no pending receiver', async () => {
  const worker = loadWorker('protection/protected-worker.js');
  worker.crypto = crypto.webcrypto;
  for (const size of [0,17,30000001,70.5]) {
    assert.throws(()=>worker.receiveBundle({size},{},'owner',new AbortController().signal));
  }
  for (const reason of ['length','offset','text','lock','cancel']) {
    const controller = worker.nextController = new AbortController();
    vm.runInContext('preparing = nextController',worker);
    let ticket;
    const port = {postMessage:value=>{ticket=value.ticket;}};
    const incoming = worker.receiveBundle({size:33},port,'owner',controller.signal);
    if (reason==='lock') worker.invalidatePreparation();
    else if (reason==='cancel') port.onmessage({data:'CANCEL'});
    else port.onmessage({data:{type:'ARCHIVE_BLOCK',ticket,offset:reason==='offset'?1:0,
      block:reason==='text'?'*'.repeat(44):new ArrayBuffer(reason==='length'?32:33)}});
    await assert.rejects(incoming);
    assert.equal(port.onmessage,null);
    assert.equal(vm.runInContext('blockReceiver',worker),null);
    assert.equal(vm.runInContext('files',worker),null);
  }
});

test('worker unpacking validates the whole bundle and keeps the gallery key out of the file map', async () => {
  const worker = loadWorker('protection/protected-worker.js');
  Object.assign(worker,{crypto:crypto.webcrypto,DecompressionStream});
  const home = {path:'index.html',type:'text/html',data:Buffer.from('test home').toString('base64')};
  const secret = {path:'assets/library-access.bin',type:'application/octet-stream',
    data:crypto.randomBytes(32).toString('base64')};
  const gzip = files => new Uint8Array(zlib.gzipSync(JSON.stringify({version:1,files})));
  const unpack = bytes => worker.unpackBundle(bytes,new AbortController().signal);
  const good = gzip([secret,home]);
  const result = worker.testBundle = await unpack(good);
  assert(good.every(b=>b===0));
  assert.deepEqual([...result.keys()],['index.html']);
  assert.equal(Buffer.from(result.get('index.html').data).toString(),'test home');
  const key = vm.runInContext('libraryKeys.get(testBundle)',worker);
  assert.equal(key.extractable,false);
  assert.equal(key.algorithm.name,'AES-GCM');
  assert.deepEqual(key.usages,['decrypt']);
  const bad = [[],[secret],[home,home],[home,secret,secret],[home,{...secret,data:'bad'}],
    [home,{...secret,type:'text/html'}],[home,{...home,path:'../leak'}],[{...home,type:'bad\r\nheader'}],
    [{...home,data:'YW Jj'}],[{...home,data:'bad*'}]];
  for (const input of [...bad.map(gzip),new Uint8Array([1,2,3])]) {
    await assert.rejects(unpack(input));
    assert(input.every(b=>b===0));
  }
  assert.equal(vm.runInContext('files',worker),null);
});

test('a pending archive invitation cannot reopen a locked session', async () => {
  const worker = loadWorker('protection/protected-worker.js');
  worker.self.clients = {get:async () => ({id:'owner',url:origin+basePath,type:'window'})};
  let active;
  const events = [];
  const port = {postMessage:value=>events.push(value),close(){}};
  worker.self.listeners.message({origin,source:{id:'owner'},data:{type:'PREPARE_PORT'},
    ports:[port],waitUntil:promise=>{active=promise;}});
  await new Promise(setImmediate);
  assert.equal(events[0].type,'SITE_READY');
  worker.invalidatePreparation();
  port.onmessage({data:{type:'UNLOCK',preload:1,files:[
    {path:'index.html',type:'text/html',data:new ArrayBuffer(4)}
  ]}});
  await active;
  assert.equal(events.at(-1).ok,false);
  assert.equal(vm.runInContext('files',worker),null);
});

test('prepared chapters skip automatic overlays while explicit replay and unknown scripts stay intact', () => {
  const worker = loadWorker('protection/protected-worker.js');
  const controller = `
    function startPageMotion() { calls.push("motion"); }
    function showArrival(mode="intro"){ calls.push(mode); }
    if(firstArrival)showArrival("intro");else showArrival("page");
    window.BHR_LOADING = {show:showArrival};
    window.BHR_ENTRY?.ready;
  `;
  const fixture = source => {
    const session = new Map([
      ['assets/motion.js',{data:new TextEncoder().encode(source).buffer}],
      ['assets/page-entry.js',{data:new TextEncoder().encode('root.classList.add("page-loading-pending");').buffer}]
    ]);
    worker.singleArrival(session);
    return path => new TextDecoder().decode(session.get('assets/'+path+'.js').data);
  };
  const current = fixture(controller);
  assert.doesNotMatch(current('page-entry'),/page-loading-pending/);
  for (const firstArrival of [false,true]) {
    const calls = [];
    const context = {calls,firstArrival,window:{BHR_ENTRY:{release:()=>calls.push('release')}}};
    vm.runInNewContext(current('motion'),context);
    context.window.BHR_LOADING.show('departure');
    context.window.BHR_LOADING.show('page');
    assert.deepEqual(calls,['release','motion']);
    context.window.BHR_LOADING.show('intro');
    assert.deepEqual(calls,['release','motion','intro']);
  }
  const other = controller.replaceAll('startPageMotion','differentController');
  assert.equal(fixture(other)('motion'),other);
  assert.match(fixture(other)('page-entry'),/page-loading-pending/);
});

test('published worker matches its template, every runtime fingerprint and the encrypted publication revision', () => {
  const template = fs.readFileSync(path.join(root, 'protection/protected-worker.js'), 'utf8');
  const published = fs.readFileSync(path.join(root, 'docs/protected-worker.js'), 'utf8');
  const { workerSource } = require('../preload-site.cjs');
  const { walkFiles } = require('../prepare-protected-site.cjs');
  const revision = crypto.createHash('sha256').update(require('../../docs/protected-site.json').ciphertext).digest('hex');
  const files = walkFiles(path.join(root, 'protection'));
  assert.equal(published,workerSource(template,files,revision));
  const rows = JSON.parse(published.match(/const sessionResources = (\[[^;]+\]);/)[1]);
  const entries = new Map(rows.map(([name,size,hash]) => [name,{size,hash}]));
  for (const name of ['protected-session.js','assets/skill-particles.js','assets/reference-film.js',
    'assets/references/drone-hover.mp4','assets/game-library.js','assets/library/catalog.bin',
    ...Array.from({length:8},(_,i)=>'assets/skills-0'+(i+1)+'.bin')]) assert(entries.has(name),name);
  const worker = loadWorker('docs/protected-worker.js');
  for (const [name,{size,hash}] of entries) {
    assert(worker.firstPartyAsset(name),name + ' has a preparation route');
    const content = fs.readFileSync(path.join(root,'docs',name));
    assert.equal(size,content.length,name);
    assert.equal(hash,crypto.createHash('sha256').update(content).digest('hex'),name);
  }
  for (const name of ['assets/library-access.bin','protected-site.json','protected-unlock.js','assets/gate-video.js'])
    assert(!entries.has(name));
});

test('protected builds require and copy nested public runtimes without exposing source HTML', t => {
  // Publication stages are renamed atomically from .private; keep this
  // synthetic build on the same filesystem even when /tmp is another mount.
  const privateRoot = path.join(root, '.private');
  fs.mkdirSync(privateRoot, { recursive: true, mode: 0o700 });
  const folder = fs.mkdtempSync(path.join(privateRoot, 'ui-build-test-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const sourceRoot = path.join(folder, 'private-source'), protectionRoot = path.join(folder, 'public-runtime');
  const outputRoot = path.join(folder, 'output');
  fs.mkdirSync(sourceRoot); fs.mkdirSync(protectionRoot);
  const privateText = '<!doctype html><main>Synthetic private UI build fixture</main>';
  fs.writeFileSync(path.join(sourceRoot, 'index.html'), privateText);
  fs.writeFileSync(path.join(protectionRoot, 'index.html'), '<!doctype html><head><script src="__BASE_PATH__protected-unlock.js" defer></script></head><div id="gate-challenge"></div>');
  for (const name of ['protected-worker.js', 'protected-session.js', 'protected-unlock.js']) fs.writeFileSync(path.join(protectionRoot, name), '/* Synthetic runtime fixture */' + (name === 'protected-worker.js' ? '\nconst sessionResources = [];' : ''));
  const options = {
    sourceRoot, protectionRoot, outputRoot, basePath,
    accessConfig: { archiveId: 'synthetic-ui-build-fixture', archiveKeyB64: crypto.randomBytes(32).toString('base64'), authOrigin: 'https://synthetic-ui.workers.dev' },
  };
  assert.throws(() => prepareProtectedSite(options), /Protection runtime is incomplete/);
  assert.equal(fs.existsSync(outputRoot), false, 'missing runtime fails before public output is written');
  const uiCode = '/* Generic public UI fixture: no private content */';
  fs.mkdirSync(path.join(protectionRoot, 'assets'));
  fs.writeFileSync(path.join(protectionRoot, 'assets/protected-ui.js'), uiCode);
  assert.throws(() => prepareProtectedSite(options), /Protection runtime is incomplete/, 'a missing gate video controller must fail the build');
  const videoCode = '/* Public video controller fixture: no authentication */';
  fs.writeFileSync(path.join(protectionRoot, 'assets/gate-video.js'), videoCode);
  assert.throws(() => prepareProtectedSite(options), /Protection runtime is incomplete/, 'the background and public media must be present');
  fs.writeFileSync(path.join(protectionRoot, 'assets/gate-background.js'), videoCode);
  fs.writeFileSync(path.join(protectionRoot, 'assets/anfield-anthem.mp4'), 'synthetic-video');
  fs.writeFileSync(path.join(protectionRoot, 'assets/anfield-anthem.jpg'), 'synthetic-poster');
  fs.writeFileSync(path.join(protectionRoot, 'assets/anfield-anthem.webp'), 'synthetic-poster');
  fs.writeFileSync(path.join(protectionRoot, 'assets/liverpool-liver-bird-red.svg'), '<svg/>');
  assert.throws(() => prepareProtectedSite(options), /Protection runtime is incomplete/, 'reference chapter runtimes must also be present');
  for (const name of ['industrial.css','portfolio-tools.css','portfolio-finder.js','chapter-tools.js','portfolio-viewer.js','portfolio-viewer.css','skill-view.css','skill-view.js','game-library.css','game-library.js','reference-film.js','transition-loading.css','flight-lab.css','flight-engine.js','flight-lab.js','stem-plate.svg','protected-media.js','reference-media.css','reference-photography.js','reference-equipment.js','reference-stem.js']) fs.writeFileSync(path.join(protectionRoot, 'assets', name), '/* Synthetic reference runtime */');
  assert.throws(() => prepareProtectedSite(options), /Protection runtime is incomplete/, 'missing layout runtime');
  fs.writeFileSync(path.join(protectionRoot, 'assets/portfolio-layout.js'), '/* synthetic chapter layout */');
  assert.throws(() => prepareProtectedSite(options), /Protection runtime is incomplete/, 'missing layout stylesheet');
  fs.writeFileSync(path.join(protectionRoot, 'assets/portfolio-layout.css'), '/* synthetic chapter styling */');
  prepareProtectedSite(options);
  assert.equal(fs.readFileSync(path.join(outputRoot, 'assets/portfolio-layout.js'), 'utf8'), '/* synthetic chapter layout */');
  assert.equal(fs.readFileSync(path.join(outputRoot, 'assets/portfolio-layout.css'), 'utf8'), '/* synthetic chapter styling */');
  assert.equal(fs.readFileSync(path.join(outputRoot, 'assets/protected-ui.js'), 'utf8'), uiCode);
  assert.equal(fs.readFileSync(path.join(outputRoot, 'assets/gate-video.js'), 'utf8'), videoCode);
  assert.equal(fs.existsSync(path.join(outputRoot, 'protected-ui.js')), false, 'helper is published only under assets for router compatibility');
  const gate = fs.readFileSync(path.join(outputRoot, 'index.html'), 'utf8');
  assert(gate.includes('id="gate-challenge"'));
  assert(!gate.includes('protected-ui.js'), 'UI runtime is injected by the unlocked worker, not by the gate');
  assert(!gate.includes('portfolio-layout.'), 'chapter navigation stays off the verification screen');
  const publicFiles = [];
  function collect(folder) {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) collect(file);
      else publicFiles.push(file);
    }
  }
  collect(outputRoot);
  for (const file of publicFiles) {
    const text = fs.readFileSync(file, 'utf8');
    assert(!text.includes(privateText), 'published output must not contain plaintext source HTML');
    assert(!text.includes(options.accessConfig.archiveKeyB64), 'public runtime must not contain the synthetic archive key');
  }
  const misplacedKey = path.join(protectionRoot,'assets/library-access.bin');
  fs.writeFileSync(misplacedKey,crypto.randomBytes(32));
  assert.throws(() => prepareProtectedSite(options), /inside the private archive/);
  fs.unlinkSync(misplacedKey);
  const catalog = path.join(protectionRoot,'assets/library/catalog.bin');
  fs.mkdirSync(path.dirname(catalog), {recursive:true});
  fs.writeFileSync(catalog,JSON.stringify({title:'A plaintext library must never be public'}));
  assert.throws(() => prepareProtectedSite(options), /Unexpected file in the encrypted library/);
  fs.unlinkSync(catalog);
  fs.writeFileSync(path.join(protectionRoot, 'assets/unexpected-helper.html'), '<main>Must not become a public helper</main>');
  assert.throws(() => prepareProtectedSite(options), /Reserved protection runtime path: assets\/unexpected-helper\.html/);
  assert.equal(fs.readFileSync(path.join(outputRoot, 'index.html'), 'utf8'), gate, 'a rejected helper preserves the prior publication');
});

function fixture(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'lunarvow-recovery-test-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const archive = {
    version: 1,
    files: [
      { path: 'index.html', type: 'text/html; charset=utf-8', data: Buffer.from('<h1>Synthetic private fixture</h1>').toString('base64') },
      { path: 'assets/example.txt', type: 'text/plain', data: Buffer.from('Temporary recovery test only.').toString('base64') },
    ],
  };
  const config = {
    archiveId: 'synthetic-recovery-fixture-v2',
    archiveKeyB64: crypto.randomBytes(32).toString('base64'),
    authOrigin: 'https://synthetic-recovery.workers.dev',
  };
  const bundle = path.join(folder, 'bundle.json');
  const configPath = path.join(folder, 'access.json');
  const passwordPath = path.join(folder, 'missing-password.txt');
  fs.writeFileSync(configPath, JSON.stringify(config), { mode: 0o600 });
  return { folder, archive, config, bundle, configPath, passwordPath };
}

function recover(f, output, additional = []) {
  return spawnSync(process.execPath, [cli, '--decrypt', f.bundle, '--output', output, ...additional], {
    encoding: 'utf8',
    env: { ...process.env, PORTFOLIO_ACCESS_CONFIG: f.configPath, PORTFOLIO_PASSWORD_FILE: f.passwordPath },
  });
}

test('v2 CLI recovery uses its archive key when no legacy password file exists', t => {
  const f = fixture(t);
  fs.writeFileSync(f.bundle, JSON.stringify(encryptArchive(f.archive, f.config)));
  const output = path.join(f.folder, 'recovered');
  const result = recover(f, output);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).restored_files, 2);
  assert.equal(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), '<h1>Synthetic private fixture</h1>');
  assert.equal(fs.readFileSync(path.join(output, 'assets/example.txt'), 'utf8'), 'Temporary recovery test only.');
  assert.equal(fs.existsSync(f.passwordPath), false);
});

test('v2 CLI recovery rejects an incorrect archive key without creating plaintext output', t => {
  const f = fixture(t);
  fs.writeFileSync(f.bundle, JSON.stringify(encryptArchive(f.archive, f.config)));
  fs.writeFileSync(f.configPath, JSON.stringify({ ...f.config, archiveKeyB64: crypto.randomBytes(32).toString('base64') }));
  const output = path.join(f.folder, 'rejected');
  const result = recover(f, output);
  assert.notEqual(result.status, 0);
  assert.equal(fs.existsSync(output), false);
});

test('legacy v1 CLI recovery still requires and accepts the correct password file', t => {
  const f = fixture(t);
  const password = 'synthetic-test-password';
  const salt = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(password, salt, 600000, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(zlib.gzipSync(Buffer.from(JSON.stringify(f.archive)))), cipher.final(), cipher.getAuthTag()]);
  key.fill(0);
  fs.writeFileSync(f.bundle, JSON.stringify({ version: 1, kdf: 'PBKDF2-SHA-256', iterations: 600000, compression: 'gzip', salt: salt.toString('base64'), iv: iv.toString('base64'), ciphertext: ciphertext.toString('base64') }));
  // Legacy recovery must not read the v2 configuration.
  fs.unlinkSync(f.configPath);
  const output = path.join(f.folder, 'legacy');
  const missing = recover(f, output);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Password file is missing/);
  assert.equal(fs.existsSync(output), false);

  const specifiedPasswordPath = path.join(f.folder, 'legacy-password.txt');
  fs.writeFileSync(specifiedPasswordPath, 'wrong-synthetic-password', { mode: 0o600 });
  const wrong = recover(f, output, ['--password-file', specifiedPasswordPath]);
  assert.notEqual(wrong.status, 0);
  assert.equal(fs.existsSync(output), false);

  fs.writeFileSync(specifiedPasswordPath, password, { mode: 0o600 });
  const restored = recover(f, output, ['--password-file', specifiedPasswordPath]);
  assert.equal(restored.status, 0, restored.stderr);
  assert.equal(JSON.parse(restored.stdout).restored_files, 2);
  assert.equal(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), '<h1>Synthetic private fixture</h1>');
});

test('Skills runtime mirrors and eight packed 3D models are complete', () => {
  for (const name of ['skill-particles.js', ...Array.from({length:8}, (_,i) => 'skills-0' + (i+1) + '.bin')]) {
    const data = fs.readFileSync(path.join(root,'protection/assets',name));
    assert.deepEqual(fs.readFileSync(path.join(root,'docs/assets',name)),data);
    if (name.endsWith('.bin')) {
      const raw = zlib.gunzipSync(data);
      assert.equal(raw.toString('ascii',0,4),'LVP2');
      const count = raw.readUInt32LE(4);
      assert.equal(count,102400);
      assert.equal(raw.length,8+8*count);
      for (let axis = 0; axis < 3; axis++) {
        const offset = 8 + 2 * axis * count;
        let position = 0;
        for (let i = offset; i < offset + count; i++) {
          const delta = raw[i] + 256 * raw[i + count];
          position += delta >= 32768 ? delta - 65536 : delta;
          if (position < -32768 || position > 32767) {
            assert.fail(name + ' exceeds the signed 16-bit range on axis ' + axis);
          }
        }
      }
      const groups = new Set(raw.subarray(8+7*count));
      const expected = [3,3,2,1,3,4,1,3][Number(name[8])-1];
      assert.deepEqual([...groups].sort(), Array.from({length:expected+1}, (_,i)=>i), name);
    }
  }
});
