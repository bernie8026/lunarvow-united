'use strict';
// Isolated renderer checks. The fixture has only a canvas, a dial and the
// public model assets. It never requests a portfolio page or starts a session.
const assert = require('node:assert/strict');
const path = require('node:path');
const zlib = require('node:zlib');
const fs = require('node:fs');
const assets = path.resolve(__dirname, '../protection/assets');

async function checkModelLoading(page, settled) {
  // Hold the first transfer and both speculative loads open so these
  // checks don't depend on how quickly the browser serves local files.
  const swap = await page.evaluate(() => {
    const get = window.fetch;
    const requests = window.modelRequests = [];
    window.fetch = (url, options) => {
      const {priority, signal} = options;
      requests.push({priority, signal});
      if (requests.length > 1 && priority !== 'low') return get(url, options);
      return new Promise((_, reject) => signal.addEventListener('abort',
        () => reject(signal.reason), {once:true}));
    };
    window.restoreFetch = () => { window.fetch = get; };
    // A quick return reuses the pending transfer. Returning to the first
    // (cached) model cancels it, then the same item can start afresh.
    for (const i of [4,3,4]) SkillLoreScene.select(i);
    const back = [requests.length, requests[0].signal.aborted];
    navigator.connection.saveData = false;
    SkillLoreScene.select(0);
    SkillLoreScene.select(4);
    return [...back, requests.length, requests[0].signal.aborted];
  });
  assert.deepEqual(swap, [1,false,2,true], 'reuse, cancel and restart a pending model');
  await settled(4);
  await page.waitForFunction(() => modelRequests.filter(x => x.priority === 'low').length === 2);
  const saved = await page.evaluate(() => {
    navigator.connection.saveData = true;
    navigator.connection.dispatchEvent(new Event('change'));
    SkillLoreScene.select(0);
    SkillLoreScene.select(4);
    restoreFetch();
    return modelRequests.map(x => x.signal.aborted);
  });
  assert.deepEqual(saved, [true,false,true,true], 'stop speculative loads and keep completed models');
  await settled(4);
}

async function checkPacketLimit(page, settled) {
  // Hold the gzip trailer back. A size check after arrayBuffer() would
  // leave the user waiting for an already invalid transfer to finish.
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(assets, 'skills-03.bin')));
  const payload = zlib.gzipSync(Buffer.alloc(raw.length + 65536)).subarray(0, -8);
  await page.evaluate(chunk => {
    const get = window.fetch;
    window.packetCancelled = false;
    window.fetch = () => {
      window.fetch = get;
      return Promise.resolve(new Response(new ReadableStream({
        start(controller) { controller.enqueue(Uint8Array.from(chunk)); },
        cancel() { window.packetCancelled = true; }
      })));
    };
    SkillLoreScene.select(2);
  }, [...payload]);
  await page.waitForFunction(() => window.packetCancelled &&
    document.querySelector('canvas').dataset.model === 'error', null, {timeout:5000});
  await page.evaluate(() => SkillLoreScene.select(4));
  await settled(4);
}

async function checkOutOfRangeModel(page, settled) {
  // Both X deltas are valid signed words. Their sum is not.
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(assets, 'skills-03.bin')));
  const count = raw.readUInt32LE(4);
  raw[8] = 255;
  raw[8 + count] = 127;
  raw[9] = 1;
  raw[9 + count] = 0;
  await page.route(/\/skills-03\.bin(?:\?|$)/, route =>
    route.fulfill({body:zlib.gzipSync(raw), contentType:'application/octet-stream'}), {times:1});
  await page.evaluate(() => SkillLoreScene.select(2));
  await page.waitForFunction(() => document.querySelector('canvas').dataset.model !== 'loading');
  assert.equal(await page.locator('canvas').getAttribute('data-model'), 'error',
    'reject corrupt geometry without wrapping coordinates or showing a different model');
  // The delayed-load check will revisit the same model with valid bytes.
  await page.evaluate(() => SkillLoreScene.select(4));
  await settled(4);
}

async function checkDelayedModel(page, settled) {
  // Keep the transfer open beyond the old 2.2 s preview deadline.
  let release;
  const delay = new Promise(resolve => { release = resolve; });
  await page.route(/\/skills-03\.bin(?:\?|$)/, async route => {
    await delay;
    await route.fallback();
  }, {times:1});
  try {
    await page.evaluate(() => {
      SkillLoreScene.hold(true);
      SkillLoreScene.select(2);
    });
    await page.waitForFunction(() => document.querySelector('canvas').dataset.phase === 'waiting');
    await page.waitForTimeout(2400);
    assert.deepEqual(await page.locator('canvas').evaluate(cv =>
      [cv.dataset.model, cv.dataset.phase, cv.dataset.running]), ['loading','waiting','false']);
    const waiting = await page.locator('canvas').evaluate(cv => {
      const ctx = cv.getContext('2d'), put = ctx.putImageData;
      let draws = 0;
      ctx.putImageData = function (...args) { draws++; return put.apply(this, args); };
      try {
        // Switch away and back before the pending request is replaced.
        for (const i of [1,2,7,2]) SkillLoreScene.select(i);
        const steady = draws;
        SkillLoreScene.expand(true);
        SkillLoreScene.turn(15, 10);
        SkillLoreScene.zoom(.25);
        const adjusted = draws;
        SkillLoreScene.select(1);
        SkillLoreScene.select(2);
        const {scene, model, zoom, yaw, elevation} = cv.dataset;
        return [steady, draws - adjusted, scene, model, +zoom, +yaw, +elevation];
      } finally { ctx.putImageData = put; }
    });
    assert.deepEqual(waiting, [0, 1, '2', 'loading', 100, 0, 0],
      'reuse neutral particles until the camera needs to reset');
    await page.evaluate(() => {
      SkillLoreScene.turn(30, -15);
      SkillLoreScene.zoom(.5);
    });
  } finally { release(); }
  await settled(2);
  assert.deepEqual(await page.evaluate(() => {
    const {zoom,yaw,elevation} = document.querySelector('canvas').dataset;
    SkillLoreScene.expand(false);
    SkillLoreScene.hold(false);
    return [Number(zoom),Number(yaw),Number(elevation)];
  }), [150,30,-15], 'keep adjustments made while waiting for the full model');
}

async function checkCachedBurst(canvas) {
  const result = await canvas.evaluate(async cv => {
    const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await paint();
    const original = cv.toDataURL();
    const ctx = cv.getContext('2d'), put = ctx.putImageData;
    let draws = 0;
    ctx.putImageData = function (...args) { draws++; return put.apply(this, args); };
    try {
      document.body.classList.add('unrelated');
      await paint();
      document.body.classList.remove('unrelated');
      await paint();
      const idle = draws;
      for (const i of [0,7,1,3,5,6,7,0]) SkillLoreScene.select(i);
      await paint();
      const settled = [draws, cv.dataset.scene, cv.dataset.model, original !== cv.toDataURL()];
      SkillLoreScene.select(7);
      await paint();
      return [idle, ...settled, draws, original === cv.toDataURL()];
    } finally { ctx.putImageData = put; }
  });
  assert.deepEqual(result, [0, 1, '0', 'cloud', true, 2, true],
    'skip unrelated class changes, paint only the final cached choice, and restore 08 exactly');
}

module.exports = async function checkSkillParticles(browser) {
  const page = await browser.newPage({viewport:{width:320,height:568},deviceScaleFactor:1});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  try {
    await page.route('**/*', route => {
      const name = new URL(route.request().url()).pathname;
      if (name === '/fixture') return route.fulfill({ contentType:'text/html', body:`
        <!doctype html><style>
          .skills-console{position:relative;width:min(90vw,660px);aspect-ratio:1}
          canvas,.lore-reticle{position:absolute;inset:0;width:100%;height:100%}
        </style><body class="is-booting" data-theme="dark">
        <section class="skills-console"><div class="lore-reticle"></div><canvas></canvas></section>
      ` });
      if (/^\/assets\/skills-0[1-8]\.bin$/.test(name)) {
        return route.fulfill({path:path.join(assets, path.basename(name)), contentType:'application/octet-stream'});
      }
      return route.fulfill({status:404,body:''});
    });
    await page.goto('http://127.0.0.1/fixture');
    await page.addScriptTag({path:path.join(assets, 'skill-particles.js')});
    await page.evaluate(() => {
      const cv = document.querySelector('canvas');
      Object.defineProperty(navigator, 'connection', {
        value:Object.assign(new EventTarget(), {effectiveType:'4g',saveData:true}), configurable:true
      });
      window.phases = new Set();
      new MutationObserver(() => phases.add(cv.dataset.phase)).observe(cv, {attributes:true,attributeFilter:['data-phase']});
      const scope = {
        src: location.origin + '/assets/skills-lore-scene.js',
        on:(target,type,cb,options)=>target.addEventListener(type,cb,options),
        cleanup:fn=>{window.unmount=fn;},
        setTimeout:window.setTimeout.bind(window), clearTimeout:window.clearTimeout.bind(window),
        requestAnimationFrame:window.requestAnimationFrame.bind(window),
        cancelAnimationFrame:window.cancelAnimationFrame.bind(window),
        ResizeObserver, IntersectionObserver, MutationObserver
      };
      window.models = new Set();
      new MutationObserver(changes => {
        for (const change of changes) if (change.oldValue) models.add(change.oldValue);
        models.add(cv.dataset.model);
      }).observe(cv, {attributes:true,attributeOldValue:true,attributeFilter:['data-model']});
      installSkillParticles(scope, cv, cv.getContext('2d'), Array(8).fill('fixture'));
    });
    const canvas = page.locator('canvas');
    const settled = i => page.waitForFunction(i => {
      const d = document.querySelector('canvas').dataset;
      return d.model === 'cloud' && d.phase === 'orbit' && d.scene === String(i);
    }, i, {timeout:10000});
    const visible = () => canvas.evaluate(cv => {
      const data = cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
      let pixels = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 32) pixels++;
      return pixels;
    });
    await page.waitForFunction(() => document.querySelector('canvas').dataset.model === 'cloud');
    await page.evaluate(() => document.body.classList.remove('is-booting'));
    await settled(0);
    // Start small so both growth steps run with an existing cloud.
    assert.equal(await canvas.getAttribute('data-active-points'), '24576');
    await page.evaluate(() => {
      SkillLoreScene.hold(true);
      SkillLoreScene.reset();
      SkillLoreScene.turn(16);
    });
    for (const [width,height,minimum] of [[390,844,25600],[1366,900,51200]]) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(minimum => {
        const data = document.querySelector('canvas').dataset;
        return Number(data.activePoints) > minimum && Number(data.yaw) === 16;
      }, minimum);
      assert(await visible() > 1500, 'resizing keeps the paused model visible');
    }
    await page.evaluate(() => { SkillLoreScene.reset(); SkillLoreScene.hold(false); });
    assert(await visible() > 1500);
    await checkModelLoading(page, settled);
    await checkPacketLimit(page, settled);
    await checkOutOfRangeModel(page, settled);
    await checkDelayedModel(page, settled);
    await page.evaluate(() => { for (const i of [1,4,7,5,0,6]) SkillLoreScene.select(i); });
    await settled(6);
    assert(await page.evaluate(() => ['assemble','morph','orbit'].every(name => phases.has(name))));
    assert(await visible() > 1500);
    const box = await canvas.boundingBox();
    const x = box.x + box.width / 8, y = box.y + box.height / 2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    const before = Number(await canvas.getAttribute('data-yaw'));
    await page.mouse.move(x + .75*box.width, y, {steps:8});
    await page.waitForFunction(start => {
      const d = document.querySelector('canvas').dataset;
      return d.dragging === 'true' && Math.abs(Number(d.yaw) - start - 360) < 2;
    }, before, {timeout:3000});
    await page.mouse.up();
    assert(await visible() > 1500);
    await page.evaluate(() => {
      SkillLoreScene.hold(true);
      SkillLoreScene.reset();
      SkillLoreScene.turn(-15, 10);
    });
    assert.equal(await canvas.getAttribute('data-running'), 'false');
    assert.equal(Number(await canvas.getAttribute('data-yaw')), -15);
    assert.equal(Number(await canvas.getAttribute('data-elevation')), 10);
    await page.evaluate(() => { SkillLoreScene.expand(true); SkillLoreScene.zoom(4); });
    assert.equal(await canvas.getAttribute('data-zoom'), '200', 'zoom stays within the viewer range');
    await page.evaluate(() => {
      SkillLoreScene.expand(false);
      SkillLoreScene.reset();
      SkillLoreScene.hold(false);
      document.documentElement.classList.add('portfolio-finder-open');
    });
    assert.equal(await canvas.getAttribute('data-zoom'), '100');
    assert.equal(Number(await canvas.getAttribute('data-yaw')), 0);
    assert.equal(Number(await canvas.getAttribute('data-elevation')), 0);
    assert.equal(await canvas.getAttribute('data-running'), 'false');
    await page.evaluate(() => document.documentElement.classList.remove('portfolio-finder-open'));
    assert.equal(await canvas.getAttribute('data-running'), 'true');
    await page.setViewportSize({width:390,height:844});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(() => document.querySelector('canvas').dataset.running === 'false');
    for (let i = 0; i < 8; i++) {
      await page.evaluate(i => SkillLoreScene.select(i), i);
      await settled(i);
      assert(await visible() > 1000, 'visible mobile model ' + i);
    }
    assert(Number(await canvas.getAttribute('data-active-points')) <= 51200);
    assert.deepEqual(await page.evaluate(() => [...models].sort()), ['cloud','error','loading']);
    await checkCachedBurst(canvas);
    const still = await canvas.evaluate(async cv => {
      const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      SkillLoreScene.expand(true);
      await paint();
      const ctx = cv.getContext('2d'), put = ctx.putImageData;
      let draws = 0;
      ctx.putImageData = function (...args) { draws++; return put.apply(this, args); };
      const wheel = () => cv.dispatchEvent(new WheelEvent('wheel', {deltaY:-10, bubbles:true, cancelable:true}));
      try {
        for (let i=0; i<24; i++) wheel();
        await paint();
        const burst = [draws, cv.dataset.zoom, cv.dataset.running];
        wheel();
        SkillLoreScene.reset();
        await paint();
        const reset = [draws, cv.dataset.zoom];
        for (let i=0; i<12; i++) window.dispatchEvent(new Event('resize'));
        await paint();
        const unchanged = draws;
        cv.dispatchEvent(new Event('contextrestored'));
        return [...burst, ...reset, unchanged, draws];
      } finally {
        ctx.putImageData = put;
        SkillLoreScene.expand(false);
      }
    });
    assert.deepEqual(still, [1, '182', 'false', 2, '100', 2, 3],
      'batch input, honour reset, skip identical layouts and repaint a restored context');
    await page.evaluate(() => SkillLoreScene.turn(30));
    assert.equal(Number(await canvas.getAttribute('data-yaw')), 30, 'manual input works with reduced motion');
    await page.evaluate(() => unmount());
    assert.equal(await page.evaluate(() => typeof window.SkillLoreScene), 'undefined');
    assert.deepEqual(errors, []);
    console.log('Skills: entrance, seamless morph, 360-degree drag, rapid reselection, 8 models, invalid coordinates, interrupted and delayed loads, reduced motion and cleanup passed.');
  } finally { await page.close(); }
};
