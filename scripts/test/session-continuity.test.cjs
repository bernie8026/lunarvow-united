'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '../..');
const source = fs.readFileSync(path.join(root, 'protection/protected-session.js'), 'utf8');
const origin = 'https://fixture.test';
const base = '/lunarvow-united/';
const endedKey = 'portfolio-protected-ended';
const initialTime = 1000000;

async function session({ idleAfter = 30000, initiallyHidden = false, readyState = "complete", contact, recovery } = {}) {
  let now = initialTime, timerId = 0;
  const timers = new Map(), storage = new Map(), messages = [], navigation = [], replayed = [];
  if (recovery !== undefined) storage.set('portfolio-protected-recovery', recovery);
  const handlers = { window: new Map(), document: new Map(), worker: new Map() };
  const on = (group, name, fn) => {
    if (!handlers[group].has(name)) handlers[group].set(name, []);
    handlers[group].get(name).push(fn);
  };
  const emit = (group, name, event = {}) => { for (const fn of handlers[group].get(name) || []) fn(event); };
  const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  const schedule = (fn, delay) => { const id = ++timerId; timers.set(id, { at: now + delay, fn }); return id; };
  async function advance(ms) {
    const end = now + ms;
    while (true) {
      const next = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].fn();
      await flush();
    }
    now = end;
    await flush();
  }
  class Element {
    constructor() { this.handlers = {}; this.children = []; this.dataset = {}; this.style = {}; this.attributes = {}; this.isConnected = true; }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(name, fn) { this.handlers[name] = fn; }
    append(...nodes) { this.children.push(...nodes); }
    querySelector() { return this.children.find(node => node.className === 'site-lock') || null; }
    closest() { return this.href ? this : null; }
    hasAttribute(name) { return Object.hasOwn(this.attributes, name); }
    focus() {}
    dispatchEvent(event) { replayed.push({ href: this.href, event }); return true; }
  }
  const classes = new Set(), footer = new Element();
  const html = new Element();
  html.lang = 'en';
  html.classList = { add: name => classes.add(name), remove: name => classes.delete(name) };
  const document = {
    readyState,
    hidden: initiallyHidden,
    currentScript: { src: origin + base + 'protected-session.js?v=foreground-1' },
    documentElement: html,
    body: {
      classList: { contains: () => true },
      style: { setProperty(name, value, priority) { this[name] = { value, priority }; } },
    },
    head: { append() {} },
    addEventListener: (name, fn) => on('document', name, fn),
    createElement: () => new Element(),
    querySelector: selector => selector === '.footer-links' ? footer :
      selector === 'form#contact-form:not([action])' ? contact : null,
  };
  const location = new URL(origin + base + (contact ? 'contact.html' : '') + '?lang=en');
  location.reload = () => navigation.push(location.pathname + location.search + location.hash);
  location.replace = target => navigation.push(target);
  class MessageChannel {
    constructor() {
      this.port1 = { close() {} };
      this.port2 = { postMessage: (data,ports) => queueMicrotask(() => this.port1.onmessage?.({ data,ports })) };
    }
  }
  function worker() {
    return {
      scriptURL: origin + base + 'protected-worker.js',
      unlocked: true, lastEvent: now, hold: false, pending: [],
      postMessage(message, ports) {
        assert(['STATE', 'LOCK'].includes(message.type), 'session guard never authenticates or replays UNLOCK');
        messages.push(message.type);
        if (now - this.lastEvent >= idleAfter) this.unlocked = false;
        this.lastEvent = now;
        if (message.type === 'LOCK') this.unlocked = false;
        const reply = value => ports[0].postMessage({ ok: true, unlocked: value },
          message.type === 'LOCK' && this.receipt ? [this.receipt] : undefined);
        if (message.type === 'STATE' && this.hold) this.pending.push(reply);
        else reply(this.unlocked);
      },
      release(value = this.unlocked) { for (const reply of this.pending.splice(0)) reply(value); },
    };
  }
  const serviceWorker = { controller: worker(), addEventListener: (name, fn) => on('worker', name, fn) };
  const window = {
    addEventListener: (name, fn) => on('window', name, fn),
    dispatchEvent: event => emit('window', event.type, event),
    fetch: async () => new Response('synthetic response'),
  };
  const context = {
    window, document, navigator: { serviceWorker }, location, URL, Element, MessageChannel,
    MouseEvent: class { constructor(type, options) { this.type = type; Object.assign(this, options); } },
    PopStateEvent: class { constructor(type, options) { this.type = type; Object.assign(this, options); } },
    sessionStorage: {
      getItem: key => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
    Date: class extends Date { static now() { return now; } },
    setTimeout: schedule, clearTimeout: id => timers.delete(id), queueMicrotask,
  };
  vm.runInNewContext(source, context, { filename: 'protected-session.js' });
  await flush();
  return {
    document, window, serviceWorker, storage, messages, navigation, replayed, classes, footer, timers,
    advance, flush, worker, emit, location,
    async click(href) {
      const link = new Element();
      link.href = new URL(href, location.href).href;
      const event = { target: link, button: 0, preventDefault() { this.prevented = true; }, stopImmediatePropagation() {} };
      emit('window', 'click', event);
      await flush();
      return event;
    },
    async visibility(hidden) { document.hidden = hidden; emit('document', 'visibilitychange'); await flush(); },
    heartbeatCount: () => [...timers.values()].filter(timer => timer.at - now === 15000).length,
  };
}

test('published and source session guards match', () => {
  assert.equal(fs.readFileSync(path.join(root, 'docs/protected-session.js'), 'utf8'), source);
});

test('returning through verification resets a browser-restored local contact form just once', async () => {
  let resets = 0;
  const contact = { reset() { resets++; } };
  const recovery = JSON.stringify({path:base + 'contact.html', time:initialTime - 25000});
  const page = await session({contact, recovery, readyState:'interactive'});
  assert.equal(resets, 1);
  assert.deepEqual(page.messages, ['STATE']);
  assert.equal(page.storage.size, 0);
  await page.visibility(true);
  await page.visibility(false);
  page.emit('window', 'pageshow', {persisted:true});
  await page.flush();
  assert.equal(resets, 1, 'ordinary checks preserve edits made after verification');
});

test('ordinary reloads and unrelated or invalid recovery records leave the form alone', async () => {
  let resets = 0;
  const contact = { reset() { resets++; } };
  for (const recovery of [undefined, '{', 'null', JSON.stringify({path:base + 'contact.html'}),
    JSON.stringify({path:base + 'stem.html', time:initialTime})]) {
    const page = await session({contact, recovery});
    assert.deepEqual(page.messages, ['STATE']);
    assert.equal(page.navigation.length, 0);
  }
  assert.equal(resets, 0);
});

test('a missing or broken contact form cannot interrupt verification', async () => {
  const recovery = JSON.stringify({path:base + 'contact.html', time:initialTime});
  for (const contact of [null, {reset() { throw new Error('unavailable form'); }}]) {
    const page = await session({contact, recovery});
    assert.deepEqual(page.messages, ['STATE']);
    assert.equal(page.heartbeatCount(), 1);
    assert.equal(page.storage.size, 0);
  }
});

test('history verification starts before the deferred router can register the footer', async () => {
  const page = await session({ readyState: 'interactive' });
  assert.deepEqual(page.messages, ['STATE']);
  assert.equal(page.heartbeatCount(), 1);
  assert.equal(page.footer.children.length, 0);
  let stopped = false, mountFooter;
  page.emit('window','popstate',{state:{},stopImmediatePropagation:()=>{ stopped = true; }});
  await page.flush();
  assert.equal(stopped, true);
  assert.deepEqual(page.messages, ['STATE', 'STATE']);
  page.window.PORTFOLIO_PAGES = {
    register(name, src, mount) {
      assert.equal(name,'protected-session');
      assert.equal(src,page.document.currentScript.src);
      mountFooter = mount;
    },
  };
  page.emit('document','DOMContentLoaded');
  assert.equal(typeof mountFooter, 'function');
  mountFooter({on() {}, cleanup() {}});
  assert.equal(page.footer.children.length, 1);
  assert.equal(page.heartbeatCount(), 1);
});

test('a page opened in the background stays covered until its first visible verification', async () => {
  const page = await session({ initiallyHidden: true });
  assert(page.classes.has('portfolio-session-checking'));
  assert.equal(page.messages.length, 0);
  assert.equal(page.timers.size, 0);
  await page.visibility(false);
  assert.equal(page.messages.length, 1);
  assert.equal(page.classes.has('portfolio-session-checking'), false);
  assert.equal(page.heartbeatCount(), 1);
});

test('custom queries, unknown fragments and non-chapter paths stay out of the return notice', async () => {
  const page = await session();
  const packets = [], timers = page.heartbeatCount();
  page.serviceWorker.controller.postMessage = msg => packets.push({...msg});
  const visit = target => {
    page.location.href = new URL(target,origin+base).href;
    page.emit('document','portfolio:navigated',{detail:{to:'unused.html'}});
  };
  visit('photography.html?lang=en&example=unsaved#sample');
  visit('lunarvow/index.html');
  visit('https://other.test/stem.html');
  visit('assets/exhibit.bin');
  visit('./');
  assert.deepEqual(packets,[{type:'CHAPTER', name:'photography.html'}, {type:'CHAPTER', name:'index.html'}]);
  assert.equal(page.storage.size,0);
  assert.equal(page.heartbeatCount(),timers);
});

test('a language switch and a known heading update the in-memory return location', async () => {
  const page = await session();
  const packets = [];
  page.serviceWorker.controller.postMessage = packet => packets.push({...packet});
  page.location.href = origin + base + 'stem.html?lang=zh-HK#drone-reference';
  page.emit('document', 'portfolio:navigated');
  page.emit('document', 'portfolio:language');
  // The existing router sets the URL after announcing the language change.
  page.location.search = '?lang=ja';
  await page.flush();
  page.location.hash = '#flight-lab';
  page.emit('window', 'hashchange');
  page.location.hash = '#contact-form';
  page.emit('window', 'hashchange');
  page.location.href = origin + base + 'stem.html?lang=other#text=sample';
  page.emit('window', 'hashchange');
  const route = {type:'CHAPTER', name:'stem.html'};
  assert.deepEqual(packets, [
    {...route, language:'zh-HK', section:'drone-reference'},
    {...route, language:'ja', section:'drone-reference'},
    {...route, language:'ja', section:'flight-lab'},
    {...route, language:'ja'},
    route
  ]);
  assert.equal(page.storage.size, 0);
});


test('foreground reading checks STATE every 15 seconds and preserves ordinary navigation beyond idle timeout', async () => {
  const page = await session();
  assert.equal(page.heartbeatCount(), 1);
  await page.advance(60000);
  assert.equal(page.messages.length, 5, 'initial verification and four foreground heartbeats');
  assert.equal(page.serviceWorker.controller.unlocked, true);
  await page.click('projects.html?lang=en');
  assert.equal(page.replayed.length, 1);
  assert.deepEqual(page.navigation, []);
  assert(page.messages.every(type => type === 'STATE'));
  assert.equal(page.storage.size, 0, 'no credentials or content are stored to retain the session');
});

test('hidden/pagehide suspend heartbeats and visible/pageshow verify before restarting a single timer', async () => {
  const page = await session({ idleAfter: Infinity });
  await page.visibility(true);
  const before = page.messages.length;
  await page.advance(60000);
  assert.equal(page.messages.length, before);
  assert.equal(page.timers.size, 0);
  await page.visibility(false);
  assert.equal(page.messages.length, before + 1);
  assert.equal(page.heartbeatCount(), 1);
  page.emit('window', 'pagehide');
  await page.advance(60000);
  assert.equal(page.messages.length, before + 1);
  page.emit('window', 'pageshow');
  await page.flush();
  page.emit('window', 'pageshow');
  await page.flush();
  assert.equal(page.heartbeatCount(), 1, 'repeated lifecycle events do not duplicate timers');
});

test('temporary checks retain the layout and the recovery action remains outside the retired page', async () => {
  const page = await session();
  const style = page.document.body.style;
  await page.visibility(true);
  await page.visibility(false);
  page.emit('window', 'pagehide');
  page.emit('window', 'pageshow');
  await page.flush();
  assert.equal(style.display, undefined);
  assert.equal(page.heartbeatCount(), 1);

  // A second visit to the same gate in close succession uses an explicit
  // recovery action. It must remain reachable after hiding the old page.
  page.storage.set('portfolio-protected-recovery', JSON.stringify({path:base, time:initialTime}));
  await page.footer.querySelector().handlers.click();
  assert.deepEqual(style.display, {value:'none', priority:'important'});
  assert.deepEqual(page.navigation, []);
  const panel = page.document.documentElement.children.find(node => node.attributes.role === 'alertdialog');
  assert(panel);
  panel.children.at(-1).handlers.click();
  assert.deepEqual(page.navigation, [base + '?lang=en']);
  assert.equal(page.heartbeatCount(), 0);
});

test('worker loss during a pending heartbeat keeps the clicked destination locked and does not replay navigation', async () => {
  const page = await session();
  const worker = page.serviceWorker.controller;
  worker.hold = true;
  await page.advance(15000);
  await page.click('projects.html?lang=zh-HK#featured');
  worker.unlocked = false;
  worker.release(false);
  await page.flush();
  assert.deepEqual(page.navigation, [base + 'projects.html?lang=zh-HK#featured']);
  assert.equal(page.replayed.length, 0);
  assert.equal(worker.unlocked, false);
  assert.equal(page.timers.size, 0);
  const marker = JSON.parse(page.storage.get(endedKey));
  assert.deepEqual(Object.keys(marker).sort(), ['path', 'reason', 'time']);
  assert.equal(marker.path, base + 'projects.html');
  assert.equal(marker.reason, 'ended');
  assert(Number.isFinite(marker.time));
  assert(![...page.storage.values()].some(value => value.includes('https:') || value.includes('featured') || value.includes('lang=')));
});

test('returning after hidden worker eviction requires a fresh login without any unlock replay', async () => {
  const page = await session();
  await page.visibility(true);
  await page.advance(60000);
  await page.visibility(false);
  assert.deepEqual(page.navigation, [base + '?lang=en']);
  assert.equal(page.serviceWorker.controller.unlocked, false);
  assert.equal(page.replayed.length, 0);
  assert.equal(page.timers.size, 0);
  assert(page.messages.every(type => type === 'STATE'));
});

test('a timed-out foreground check stops heartbeats and preserves a pending internal destination', async () => {
  const page = await session();
  page.serviceWorker.controller.hold = true;
  await page.advance(15000);
  await page.click('education.html?lang=en');
  await page.advance(8000);
  assert.deepEqual(page.navigation, [base + 'education.html?lang=en']);
  assert.equal(page.replayed.length, 0);
  assert.equal(page.timers.size, 0);
});

test('late checks after hiding or pagehide neither navigate nor uncover the page or restart heartbeats', async () => {
  for (const event of ['hidden', 'pagehide']) {
    for (const unlocked of [false, true]) {
      const page = await session();
      const worker = page.serviceWorker.controller;
      worker.hold = true;
      await page.advance(15000);
      await page.click('projects.html?lang=en');
      if (event === 'hidden') await page.visibility(true);
      else page.emit('window', 'pagehide');
      const wasCovered = page.classes.has('portfolio-session-checking');
      worker.release(unlocked);
      await page.flush();
      assert.deepEqual(page.navigation, []);
      assert.equal(page.replayed.length, 0);
      assert.equal(page.timers.size, 0);
      assert.equal(page.classes.has('portfolio-session-checking'), wasCovered);
    }
  }
});

test('an old controller reply cannot replace a pending new-controller check or authorise navigation', async () => {
  const page = await session();
  const oldWorker = page.serviceWorker.controller;
  oldWorker.hold = true;
  await page.advance(15000);
  const next = page.worker();
  next.hold = true;
  next.unlocked = false;
  page.serviceWorker.controller = next;
  page.emit('worker', 'controllerchange');
  await page.flush();
  oldWorker.release(true);
  await page.flush();
  const count = page.messages.length;
  await page.click('projects.html?lang=en');
  assert.equal(page.messages.length, count, 'old finally did not erase the new check');
  next.release(false);
  await page.flush();
  assert.deepEqual(page.navigation, [base + 'projects.html?lang=en']);
  assert.equal(page.replayed.length, 0);
  assert.equal(page.timers.size, 0);
});

test('explicit lock cancels a pending click and heartbeat and does not label it as session expiry', async () => {
  const page = await session();
  const worker = page.serviceWorker.controller;
  worker.hold = true;
  await page.click('projects.html?lang=en');
  page.storage.set(endedKey, 'stale fixture marker');
  const locking = page.footer.querySelector().handlers.click();
  assert.deepEqual(page.document.body.style.display, {value:'none', priority:'important'});
  assert.equal(page.navigation.length, 0, 'the layout is retired before the lock acknowledgement');
  await locking;
  worker.release(false);
  await page.flush();
  assert.deepEqual(page.navigation, [base + '?lang=en']);
  assert.equal(page.storage.has(endedKey), false);
  assert.equal(page.replayed.length, 0);
  assert.equal(page.timers.size, 0);
  assert.equal(worker.unlocked, false);
  assert(page.messages.includes('LOCK'));
});

test('only an active controller receives the return receipt after the cover and navigation', async () => {
  for (const path of ['request','broadcast']) {
    const page=await session();
    const source=page.serviceWorker.controller;
    const sent=[];
    const port={
      postMessage: message => sent.push([message, page.classes.has('portfolio-session-checking'),
        page.document.body.style.display?.value, page.navigation.length]),
      close: () => sent.push('closed')
    };
    const notice={data:{type:'LOCKED'},ports:[port]};
    page.emit('worker','message',{...notice,source:page.worker()});
    assert.deepEqual(sent,[]);
    assert.deepEqual(page.navigation,[]);
    if (path==='request') {
      source.receipt=port;
      await page.footer.querySelector().handlers.click();
    } else page.emit('worker','message',{...notice,source});
    await page.flush();
    assert.deepEqual(sent,[['RETURNING',true,'none',1],'closed']);
    assert.equal(page.heartbeatCount(),0);
  }
});

test('late lock notices immediately cover the page without racing a worker navigation', async () => {
  for (const outcome of ['retry', 'expired', 'retired']) {
    const page = await session();
    const messages = [];
    const port = {postMessage(value) { messages.push(value); }, close() { messages.push('closed'); }};
    page.emit('worker','message',{source:page.serviceWorker.controller,
      data:{type:'LOCKED', fallbackAt:initialTime - 5}, ports:[port]});
    assert(page.classes.has('portfolio-session-checking'));
    assert.deepEqual(page.document.body.style.display,{value:'none',priority:'important'});
    assert.equal(page.heartbeatCount(),0);
    assert.equal(page.storage.has(endedKey),false);
    const receive = port.onmessage;
    receive({data:'UNEXPECTED'});
    await page.advance(7999);
    assert.deepEqual(page.navigation,[]);
    if (outcome==='retired') page.emit('window','pagehide');
    if (outcome==='retry') receive({data:'RELOAD'});
    await page.advance(1);
    receive({data:'RELOAD'});
    assert.deepEqual(page.navigation,outcome==='retired'?[]:[base+'?lang=en']);
    assert.deepEqual(messages,outcome==='retired'?['closed']:['RETURNING','closed']);
    assert.equal(page.timers.size,0);
  }
});

test('responsive tabs, old workers and notices missing a private port still reload directly', async () => {
  for (const [fallbackAt,hasPort] of [[initialTime+100,true],[initialTime-10,false],['stale',true],[undefined,true]]) {
    const page = await session();
    const sent = [];
    const port = {postMessage(value) { sent.push(value); }, close() {}};
    page.emit('worker','message',{source:page.serviceWorker.controller,
      data:{type:'LOCKED',fallbackAt},ports:hasPort?[port]:[]});
    assert.deepEqual(sent,hasPort?['RETURNING']:[]);
    assert.deepEqual(page.navigation,[base+'?lang=en']);
    assert.equal(page.timers.size,0);
  }
});

test('external, credential-bearing and out-of-scope links never become gate destinations', async () => {
  const page = await session();
  const count = page.messages.length;
  for (const href of ['https://example.com/projects.html', '/lunarvow/', '/lunarvow-united-other/', 'https://name@fixture.test/lunarvow-united/projects.html']) {
    const event = await page.click(href);
    assert(!event.prevented, href);
  }
  assert.equal(page.messages.length, count);
  assert.equal(page.replayed.length, 0);
  page.serviceWorker.controller.unlocked = false;
  await page.advance(15000);
  assert.deepEqual(page.navigation, [base + '?lang=en']);
});
