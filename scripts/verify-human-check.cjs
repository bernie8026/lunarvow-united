// Chromium + the real encrypted archive format + both workers. All data is
// freshly generated. Only the Turnstile widget and its network API are stubs.
'use strict';
const assert = require('node:assert/strict');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const { prepareProtectedSite } = require('./prepare-protected-site.cjs');
const { buildAccessWorker } = require('./build-access-worker.cjs');
const localWorker = require('../cloudflare/test/local-worker.cjs');
const library = require('./test/fixtures/library.cjs');
const root = path.resolve(__dirname, '..');
const prefix = '/lunarvow-united/';
const api = 'https://fixture-worker.workers.dev';
const route = api + '/v1/portfolio/verification';
const widgetUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const key = () => randomBytes(32).toString('base64');
const config = { archiveId: randomUUID(), archiveKeyB64: key(), authOrigin: api };
const sample = randomBytes(256 * 1024 + 1);
const sensitive = [config.archiveKeyB64, 'fixture-token-', 'Local portfolio content'];
const pages = ['index.html', 'skills.html', 'lunarvow/index.html', 'about.html', 'experience.html'];
const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.json':'application/json',
  '.css':'text/css', '.mp4':'video/mp4', '.jpg':'image/jpeg'};
const bindings = {
  SITE_ORIGIN: 'https://bernie8026.github.io', ARCHIVE_ID: config.archiveId, ARCHIVE_KEY_B64: config.archiveKeyB64,
  IP_HMAC_KEY_B64: key(), ADMIN_TOKEN_SHA256: randomBytes(32).toString('hex'),
  PORTFOLIO_TURNSTILE_SITEKEY: randomBytes(18).toString('base64url'),
  PORTFOLIO_TURNSTILE_SECRET: randomBytes(24).toString('base64url'),
};
let folder, server, browser, mf, origin, downloads = 0, verifications = 0, revision = 1;
const unexpected = [], errors = [], transfers = [];
let expectedResources, withholdModel = false, stallWorker = false;
async function start() {
  const priv = path.join(root, '.private');
  fs.mkdirSync(priv, {recursive:true, mode:0o700});
  folder = fs.mkdtempSync(path.join(priv, 'human-check-'));
  const sourceRoot = path.join(folder,'source'), outputRoot = path.join(folder,'site');
  fs.mkdirSync(path.join(sourceRoot, 'assets'), {recursive:true});
  const writeLibrary = library.prepare(sourceRoot);
  fs.writeFileSync(path.join(sourceRoot, 'assets/sample.bin'), sample);
  fs.writeFileSync(path.join(sourceRoot, 'assets/navigation.js'),
    'window.fixtureTraversals = []; window.addEventListener("popstate", event => window.fixtureTraversals.push(event.isTrusted));');
  for (const name of pages) {
    const target = path.join(sourceRoot, name);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    const nested = name.includes('/');
    const router = nested ? '' : '<script src="assets/navigation.js?v=fixture" defer></script>';
    const page = nested ? '' : ' data-page="' + name.slice(0,-5) + '"';
    const menu = '<header class="masthead"><nav class="main-nav" id="main-nav">' +
      '<a data-internal href="skills.html?lang=en"><span class="nav-index">04</span><span data-i18n="skills">Skills</span></a>' +
      '</nav></header>';
    const space = '<div aria-hidden="true" style="height:1800px"></div>';
    fs.writeFileSync(target, '<!doctype html><html lang="en"><head><title>Local content</title>' + router + '</head><body'+page+'>' +
      menu + '<main id="main">' + (nested ? space : '') + '<h1 id="detail">Local portfolio content ' + name + '</h1>' +
      (name === 'about.html' ? library.html : '') + (nested || name === 'experience.html' ? space : '') + '</main><footer class="footer-links"></footer></body></html>');
  }
  const protectionRoot = path.join(folder, 'runtime');
  fs.cpSync(path.join(root, 'protection'), protectionRoot, {
    recursive:true, filter:file => !file.endsWith(path.join('assets','library'))
  });
  writeLibrary(protectionRoot);
  prepareProtectedSite({sourceRoot, outputRoot, protectionRoot, accessConfig:config, basePath:prefix});
  const worker = fs.readFileSync(path.join(outputRoot,'protected-worker.js'),'utf8');
  expectedResources = JSON.parse(worker.match(/const sessionResources = (\[[^;]+\]);/)[1]).map(row => row[0]);
  assert.equal(expectedResources.filter(p => /skills-0[1-8]\.bin$/.test(p)).length,8);
  assert(expectedResources.includes('assets/library/catalog.bin'));
  assert(!expectedResources.includes('assets/library-access.bin'));
  server = http.createServer((req,res) => {
    const {pathname,searchParams} = new URL(req.url,'http://localhost');
    if (!pathname.startsWith(prefix)) return res.writeHead(404).end();
    let relative = pathname.slice(prefix.length);
    if (!relative || relative.endsWith('/')) relative += 'index.html';
    const file = path.resolve(outputRoot,relative);
    if (!file.startsWith(outputRoot + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      return res.writeHead(404).end();
    }
    if (relative === 'protected-site.json') downloads++;
    if (expectedResources.includes(relative)) {
      const retry = searchParams.get('retry') === '1';
      transfers.push({relative,versioned:searchParams.has('rev'),retry});
      // Leave the initial requests open, including their headers. The page
      // must recover even if not one byte reaches the worker.
      if (stallWorker && !retry) return;
      if (withholdModel && relative === 'assets/skills-08.bin') {
        return res.writeHead(503,{'Cache-Control':'no-store'}).end();
      }
    }
    const bytes = relative === 'protected-worker.js'
      ? Buffer.from(fs.readFileSync(file, 'utf8') + '\n// Fixture release ' + revision + '\n')
      : fs.readFileSync(file);
    res.writeHead(200, {'Cache-Control':'no-store', 'Content-Length':bytes.length,
      'Content-Type':types[path.extname(relative)] || 'application/octet-stream'});
    res.end(req.method === 'HEAD' ? undefined : bytes);
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
  const built = await buildAccessWorker();
  mf = localWorker({
    name:'human-check', script:fs.readFileSync(built.output,'utf8'),
    bindings:{...bindings,DEV_ORIGIN:origin},
    durableObjects:{IP_GUARD:{className:'IpAttemptGuard',useSQLite:true},PASSKEYS:{className:'PasskeyRegistry',useSQLite:true}},
    outboundService:async req => {
      assert.equal(req.url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
      const payload = new URLSearchParams(await req.text());
      assert.equal(payload.get('secret'),bindings.PORTFOLIO_TURNSTILE_SECRET);
      assert.equal(payload.get('remoteip'),'192.0.2.23');
      verifications++;
      return Response.json({success:/^fixture-token-\d+$/.test(payload.get('response')),
        action:'portfolio_open',cdata:config.archiveId,hostname:'127.0.0.1'});
    },
  });
  await mf.ready;
  browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
}
async function contentReady(page) {
  // The parser can expose an attached heading before deferred scripts run.
  // Wait for the guarded document and the registered lock, not just the DOM.
  await page.waitForFunction(() => document.readyState === 'complete' && window.PORTFOLIO_PROTECTED_SESSION &&
    document.querySelector('main #detail') && document.querySelector('.site-lock') &&
    !document.documentElement.classList.contains('portfolio-session-checking'));
  await page.locator('main #detail').waitFor();
}
async function runCase(width, requested, expected, height=844) {
  const ctx = await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'allow'});
  const calls = [];
  try {
    await ctx.route('**/*',async interception => {
      const req = interception.request(), url = new URL(req.url());
      if (url.origin === origin) return interception.continue();
      if (url.href === widgetUrl) return interception.fulfill({contentType:'application/javascript',
        path:path.join(__dirname,'test/fixtures/turnstile.js')});
      if (url.href !== route) {unexpected.push(url.origin + url.pathname);return interception.abort();}
      calls.push(req.method());
      const result = await mf.dispatchFetch(url.href, {method:req.method(),
        headers:{'CF-Connecting-IP':'192.0.2.23',Origin:req.headers().origin,'Content-Type':'application/json'},
        ...(req.postData() ? {body:req.postData()} : {})});
      return interception.fulfill({status:result.status, headers:Object.fromEntries(result.headers),body:await result.text()});
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',e => errors.push(e.message));
    const before = downloads, attempts = verifications, first = transfers.length;
    withholdModel = width === 1440;
    stallWorker = width === 1024;
    await page.goto(origin + prefix + requested);
    const challenge = page.locator('#gate-challenge button');
    await challenge.waitFor();
    assert.equal(await page.locator('input[type=password],#passkey-button,body[data-page]').count(),0);
    assert.equal(downloads,before);
    assert.equal(await page.evaluate(() => window.fixtureChallenges[0].cData),config.archiveId);
    if (width === 390) {
      await page.evaluate(() => window.fixtureChallenges[0].callback('invalid'));
      await page.locator('#gate-status[data-kind=error]').waitFor();
      assert.equal(downloads,before);
      assert.equal(await page.locator('main #detail').count(),0);
      await page.locator('#verification-retry').click();
      await challenge.waitFor();
    }
    if (width === 768) {
      // A returning visitor may still be controlled by the previous release
      // while the challenge is visible. Simulate a real same-scope update.
      revision++;
      await page.evaluate(async () => {
        const sw = navigator.serviceWorker;
        const ready = await sw.ready;
        const change = new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('No worker change')), 10000);
          sw.addEventListener('controllerchange', () => { clearTimeout(timer); resolve(); }, {once:true});
        });
        await Promise.all([ready.update(), change]);
      });
    }
    if (height < 500) {
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.waitForFunction(() => window.fixtureChallenges.at(-1).size === 'compact');
      const box = await challenge.boundingBox();
      assert(box.y >= 0 && box.y + box.height <= height + 1, 'the enlarged check starts in view');
      // A visitor may scroll down to read the guidance below the check.
      // Start the transition from that scrolled position to exercise its reset.
      await challenge.evaluate(button => button.scrollIntoView({block:'start', behavior:'instant'}));
      assert(await page.evaluate(() => scrollY > 64), 'the entrance is scrolled before verification');
    }
    assert.equal(transfers.length,first,'post-check resources stay behind verification');
    // Reproduce a silent dropped message between a window and a worker.
    // Only transport metadata leaves the test page, never the blocks.
    const packets = [];
    if (width === 390) {
      await page.exposeFunction('recordPacket',(kind,offset,length)=>packets.push({kind,offset,length}));
      await page.evaluate(() => {
        const post = MessagePort.prototype.postMessage;
        MessagePort.prototype.postMessage = function(data,...args) {
          if (data?.type === 'ARCHIVE_BLOCK') {
            window.recordPacket('binary',data.offset,data.block.byteLength);
            if (data.offset > 0) return;
          }
          return post.call(this,data,...args);
        };
        const direct = ServiceWorker.prototype.postMessage;
        ServiceWorker.prototype.postMessage = function(data,...args) {
          if (data?.type === 'ARCHIVE_BLOCK') window.recordPacket('text',data.offset,atob(data.block).length);
          if (data?.type === 'UNLOCK') throw new Error('Unexpected legacy handoff');
          return direct.call(this,data,...args);
        };
      });
    }
    await challenge.click();
    if (stallWorker) {
      page.setDefaultTimeout(18000);
      await page.locator('#gate-loading[data-phase="gathering"] #gate-file-count:visible').waitFor();
      assert.match(await page.locator('#gate-file-count').textContent(),/ 0 \/ \d+$/);
      assert.equal(await page.locator('main #detail').count(),0);
      await contentReady(page);
      const requests = transfers.slice(first);
      const firstPass = requests.filter(r=>!r.retry);
      assert(firstPass.length > 0 && firstPass.length <= 6);
      assert.equal(requests.length-firstPass.length,expectedResources.length);
      stallWorker = false;
    } else if (withholdModel) {
      await page.locator('#gate-continue:visible').waitFor();
      assert.equal(await page.locator('main #detail').count(),0);
      assert.equal(await page.locator('#gate-loading').getAttribute('data-phase'),'interrupted');
      assert.notEqual(await page.locator('#gate-loading-amount').textContent(),'100%');
      assert.equal(transfers.length-first,expectedResources.length+1,'one automatic retry');
      const next = transfers.length;
      withholdModel = false;
      await page.locator('#gate-continue').click();
      await contentReady(page);
      assert.deepEqual(transfers.slice(next).map(r=>r.relative),['assets/skills-08.bin']);
    } else {
      await contentReady(page);
      assert.equal(transfers.length-first,expectedResources.length,'each resource prepared once');
    }
    const initial = transfers.slice(first);
    if (width === 390) {
      assert.deepEqual(packets.slice(0,3).map(p=>p.kind),['binary','binary','text']);
      assert.equal(packets[2].offset,packets[1].offset,'only the missing block is retried');
      assert(packets.every(p=>p.length > 0 && p.length <= 48*1024));
      assert(packets.slice(2).every((p,i)=>p.kind==='text' && p.offset===(i+1)*48*1024));
    }
    assert(initial.every(r=>r.versioned));
    assert.deepEqual(new Set(initial.map(r=>r.relative)),new Set(expectedResources));
    const preparedCount = transfers.length;
    assert.equal(page.url(),origin + prefix + expected);
    const filename = new URL(page.url()).pathname.slice(prefix.length).replace(/(^|\/)$/, '$1index.html');
    assert.equal(await page.locator('main #detail').innerText(), 'Local portfolio content ' + filename);
    // Exercise native typed-array decoding and check every byte across slice
    // boundaries, including a final base64 quartet with padding.
    const digest = await page.evaluate(async url => {
      const file = await fetch(url);
      if (!file.ok) throw new Error('Missing sample');
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())));
    }, origin + prefix + 'assets/sample.bin');
    assert.deepEqual(digest, Array.from(createHash('sha256').update(sample).digest()));
    if (height < 500) {
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.equal(await page.evaluate(()=>scrollY),0,'the entrance scroll position stays on the entrance');
    }
    if (filename.includes('/') && expected.includes('#detail')) {
      await page.waitForFunction(()=>{
        const rect=document.querySelector('#detail').getBoundingClientRect();
        return rect.top>=-1 && rect.top<innerHeight-20;
      });
    }
    assert.equal(await page.locator('.pf-trigger').count(), filename.includes('/') ? 0 : 1, 'search only mounts on portfolio documents');
    assert.equal(downloads,before+1);
    assert.equal(verifications,attempts + (width === 390 ? 2 : 1));
    const storage = await page.evaluate(async()=>({values:[...Object.values(localStorage),...Object.values(sessionStorage)],
      db:await indexedDB.databases(),caches:await caches.keys()}));
    assert(!sensitive.some(value => storage.values.some(data => data.includes(value))));
    assert.deepEqual(storage.caches,[]); assert.deepEqual(storage.db,[]);
    const count = calls.length;
    await page.goto(origin + prefix + 'about.html?lang=en');
    await contentReady(page);
    if (width === 1440 || width === 390) await library.exercise(page);
    await page.evaluate(() => { history.pushState({}, '', '#detail'); history.back(); });
    await page.waitForFunction(() => window.fixtureTraversals.includes(false));
    assert.deepEqual(await page.evaluate(() => window.fixtureTraversals), [false],
      'the router only sees one verified replay per browser traversal');
    const other = width === 1440 ? await ctx.newPage() : null;
    if (other) {
      await other.goto(origin + prefix + 'skills.html?lang=zh-HK');
      await contentReady(other);
      await other.keyboard.press('/');
      await other.locator('.pf-input').fill('skills');
      assert(await other.locator('.pf-option').first().isVisible());
    }
    assert.equal(calls.length,count,'ordinary navigation requires no second challenge');
    assert.equal(transfers.length,preparedCount,'chapter changes, gallery and the other tab reuse the prepared files');
    await page.locator('.site-lock').click();
    await challenge.waitFor();
    if (other) await other.locator('#gate-challenge button').waitFor();
    // Include the worker's delayed navigation fallback for unresponsive tabs.
    await page.waitForTimeout(250);
    assert.equal(calls.slice(count).filter(method => method === 'GET').length, other ? 2 : 1,
      'reverification starts one challenge per open tab');
    assert.equal(await page.locator('main #detail').count(),0);
    if (other) assert.equal(await other.locator('main #detail, .pf-dialog, .pf-trigger').count(),0);
    console.log('PASS ' + width + 'px ' + requested + ' → ' + expected);
  } finally { await ctx.close(); }
}
(async()=>{
  try {
    await start();
    await runCase(1440,'','');
    await runCase(1024,'about.html?lang=zh-HK','?lang=zh-HK');
    await runCase(390,'skills.html?lang=zh-HK#detail','skills.html?lang=zh-HK#detail');
    await runCase(320,'lunarvow/?lang=ja#detail','lunarvow/?lang=ja#detail');
    await runCase(360,'experience.html?lang=ru','experience.html?lang=ru',480);
    await runCase(768,'unlock.html?lang=en','index.html?lang=en');
    assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
    console.log('PASS encrypted browser and Worker integration, no production login or external requests.');
  } finally {
    await browser?.close();
    await mf?.dispose();
    if (server) {server.closeAllConnections(); await new Promise(resolve=>server.close(resolve));}
    if (folder) fs.rmSync(folder,{recursive:true,force:true});
  }
})().catch(error=>{ console.error(error.stack);process.exitCode=1; });
