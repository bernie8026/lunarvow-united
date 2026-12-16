'use strict';
// Synthetic unlocked-page contracts exercise the public presentation helper.
// No production credentials, archive key or decrypted publication is used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const { viewerInteractions, viewerNavigation } = require('./verify-portfolio-viewer.cjs');
const root = path.resolve(__dirname, '..');
const prefix = '/lunarvow-united/';
const locales = ['zh-HK', 'en', 'zh-CN', 'ja', 'ko', 'th', 'ru'];
const pages = ['photography', 'equipment', 'stem'];
const creditSource = require('../protection/assets/references/sources.json');
const onePixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm' };

function oldMain(name, svgRoots = false) {
  if (name === 'photography') return `<section data-fixture-old="photo"><h1>Original synthetic photo chapter</h1><div data-photo-exhibit tabindex="0"><svg viewBox="0 0 800 450"><rect width="800" height="450" fill="#345"/><g data-photo-grade><rect width="400" height="450" fill="#567"/></g></svg><button data-photo-prev>Previous</button><button data-photo-next>Next</button>${[0, 1, 2].map(i => `<button data-photo-select="${i}" aria-pressed="${i === 0}">Study ${i}</button>`).join('')}<input data-photo-compare type="range" min="0" max="100" value="50"></div></section><section data-fixture-old="notes"><h2>Observation fixture</h2><p>Private fixture content remains connected.</p></section>`;
  if (name === 'equipment') return `<section data-fixture-old="equipment"><h1>Original synthetic equipment chapter</h1><div data-eq-stage><div data-eq-viewport><img src="assets/equipment/nikon-d5300.jpg" alt="Synthetic product fixture"><span data-eq-lens hidden></span><button data-eq-hotspot>Detail</button></div><button data-eq-select="camera" aria-pressed="true">Camera</button><button data-eq-select="flash" aria-pressed="false">Flash</button></div></section><section data-fixture-old="light"><h2>Original synthetic light studio</h2><svg viewBox="0 0 800 450"><polygon data-light-beam points="200,200 600,100 600,400"/><path data-light-bounce-path d=""/><g data-light-handle tabindex="0"><rect width="40" height="40"/></g></svg><input data-light-angle type="range" min="0" max="90" value="45"><input data-light-power type="range" min="0" max="100" value="50"><button data-light-mode="direct" aria-pressed="true">Direct</button><button data-light-mode="bounce" aria-pressed="false">Bounce</button></section>`;
  if (name === 'stem') {
    const assembly = `<svg ${svgRoots ? 'data-stem-assembly' : ''} viewBox="0 0 800 450"><g data-stem-layer transform="translate(400 140)"><rect width="100" height="30"/></g><g data-stem-layer transform="translate(400 230)"><rect width="80" height="30"/></g></svg>`;
    const map = `<svg ${svgRoots ? 'data-flight-map' : ''} viewBox="0 0 800 450"><g data-flight-drone transform="translate(100 100)"><circle r="20"/></g><g data-flight-waypoint tabindex="0" transform="translate(100 100)"><circle r="14"/></g></svg>`;
    return `<section data-fixture-old="assembly" id="drone-reference"><h1>Original synthetic STEM chapter</h1>${svgRoots ? assembly : `<div data-stem-assembly>${assembly}</div>`}</section><section data-fixture-old="flight">${svgRoots ? map : `<div data-flight-map>${map}</div>`}<button data-flight-add>Add</button><button data-flight-play>Play</button><button data-flight-reset>Reset</button><input data-flight-scrub type="range" min="0" max="100" value="0"></section>`;
  }
  return '<section data-fixture-old="unrelated"><h1>Untouched synthetic page</h1><p>Unrelated chapter.</p></section>';
}

function fixture(name, svgRoots = false) {
  const allMarkup = Object.fromEntries([...pages, 'about'].map(page => [page, oldMain(page, svgRoots)]));
  return `<!doctype html><html lang="zh-HK"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#07101b;color:#edf6ff;font:16px/1.6 system-ui;--ink:#edf6ff;--muted:#a8bdcc;--signal:#54c8ff;--line:#62778a;--bg:#07101b}body[data-theme=light]{background:#f4f7fa;color:#102133;--ink:#102133;--muted:#456;--bg:#f4f7fa}.masthead,.footer{padding:18px 24px}.main-nav{display:flex;flex-wrap:wrap;gap:8px 14px}.main-nav a{color:inherit}main{max-width:1200px;margin:auto;padding:24px}svg{width:100%;max-height:550px}button{min-height:44px}img{max-width:100%}[hidden]{display:none!important}</style><link rel="stylesheet" href="assets/industrial.css"><link rel="stylesheet" href="assets/portfolio-viewer.css"><script src="assets/portfolio-viewer.js" defer></script><script src="assets/reference-film.js" defer></script><script src="assets/protected-media.js?v=reference-test" defer></script></head><body data-page="${name}" data-theme="dark"><header class="masthead"><nav id="main-nav" class="main-nav">${[...pages, 'about'].map((page, i) => `<a href="${page}.html" data-internal><span class="nav-index">0${i + 1}</span><span data-i18n="fixtureNav">${page}</span></a>`).join('')}</nav></header><main id="main" tabindex="-1">${allMarkup[name]}</main><footer class="footer">Shared original footer fixture</footer><form id="fixture-auth" hidden><input id="site-password" type="password"></form><script>
window.__fixtureEqOriginal=document.querySelector("[data-eq-stage]")?.outerHTML;window.__fixtureChrome={header:document.querySelector(".masthead").outerHTML,footer:document.querySelector(".footer").outerHTML};window.__fixtureMarkup=${JSON.stringify(allMarkup)};window.__fixtureScopeCleanups=[];window.__fixtureModules=[];window.__sensitiveReads=[];window.__fixtureOldReferences=[...document.querySelector('#main').children];window.PORTFOLIO_TEXT={};
const trap=name=>{window.__sensitiveReads.push(name);throw new Error('Private API read: '+name)};
for(const name of ['localStorage','sessionStorage'])Object.defineProperty(window,name,{configurable:true,get(){return trap(name)}});
Object.defineProperty(document,'cookie',{configurable:true,get(){return trap('cookie')}});Object.defineProperty(navigator,'credentials',{configurable:true,get(){return trap('credentials')}});Object.defineProperty(document.querySelector('#site-password'),'value',{configurable:true,get(){return trap('password.value')}});
window.fetch=()=>trap('fetch');window.XMLHttpRequest=function(){return trap('XMLHttpRequest')};
const visits=new Map();
function mount(record){const key=document.body.dataset.page+':'+record.name;if(!visits.has(key))visits.set(key,{});
const cleanups=[],scope={memory:visits.get(key),cleanup(fn){cleanups.push(fn)},on(target,type,fn,options){target.addEventListener(type,fn,options);cleanups.push(()=>target.removeEventListener(type,fn,options))},requestAnimationFrame:requestAnimationFrame.bind(window),cancelAnimationFrame:cancelAnimationFrame.bind(window),setTimeout:setTimeout.bind(window),clearTimeout:clearTimeout.bind(window)};record.mount(scope);window.__fixtureScopeCleanups.push(()=>cleanups.reverse().forEach(fn=>fn()));}
window.PORTFOLIO_PAGES={register(name,src,factory){const record={name,src,mount:factory};window.__fixtureModules.push(record);mount(record)}};
window.__fixtureNavigate=(name,entry)=>{for(const clean of window.__fixtureScopeCleanups.splice(0))clean();document.body.dataset.page=name;history.pushState(entry?{portfolioRoute:entry}:{},'',name+'.html');document.querySelector('#main').innerHTML=window.__fixtureMarkup[name];window.__fixtureOldReferences=[...document.querySelector('#main').children];window.__fixtureEqOriginal=document.querySelector('[data-eq-stage]')?.outerHTML;for(const record of window.__fixtureModules)mount(record);document.dispatchEvent(new CustomEvent('portfolio:navigated'));};
window.__fixtureLanguage=lang=>{document.documentElement.lang=lang;document.dispatchEvent(new CustomEvent('portfolio:language',{detail:{language:lang}}));};
</script></body></html>`;
}

const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const mount = (page, name) => page.locator('[data-reference-media="' + name + '"]').waitFor();
async function decoded(page, selector = 'main img') {
  // Include the offscreen plates in checks of the complete printed chapter.
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await page.locator('[data-reference-media] img').evaluateAll(nodes => nodes.forEach(node => { node.loading = 'eager'; }));
  await page.waitForFunction(selector => [...document.querySelectorAll(selector)].filter(n => n.getClientRects().length).every(n => n.complete && n.naturalWidth > 0), selector);
}
async function layout(page, label) {
  const state = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, headings: [...document.querySelectorAll('main h1')].filter(n => n.getClientRects().length).length, broken: [...document.querySelectorAll('main img')].filter(n => n.getClientRects().length && (!n.complete || !n.naturalWidth)).length, authReads: window.__sensitiveReads }));
  if (state.scroll > state.width + 1) console.error(JSON.stringify({ label, ...state, overflow: await page.locator('body *').evaluateAll(nodes => nodes.filter(node => { const r = node.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && getComputedStyle(node).position !== 'fixed'; }).slice(0, 12).map(node => ({ tag: node.tagName, class: node.className?.baseVal || node.className, right: node.getBoundingClientRect().right, width: node.getBoundingClientRect().width }))) }));
  assert(state.scroll <= state.width + 1, label + ' fits without horizontal overflow');
  assert.equal(state.headings, 1, label + ' has one visible main heading');
  assert.equal(state.broken, 0, label + ' visible images decode');
  assert.deepEqual(state.authReads, [], label + ' reads no private API');
  const captions = await page.locator('[data-reference-media] figure').evaluateAll(figures => figures.flatMap(figure => {
    const media = figure.querySelector(':scope > img,:scope > video'), caption = figure.querySelector(':scope > figcaption');
    if (!media || !caption || !figure.getClientRects().length) return [];
    const m = media.getBoundingClientRect(), c = caption.getBoundingClientRect();
    return c.top < m.bottom - 1 ? [{ className: figure.className, mediaBottom: m.bottom, captionTop: c.top }] : [];
  }));
  assert.deepEqual(captions, [], label + ' media captions do not overlap their photographs or video');
  const workflow = await page.locator('.ref-photo-workflow .ref-grid').evaluateAll(grids => grids.map(grid => ({
    columns: getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(Boolean).length,
    children: [...grid.children].map(node => { const rect = node.getBoundingClientRect(); return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }; })
  })));
  for (const grid of workflow) {
    assert.equal(grid.children.length, 2, label + ' workflow contains video and explanation');
    assert.equal(grid.columns, state.width <= 800 ? 1 : 2, label + ' workflow uses one mobile column or two desktop columns');
    const [media, explanation] = grid.children;
    if (state.width <= 800) assert(explanation.top >= media.bottom - 1 && Math.abs(media.left - explanation.left) < 1, label + ' workflow explanation follows video in mobile flow');
    else assert(explanation.left >= media.right - 1 && Math.abs(media.top - explanation.top) < 1, label + ' workflow explanation sits beside video on desktop');
  }
}

async function equipmentReadingSpace(page) {
  // The published equipment guide starts beside a navigation rail. The fixture
  // reserves the same space; all guide markup and styles come from the real assets.
  const chapter = page.locator('.ref-equipment');
  const summary = chapter.locator('.ref-credits summary');
  await page.evaluate(() => window.__fixtureLanguage('zh-HK'));
  const colours = {
    dark: ['rgb(0, 0, 0)', 'rgb(245, 245, 247)', 'rgb(41, 151, 255)', 'rgb(0, 0, 0)', 'rgb(0, 0, 0)', 'rgb(28, 28, 30)'],
    light: ['rgb(255, 255, 255)', 'rgb(29, 29, 31)', 'rgb(0, 102, 204)', 'rgb(255, 255, 255)', 'rgb(255, 255, 255)', 'rgb(245, 245, 247)'],
  };
  for (const [theme, expected] of Object.entries(colours)) {
    await page.evaluate(theme => { document.body.dataset.theme = document.documentElement.dataset.theme = theme; }, theme);
    await frame(page);
    const actual = await chapter.evaluate(root => [getComputedStyle(root).backgroundColor,
      getComputedStyle(root.querySelector('.ref-light-notes h4')).color,
      getComputedStyle(root.querySelector('.ref-light-index')).color, getComputedStyle(document.body).backgroundColor,
      getComputedStyle(document.querySelector('.masthead')).backgroundColor, getComputedStyle(document.querySelector('.footer')).backgroundColor]);
    assert.deepEqual(actual, expected, 'equipment matches the shared ' + theme + ' palette');
  }
  await summary.click();
  for (const [width, cap] of [[320, null], [569, null], [1024, 500], [1440, null]]) {
    await page.setViewportSize({width, height: 844});
    await page.locator('main').evaluate((main, cap) => {
      main.style.padding = '0';
      main.style.marginInlineStart = '69px';
      main.style.maxWidth = cap ? cap + 'px' : 'none';
    }, cap);
    await frame(page);
    const result = await chapter.evaluate(root => {
      const box = root.getBoundingClientRect();
      const textBox = node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return range.getBoundingClientRect();
      };
      const notes = [...root.querySelectorAll('.ref-light-notes > li')];
      const lines = notes.map(row => {
        const n = textBox(row.querySelector('.ref-light-index')), h = textBox(row.querySelector('h4'));
        const p = row.querySelector('p'), desc = textBox(p);
        return {left:h.left, top:h.top, bottom:desc.bottom,
          headerAligned:n.right <= h.left && n.top < h.bottom && h.top < n.bottom,
          bodyFits:desc.top >= h.bottom && parseFloat(getComputedStyle(p).fontSize) >= 16};
      });
      const reading = [...root.querySelectorAll('.ref-light-guide > h3,.ref-light-notes .ref-light-index,.ref-light-notes h4,.ref-light-notes p,.ref-credits summary,.ref-credits li')].map(textBox);
      return {lines, inset:Math.min(...reading.map(t => Math.min(t.left - box.left, box.right - t.right))),
        summaryHeight:root.querySelector('summary').getBoundingClientRect().height,
        fits:document.documentElement.scrollWidth <= innerWidth + 1 && root.scrollWidth <= root.clientWidth + 1};
    });
    const label = 'equipment guide/' + width + (cap ? '/constrained' : '');
    assert.equal(result.lines.length, 3, label + ' has three lighting notes');
    assert(result.inset >= 15.5 && result.summaryHeight >= 44 && result.fits,
      label + ' keeps text off the rail, fits open credits and offers a full-height disclosure');
    assert(result.lines.every(l => l.bodyFits), label + ' gives descriptions readable space beneath their titles');
    const [a, b, c] = result.lines;
    if (width < 600 || cap) {
      assert(result.lines.every(l => l.headerAligned), label + ' pairs each number with its title');
      assert(b.top >= a.bottom + 16 && c.top >= b.bottom + 16, label + ' separates stacked notes');
    } else assert(b.left > a.left && c.left > b.left, label + ' uses available width for adjacent notes');
  }
  await summary.click();
  await page.locator('main').evaluate(main => { for (const prop of ['padding','margin-inline-start','max-width']) main.style.removeProperty(prop); });
}

async function retained(page, name) {
  const result = await page.evaluate(() => ({ old: window.__fixtureOldReferences.map(node => ({ connected: node.isConnected, hidden: node.hasAttribute('hidden'), marked: node.hasAttribute('data-reference-original'), visible: !!node.getClientRects().length })), header: document.querySelector('.masthead').outerHTML === window.__fixtureChrome.header, footer: document.querySelector('.footer').outerHTML === window.__fixtureChrome.footer, eq: document.querySelector('[data-eq-stage]')?.outerHTML }));
  assert(result.old.every(node => node.connected), name + ' original nodes remain connected');
  assert(result.header && result.footer, name + ' shared chrome is unchanged');
  if (name === 'equipment') {
    assert.equal(result.old[0].hidden, false, 'original equipment viewer remains visible');
    assert.equal(result.old[0].visible, true);
    assert(result.old[1].hidden && result.old[1].marked, 'only original light studio is hidden');
    assert.equal(result.eq, await page.evaluate(() => window.__fixtureEqOriginal), 'original product viewer is not modified');
  } else assert(result.old.every(node => node.hidden && node.marked && !node.visible), name + ' old chapter is hidden without deletion');
}

async function mediaCredits(page, name) {
  const panel = page.locator('[data-reference-media] details.ref-credits');
  const originals = Object.values(creditSource);
  const edits = new Map();
  const originalLang = await page.evaluate(() => document.documentElement.lang);
  await page.setViewportSize({width:320,height:568});
  await panel.evaluate(node => {
    document.documentElement.style.fontSize = '200%';
    node.open = true;
  });
  for (const lang of locales) {
    await page.evaluate(lang => window.__fixtureLanguage(lang), lang);
    await frame(page);
    const rows = await panel.locator('[data-ref-file]').evaluateAll(items => items.map(item => {
      const links = [...item.querySelectorAll('a')];
      return {file:item.dataset.refFile, author:item.querySelector('strong').textContent,
        changes:item.querySelector('.ref-credit-note').textContent,
        text:links.map(link => link.textContent), urls:links.map(link => link.href),
        isolated:links.every(link => link.target === '_blank' &&
          link.relList.contains('noopener') && link.relList.contains('noreferrer')),
        usable:links.every(link => {
          const box = link.getBoundingClientRect();
          return link.getAttribute('aria-label')?.includes(link.textContent) && box.height >= 44 &&
            box.width >= 44 && box.left >= -1 && box.right <= innerWidth + 1 &&
            link.scrollWidth <= link.clientWidth + 2;
        })};
    }));
    assert.equal(rows.length, {photography:5, equipment:2, stem:4}[name]);
    for (const row of rows) {
      const original = originals.find(item => item.file === row.file);
      const label = name + '/' + lang + '/' + row.file;
      assert(original && row.isolated && row.usable, label + ' accessible source and licence links');
      assert.equal(row.author, original.author);
      assert.deepEqual(row.text, [original.title,original.license]);
      assert.deepEqual(row.urls, [original.source,original.license_url].map(url => new URL(url).href));
      assert(row.changes.length > 10);
      if (lang === 'en') {
        assert(row.changes.includes(original.changes));
        if (row.file === creditSource.hover.file) assert(row.changes.includes(creditSource['hover-poster'].changes));
      }
      if (!edits.has(row.file)) edits.set(row.file, new Set());
      edits.get(row.file).add(row.changes);
    }
  }
  for (const set of edits.values()) assert.equal(set.size, locales.length);
  await panel.evaluate((node, lang) => {
    node.open = false;
    document.documentElement.style.removeProperty('font-size');
    window.__fixtureLanguage(lang);
  }, originalLang);
}

async function enlargedControls(page, name) {
  // Match the site-wide form rule still used by some chapter templates.
  const legacy = await page.addStyleTag({content:'select { width: 100% }'});
  const lang = await page.evaluate(() => document.documentElement.lang);
  await page.evaluate(() => window.__fixtureLanguage('ru'));
  for (const [width, zoom] of [[320, 200], [390, 100], [568, 200]]) {
    await page.setViewportSize({width, height: 810});
    await page.evaluate(value => { document.documentElement.style.fontSize = value + '%'; }, zoom);
    await frame(page);
    const label = name + '/' + width + '/' + zoom + '%';
    const controls = page.locator('.ref-film-tools :is(button, select), .ref-photo-controls .ref-button,' +
      '.flight-workshop-jump, .ref-stem-part-heading, .ref-stem-lab-figure');
    const clipped = await controls.evaluateAll(nodes => nodes.flatMap(node => {
      const r = node.getBoundingClientRect();
      if (!r.width) return [];
      if (r.left < -1 || r.right > document.documentElement.clientWidth + 1 ||
          node.scrollWidth > node.clientWidth + 2 ||
          (node.hasAttribute('data-ref-photo-direction') && r.height > 88)) {
        return [node.className || node.dataset.film];
      }
      return [];
    }));
    assert.deepEqual(clipped, [], label + ' keeps controls and images within the page');
    if (name === 'photography') {
      for (const direction of ['previous','next']) {
        const copy = page.locator('.ref-photo-controls [data-ref-copy="' + direction + '"]');
        const text = (await copy.textContent()).trim();
        assert(text && await page.locator('.ref-photo-controls').getByRole('button', {name:text, exact:true}).count() === 1,
          label + ' retains accessible ' + direction + ' control');
      }
    }
  }
  await legacy.evaluate(style => style.remove());
  await page.evaluate(lang => {
    document.documentElement.style.removeProperty('font-size');
    window.__fixtureLanguage(lang);
  }, lang);
}

async function photoHeading(page, lang, width) {
  const expected = lang === 'zh-HK' ? ['由眼神，', '到角色嘅故事。'] : ['从眼神，', '到角色的故事。'];
  const label = 'photography/' + lang + '/' + width;
  const title = page.locator('#ref-photo-title');
  assert.equal(await title.textContent(), expected.join(''), label + ' preserves the Chinese headline');
  const result = await title.evaluate(heading => {
    // Reserve the same navigation rail as the published chapter.
    const main = heading.closest('main');
    main.style.marginInlineStart = innerWidth > 1000 ? '84px' : '0px';
    const box = heading.getBoundingClientRect(), lineHeight = parseFloat(getComputedStyle(heading).lineHeight);
    const range = document.createRange(), lines = [];
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i); range.setEnd(node, i + 1);
        const line = Math.round((range.getBoundingClientRect().top - box.top) / lineHeight);
        lines[line] = (lines[line] || '') + node.data[i];
      }
    }
    const fits = heading.scrollWidth <= heading.clientWidth + 1 && box.right <= innerWidth + 1;
    main.style.removeProperty('margin-inline-start');
    return {lines, fits};
  });
  assert.deepEqual(result.lines, expected, label + ' breaks at the comma and keeps 角色 together');
  assert(result.fits, label + ' keeps both lines inside the available space');
}

async function zoomedPhotography(browser, base) {
  const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    const driver = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => driver.send('Input.dispatchTouchEvent', {type, touchPoints});
    const setZoom = async factor => {
      await driver.send('Emulation.setPageScaleFactor', {pageScaleFactor:factor});
      await page.waitForFunction(value => Math.abs(visualViewport.scale - value) < .01, factor);
      await frame(page);
    };
    await page.goto(base + 'photography.html');
    await mount(page, 'photography');
    const photo = page.locator('[data-ref-photo-slide]:visible > [data-pv-picture]');
    const comparison = page.locator('.ref-photo-comparison');
    const slider = page.locator('#ref-photo-compare');
    const position = async target => {
      await target.evaluate(node => node.scrollIntoView({behavior:'instant', block:'center', inline:'center'}));
      await frame(page);
      return target.evaluate(node => {
        const box = node.getBoundingClientRect(), view = visualViewport;
        const left = Math.max(0, box.left - view.offsetLeft), right = Math.min(view.width, box.right - view.offsetLeft);
        const y = (Math.max(0, box.top - view.offsetTop) + Math.min(view.height, box.bottom - view.offsetTop)) / 2;
        return [{x:right-24, y, id:1}, {x:left+24, y, id:1}];
      });
    };
    for (const target of [photo, comparison]) {
      await setZoom(2);
      assert.equal(await target.evaluate(node => getComputedStyle(node).touchAction), 'auto');
      const [from, to] = await position(target);
      assert(from.x - to.x > 48);
      await touch('touchStart', from);
      await touch('touchMove', to);
      await touch('touchEnd');
      await frame(page);
      assert.equal(await slider.inputValue(), '50', 'pan leaves the colour split alone');
      assert.equal(await page.locator('[data-ref-photo-slide]:visible').getAttribute('data-ref-photo-slide'), '0');
      assert.equal(await page.locator('dialog[open]').count(), 0);
      await setZoom(1);
      assert.match(await target.evaluate(node => getComputedStyle(node).touchAction), /pan-y/);
    }
    const [from, to] = await position(comparison);
    await touch('touchStart', from);
    await touch('touchMove', to);
    await page.waitForFunction(() => Number(document.querySelector('#ref-photo-compare').value) < 40);
    await touch('touchStart', to, {...from, id:2});
    await touch('touchEnd');
    assert.equal(await slider.inputValue(), '50', 'a second finger cancels the unfinished adjustment');

    // Measure before Playwright has a chance to scroll a button into view.
    const viewer = page.locator('dialog.pv-viewer[open]');
    const available = async () => {
      await frame(page);
      assert(await viewer.locator('[data-pv="close"]').isVisible());
      const clipped = await viewer.locator('button[data-pv]:visible').evaluateAll(buttons => {
        const v = visualViewport;
        return buttons.filter(button => {
          const r = button.getBoundingClientRect();
          return r.left < v.offsetLeft - 1 || r.top < v.offsetTop - 1 ||
            r.right > v.offsetLeft + v.width + 1 || r.bottom > v.offsetTop + v.height + 1 ||
            !button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }).map(button => button.dataset.pv);
      });
      assert.deepEqual(clipped, [], 'viewer controls fit the visible screen without panning');
    };
    await position(photo);
    await setZoom(2);
    await page.locator('[data-ref-photo-slide]:visible .pv-launch').evaluate(button => button.click());
    await viewer.locator('img.pv-image').evaluate(image => image.decode());
    await available();
    await viewer.locator('[data-pv="plus"]').evaluate(button => button.click());
    await viewer.locator('[data-pv="overview"]').evaluate(button => button.click());
    await page.setViewportSize({width:844, height:390});
    await setZoom(4);
    await available();
    await page.keyboard.press('Escape');
    await viewer.locator('[data-pv="reset"]').waitFor();
    await available();
    assert.equal(await viewer.locator('[data-pv="reset"]').textContent(), '150%', 'image zoom survives page zoom');
    await setZoom(1);
    await available();
    await page.keyboard.press('Escape');
    await viewer.waitFor({state:'detached'});
    assert(await page.locator('.pv-launch:focus').count(), 'focus returns to the chosen image');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

async function photoInteractions(page) {
  const root = page.locator('[data-reference-media="photography"]');
  const selected = () => root.locator('[data-ref-photo-select][aria-pressed="true"]').getAttribute('data-ref-photo-select');
  assert.equal(await selected(), '0');
  await root.locator('[data-ref-photo-direction="1"]').click(); assert.equal(await selected(), '1');
  await root.locator('[data-ref-photo-direction="-1"]').click(); assert.equal(await selected(), '0');
  await root.locator('[data-ref-photo-select="2"]').click(); assert.equal(await selected(), '2');
  await root.locator('.ref-photo-gallery').focus(); await page.keyboard.press('Home'); assert.equal(await selected(), '0');
  await page.keyboard.press('End'); assert.equal(await selected(), '2');
  await page.keyboard.press('ArrowRight'); assert.equal(await selected(), '0');
  assert.equal(await root.locator('[data-ref-photo-slide]:visible').count(), 1);
  assert(await root.locator('.ref-photo-gallery').evaluate(n => n === document.activeElement));
  const thumbs = root.locator('[data-ref-photo-select]');
  await thumbs.first().focus();
  await page.keyboard.press('Tab');
  assert(await thumbs.nth(1).evaluate(n => n === document.activeElement));
  assert.equal(await selected(), '0', 'Tab alone does not change the photo');
  for (const [key, index] of [['ArrowRight', 2], ['ArrowRight', 0], ['ArrowLeft', 2], ['Home', 0], ['End', 2], ['ArrowLeft', 1]]) {
    await page.keyboard.press(key);
    assert.equal(await selected(), String(index), key + ' selects from the focused thumbnail');
    assert(await thumbs.nth(index).evaluate(n => n === document.activeElement), key + ' moves focus with the photo');
    await page.keyboard.press(index % 2 ? 'Space' : 'Enter');
    assert.equal(await selected(), String(index), 'activation retains the photo chosen with ' + key);
    assert.equal(await root.locator('[data-ref-photo-slide]:visible').getAttribute('data-ref-photo-slide'), String(index));
  }
  await page.keyboard.press('Shift+ArrowRight');
  assert.equal(await selected(), '1', 'modified arrows are left to the browser');
  await page.keyboard.press('Home');
  async function split(value) { await root.locator('#ref-photo-compare').evaluate((node, value) => { node.value = value; node.dispatchEvent(new Event('input', { bubbles: true })); }, String(value)); return root.locator('.ref-photo-cool').evaluate(node => getComputedStyle(node).clipPath); }
  const first = await split(18), second = await split(82); assert.notEqual(first, second, 'comparison changes rendered clip'); assert.equal(await split(18), first, 'comparison reverses precisely');
  const slider = root.locator('#ref-photo-compare'), picture = root.locator('.ref-photo-comparison');
  for (const value of ['100','0','50']) {
    const preset = root.locator('[data-ref-split="' + value + '"]');
    await preset.click();
    assert.equal(await slider.inputValue(), value);
    assert.equal(await preset.getAttribute('aria-pressed'), 'true');
    assert.equal(await picture.locator('.ref-photo-handle').isVisible(), value === '50');
  }
  await picture.evaluate(node => node.scrollIntoView({block:'center',behavior:'instant'}));
  const rect = await picture.boundingBox();
  await page.mouse.move(rect.x + rect.width * .25, rect.y + rect.height * .5);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * .73, rect.y + rect.height * .6, {steps:8});
  await page.mouse.up();
  assert(Math.abs(Number(await slider.inputValue()) - 73) < 2, 'direct dragging and range use the same coordinates');
  assert.match(await slider.getAttribute('aria-valuetext'), /7[234]%/);
  await slider.focus();
  await page.keyboard.press('Home');
  assert.equal(await slider.inputValue(), '0');
  await page.keyboard.press('ArrowRight');
  assert.equal(await slider.inputValue(), '1');
  await split(50);
  assert.equal(await root.locator('svg').count(), 0, 'new photography uses actual images rather than drawn scene');
  await decoded(page);
}

async function stemInteractions(page) {
  const root = page.locator('[data-reference-media="stem"]');
  const points = root.locator('.ref-stem-point');
  assert.equal(await points.count(), 4);
  for (const index of [1, 3, 0, 2]) {
    await root.locator('[data-stem-part="' + index + '"]').click();
    assert.equal(await root.locator('[data-stem-part][aria-pressed="true"]').count(), 1);
    assert.equal(await root.locator('[data-stem-marker][data-active="true"]').getAttribute('data-stem-marker'), String(index));
    assert.equal(await points.nth(index).getAttribute('tabindex'), '0');
  }
  const original = page.viewportSize();
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 800 });
    if (width === 320) {
      const spacing = await page.addStyleTag({content:`
        html { font-size: 200% !important; }
        .ref-stem-marker { line-height: 1.5 !important; letter-spacing: .12em !important; }
      `});
      try {
        assert(await points.locator('.ref-stem-marker').evaluateAll(markers => markers.length === 4 && markers.every(marker => {
          const label = document.createRange();
          label.selectNodeContents(marker);
          return label.getClientRects().length === 1;
        })), 'each enlarged diagram number stays on one line');
      } finally { await spacing.evaluate(style => style.remove()); }
    }
    const targets = await points.evaluateAll(nodes => nodes.map(node => {
      const rect = node.getBoundingClientRect();
      const name = node.getAttribute('aria-labelledby').split(' ').map(id => document.getElementById(id).textContent).join(' ');
      return { left: rect.left, top: rect.top, w: rect.width, h: rect.height, name };
    }));
    for (const [i, a] of targets.entries()) {
      assert(a.w >= 44 && a.h >= 44 && a.name.startsWith('0' + (i + 1) + ' ') && a.name.length > 4);
      for (const b of targets.slice(i + 1)) {
        assert(Math.abs(a.left - b.left) >= 43.9 || Math.abs(a.top - b.top) >= 43.9, 'distinct touch targets');
      }
    }
    await points.last().click();
    const selected = root.locator('[data-stem-part="3"][aria-pressed="true"] .ref-stem-part-copy');
    assert(await selected.isVisible());
    const rect = await selected.boundingBox();
    assert(rect.y < page.viewportSize().height && rect.y + rect.height > 0);
    assert.equal(await page.locator('.pv-viewer').count(), 0);
    await points.last().focus();
    for (const [key, index] of [['ArrowRight', 0], ['ArrowUp', 3], ['Home', 0], ['ArrowDown', 1], ['End', 3]]) {
      await page.keyboard.press(key);
      assert(await points.nth(index).evaluate(node => node === document.activeElement && node.getAttribute('aria-pressed') === 'true'));
      assert.equal(await root.locator('.ref-stem-point[tabindex="0"]').count(), 1);
      assert.equal(await root.locator('[data-stem-part][aria-pressed="true"]').getAttribute('data-stem-part'), String(index));
    }
  }
  await page.setViewportSize(original);
  assert.equal(await root.locator('svg').count(), 0, 'new STEM uses actual photographs and footage');
}

async function interruptedStep(page) {
  // A real decoder may report the previous frame only sporadically. Simulate
  // the event order as well, including a native scrub and a queued step.
  const cases = await page.evaluate(() => {
    function sequence(kind) {
      const host = document.createElement('div'), v = document.createElement('video');
      v.controls = true;
      v.dataset.refFrames = '25';
      host.append(v);
      const writes = [], cleanups = [];
      let time = 5.35 / 25, busy = false, blocked = false, visible;
      Object.defineProperties(v, {
        readyState: {value:4}, duration: {value:1}, requestVideoFrameCallback: {value:undefined},
        seeking: {get:() => busy},
        currentTime: {
          get:() => time,
          set:value => { time = value; writes.push(Math.floor(value * 25)); }
        }
      });
      window.PORTFOLIO_FILM_STUDY.mount(v, {
        on:(node, name, fn) => node.addEventListener(name, fn),
        cleanup:fn => cleanups.push(fn), language:() => 'en', blocked:() => blocked, pause() {},
        onVisible:fn => { visible = fn; }
      });
      const next = host.querySelector('[data-film="next"]');
      const emit = type => v.dispatchEvent(new Event(type));
      next.click();
      emit('seeking');
      if (kind === 'covered' || kind === 'play') {
        busy = true;
        next.click();
        busy = false;
        blocked = true;
        emit('seeked');
        const covered = writes.slice();
        blocked = false;
        if (kind === 'play') emit('play');
        visible(false);
        visible(true);
        for (const clean of cleanups) clean();
        return [covered, writes];
      }
      if (kind === 'queued') next.click();
      time = 5.35 / 25;
      if (kind === 'scrub') emit('seeking');
      emit('seeked');
      if (kind === 'miss') {
        emit('seeking');
        time = 5.35 / 25;
        emit('seeked');
      }
      for (const clean of cleanups) clean();
      return writes;
    }
    return ['miss', 'scrub', 'queued', 'covered', 'play'].map(sequence);
  });
  assert.deepEqual(cases.slice(0,3), [[6, 6], [6], [6, 7]], 'correct once and yield to newer input');
  assert.deepEqual(cases[3], [[6], [6, 7]], 'finish one queued step once the film is visible');
  assert.deepEqual(cases[4], [[6], [6]], 'playing takes priority over a queued step');
}

async function frameControls(page, name, video) {
  const tools = page.locator('[data-ref-film-tools]');
  const button = key => tools.locator('[data-film="'+key+'"]');
  const count = name === 'stem' ? 256 : 204;
  const atFrame = async index => {
    await page.waitForFunction(index => {
      const v=document.querySelector('[data-ref-video]'), controls=document.querySelector('[data-ref-film-tools]');
      return v.paused && !v.seeking && v.readyState>=2 && !controls.hasAttribute('aria-busy') &&
        Math.floor(v.currentTime/v.duration*Number(v.dataset.refFrames))===index;
    },index);
    await frame(page);
    assert.equal(await tools.locator('.ref-film-counter span').first().textContent(),(index+1)+' / '+count);
  };
  const pixels = () => video.evaluate(video => {
    const canvas=document.createElement('canvas');
    canvas.width=48; canvas.height=27;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(video,0,0,48,27);
    return Array.from(ctx.getImageData(0,0,48,27).data);
  });
  assert.equal(await tools.count(),1);
  assert.equal(await video.getAttribute('preload'),'none');
  assert.equal(await video.getAttribute('data-ref-frames'),String(count));
  await button('next').click();
  assert(await video.evaluate(v=>v.paused),'stepping pauses native playback');
  await video.evaluate(v=>{v.currentTime=0});
  await atFrame(0);
  const first = await pixels();
  await button('next').focus();
  await page.keyboard.press('Shift+ArrowRight');
  await atFrame(5);
  await tools.evaluate(n=>{for(let i=0;i<9;i++)n.querySelector('[data-film="next"]').click()});
  await atFrame(14);
  assert.notDeepEqual(await pixels(),first,'the actual video frame advances');
  await button('previous').click();await atFrame(13);
  await video.evaluate(v=>{v.currentTime=v.duration-.012});
  await atFrame(count-1);
  await button('previous').click();await atFrame(count-2);
  await video.evaluate(v=>{v.currentTime=0});
  await atFrame(0);
  assert.deepEqual(await pixels(),first,'the original first frame can be recovered after a backwards seek');
  await button('repeat').click();
  assert.equal(await video.evaluate(v=>v.loop),false);
  assert.equal(await button('repeat').getAttribute('aria-pressed'),'false');
  await button('repeat').click();
  assert.equal(await video.evaluate(v=>v.loop),true);
  await button('speed').selectOption('0.25');
  assert.equal(await video.evaluate(v=>v.playbackRate),.25);
  await video.evaluate(v=>{v.playbackRate=1.25});
  await page.waitForFunction(()=>document.querySelector('[data-film="speed"]').value==='1.25');
  await button('speed').selectOption('1');
  // The site's motion switch stops the film. It must still be possible to
  // examine a single frame without enabling animation across the portfolio.
  await video.evaluate(async v=>{await v.play();document.body.classList.add('motion-paused');});
  await page.waitForFunction(()=>document.querySelector('[data-ref-video]').paused);
  await button('speed').selectOption('0.5');
  assert.equal(await video.evaluate(v=>v.playbackRate),.5,'speed selector and player agree while animations are paused');
  await button('repeat').click();
  assert.equal(await video.evaluate(v=>v.loop),false);
  await button('repeat').click();
  await video.evaluate(v=>{v.currentTime=0;});
  await atFrame(0);
  await button('next').click();
  await atFrame(1);
  await video.evaluate(v=>v.play());
  await frame(page);
  assert(await video.evaluate(v=>!v.paused && v.muted && document.body.classList.contains('motion-paused')),
    'deliberate playback leaves the site preference alone');
  await video.evaluate(v=>v.pause());
  await frame(page);
  await page.evaluate(()=>document.body.classList.remove('motion-paused'));
  await frame(page);
  assert(await video.evaluate(v=>v.paused),'manual pause survives resuming site animations');
  await button('speed').selectOption('1');

}

async function videoBehavior(page, name) {
  const video = page.locator('[data-reference-media="' + name + '"] video[data-ref-video]').first();
  assert.equal(await video.count(), 1, name + ' contains native reference footage');
  assert.equal(await video.getAttribute('controls'), '', name + ' native controls remain available');
  await video.scrollIntoViewIfNeeded();
  await video.evaluate(node => { node.muted = true; return node.play(); });
  await page.waitForFunction(selector => { const v = document.querySelector(selector); return !v.paused && v.readyState >= 2 && v.videoWidth > 0; }, '[data-reference-media="' + name + '"] video[data-ref-video]');
  const initial = await video.evaluate(node => node.currentTime);
  await page.waitForFunction(({ selector, initial }) => { const v = document.querySelector(selector); return v.currentTime > initial + .15 || v.currentTime < initial - .1; }, { selector: '[data-reference-media="' + name + '"] video[data-ref-video]', initial });
  assert(await video.evaluate(node => node.muted), name + ' moving footage stays muted');
  await video.evaluate(node => node.pause());
  await frame(page); assert(await video.evaluate(node => node.paused), name + ' user pause is retained');
  await frameControls(page, name, video);
  await video.evaluate(node => node.play());
  await page.evaluate(()=>document.documentElement.classList.add('portfolio-finder-open'));
  await page.waitForFunction(()=>document.querySelector('[data-ref-video]').paused);
  await page.evaluate(()=>document.documentElement.classList.remove('portfolio-finder-open'));
  await video.evaluate(node => node.play());
  await page.locator('main').evaluate(node => { node.inert = true; });
  await page.waitForFunction(selector => { const v = document.querySelector(selector); return v.paused && v.muted; }, '[data-reference-media="' + name + '"] video[data-ref-video]');
  await page.locator('main').evaluate(node => { node.inert = false; });
  await video.evaluate(node => node.play()); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(selector => { const v = document.querySelector(selector); return v.paused && v.muted; }, '[data-reference-media="' + name + '"] video[data-ref-video]');
  await video.evaluate(node => node.play()); assert.equal(await video.evaluate(node => node.paused), false, name + ' deliberate playback works under reduced motion');
  await video.evaluate(node => { node.pause(); node.currentTime = Math.min(1, node.duration / 2); });
  const seek = await video.evaluate(node => node.currentTime); assert(seek > 0, name + ' native seek works');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { window.__fixtureDetachedVideo = document.querySelector('[data-reference-media] video[data-ref-video]'); });
}

async function changingConnection(context, base) {
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('.mp4')) requests.push(request.url());
  });
  try {
    await page.addInitScript(() => {
      const link = Object.assign(new EventTarget(), {effectiveType:'4g', saveData:false});
      Object.defineProperty(navigator, 'connection', {configurable:true, value:link});
      const preference = Object.assign(new EventTarget(), {matches:true});
      const media = window.matchMedia.bind(window);
      window.matchMedia = query => query.includes('prefers-reduced-data') ? preference : media(query);
      window.updateLink = change => {
        const target = 'matches' in change ? preference : link;
        Object.assign(target, change);
        target.dispatchEvent(new Event('change'));
      };
    });
    await page.goto(base + 'photography.html');
    await mount(page, 'photography');
    const video = page.locator('[data-ref-video]');
    await video.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-ref-video]').poster);
    await frame(page);
    assert.equal(requests.length, 0, 'reduced data prevents speculative film requests');
    const signal = async change => {
      await page.evaluate(value => window.updateLink(value), change);
      await frame(page);
    };
    await video.evaluate(node => node.play());
    await signal({effectiveType:'3g'});
    await signal({matches:false});
    await signal({downlink:.73, rtt:344});
    assert(await video.evaluate(node => !node.paused && node.muted),
      'speed updates on a slow connection respect manual playback');
    await signal({matches:true});
    assert(await video.evaluate(node => node.paused), 'a new data preference takes effect even on 3G');
    await video.evaluate(node => node.play());
    await signal({matches:false});
    assert(await video.evaluate(node => !node.paused), 'disabling the preference on 3G respects Play');
    await video.evaluate(node => node.pause());
    await frame(page);
    await signal({effectiveType:'4g'});
    assert(await video.evaluate(node => node.paused), 'a faster connection respects a manual pause');
    await video.evaluate(node => node.play());
    await signal({saveData:true});
    assert(await video.evaluate(node => node.paused), 'entering data saving stops a running film');
    await video.evaluate(node => node.play());
    await signal({downlink:1.6});
    assert(await video.evaluate(node => !node.paused && node.muted), 'manual Play remains available');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function filmBehindSearch(page, base) {
  await page.emulateMedia({ reducedMotion:'reduce' });
  const movie = /\/assets\/references\/studio-lighting-demo\.mp4(?:\?|$)/;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const delay = async route => { await pending; await route.continue(); };
  await page.route(movie, delay);
  const video = page.locator('[data-ref-video]');
  const next = page.locator('[data-film="next"]');
  const frameNumber = () => page.locator('.ref-film-counter span').first().textContent();
  try {
    await page.goto(base + 'photography.html');
    await mount(page, 'photography');
    await video.scrollIntoViewIfNeeded();
    await next.click();
    await next.press('Shift+ArrowRight');
    await next.press('Shift+ArrowRight');
    assert.equal(await frameNumber(), '12 / 204');
    assert.equal(await video.evaluate(v => v.readyState), 0);
    await page.evaluate(() => document.documentElement.classList.add('portfolio-finder-open'));
    release();
    await page.waitForFunction(() => document.querySelector('[data-ref-video]').readyState >= 2);
    assert(await video.evaluate(v => v.paused && v.currentTime === 0), 'no seeking behind search');
    await page.evaluate(() => document.documentElement.classList.remove('portfolio-finder-open'));
    await page.waitForFunction(() => {
      const v = document.querySelector('[data-ref-video]');
      return v.paused && !v.seeking && v.readyState >= 2 &&
        Math.floor(v.currentTime / v.duration * Number(v.dataset.refFrames)) === 11;
    });
    assert.equal(await frameNumber(), '12 / 204', 'pending step finishes even in reduced motion');
  } finally {
    release();
    await page.unroute(movie, delay);
    await page.emulateMedia({ reducedMotion:'no-preference' });
  }
}

async function interruptedFilm(page, base) {
  await page.emulateMedia({ reducedMotion:'reduce' });
  const route = /\/assets\/references\/studio-lighting-demo\.mp4(?:\?|$)/;
  const video = page.locator('[data-ref-video]'), next = page.locator('[data-film="next"]');
  const retry = page.locator('[data-film="retry"]');
  const notice = page.locator('[data-ref-media-error]:visible');
  for (const action of ['step','play']) {
    let attempts = 0;
    const unavailable = request => {
      attempts++;
      return request.fulfill({ status:503, contentType:'text/plain', body:'Offline fixture' });
    };
    await page.route(route,unavailable);
    try {
      await page.goto(base+'photography.html');
      await mount(page,'photography');
      await video.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('[data-ref-video]').poster);
      assert.equal(attempts,0,'no movie bytes before the first interaction in reduced motion');
      await page.locator('[data-film="speed"]').selectOption('0.5');
      await video.evaluate(v => {
        window.playCount = 0;
        v.addEventListener('play', () => window.playCount++);
      });
      if (action === 'step') {
        await next.press('Shift+ArrowRight');
      } else {
        await video.evaluate(v => { v.play().catch(() => {}); });
      }
      await retry.waitFor();
      assert(attempts > 0);
      assert.equal(await notice.count(),1);
      if (action === 'step') {
        assert(await retry.evaluate(node => node === document.activeElement),
          'move keyboard focus from the hidden frame controls to Retry');
      }
      await page.evaluate(()=>window.__fixtureLanguage('en'));
      await frame(page);
      assert.equal(await retry.textContent(),'Try again');
    } finally {
      await page.unroute(route,unavailable);
    }
    await retry.press('Enter');
    await page.waitForFunction(action => {
      const v = document.querySelector('[data-ref-video]');
      if (v.error || v.readyState < 2) return false;
      return action === 'play' ? !v.paused && v.currentTime > 0 :
        v.paused && !v.seeking && Math.floor(v.currentTime / v.duration * Number(v.dataset.refFrames)) === 5;
    }, action);
    if (action === 'step') {
      assert.equal(await page.evaluate(() => window.playCount),0,'a retried step never starts playback');
      assert.equal(await page.locator('.ref-film-counter span').first().textContent(),'6 / 204');
    }
    assert(await next.isVisible());
    assert(!await retry.isVisible());
    assert.equal(await notice.count(),0);
    assert(await video.evaluate(v => document.activeElement === v));
    assert.deepEqual(await video.evaluate(v => [v.muted, v.playbackRate]), [true,.5]);
    await video.evaluate(v=>v.pause());
  }
  await page.emulateMedia({ reducedMotion:'no-preference' });
}

async function cleanupAndNavigate(page, next) {
  // As in the portfolio router, sheets not in the next HTML head are inactive.
  await page.locator('link[data-reference-styles]').evaluateAll((links, legacy) => {
    for (const link of links) {
      if (!legacy && link.sheet) link.sheet.disabled = true;
      else link.media = 'not all';
    }
  }, next === 'about' || next === 'photography');
  await page.evaluate(next => { window.__fixtureNavigate(next); }, next);
  if (next === 'about') {
    await frame(page);
    assert.equal(await page.locator('[data-reference-media]').count(), 0, 'unrelated page is unchanged');
    assert.equal(await page.locator('main').innerHTML(), oldMain('about'));
    const stopped = await page.evaluate(() => !window.__fixtureDetachedVideo || (window.__fixtureDetachedVideo.paused && window.__fixtureDetachedVideo.muted));
    assert(stopped, 'disposed video cannot keep audio or playback running');
  } else {
    await mount(page, next);
    assert.equal(await page.locator('[data-reference-media]').count(), 1, 'one helper mounts after soft navigation');
    assert.equal(await page.locator('link[data-reference-styles]').evaluate(link =>
      (!link.media || matchMedia(link.media).matches) && link.sheet?.disabled === false &&
      Array.from(document.styleSheets).includes(link.sheet)),
      true, 'the shared reference styles are active on the new page');
  }
}

async function restoreOriginals(page) {
  const result = await page.evaluate(() => {
    for (const clean of window.__fixtureScopeCleanups.splice(0)) clean();
    return { count: document.querySelectorAll('[data-reference-media]').length, originals: window.__fixtureOldReferences.map(node => ({ connected: node.isConnected, hidden: node.hasAttribute('hidden'), marked: node.hasAttribute('data-reference-original') })), active: document.querySelector('main').hasAttribute('data-reference-active'), body: document.body.hasAttribute('data-portfolio-media'), videoPaused: !window.__fixtureDetachedVideo || (window.__fixtureDetachedVideo.paused && window.__fixtureDetachedVideo.muted) };
  });
  assert.equal(result.count, 0); assert.equal(result.active, false); assert.equal(result.body, false);
  assert(result.originals.every(node => node.connected && !node.hidden && !node.marked), 'cleanup restores original nodes and attributes');
  assert(result.videoPaused, 'cleanup pauses and mutes detached media');
}

async function screenshot(page, name, mobile) {
  const directory = process.env.REFERENCE_MEDIA_SCREENSHOTS;
  if (!directory) return;
  fs.mkdirSync(directory, { recursive: true });
  await page.setViewportSize({ width: mobile ? 390 : 1440, height: mobile ? 844 : 1000 });
  await page.evaluate(() => { window.__fixtureLanguage('zh-HK'); document.body.dataset.theme = document.documentElement.dataset.theme = 'dark'; });
  const root = page.locator('[data-reference-media="' + name + '"]');
  await root.scrollIntoViewIfNeeded();
  await page.evaluate(() => { const root = document.querySelector('[data-reference-media]'); scrollTo({ top: root.getBoundingClientRect().top + scrollY, behavior: 'instant' }); });
  await decoded(page); await frame(page);
  const basename = name === 'equipment' ? 'lighting' : name;
  await page.screenshot({ path: path.join(directory, 'reference-' + basename + '-' + (mobile ? 'mobile' : 'desktop') + '.png'), fullPage: false });
  if (name === 'photography' && !mobile) {
    const workflow = root.locator('.ref-photo-workflow');
    await workflow.scrollIntoViewIfNeeded(); await frame(page);
    await workflow.screenshot({ path: path.join(directory, 'reference-photography-workflow.png') });
  }
}

async function sectionsAfterLoad(page, base) {
  await page.setViewportSize({width:390, height:844});
  for (const [name, id] of [['photography','ref-photo-compare-title'], ['equipment','lighting-notes'], ['stem','drone-reference']]) {
    await page.goto(base + name + '.html#' + id);
    await mount(page, name);
    const target = page.locator('#' + id);
    assert.equal(await target.count(), 1);
    assert(await target.isVisible(), id + ' is a visible destination');
    // A reload can restore the entrance's offset after chapter setup.
    await page.evaluate(() => scrollTo({top:0, behavior:'instant'}));
    await page.reload({waitUntil:'load'});
    await mount(page, name);
    await page.waitForFunction(id => {
      const bounds = document.getElementById(id)?.getBoundingClientRect();
      return bounds?.height && bounds.y >= -1 && bounds.y < innerHeight - 40;
    }, id);
    assert.equal(new URL(page.url()).hash, '#' + id);
    if (name === 'stem') {
      await restoreOriginals(page);
      assert.equal(await page.locator('[data-fixture-old="assembly"]#drone-reference').count(), 1);
    }
  }
  // A visitor scrolling before the images arrive takes precedence.
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  const pattern = '**/reference-photography.js*';
  const pause = async route => { await hold; await route.fallback(); };
  await page.route(pattern, pause);
  try {
    const url = base + 'photography.html#ref-photo-details-title';
    const requested = page.waitForRequest(pattern);
    await page.goto(url, {waitUntil:'domcontentloaded'});
    await requested;
    await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', {deltaY:3})));
    release();
    await mount(page, 'photography'); await page.waitForLoadState('load'); await frame(page);
    assert(await page.evaluate(() => scrollY < 2), 'delayed media respects the new scroll position');
  } finally {
    release();
    await page.unroute(pattern, pause);
  }
  // A browser can preserve just the first line of a linked section after
  // verification. Reproduce that late offset on a short, wide phone.
  await page.setViewportSize({ width:667, height:375 });
  await page.addInitScript(() => {
    if (location.hash !== '#reading-start') return;
    window.addEventListener('load', () => {
      const main = document.querySelector('main');
      const target = document.createElement('section');
      target.id = 'reading-start';
      target.textContent = 'Linked section';
      target.style.cssText = 'margin-top:130vh; min-height:150vh';
      main.append(target);
      requestAnimationFrame(() => {
        window.scrollBy({top:target.getBoundingClientRect().top - innerHeight + 55, behavior:'instant'});
        window.__initialSectionTop = target.getBoundingClientRect().top;
      });
    }, {once:true});
  });
  await page.goto(base + 'about.html#reading-start');
  await frame(page);
  await frame(page);
  const position = await page.evaluate(() => [window.__initialSectionTop, document.querySelector('#reading-start').getBoundingClientRect().top]);
  assert(Math.abs(position[0] - 320) <= 1, 'only the first line was visible');
  assert(position[1] >= -1 && position[1] < 180, 'a deep link exposes enough room to begin reading');
  await page.setViewportSize({width:1440, height:1000});
}

async function mediaVisits(page, base) {
  await page.goto(base + 'about.html');
  const visit = async (name, entry, replay = false) => {
    await page.evaluate(({ name, entry, replay }) => {
      if (replay) {
        // Older routers replay the last form values for the whole chapter.
        // The individual history entry should take precedence.
        document.addEventListener('portfolio:navigated', () => {
          const split = document.querySelector('#ref-photo-compare');
          if (split) { split.value = '61'; split.dispatchEvent(new Event('input')); }
          document.querySelector('[data-film="speed"]').value = '2';
          document.querySelector('.ref-credits').open = false;
        }, { capture: true, once: true });
      }
      window.__fixtureNavigate(name, entry);
    }, { name, entry, replay });
    await mount(page, name);
    await frame(page);
  };
  const read = () => page.evaluate(() => {
    const root = document.querySelector('[data-reference-media]');
    const video = root.querySelector('video');
    return {
      page: root.dataset.referenceMedia,
      heading: root.querySelector('.ref-photo-position')?.textContent,
      photo: root.querySelector('[data-ref-photo-select][aria-pressed="true"]')?.dataset.refPhotoSelect,
      split: root.querySelector('#ref-photo-compare')?.value,
      part: root.querySelector('[data-stem-part][aria-pressed="true"]')?.dataset.stemPart,
      rate: video.playbackRate,
      shown: root.querySelector('[data-film="speed"]').value,
      loop: video.loop,
      pressed: root.querySelector('[data-film="repeat"]').getAttribute('aria-pressed'),
      credits: root.querySelector('.ref-credits').open,
    };
  });
  const expected = [];
  for (const [index, name] of ['photography', 'stem', 'photography', 'stem'].entries()) {
    await visit(name, 'entry-' + index);
    await page.evaluate(i => {
      const root = document.querySelector('[data-reference-media]');
      const buttons = root.querySelectorAll('[data-ref-photo-select], [data-stem-part]');
      buttons[i < 2 ? 2 : 1].click();
      const split = root.querySelector('#ref-photo-compare');
      if (split) { split.value = i < 2 ? '22' : '86'; split.dispatchEvent(new Event('input')); }
      const rate = root.querySelector('[data-film="speed"]');
      rate.value = i < 2 ? '0.5' : '0.25';
      rate.dispatchEvent(new Event('change'));
      if (i < 2) root.querySelector('[data-film="repeat"]').click();
      root.querySelector('.ref-credits').open = i < 2;
    }, index);
    await frame(page);
    const state = await read();
    assert.equal(state.rate, index < 2 ? 0.5 : 0.25);
    assert.equal(state.shown, String(state.rate));
    expected.push(state);
  }
  for (const i of [2, 1, 0, 1, 2, 3]) {
    await visit(expected[i].page, 'entry-' + i, true);
    assert.deepEqual(await read(), expected[i]);
  }
  // Model a browser anchoring to the outgoing slide between the router's
  // scene selection and disposal, then returning to the same visit.
  await page.evaluate(() => {
    document.body.dataset.navigation = 'soft';
    scrollTo({top:280, behavior:'instant'});
    document.documentElement.dataset.navigationState = 'loading';
    document.documentElement.dataset.routeScene = 'slide';
  });
  await frame(page);
  assert.equal(await page.evaluate(() => scrollY), 280);
  await page.evaluate(() => {
    scrollBy({top:-12, behavior:'instant'});
    window.__fixtureNavigate('about', 'elsewhere');
    document.documentElement.dataset.navigationState = 'idle';
    scrollTo({top:0, behavior:'instant'});
  });
  await visit('stem', 'entry-3', true);
  assert.equal(await page.evaluate(() => scrollY), 280, 'the slide cannot change the saved reading position');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit('photography', 'paused');
  const film = page.locator('video[data-ref-video]');
  const next = page.locator('[data-film="next"]');
  const atFrame = index => page.waitForFunction(index => {
    const v = document.querySelector('video[data-ref-video]');
    return v.muted && v.paused && !v.seeking && v.readyState >= 2 &&
      Math.floor(v.currentTime / v.duration * Number(v.dataset.refFrames)) === index;
  }, index);
  await next.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await atFrame(5);
  await visit('stem', 'different');
  await visit('photography', 'paused', true);
  await film.scrollIntoViewIfNeeded();
  await frame(page);
  assert.equal(await page.locator('.ref-film-counter span').first().textContent(), '6 / 204');
  assert.deepEqual(await film.evaluate(v => [v.preload, v.paused, v.readyState]), ['none', true, 0]);
  await next.click();
  await atFrame(6);
  await visit('stem', 'different');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit('photography', 'paused', true);
  await film.scrollIntoViewIfNeeded();
  await atFrame(6);
  assert.equal(await page.locator('.ref-film-counter span').first().textContent(), '7 / 204');
  assert.deepEqual(await page.evaluate(() => Object.keys(history.state)), ['portfolioRoute']);
  assert.deepEqual(await page.evaluate(() => window.__sensitiveReads), []);
}

async function findInChapter(page, base) {
  await page.goto(base + 'photography.html');
  await mount(page, 'photography');
  await page.addStyleTag({url:base+'assets/portfolio-tools.css'});
  await page.addScriptTag({url:base+'assets/portfolio-finder.js'});
  const find = async term => {
    await page.keyboard.press('Control+k');
    await page.locator('.pf-input').fill(term);
    return page.locator('.pf-option[aria-selected=true] .pf-label').textContent();
  };
  const initial = page.url();
  assert.equal(await find('服裝'), '02 / 全身與服裝');
  await page.keyboard.press('Enter');
  assert.equal(page.url(), initial);
  assert(await page.locator('[data-ref-photo-slide="1"]').isVisible());
  assert(await page.evaluate(() => document.activeElement.matches('.ref-photo-gallery')));
  await page.evaluate(() => window.__fixtureNavigate('stem', 'stem-finder'));
  await mount(page, 'stem');
  const part = page.locator('[data-stem-part="3"]');
  const label = await part.locator('.ref-stem-part-heading [data-ref-copy]').textContent();
  assert.equal(await find(label), label);
  await page.keyboard.press('Enter');
  assert.equal(await part.getAttribute('aria-pressed'), 'true');
  assert(await part.evaluate(node => document.activeElement === node));
  const unavailable = page.locator('[data-stem-part="1"]');
  await find(await unavailable.locator('.ref-stem-part-heading [data-ref-copy]').textContent());
  await unavailable.evaluate(node => { node.disabled = true; });
  await page.keyboard.press('Enter');
  assert.equal(await part.getAttribute('aria-pressed'), 'true', 'ignore a disabled result');
  assert.equal(await page.locator('.pf-input').inputValue(), '');
  assert.deepEqual(await page.evaluate(() => window.__sensitiveReads), []);
}

async function dataSavingImages(browser, base) {
  const page = await browser.newPage({viewport:{width:390, height:844}, deviceScaleFactor:3, reducedMotion:'reduce'});
  page.setDefaultTimeout(7000);
  const errors = [], requested = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => {
    if (req.resourceType() === 'image') requested.add(req.url());
  });
  try {
    await page.addInitScript(() => {
      const link = Object.assign(new EventTarget(), {saveData:true, effectiveType:'4g'});
      Object.defineProperty(navigator, 'connection', {configurable:true, value:link});
    });
    for (const chapter of ['stem', 'photography']) {
      requested.clear();
      await page.goto(base + chapter + '.html');
      await mount(page, chapter);
      const selector = chapter === 'stem' ? 'img[data-stem-preview]' : '.ref-card img[data-ref-small]';
      const photos = page.locator(selector);
      assert.equal(await photos.count(), 2);
      for (const image of await photos.all()) {
        await image.scrollIntoViewIfNeeded();
        await image.and(page.locator('[src]')).evaluate(img => img.decode());
        assert(await image.evaluate(img => img.currentSrc === img.dataset.refSmall && img.naturalWidth > 0));
        assert(!requested.has(await image.evaluate(img => img.src)), 'the inline preview should avoid an original transfer');
      }
      if (chapter === 'stem') {
        await page.evaluate(() => {
          navigator.connection.saveData = false;
          navigator.connection.dispatchEvent(new Event('change'));
        });
      } else {
        await page.setViewportSize({width:844, height:390});
      }
      for (const image of await photos.all()) {
        await image.scrollIntoViewIfNeeded();
        await page.waitForFunction(img => img.currentSrc === img.src && img.complete && img.naturalWidth > 0,
          await image.elementHandle());
        assert(requested.has(await image.evaluate(img => img.src)), 'restore the original after the preference or viewport changes');
      }
    }
    await page.setViewportSize({width:390, height:844});
    let failures = 0;
    await page.route(base + 'assets/references/preview-cosplay-keqing-prop.webp', route => {
      failures++;
      return route.fulfill({status:503, body:'Unavailable'});
    });
    await page.goto(base + 'photography.html');
    await mount(page, 'photography');
    await page.locator('[data-ref-photo-select="2"] img').scrollIntoViewIfNeeded();
    await page.locator('[data-ref-photo-select="2"] img[src$="/cosplay-keqing-prop.webp"]').evaluate(img => img.decode());
    const card = page.locator('.ref-photo-observations .ref-card > img').last();
    await card.scrollIntoViewIfNeeded();
    await card.and(page.locator('[src]')).evaluate(img => img.decode());
    assert(await card.evaluate(img => img.currentSrc === img.src && img.naturalWidth > 0));
    assert.equal(failures, 1, 'a deferred card skips the preview that failed in the gallery');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}


async function missingOriginals(browser, base) {
  const page = await browser.newPage({viewport:{width:390, height:844}, deviceScaleFactor:3, reducedMotion:'reduce'});
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const source = base + 'assets/references/';
  const print = name => page.evaluate(name => window.dispatchEvent(new Event(name)), name);
  try {
    for (const [chapter, selector, file] of [
      ['stem', '[data-stem-image="drone-components.jpg"]', 'drone-components.jpg'],
      ['photography', '.ref-photo-observations .ref-card:last-child > img', 'cosplay-keqing-prop.webp'],
    ]) {
      const full = source + file;
      let requests = 0;
      await page.route(full, route => {
        requests++;
        return route.fulfill({status:503, body:'Unavailable'});
      });
      await page.goto(base + chapter + '.html');
      await mount(page, chapter);
      const card = page.locator(selector);
      await card.scrollIntoViewIfNeeded();
      const handle = await card.elementHandle();
      const visiblePreview = () => page.waitForFunction(img =>
        img.complete && img.naturalWidth > 0 && img.currentSrc === img.dataset.refSmall, handle);
      await visiblePreview();
      assert.equal(requests, 1, 'an unavailable original should fall back to the existing preview');
      assert.equal(await card.evaluate(img => img.src), full);
      await print('beforeprint');
      await visiblePreview();
      await print('afterprint');
      await page.unroute(full);
      await print('beforeprint');
      await page.waitForFunction(img => img.complete && img.naturalWidth > 352 && img.currentSrc === img.src, handle);
      await print('afterprint');
    }

    // Either file can fail first. Never cycle between two broken sources.
    const files = [source + 'drone-components.jpg', source + 'preview-drone-components.webp'];
    const attempts = [];
    for (const url of files) await page.route(url, route => {
      attempts.push(url);
      return route.fulfill({status:503, body:'Unavailable'});
    });
    for (const smallFirst of [false, true]) {
      if (smallFirst) await page.addInitScript(() => {
        const connection = Object.assign(new EventTarget(), {saveData:true, effectiveType:'4g'});
        Object.defineProperty(navigator, 'connection', {configurable:true, value:connection});
      });
      attempts.length = 0;
      await page.goto(base + 'stem.html');
      await mount(page, 'stem');
      const image = page.locator('[data-stem-image="drone-components.jpg"]');
      await image.scrollIntoViewIfNeeded();
      await page.waitForFunction(({img, expected}) =>
        img.complete && !img.naturalWidth && img.alt && img.currentSrc === expected,
        {img:await image.elementHandle(), expected:files[smallFirst ? 0 : 1]});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(attempts, smallFirst ? [...files].reverse() : files);
      assert(await image.evaluate(img => {
        const diagram = img.parentElement, note = diagram.nextElementSibling;
        return note.matches('.ref-image-note') && note.getAttribute('aria-hidden') === 'true' &&
          note.textContent === img.alt && note.getBoundingClientRect().top >= diagram.getBoundingClientRect().bottom;
      }), 'when both sources fail the translated description should clear the markers');
    }
    for (const url of files) await page.unroute(url);
    await print('beforeprint');
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-stem-image="drone-components.jpg"]');
      return img.complete && img.naturalWidth > 352 && img.currentSrc === img.src &&
        !img.hasAttribute('data-ref-unavailable') && !document.querySelector('.ref-image-note');
    });
    await print('afterprint');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}



async function stemResolution(page, base) {
  await page.setViewportSize({width:390, height:700});
  const preview = base + 'assets/references/preview-drone-components.webp';
  const classroom = base + 'assets/references/preview-tello-classroom.webp';
  let failures = 0;
  const offline = route => {
    failures++;
    return route.fulfill({status:503, contentType:'text/plain', body:'Unavailable preview'});
  };
  const inline = file => page.locator('[data-stem-image="' + file + '"]');
  const parts = inline('drone-components.jpg'), lab = inline('tello-classroom.jpg');
  const open = async () => {
    await page.goto(base + 'stem.html');
    await mount(page, 'stem');
    await parts.scrollIntoViewIfNeeded();
  };
  await open();
  await parts.and(page.locator('[src]')).evaluate(img => img.decode());
  assert.equal(await parts.evaluate(img => img.currentSrc), preview);
  await lab.scrollIntoViewIfNeeded();
  await lab.and(page.locator('[src]')).evaluate(img => img.decode());
  assert.equal(await lab.evaluate(img => img.currentSrc), classroom);
  const full = /\/(drone-components|tello-classroom)\.jpg$/;
  const originalRequests = await page.evaluate(() => performance.getEntriesByType('resource').map(t => t.name));
  assert(!originalRequests.some(url => full.test(url)), 'inline plates fit the small sources');
  await page.setViewportSize({width:844, height:390});
  await parts.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const img = document.querySelector('[data-stem-image="drone-components.jpg"]');
    return img.complete && img.currentSrc === img.src && img.naturalWidth > 0;
  });
  await page.setViewportSize({width:390, height:700});
  await page.route(preview, offline);
  try {
    await open();
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-stem-image="drone-components.jpg"]');
      return img.complete && img.naturalWidth > 0 && img.currentSrc === img.src && !img.hasAttribute('srcset');
    });
    assert.equal(failures, 1, 'an unavailable preview falls back to its original once');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await lab.evaluate(img => img.decode());
    assert(await lab.evaluate(img => img.currentSrc === img.src && img.naturalWidth === 1280));
  } finally {
    await page.unroute(preview, offline);
    await page.setViewportSize({width:1440, height:1000});
  }
}

async function printReferences(page, base) {
  await page.setViewportSize({width:390, height:700});
  try {
    for (const name of pages) {
      await page.goto(base + name + '.html');
      await mount(page, name);
      const chapter = page.locator('[data-reference-media]');
      if (name === 'photography') {
        await chapter.locator('.ref-photo-thumb img').last().evaluate(img => img.decode());
      }
      // Capture the very first instant of printing, before deferred originals can load.
      const first = await chapter.evaluate(root => {
        const image = root.querySelectorAll('img[data-ref-small]').item(1);
        window.dispatchEvent(new Event('beforeprint'));
        if (!image) return null;
        return {
          preview:image.style.getPropertyValue('--ref-print-preview').includes(image.dataset.refSmall),
          alt:image.parentElement.dataset.refPrintAlt === image.alt
        };
      });
      if (name === 'photography') assert(first.preview, 'print can reuse an already loaded thumbnail');
      if (name === 'stem') assert(first.alt, 'print can describe an unloaded photo without prefetching it');
      await chapter.locator('img[data-ref-small]').evaluateAll(images => Promise.all(images.map(img => img.decode())));
      await page.emulateMedia({media:'print'});
      const paper = await chapter.evaluate(root => {
        const panel = root.querySelector('details.ref-credits');
        const bounds = panel.getBoundingClientRect();
        const visible = sel => [...root.querySelectorAll(sel)].filter(n => n.getBoundingClientRect().height);
        return {
          open:panel.open,
          urls:visible('.ref-credits a').every(a => getComputedStyle(a, '::after').content.includes(a.href)),
          links:visible('.ref-credits a').filter(a => a.getBoundingClientRect().bottom <= bounds.bottom + 1).length,
          copies:visible('.ref-stem-part-copy').length,
          tools:visible('video,.ref-film-tools,.ref-photo-controls,.ref-photo-thumbs,.flight-lab-transport').length,
          originals:[...root.querySelectorAll('img[data-ref-small]')].every(img =>
            img.currentSrc === img.src && !img.style.getPropertyValue('--ref-print-preview') && !img.parentElement.hasAttribute('data-ref-print-alt'))
        };
      });
      assert.deepEqual(paper, {
        open:false, urls:true, links:{photography:10, equipment:4, stem:8}[name],
        copies:name === 'stem' ? 4 : 0, tools:0, originals:true
      }, name + ' prints references, credits and descriptions without controls');
      await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
      await page.emulateMedia({media:'screen'});
      assert(await chapter.locator('.ref-credits').evaluate(panel => !panel.open));
      // Firefox can clamp a deep reading position to the shorter print layout.
      await frame(page);
      const y = await page.evaluate(() => {
        scrollTo({top:document.documentElement.scrollHeight, behavior:'instant'});
        const position = scrollY;
        window.dispatchEvent(new Event('beforeprint'));
        scrollTo({top:0, behavior:'instant'});
        window.dispatchEvent(new Event('afterprint'));
        return position;
      });
      await frame(page);
      assert(y > 0 && Math.abs(await page.evaluate(() => scrollY) - y) < 2,
        name + ' restores the reading position after print');
    }
  } finally {
    await page.emulateMedia({media:'screen'});
    await page.setViewportSize({width:1440, height:1000});
  }
}

async function deferredPlates(page, base) {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(base + 'stem.html', { waitUntil: 'load' });
  await mount(page, 'stem');
  const pictures = page.locator('[data-reference-media] img[data-stem-image]');
  await pictures.first().evaluate(image => image.decode());
  await frame(page);
  const classroom = pictures.last();
  const before = await classroom.boundingBox();
  assert(before.y > 1160 && before.height > 0);
  assert.equal(await classroom.getAttribute('src'), null, 'reserve space without starting an offscreen request');
  await page.locator('[data-reference-media] .pv-launch').first().click();
  const viewer = page.locator('dialog.pv-viewer[open]');
  await viewer.locator('[data-pv="overview"]').click();
  const tiles = viewer.locator('.pv-tile');
  assert.equal(await tiles.count(), 3);
  const miniature = tiles.last().locator('img');
  await miniature.evaluate(img => img.decode());
  assert.equal(await miniature.evaluate(img => img.naturalWidth), 352);
  assert.match(await miniature.getAttribute('src'), /\/preview-tello-classroom\.webp$/);
  assert((await tiles.last().innerText()).includes('ZLEA'));
  assert.equal(await classroom.getAttribute('src'), null, 'the index leaves deferred images alone');
  await viewer.locator('[data-pv="back"]').click();
  await viewer.locator('[data-pv="prev"]').click();
  await viewer.locator('.pv-image[src$="tello-classroom.jpg"]').evaluate(node => node.decode());
  assert((await viewer.locator('.pv-attribution').textContent()).includes('ZLEA'));
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'detached' });
  await classroom.scrollIntoViewIfNeeded();
  await page.locator('[data-stem-image="tello-classroom.jpg"][src]').evaluate(node => node.decode());
  assert(Math.abs((await classroom.boundingBox()).height - before.height) < 2);
  await page.setViewportSize({ width: 1440, height: 1000 });
}

async function releasePhotoCards(page, base) {
  await page.setViewportSize({width:390, height:760});
  const large = base + 'assets/references/cosplay-keqing-prop.webp';
  const landscape = page.locator('.ref-photo-observations .ref-card > img').last();
  const requests = [];
  const watch = request => {
    if (request.url() === large) requests.push(request.url());
  };
  page.on('request', watch);
  try {
    await page.goto(base + 'photography.html');
    await mount(page, 'photography');
    for (const inView of [false, true]) {
      if (inView) {
        await cleanupAndNavigate(page, 'photography');
        await landscape.scrollIntoViewIfNeeded();
        await landscape.and(page.locator('[src]')).evaluate(img => img.decode());
        assert.match(await landscape.evaluate(img => img.currentSrc), /preview-cosplay-keqing-prop\.webp$/);
      }
      const previous = await landscape.elementHandle();
      try {
        await cleanupAndNavigate(page, 'about');
        const gone = await previous.evaluate(img => !img.isConnected &&
          !img.sizes.startsWith('auto') && !img.hasAttribute('srcset') && !img.hasAttribute('src'));
        assert(gone, 'release automatic sizing for both deferred and visible cards');
        assert.deepEqual(requests, [], 'leaving the card never downloads the full photo');
      } finally {
        await previous.dispose();
      }
    }
  } finally {
    page.off('request', watch);
    await page.setViewportSize({width:1440, height:1000});
  }
}

async function progressivePhotos(page, base) {
  await page.setViewportSize({ width:390, height:740 });
  const target = base + 'assets/references/cosplay-keqing-prop.webp';
  const preview = base + 'assets/references/preview-cosplay-keqing-prop.webp';
  const select = page.locator('[data-ref-photo-select="2"]');
  const inline = page.locator('[data-ref-photo-slide="2"] > img');
  const viewer = page.locator('dialog.pv-viewer[open]');
  const plane = viewer.locator('.pv-plane');
  let release, showThumbnail;
  const pending = new Promise(resolve => { release = resolve; });
  const pendingThumbnail = new Promise(resolve => { showThumbnail = resolve; });
  const delayed = async route => {
    await pendingThumbnail;
    await route.continue();
  };
  const fail = async route => {
    await pending;
    await route.fulfill({status:503, body:'Unavailable'});
  };
  await page.route(target, fail);
  await page.route(preview, delayed);
  try {
    await page.goto(base + 'photography.html', {waitUntil:'domcontentloaded'});
    await mount(page, 'photography');
    await select.scrollIntoViewIfNeeded();
    assert(await select.locator('img').evaluate(img => !img.complete));
    const request = page.waitForRequest(target);
    await select.click();
    await request;
    showThumbnail();
    await select.locator('img').evaluate(img => img.decode());
    await frame(page);
    assert((await inline.evaluate(img => getComputedStyle(img).backgroundImage)).includes(preview));
    release();
    await page.waitForFunction(url => {
      const img = document.querySelector('[data-ref-photo-slide="2"] > img');
      return img.currentSrc === url && img.complete && img.naturalWidth;
    }, preview);
    await page.locator('[data-ref-photo-slide="2"] .pv-launch').click();
    await viewer.locator('[data-pv="retry"]').waitFor();
    assert.equal(await plane.locator('.pv-preview').getAttribute('src'), preview);
    await plane.locator('.pv-preview').evaluate(img => img.decode());
    await frame(page);
    assert.match(await viewer.locator('.pv-message').textContent(), /預覽/);
    await page.setViewportSize({width:480, height:300});
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
      window.__fixtureLanguage('ru');
    });
    await frame(page);
    assert(await viewer.locator('[data-pv="retry"]').evaluate(button => {
      const r = button.getBoundingClientRect();
      return button.textContent === 'Повторить' && r.height >= 44 && r.width >= 44 &&
        r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 &&
        button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }), 'retry stays reachable with large text in landscape');
    assert(await plane.evaluate(node => {
      const photo = node.querySelector('.pv-preview').getBoundingClientRect();
      return photo.height > 50 && photo.bottom <= node.querySelector('.pv-message').getBoundingClientRect().top + 1;
    }), 'the message has its own space below the preview');
    await page.evaluate(() => {
      document.documentElement.style.removeProperty('font-size');
      window.__fixtureLanguage('zh-HK');
    });
    await page.setViewportSize({width:390, height:740});
  } finally {
    release();
    showThumbnail();
    await page.unroute(target, fail);
    await page.unroute(preview, delayed);
  }
  await plane.evaluate(node => {
    const sample = node.querySelector('.pv-preview');
    const observer = new MutationObserver(records => {
      for (const change of records) {
        if (change.target === sample && change.attributeName === 'src' && !sample.hasAttribute('src')) {
          node.dataset.previewCleared = 'yes';
        }
        if ([...change.removedNodes].includes(sample)) {
          node.dataset.previewReleased = node.dataset.previewCleared || 'no';
          observer.disconnect();
          break;
        }
      }
    });
    observer.observe(node, {childList:true, subtree:true, attributeFilter:['src']});
  });
  await viewer.locator('[data-pv="retry"]').click();
  const picture = viewer.locator('.pv-image');
  await picture.evaluate(img => img.decode());
  assert.equal(await picture.evaluate(img => img.currentSrc), target);
  assert.equal(await plane.locator('.pv-preview').count(), 0);
  assert.equal(await plane.getAttribute('data-preview-released'), 'yes', 'clear the preview source before detaching it');
  assert.equal(await viewer.locator('.pv-message').textContent(), '');
  assert(await viewer.locator('[data-pv="plus"]').isVisible());
  await page.keyboard.press('Escape');
  await viewer.waitFor({state:'detached'});
  const detail = page.locator('.ref-photo-observations .ref-card').nth(1);
  await detail.scrollIntoViewIfNeeded();
  const portrait = detail.locator('img[srcset]');
  await portrait.evaluate(img => img.decode());
  assert.match(await portrait.evaluate(img => img.currentSrc), /preview-cosplay-raiden-costume\.webp$/);
  await detail.locator('.pv-launch').click();
  await picture.evaluate(img => img.decode());
  assert.equal(await picture.evaluate(img => img.naturalWidth), 858);
  await page.keyboard.press('Escape');
  await viewer.waitFor({state:'detached'});
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await detail.locator('img').evaluate(img => img.decode());
  assert.equal(await detail.locator('img').evaluate(img => img.currentSrc === img.src), true);
  await page.setViewportSize({width:1440, height:1000});
}

async function stalledResources(browser, base) {
  for (const name of ['reference-media.css', 'reference-photography.js']) {
    const page = await browser.newPage({ reducedMotion:'reduce' });
    const errors = [], attempts = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6500);
    let resume;
    const delayed = new Promise(resolve => { resume = resolve; });
    try {
      await page.clock.install();
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== new URL(base).origin) return route.abort('blockedbyclient');
        if (url.pathname.endsWith('/' + name)) {
          attempts.push(url.searchParams.get('retry'));
          if (attempts.length === 1) await delayed;
        }
        await route.continue();
      });
      const first = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/' + name));
      await page.goto(base + 'photography.html', { waitUntil:'commit' });
      await first;
      await page.clock.fastForward(12500);
      const recovery = page.locator('[data-portfolio-recovery="media"]');
      await recovery.waitFor();
      assert(await page.locator('[data-fixture-old="photo"]').isVisible());
      assert.equal(await page.locator('[data-reference-media]').count(), 0);
      assert.deepEqual(attempts, [null], 'retry only on request');
      await recovery.locator('.pr-again').press('Enter');
      await mount(page, 'photography');
      assert.deepEqual(attempts, [null, '1']);
      resume();
      await page.waitForLoadState('load');
      await frame(page);
      assert.equal(await recovery.count(), 0);
      assert.equal(await page.locator('[data-reference-media="photography"]').count(), 1);
      assert.equal(await page.locator('link[data-reference-styles]').count(), 1);
      assert.deepEqual(errors, []);
    } finally {
      resume();
      await page.close();
    }
  }
}

async function recoveryNotices(page, base) {
  await page.setViewportSize({ width: 320, height: 480 });
  const attempts = [];
  const target = base + 'assets/reference-photography.js?*';
  const interrupted = async route => {
    const url = new URL(route.request().url());
    attempts.push(url.searchParams.get('retry'));
    if (attempts.length < 3) return route.fulfill({ status: 503, body: '' });
    return route.fallback();
  };
  await page.route(target, interrupted);
  try {
    await page.goto(base + 'photography.html', { waitUntil: 'load' });
    await page.addStyleTag({ url: base + 'assets/transition-loading.css' });
    const media = page.locator('[data-portfolio-recovery="media"]');
    await media.waitFor();
    assert(await page.locator('[data-fixture-old="photo"]').isVisible());
    const route = page.locator('[data-portfolio-recovery="route"]');
    await page.evaluate(() => {
      const panel = document.createElement('div');
      panel.className = 'route-notice';
      panel.setAttribute('role', 'status');
      panel.append(document.createElement('span'), document.createElement('button'));
      document.body.append(panel);
      // The original router supplies default text after the event.
      document.dispatchEvent(new CustomEvent('portfolio:navigation-error'));
      panel.firstChild.textContent = 'Router default';
    });
    await route.waitFor();
    assert(!await media.isVisible(), 'do not stack two notices');
    for (const notice of [route, media]) {
      const messages = new Set();
      for (const lang of locales) {
        await page.evaluate(lang => {
          document.documentElement.style.fontSize = '200%';
          window.__fixtureLanguage(lang);
        }, lang);
        await frame(page);
        const state = await notice.evaluate(node => ({
          text: node.querySelector('span').textContent,
          fits: node.scrollWidth <= node.clientWidth + 1 && node.getBoundingClientRect().right <= innerWidth,
          buttons: [...node.querySelectorAll('button')].map(button => {
            const box = button.getBoundingClientRect();
            return box.width >= 44 && box.height >= 44 && !!(button.textContent || button.getAttribute('aria-label'));
          }),
        }));
        assert(state.fits, lang + ' enlarged retry notice stays inside the viewport');
        assert.deepEqual(state.buttons, [true, true]);
        messages.add(state.text);
      }
      assert.equal(messages.size, locales.length);
      if (notice === route) {
        await notice.locator('.pr-close').press('Escape');
        assert(!await notice.isVisible());
        assert(await media.isVisible());
      }
    }
    const retry = media.locator('.pr-again');
    await retry.click();
    await media.locator('.pr-again:not([aria-disabled])').waitFor();
    assert(await page.locator('[data-fixture-old="photo"]').isVisible());
    await retry.focus();
    await page.keyboard.press('Enter');
    await mount(page, 'photography');
    assert.deepEqual(attempts, [null, '1', '2']);
    assert.equal(await media.count(), 0);
    assert(await page.locator('main#main:focus').count());
    assert.deepEqual(await page.evaluate(() => window.__sensitiveReads), []);
  } finally {
    await page.unroute(target, interrupted);
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
}

async function run() {
  let browser, server; const errors = [], blocked = [], missing = []; let cases = 0;
  server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://fixture.test');
    if (url.pathname === '/favicon.ico') { response.writeHead(204).end(); return; }
    if (!['GET', 'HEAD'].includes(request.method)) { blocked.push(request.method + ' ' + url.pathname); response.writeHead(405).end(); return; }
    const page = url.pathname.slice(prefix.length).replace(/\.html$/, '');
    if (url.pathname.startsWith(prefix) && [...pages, 'about'].includes(page)) { const body = Buffer.from(fixture(page, url.searchParams.has('svg-roots'))); response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' }); response.end(request.method === 'HEAD' ? undefined : body); return; }
    if (url.pathname === prefix + 'assets/equipment/nikon-d5300.jpg') { response.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': onePixel.length }); response.end(onePixel); return; }
    const assetRoot = path.join(root, 'protection/assets');
    const filename = path.resolve(assetRoot, url.pathname.slice((prefix + 'assets/').length));
    if (!url.pathname.startsWith(prefix + 'assets/') || !filename.startsWith(assetRoot + path.sep) || !fs.existsSync(filename) || !fs.statSync(filename).isFile()) { missing.push(url.pathname); response.writeHead(404).end('Unknown fixture resource'); return; }
    const size = fs.statSync(filename).size, type = mime[path.extname(filename)] || 'application/octet-stream';
    const range = request.method === 'GET' && /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '');
    let start = 0, end = size - 1, status = 200;
    if (range) { start = Number(range[1]); end = Math.min(range[2] ? Number(range[2]) : end, end); status = 206; }
    if (start > end || start >= size) { response.writeHead(416, { 'Content-Range': 'bytes */' + size }).end(); return; }
    response.writeHead(status, { 'Content-Type': type, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': /^(image|video)\//.test(type) ? 'max-age=3600' : 'no-store', ...(status === 206 ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}) });
    if (request.method === 'HEAD') response.end(); else fs.createReadStream(filename, { start, end }).pipe(response);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL } : {}) });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference' });
    await context.route('**/*', route => { const url = new URL(route.request().url()); if (url.origin === origin) return route.continue(); blocked.push(route.request().method() + ' ' + url.href); return route.abort('blockedbyclient'); });
    const page = await context.newPage(); page.setDefaultTimeout(12000); page.on('pageerror', error => errors.push(error.message));
    await stalledResources(browser, origin + prefix);
    await recoveryNotices(page, origin + prefix);
    await mediaVisits(page, origin + prefix);
    await interruptedStep(page);
    await findInChapter(page, origin + prefix);
    await printReferences(page, origin + prefix);
    await deferredPlates(page, origin + prefix);
    await stemResolution(page, origin + prefix);
    await dataSavingImages(browser, origin + prefix);
    await missingOriginals(browser, origin + prefix);
    await releasePhotoCards(page, origin + prefix);
    await progressivePhotos(page, origin + prefix);
    await zoomedPhotography(browser, origin + prefix);
    await sectionsAfterLoad(page, origin + prefix);
    await changingConnection(context, origin + prefix);
    await filmBehindSearch(page, origin + prefix);
    await interruptedFilm(page, origin + prefix);
    for (const name of pages) {
      await page.goto(origin + prefix + name + '.html', { waitUntil: 'load' });
      await mount(page, name); await decoded(page); await retained(page, name);
      const languageContent = new Set(), frameLabels = new Set();
      for (const lang of locales) {
        await page.evaluate(lang => window.__fixtureLanguage(lang), lang); await frame(page);
        const copy = await page.locator('[data-reference-media] [data-ref-copy]').evaluateAll(nodes => nodes.map(node => node.textContent.trim()));
        assert(copy.length > 0 && copy.every(Boolean), name + '/' + lang + ' translated copy is populated');
        languageContent.add(copy.join('|'));
        frameLabels.add(await page.locator('[data-film="next"]').getAttribute('aria-label'));
        if (lang === 'zh-HK') {
          // The real late-loaded chapter styles must not bring back a separate theme.
          for (const [theme, bodyColour] of [
            ['dark', 'rgb(0, 0, 0)'],
            ['light', 'rgb(255, 255, 255)'],
          ]) {
            await page.evaluate(theme => { document.body.dataset.theme = document.documentElement.dataset.theme = theme; }, theme);
            const styles = await page.locator('[data-reference-media]').evaluate(chapter => ({
              body: getComputedStyle(document.body).backgroundColor,
              chapter: getComputedStyle(chapter).backgroundColor,
              rail: getComputedStyle(document.querySelector('.masthead')).backgroundColor,
            }));
            assert.deepEqual(styles, {body: bodyColour, chapter: bodyColour, rail: bodyColour}, name + '/' + theme + ' matches the portfolio palette');
          }
        }
        for (const width of [320, 1440]) {
          await page.setViewportSize({ width, height: width === 320 ? 844 : 1000 });
          if (name === 'photography' && lang.startsWith('zh-')) await photoHeading(page, lang, width);
          for (const theme of ['dark', 'light']) { await page.evaluate(theme => { document.body.dataset.theme = theme; document.documentElement.dataset.theme = theme; }, theme); await frame(page); await layout(page, name + '/' + lang + '/' + width + '/' + theme); cases++; }
        }
      }
      assert.equal(languageContent.size, 7, name + ' has seven distinct translated versions');
      assert.equal(frameLabels.size, 7, name + ' translates the frame controls');
      await enlargedControls(page, name);
      await mediaCredits(page, name);
      await page.setViewportSize({ width: 1440, height: 1000 });
      if (name === 'equipment') await equipmentReadingSpace(page);
      if (name === 'photography') await photoInteractions(page);
      if (name === 'stem') await stemInteractions(page);
      await viewerInteractions(page, name);
      await videoBehavior(page, name);
      if (name !== 'equipment') await screenshot(page, name, false);
      await screenshot(page, name, true);
      await restoreOriginals(page);
      await cleanupAndNavigate(page, 'about');
      await cleanupAndNavigate(page, name); await retained(page, name);
      const prepared = await page.evaluate(name => {
        window.__fixtureNavigate(name);
        return document.querySelector('[data-reference-media]')?.dataset.referenceMedia;
      }, name);
      assert.equal(prepared, name, 'revisiting a chapter restores its height before the router scrolls');
      await retained(page, name);
    }
    // SVG-root and container-root fixtures both exercise complete replacement,
    // without relying on unknown encrypted wrapper class names.
    await page.goto(origin + prefix + 'stem.html?svg-roots', { waitUntil: 'load' }); await mount(page, 'stem'); await retained(page, 'stem');
    await cleanupAndNavigate(page, 'photography'); await photoInteractions(page);
    await cleanupAndNavigate(page, 'equipment'); await retained(page, 'equipment');
    await viewerNavigation(page);
    await cleanupAndNavigate(page, 'about');
    assert.deepEqual(errors, []); assert.deepEqual(blocked, []); assert.deepEqual(missing, []);
    console.log(JSON.stringify({ layoutCases: cases, languages: locales, pages, syntheticCurrentContracts: true, actualEncryptedMarkupTested: false, productionLogin: false }));
    await context.close();
  } finally { if (browser) await browser.close(); await new Promise(resolve => server.close(resolve)); }
}
// Run the late-loading theme and gate checks in the same CI browser job.
if (require.main === module) run().then(() => require('./verify-industrial.cjs').run()).then(() => require('./verify-flight-workshop.cjs').run()).catch(error => { console.error(error.stack); process.exitCode = 1; });
module.exports = { oldMain, fixture };
