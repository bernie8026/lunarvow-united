'use strict';
// Public gate only: synthetic authentication status and a tiny locally recorded
// video exercise native playback without production login or external media.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const prefix = '/lunarvow-united/';
const authOrigin = 'https://fixture-auth.workers.dev';
const locales = ['zh-HK', 'en', 'zh-CN', 'ja', 'ko', 'th', 'ru'];
const viewports = [
  [320, 568], [320, 740], [360, 800], [390, 844], [480, 320], [568, 320], [667, 375], [844, 390],
  [768, 1024], [848, 700], [849, 700], [1366, 900], [1366, 540],
];
const frames = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const emptyEnvelope = JSON.stringify({
  version: 2, cipher: 'AES-256-GCM', compression: 'gzip', archiveId: 'synthetic-gate-layout-only',
  iv: Buffer.alloc(12).toString('base64'), ciphertext: Buffer.alloc(17).toString('base64'),
});

async function assertLayout(page, width, height, locale, scale = 100) {
  const label = `${width}x${height} ${locale} ${scale}%`;
  await page.evaluate(() => scrollTo(0, 0));
  const result = await page.evaluate(() => {
    const rect = node => { const r = node.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
    const field = document.querySelector('#gate-challenge button');
    const widget = window.fixtureChallenges.at(-1);
    const style = getComputedStyle(field);
    const video = document.querySelector('#gate-video-background');
    const cinema = document.querySelector('#gate-video-stage');
    const media = document.querySelector('.gate-video-panel');
    return {
      mediaOverflow: media.scrollWidth - media.clientWidth,
      width: innerWidth, scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      language: document.documentElement.lang,
      langRows: new Set(Array.from(document.querySelectorAll('[data-gate-language]'), node => Math.round(rect(node).top))).size,
      slot: rect(document.querySelector('.gate-slot')), theme: widget.theme,
      mark: document.querySelector('.gate-brand-mark')?.naturalWidth,
      track: document.getElementById('gate-video-source').textContent,
      labels: ['gate-video-toggle', 'gate-video-sound'].map(id => document.getElementById(id).title),
      pressed: document.querySelectorAll('[data-gate-language][aria-pressed="true"]').length,
      cinema: rect(cinema), video: rect(video), cinemaStyle: getComputedStyle(cinema).position,
      fit: getComputedStyle(video).objectFit, pointer: getComputedStyle(cinema).pointerEvents,
      decorative: cinema.getAttribute('aria-hidden'), videoTab: video.getAttribute('tabindex'),
      title: rect(document.querySelector('h1')), field: rect(field),
      heading: rect(document.querySelector('.gate-form-heading')),
      guidance: rect(document.querySelector('.gate-guidance')),
      border: ['Top', 'Right', 'Bottom', 'Left'].map(side => ({ width: parseFloat(style['border' + side + 'Width']), style: style['border' + side + 'Style'], color: style['border' + side + 'Color'] })),
      controls: [...document.querySelectorAll('.gate-languages button,#gate-challenge button,#gate-video-toggle,#gate-video-sound,#gate-video-source')].filter(node => !node.hidden).map(node => ({
        id: node.id || node.getAttribute('data-gate-language'), text: node.textContent.trim(), ...rect(node),
      })),
      brokenArrows: ['gate-video-source'].filter(id => {
        const control = document.getElementById(id);
        const path = control.querySelector('svg.gate-arrow[aria-hidden="true"] > path');
        if (!path || path.getAttribute('d') !== 'M3 13 13 3M4 3h9v9' || control.textContent.includes('↗')) return true;
        if (control.hidden) return false;
        const box = rect(path), ink = getComputedStyle(path);
        return box.width < 8 || box.height < 8 || ink.visibility !== 'visible' ||
          ink.stroke !== getComputedStyle(control).color || !(parseFloat(ink.strokeWidth) > 0);
      }),
      credentialControls: document.querySelectorAll('input[type=password],#passkey-button,#passkey-setup,#unlock-button').length,
      languageCode: widget.language, widgetSize: widget.size,
      overlap: field.getBoundingClientRect().left < field.closest('.gate-form').getBoundingClientRect().left ||
        field.getBoundingClientRect().right > field.closest('.gate-form').getBoundingClientRect().right,
      kind: document.querySelector('#gate-status').dataset.kind,
    };
  });
  assert.equal(result.language, locale, label + ' renders requested language');
  assert.equal(result.langRows, 1, label + ' keeps all seven languages in one row');
  assert(result.mark > 0, label + ' shared logo is available');
  assert(result.labels.every(Boolean), label + ' video controls have localized descriptions');
  assert.match(result.track, /Gerry & The Pacemakers/, label + ' retains the artist credit');
  assert.equal(result.theme, 'auto', label + ' verification follows system contrast preference');
  assert(result.field.top >= -1 && result.field.bottom <= height + 1,
    `${label} entire check is visible without scrolling (top ${result.field.top}, bottom ${result.field.bottom})`);
  assert(result.heading.bottom <= result.field.top + 1, label + ' heading clears the check');
  assert(result.guidance.bottom <= result.field.top + 1 || result.field.bottom <= result.guidance.top + 1,
    label + ' the message and reload area stay clear of the check');
  assert(result.mediaOverflow <= 1, label + ' keeps the video credit inside the player controls');
  assert(Math.abs(result.slot.height - result.field.height) < 1, label + ' reserves the provider height');
  assert.equal(result.pressed, 1, label + ' has one selected language');
  assert.deepEqual(result.brokenArrows, [], label + ' retains visible SVG arrows across language changes');
  assert(result.scroll <= width + 1, label + ' has no horizontal overflow');
  assert(result.title.width > 0 && result.title.left >= -1 && result.title.right <= width + 1, label + ' title fits');
  assert.equal(result.credentialControls, 0, 'there is no password or passkey prompt');
  assert.equal(result.languageCode, ({'zh-HK':'zh-tw','zh-CN':'zh-cn'})[locale] || locale);
  assert.equal(result.overlap, false, label + ' widget stays inside the card');
  assert.notEqual(result.kind, 'error', label + ' synthetic readiness is healthy');
  assert.equal(result.cinemaStyle, 'fixed', label + ' background stays fixed');
  assert(result.cinema.width >= width - 1 && result.cinema.height >= height - 1, label + ' background covers viewport');
  assert.equal(result.fit, 'cover', label + ' video fills background without stretching');
  assert.equal(result.pointer, 'none', label + ' background cannot intercept verification controls');
  assert.equal(result.decorative, 'true', label + ' decorative scene is hidden from assistive technology');
  assert.equal(result.videoTab, '-1', label + ' decorative video is not a keyboard stop');
  assert(result.field.height >= 65, label + ' challenge remains visible');
  assert(result.field.width >= (result.widgetSize === 'compact' ? 150 : 300), label + ' widget has a supported size');
  for (const border of result.border) {
    assert(border.width >= 1 && border.style !== 'none' && !['transparent', 'rgba(0, 0, 0, 0)'].includes(border.color), label + ' challenge border remains visible');
  }
  for (const [index, control] of result.controls.entries()) {
    assert(control.width >= 43.5 && control.height >= 43.5, `${label} ${control.id} meets 44px target: ${control.width}x${control.height}`);
    assert(control.left >= -1 && control.right <= width + 1 && control.text, label + ' ' + control.id + ' fits');
    for (const other of result.controls.slice(index + 1)) {
      const overlapX = Math.min(control.right, other.right) - Math.max(control.left, other.left);
      const overlapY = Math.min(control.bottom, other.bottom) - Math.max(control.top, other.top);
      assert(overlapX <= 1 || overlapY <= 1, label + ' separate controls: ' + control.id + ' and ' + other.id);
    }
  }
  const input = page.locator('#gate-challenge button');
  const lastLanguage = page.locator('[data-gate-language]').last();
  await lastLanguage.focus();
  await page.keyboard.press('Tab');
  await input.scrollIntoViewIfNeeded();
  const focus = await input.evaluate(node => {
    const box = node.getBoundingClientRect(), style = getComputedStyle(node);
    return { active: document.activeElement === node, visible: box.top >= -1 && box.bottom <= innerHeight + 1, outline: parseFloat(style.outlineWidth), outlineStyle: style.outlineStyle };
  });
  assert(focus.active && focus.visible && focus.outline >= 2 && focus.outlineStyle !== 'none', label + ' verification focus remains visible');
  await page.keyboard.press('Shift+Tab');
  assert(await lastLanguage.evaluate(node => node === document.activeElement),
    label + ' reverse navigation returns to the language choices');
}

(async () => {
  const template = fs.readFileSync(path.join(root, 'protection/index.html'), 'utf8');
  assert(!template.includes('data:image/svg+xml;base64,'), 'the public gate shares the original logo file');
  assert.match(template, /media-src 'self'/, 'same-origin media is permitted by CSP');
  assert.doesNotMatch(template, /<iframe/, 'background no longer embeds a third-party player');
  assert.doesNotMatch(template, /<script[^>]+assets\/gate-background\.js/, 'isolated bootstrap waits for worker migration');
  const gate = template.replaceAll('__BASE_PATH__', prefix).replaceAll('__AUTH_ORIGIN__', authOrigin);
  const files = new Map([
    [prefix + 'protected-unlock.js', 'protection/protected-unlock.js'],
    [prefix + 'protected-worker.js', 'protection/protected-worker.js'],
    [prefix + 'assets/gate-background.js', 'protection/assets/gate-background.js'],
  ]);
  let mediaFixture;
  const unexpectedLocal = [], blockedRequests = [], statusRequests = [], errors = [], mediaRequests = [];
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://fixture.test');
    if (url.pathname === '/favicon.ico') { response.writeHead(204); response.end(); return; }
    if (!['GET', 'HEAD'].includes(request.method)) { unexpectedLocal.push(request.method + ' ' + url.pathname); response.writeHead(405); response.end(); return; }
    let content, type;
    if (url.pathname === prefix || url.pathname === prefix + 'index.html' || url.pathname === prefix + 'lunarvow/index.html') { content = gate; type = 'text/html; charset=utf-8'; }
    else if (files.has(url.pathname)) { content = fs.readFileSync(path.join(root, files.get(url.pathname))); type = 'text/javascript; charset=utf-8'; }
    else if (url.pathname === prefix + 'assets/liverpool-liver-bird-red.svg') {
      content = fs.readFileSync(path.join(root, 'protection/assets/liverpool-liver-bird-red.svg')); type = 'image/svg+xml';
    }
    else if (url.pathname === prefix + 'protected-site.json') { content = emptyEnvelope; type = 'application/json'; }
    else if (url.pathname === prefix + 'assets/anfield-anthem.mp4') {
      content = mediaFixture; type = 'video/webm'; mediaRequests.push({ method: request.method, range: request.headers.range });
    }
    else if (['assets/anfield-anthem.jpg', 'assets/anfield-anthem.webp'].some(name => url.pathname === prefix + name)) {
      // A generic 1x1 poster is sufficient: this suite verifies layout and
      // playback lifecycle; it does not approve the production film's artwork.
      content = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64'); type = 'image/png';
    }
    else { unexpectedLocal.push(request.method + ' ' + url.pathname); response.writeHead(404); response.end('Unknown fixture resource'); return; }
    const body = Buffer.isBuffer(content) ? content : Buffer.from(content);
    const range = request.method === 'GET' && /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '');
    if (type === 'video/webm' && range) {
      const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : body.length - 1, body.length - 1);
      if (start >= body.length || start > end) { response.writeHead(416, { 'Content-Range': `bytes */${body.length}` }); response.end(); return; }
      response.writeHead(206, { 'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${body.length}`, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
      response.end(body.subarray(start, end + 1)); return;
    }
    response.writeHead(200, { 'Content-Type': type, 'Content-Length': String(body.length), 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : body);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser, cases = 0;
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), ...(process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL } : {}) });
    const recorder = await browser.newPage();
    mediaFixture = Buffer.from(await recorder.evaluate(async () => {
      const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
      const context = canvas.getContext('2d'), stream = canvas.captureStream(12), chunks = [];
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
      recorder.ondataavailable = event => chunks.push(event.data);
      const done = new Promise(resolve => { recorder.onstop = resolve; });
      recorder.start(); context.fillStyle = '#701b29'; context.fillRect(0, 0, 160, 90);
      await new Promise(resolve => setTimeout(resolve, 250));
      context.fillStyle = '#a83145'; context.fillRect(0, 0, 160, 90);
      await new Promise(resolve => setTimeout(resolve, 250));
      recorder.stop(); await done; stream.getTracks().forEach(track => track.stop());
      return [...new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer())];
    }));
    await recorder.close();
    assert(mediaFixture.length > 0, 'native decoder fixture was recorded');
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'no-preference', serviceWorkers: 'allow' });
    let releaseSettings;
    const settingsReady = new Promise(resolve => { releaseSettings = resolve; });
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin) { await route.continue(); return; }
      if (url.href === 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit') {
        await route.fulfill({ contentType: 'application/javascript', path: path.join(root, 'scripts/test/fixtures/turnstile.js') });
        return;
      }
      if (url.origin === authOrigin && url.pathname === '/v1/portfolio/verification' && request.method() === 'GET') {
        statusRequests.push(request.method() + ' ' + url.pathname);
        await settingsReady;
        await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }, body: JSON.stringify({ ok: true, sitekey: 'synthetic-widget-layout', archiveId: 'synthetic-gate-layout-only', action: 'portfolio_open' }) }); return;
      }
      blockedRequests.push(request.method() + ' ' + url.origin + url.pathname); await route.abort('blockedbyclient');
    });
    const page = await context.newPage(); page.setDefaultTimeout(7000);
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', {
      configurable: true, value: Object.assign(new EventTarget(), { effectiveType: '4g', saveData: false }),
    }));
    await page.goto(origin + prefix + '?lang=zh-HK#work', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.querySelector('#gate-video-toggle').disabled);
    assert.equal(await page.locator('#verification-panel').getAttribute('data-state'), 'preparing');
    assert.equal(await page.locator('#gate-video-background').getAttribute('src'), null);
    assert.equal(mediaRequests.length, 0, 'the film does not compete with the settings request');
    releaseSettings();
    await page.waitForFunction(() => document.querySelector('#gate-challenge button') && !document.querySelector('#gate-video-toggle').disabled, null, { timeout: 15000 });
    const video = page.locator('#gate-video-background');
    await page.waitForFunction(() => { const v = document.querySelector('#gate-video-background'); return !v.paused && v.readyState >= 2; });
    assert(await video.evaluate(node => node.muted), 'automatic playback starts muted');
    assert.equal(await page.locator('iframe').count(), 0, 'no external player is mounted');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'gate-skip', 'skip is first in keyboard order');
    await page.keyboard.press('Enter');
    assert(await page.locator('#gate-challenge button').evaluate(node => node === document.activeElement));
    assert.equal(new URL(page.url()).hash, '#work', 'skip preserves the private destination fragment');
    await page.locator('[data-gate-language="zh-HK"]').focus();
    for (const [code, name] of [['en','EN · English'], ['ru','РУ · Русский']]) {
      const button = page.locator('[data-gate-language="' + code + '"]');
      assert.equal(await button.getAttribute('aria-label'), name);
      assert(name.startsWith((await button.innerText()).trim() + ' '), 'voice input can use the visible code');
    }
    const initialChallenges = await page.evaluate(() => window.fixtureChallenges.length);
    for (const [key, code] of [['ArrowLeft', 'ru'], ['ArrowRight', 'zh-HK'], ['End', 'ru'], ['Home', 'zh-HK']]) {
      await page.keyboard.press(key);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.gateLanguage), code);
    }
    assert.equal(await page.evaluate(() => window.fixtureChallenges.length), initialChallenges,
      'looking through the language options preserves the current check');
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForFunction(() => window.fixtureChallenges.at(-1).size === 'compact');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.gateLanguage), 'zh-HK',
      'a narrower viewport leaves the selected language in focus');
    await page.locator('#gate-challenge button').focus();
    await page.setViewportSize({ width: 568, height: 320 });
    await page.waitForFunction(() => window.fixtureChallenges.at(-1).size === 'flexible');
    assert(await page.locator('#gate-challenge button').evaluate(node => node === document.activeElement),
      'a focused check keeps keyboard focus after rotation');
    assert.equal(new URL(page.url()).hash, '#work');
    // Text-only zoom can change the space for the provider without changing
    // the viewport. Include split screens and short browser windows too.
    for (const [width, height, scale] of [
      [320, 350, 200], [320, 568, 200], [360, 740, 150], [390, 844, 200],
      [568, 320, 150], [667, 375, 150], [844, 390, 200], [896, 560, 200],
      [624, 720, 175], [800, 600, 150], [1024, 695, 200],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(size => { document.documentElement.style.fontSize = size + '%'; }, scale);
      await frames(page);
      for (const locale of locales) {
        await page.locator(`[data-gate-language="${locale}"]`).click(); await frames(page);
        await assertLayout(page, width, height, locale, scale); cases++;
      }
    }
    await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));
    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      for (const locale of locales) {
        await page.locator(`[data-gate-language="${locale}"]`).click(); await frames(page);
        await assertLayout(page, width, height, locale); cases++;
      }
    }
    assert(mediaRequests.length > 0, 'browser decodes the local native media fixture');
    await page.locator('[data-gate-language="en"]').click();
    async function resume() {
      if (await video.evaluate(node => node.paused)) await page.locator('#gate-video-toggle').click();
      await page.waitForFunction(() => !document.querySelector('#gate-video-background').paused);
    }
    async function mutedPause() {
      await page.waitForFunction(() => { const v = document.querySelector('#gate-video-background'); return v.paused && v.muted; });
      assert.equal(await page.locator('#gate-video-sound').getAttribute('aria-pressed'), 'false');
    }
    async function connection(effectiveType, saveData) {
      await page.evaluate(next => {
        Object.assign(navigator.connection, next);
        navigator.connection.dispatchEvent(new Event('change'));
      }, { effectiveType, saveData });
      await frames(page);
    }
    const checksBefore = await page.evaluate(() => window.fixtureChallenges.length);
    await connection('3g', false);
    await mutedPause();
    await connection('4g', false);
    assert(await video.evaluate(node => node.paused), 'a faster link never restarts playback');
    await resume();
    await connection('2g', false);
    assert(await video.evaluate(node => !node.paused), 'a speed estimate respects explicit playback');
    await connection('2g', true);
    await mutedPause();
    await resume();
    await connection('3g', true);
    assert(await video.evaluate(node => !node.paused), 'repeated network reports leave the play button usable');
    await connection('4g', false);
    assert.equal(await page.evaluate(() => window.fixtureChallenges.length), checksBefore, 'playback preferences preserve the check');
    await page.locator('#gate-video-sound').click();
    assert.equal(await video.evaluate(node => node.muted), false, 'user gesture enables audio');
    assert.equal(await page.locator('#gate-video-sound').getAttribute('aria-pressed'), 'true');
    await page.locator('#gate-video-sound').click();
    assert.equal(await video.evaluate(node => node.muted), true, 'sound toggle mutes');
    await page.locator('#gate-video-toggle').click();
    await page.waitForFunction(() => document.querySelector('#gate-video-background').paused);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await mutedPause();
    await resume(); await page.locator('#gate-video-sound').click();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    await mutedPause();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    assert(await video.evaluate(node => node.muted), 'returning to page never restores sound automatically');
    await resume(); await page.locator('main').evaluate(node => { node.inert = true; }); await mutedPause();
    await page.locator('main').evaluate(node => { node.inert = false; });
    await resume(); await page.locator('#gate-loading').evaluate(node => { node.hidden = false; }); await mutedPause();
    await page.locator('#gate-loading').evaluate(node => { node.hidden = true; });
    await resume(); await page.emulateMedia({ reducedMotion: 'reduce' }); await mutedPause();
    assert.equal(await page.locator('.gate-cinema-glow').evaluate(node => getComputedStyle(node).animationName), 'none');
    await resume(); await page.locator('#gate-video-toggle').click(); await mutedPause();
    assert.equal(await page.locator('input[type=password],#passkey-button').count(), 0);
    assert.equal(await page.locator('#verification-panel').getAttribute('aria-busy'), 'false');
    assert.deepEqual(statusRequests, ['GET /v1/portfolio/verification'], 'only synthetic status is requested');
    await page.close();
    const beforeManual = mediaRequests.length;
    for (const prefs of [{ effectiveType: '4g', saveData: true }, { effectiveType: '2g', saveData: false }]) {
      const manual = await context.newPage();
      await manual.setViewportSize({ width: 375, height: 667 });
      await manual.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'dark' });
      await manual.addInitScript(value => Object.defineProperty(navigator, 'connection', { value }), prefs);
      await manual.goto(origin + prefix + '?lang=en', { waitUntil: 'load' });
      await manual.locator('#gate-challenge button').waitFor();
      await manual.waitForFunction(() => !document.querySelector('#gate-video-toggle').disabled);
      assert(await manual.locator('#gate-poster').evaluate(node => node.complete && node.naturalWidth > 0));
      assert.equal(await manual.locator('#gate-video-background').getAttribute('src'), null);
      assert.equal(await manual.locator('#verification-panel').evaluate(node => getComputedStyle(node).colorScheme), 'dark');
      await manual.close();
    }
    assert.equal(mediaRequests.length, beforeManual, 'data saving and slow connections keep the film on demand');
    assert.deepEqual(statusRequests, Array(3).fill('GET /v1/portfolio/verification'), 'no real proof or archive request');
    // Advance only this page's clock. A slow check stays live until the
    // visitor explicitly asks for a fresh one, including after a rotation.
    const stalled = await context.newPage();
    stalled.setDefaultTimeout(7000);
    stalled.on('pageerror', error => errors.push(error.message));
    await stalled.setViewportSize({ width: 320, height: 568 });
    await stalled.emulateMedia({ reducedMotion: 'reduce' });
    await stalled.clock.install();
    const destination = origin + prefix + '?lang=zh-HK#work';
    await stalled.goto(destination, { waitUntil: 'load' });
    const check = stalled.locator('#gate-challenge button');
    const reload = stalled.locator('#verification-reload');
    await check.waitFor();
    assert(!(await reload.isVisible()));
    await check.focus();
    const originalBox = await check.boundingBox();
    await stalled.clock.fastForward(21000);
    await reload.waitFor();
    assert.deepEqual(await check.boundingBox(), originalBox, 'help leaves the active target in place');
    assert(await check.evaluate(node => node === document.activeElement));
    const help = await reload.boundingBox();
    assert(help.width >= 44 && help.height >= 44 && help.y + help.height <= originalBox.y);
    assert.equal(await stalled.evaluate(() => window.fixtureChallenges.length), 1);
    assert.equal(statusRequests.length, 4, 'waiting never retries automatically');
    await reload.focus();
    await stalled.setViewportSize({ width: 568, height: 320 });
    await stalled.waitForFunction(() => window.fixtureChallenges.at(-1).size === 'flexible');
    assert(await check.evaluate(node => node === document.activeElement), 'focus survives replacing the old help action');
    assert(!(await reload.isVisible()));
    await check.evaluate(node => node.remove());
    await stalled.clock.fastForward(21000);
    await stalled.locator('#gate-skip').focus();
    await stalled.keyboard.press('Enter');
    assert(await reload.evaluate(node => node === document.activeElement), 'skip reaches help when the frame is missing');
    await stalled.keyboard.press('Enter');
    await check.waitFor();
    assert(!(await reload.isVisible()));
    assert.equal(stalled.url(), destination);
    assert.deepEqual(statusRequests, Array(5).fill('GET /v1/portfolio/verification'), 'one fresh request after the manual restart');
    let denied = 0;
    await stalled.route(authOrigin + '/v1/portfolio/verification', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      denied++;
      await route.fulfill({status:429, contentType:'application/json',
        headers:{'Access-Control-Allow-Origin':origin,'Retry-After':'17'},
        body:JSON.stringify({ok:false, code:'rate_limited', retryAfterSeconds:17})});
    });
    await stalled.setViewportSize({width:320,height:568});
    await stalled.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await stalled.waitForFunction(() => window.fixtureChallenges.at(-1).size === 'compact');
    await check.click();
    const retry = stalled.locator('#verification-retry');
    await retry.waitFor();
    assert.equal(await retry.getAttribute('aria-disabled'), 'true');
    assert(await retry.evaluate(node => document.activeElement === node));
    await stalled.keyboard.press('Enter');
    await stalled.locator('[data-gate-language="ja"]').evaluate(button => button.click());
    await stalled.clock.fastForward(3000);
    const waitingBox = await retry.boundingBox();
    assert.match(await retry.textContent(), /0:1\d$/);
    assert.equal(await retry.getAttribute('aria-label'), 'もう一度試す');
    await stalled.clock.fastForward(15000);
    assert.equal(await retry.getAttribute('aria-disabled'), null);
    assert.equal(await retry.textContent(), 'もう一度試す');
    const readyBox = await retry.boundingBox();
    for (const edge of ['x','y','width','height']) {
      assert(Math.abs(readyBox[edge] - waitingBox[edge]) <= 1, 'the ready button keeps its ' + edge);
    }
    assert.equal(denied, 1);
    assert.equal(statusRequests.length, 5, 'the timer never requests a new verification');
    await retry.click();
    await check.waitFor();
    assert.equal(statusRequests.length, 6);
    assert.equal(denied, 1);
    assert.equal(new URL(stalled.url()).hash, '#work');
    // In a short landscape window with enlarged text, tab to the manual
    // action without the test driver scrolling it into view first.
    await stalled.setViewportSize({width:644,height:303});
    await stalled.evaluate(() => {
      const style = document.getElementById('industrial-gate');
      style.textContent = style.textContent.replaceAll('env(safe-area-inset-bottom)', '10px');
      window.scrollTo(0, 0);
    });
    await stalled.waitForFunction(() => window.fixtureChallenges.at(-1).size === 'flexible');
    await check.focus();
    const waitingCheck = await check.boundingBox();
    await stalled.clock.fastForward(21000);
    await reload.waitFor();
    assert.deepEqual(await check.boundingBox(), waitingCheck, 'offering help still leaves the check in place');
    const widgets = await stalled.evaluate(() => window.fixtureChallenges.length);
    await stalled.keyboard.press('Tab');
    const focusedHelp = await reload.evaluate(node => {
      const box = node.getBoundingClientRect();
      const ring = parseFloat(getComputedStyle(node).outlineWidth);
      return document.activeElement === node && ring >= 2 && box.top >= ring && box.bottom + ring <= innerHeight - 10;
    });
    assert(focusedHelp, 'the reload button and focus ring clear the bottom safe area');
    await stalled.keyboard.press('Shift+Tab');
    assert(await check.evaluate(node => node === document.activeElement));
    assert.equal(await stalled.evaluate(() => window.fixtureChallenges.length), widgets);
    assert.equal(statusRequests.length, 6, 'moving focus never reloads the check');
    await stalled.close();
    assert.deepEqual(unexpectedLocal, []); assert.deepEqual(blockedRequests, []); assert.deepEqual(errors, []);
    console.log(JSON.stringify({ layoutCases: cases, locales, viewports, nativeBackgroundFixture: true, productionLogin: false, productionMp4Decoded: false }));
  } finally {
    if (browser) await browser.close(); await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
