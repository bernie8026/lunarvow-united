'use strict';
// Model controls in isolation with the same page lifetime as the router.
// Use the public binary models and test titles. No publication is unlocked.
const assert = require('node:assert/strict');
const path = require('node:path');
const assets = path.resolve(__dirname, '../protection/assets');
const styles = ['industrial.css', 'skill-view.css'];
const scripts = ['skill-particles.js', 'skill-view.js'];

function fixture() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    ${styles.map(file => '<link rel="stylesheet" href="assets/' + file + '">').join('')}
    <style>
      html,body { margin:0; font-family:system-ui }
      [hidden] { display:none!important }
      .skills-console {position:relative}
      .lore-reticle {aspect-ratio:1}
      .skill-roster {display:flex}
      .skill-roster button {border:none;background:none}
      .skill-item > a {display:flex;align-items:center}
    </style></head><body data-page="skills" data-theme="dark">
    <main id="main"><section class="skills-console skills-enhanced skills-fitted">
    <div class="page-heading"><h1>Skills</h1></div>
    <svg class="lore-reticle" aria-hidden="true" viewBox="0 0 100 100"></svg>
    <p class="lore-object-caption"><span data-skill-object>Test model</span></p>
    <details class="lore-directory"><summary><span data-skills-text="category"></span><span></span></summary>
      <div class="directory-controls"><div class="filters"><button>Test set</button></div></div>
    </details>
    <div class="skill-workspace"><div class="skill-stage">
      <div class="skill-visual" aria-hidden="true"><canvas data-lore-canvas></canvas></div>
      <div class="skill-grid"></div>
    </div></div>
    <div class="lore-navigation"><div class="skill-roster" role="tablist"></div><div class="skill-pager">
      <span class="lore-pagination"><strong data-skill-current>01</strong> / <span>08</span></span>
      <button data-skill-step="-1"></button><button data-skill-step="1"></button>
    </div></div><p class="lore-help"></p><p class="lore-credit">Test credit</p>
    </section></main></body></html>`;
}

function prepare(visit) {
  const cleanup = [];
  const scope = {
    src: location.origin + '/assets/skills-lore-scene.js',
    cleanup(fn) { cleanup.push(fn); },
    on(target,type,fn,options) {
      target.addEventListener(type,fn,options);
      cleanup.push(() => target.removeEventListener(type,fn,options));
    },
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    setTimeout: window.setTimeout.bind(window), clearTimeout: window.clearTimeout.bind(window),
    MutationObserver, ResizeObserver, IntersectionObserver
  };
  window.initialMain ||= document.querySelector('main').cloneNode(true);
  window.mountView = () => window.registeredView(scope);
  window.PORTFOLIO_PAGES = {register(name, src, mount) {
    window.registeredView = mount;
    mount(scope);
  }};
  window.unmount = () => cleanup.splice(0).reverse().forEach(close => close());
  const find = selector => document.querySelector(selector);
  const tabs = [];
  let index;
  const canvas = find('canvas');
  const themes = Array.from({length:8}, (_,i) => 'object-' + i);
  for (const [i, title] of themes.entries()) {
    const tab = document.createElement('button'), card = document.createElement('article');
    tab.id = 'tab-' + i;
    tab.type = 'button';
    tab.className = 'skill-index-entry';
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-label',title);
    card.id = 'card-' + i;
    card.className = 'skill-item';
    card.setAttribute('role','tabpanel');
    card.tabIndex = 0;
    tab.setAttribute('aria-controls',card.id);
    card.innerHTML = '<h2>' + title + '</h2><p>Example copy for this model.</p><a href="#main">Example</a>';
    tabs.push(tab);
    find('.skill-roster').append(tab);
    find('.skill-grid').append(card);
    scope.on(tab, 'click', () => select(i));
  }
  function select(i) {
    index = (i + tabs.length) % tabs.length;
    tabs.forEach((tab,i) => tab.setAttribute('aria-selected',String(index === i)));
    const name = themes[index];
    find('[data-skill-current]').textContent = '0' + (index+1);
    find('[data-skill-object]').textContent = name;
    find('.skills-console').dataset.skillIndex = String(index);
    window.SkillLoreScene?.select(index);
    document.dispatchEvent(new CustomEvent('portfolio:skill',{detail:{index}}));
  }
  for (const button of document.querySelectorAll('[data-skill-step]')) {
    scope.on(button, 'click', () => select(index + Number(button.dataset.skillStep)));
  }
  select(0);
  const mount = install => install(scope,canvas,canvas.getContext('2d'),themes);
  if (window.installSkillParticles) {
    const mounted = mount(window.installSkillParticles);
    // The router mounts all page modules and replays the last chapter
    // selection in one task, before the view restores this history entry.
    if (visit) {
      window.mountView();
      if (visit.hidden !== undefined) tabs[visit.hidden].hidden = true;
      tabs[visit.lastTab].click();
    }
    return mounted;
  }
  // Same retry hook as the worker supplies when the renderer is offline.
  canvas.mountSkillParticles = mount;
  canvas.dataset.pointSource = 'skill';
  canvas.dataset.model = 'error';
  return true;
}

async function checkLoading(page, loaded, toolbar, dialog) {
  const notice = page.locator('.skill-load');
  const retry = page.getByRole('button',{name:'Retry',exact:true});
  const click = i => page.locator('#tab-' + i).click();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route(/\/skills-08\.bin\b/, async route => {
    await gate;
    await route.fallback();
  }, {times:1});
  await page.route(/\/skills-06\.bin\b/, route => route.fulfill({status:503,body:''}), {times:1});
  try {
    await click(7);
    await notice.waitFor();
    assert.equal(await notice.locator('[role=status]').textContent(),'Loading model');
    assert.equal(await retry.count(),0);
    await toolbar.click();
    await dialog.locator('.skill-load').waitFor();
    assert.equal(await dialog.getByRole('img').getAttribute('aria-busy'),'true');
  } finally { release(); }
  await loaded(7);
  assert(await notice.isHidden());
  await page.keyboard.press('Escape');
  await click(0);
  await loaded(0);
  await click(7);
  await loaded(7);
  assert(await notice.isHidden());
  assert.deepEqual(await page.evaluate(() => transfers.map(x => x.id)),[1,8],
    'returning to 08 reuses the decoded cloud');

  await click(5);
  await retry.waitFor();
  assert.equal(await notice.locator('[role=status]').textContent(),'The model couldn’t load.');
  assert.equal(await page.locator('.skill-model-slot [role=img]').getAttribute('aria-busy'),'false');
  await toolbar.click();
  await page.evaluate(() => { document.documentElement.lang = 'zh-HK'; });
  const again = dialog.getByRole('button',{name:'重試',exact:true});
  await again.waitFor();
  assert.equal(await notice.locator('[role=status]').textContent(),'無法載入模型');
  await again.press('Enter');
  await loaded(5);
  assert(await notice.isHidden());
  assert(await dialog.locator('[data-sv="close"]').evaluate(el => el === document.activeElement));
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.documentElement.lang = 'en'; });
  assert.deepEqual(await page.evaluate(() => transfers.slice(2)),[
    {id:6,cache:'default'}, {id:6,cache:'reload'}
  ], 'retry requests fresh bytes for the failed model only');
  await click(0);
  await loaded(0);
}

async function checkPreloads(page) {
  const network = effectiveType => page.evaluate(effectiveType => {
    Object.assign(navigator.connection,{effectiveType,saveData:false});
    navigator.connection.dispatchEvent(new Event('change'));
  },effectiveType);
  await network('3g');
  await page.waitForTimeout(350);
  assert.deepEqual(await page.evaluate(() => warmRequests),[], 'no speculative requests on 3G');
  await page.evaluate(() => Object.defineProperty(navigator,'onLine',{configurable:true,value:false}));
  await network('4g');
  await page.waitForTimeout(350);
  assert.deepEqual(await page.evaluate(() => warmRequests),[], 'no preloads while offline');
  await page.evaluate(() => {
    document.querySelector('#tab-1').hidden = true;
    document.querySelector('#tab-7').hidden = true;
  });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route(/\/skills-0[37]\.bin\b/, async route => {
    await gate;
    await route.fallback();
  }, {times:2});
  try {
    await page.evaluate(() => {
      delete navigator.onLine;
      window.dispatchEvent(new Event('online'));
    });
    await page.waitForFunction(() => warmRequests.length >= 2);
    await page.locator('#tab-3').focus();
    await page.waitForTimeout(180);
    assert.deepEqual(await page.evaluate(() => warmRequests.slice().sort()),[3,7],
      'only two visible neighbours in flight, skipping filtered tabs');
    await page.evaluate(() => {
      // The older console can synchronise hidden tabs after the scene listener.
      document.dispatchEvent(new Event('portfolio:filter'));
      document.querySelector('#tab-6').hidden = true;
    });
    await page.waitForFunction(() => warmRequests.includes(4));
    assert.deepEqual(await page.evaluate(() => [warmSignals.get(3).aborted, warmSignals.get(7).aborted]),
      [false,true], 'a newly hidden tab yields its slot to the focused model, leaving its visible sibling alone');
  } finally { release(); }
  await page.evaluate(() => {
    navigator.connection.saveData = true;
    navigator.connection.dispatchEvent(new Event('change'));
    document.querySelector('#tab-1').hidden = false;
    document.querySelector('#tab-6').hidden = false;
    document.querySelector('#tab-7').hidden = false;
  });
}

async function checkRendererRetry(page, origin, loaded) {
  await page.goto(origin + '/skills.html');
  assert(await page.evaluate(prepare));
  await page.addScriptTag({url:origin + '/assets/skill-view.js'});
  await page.locator('#tab-7').click();
  const retry = page.getByRole('button',{name:'Retry',exact:true});
  const tools = page.locator('.skill-model .skill-view-tools');
  assert(await tools.isHidden());
  const attempts = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname === '/assets/skill-particles.js') attempts.push(url.href);
  });
  await page.route(/\/skill-particles\.js\?v=3$/, route => route.fulfill({status:503,body:''}), {times:1});
  await retry.click();
  await retry.waitFor();
  await retry.click();
  await loaded(7);
  assert.equal(attempts.length, 2);
  assert.notEqual(attempts[0], attempts[1], 'a later retry cannot join an abandoned script request');
  assert(await tools.isVisible());
  assert(await page.locator('.skill-load').isHidden());
  assert.equal(await page.locator('[role=tab][aria-selected=true]').getAttribute('id'),'tab-7');
}

// Reuse the same registered module across different mounts in one document.
// The simulated older router applies its chapter-wide tab after each mount.
async function checkVisits(page, model, control) {
  const mount = async (route, lastTab, hidden) => {
    await page.evaluate(route => {
      window.unmount();
      document.documentElement.classList.remove('portfolio-session-checking');
      document.body.dataset.navigation = 'soft';
      window.transfers.length = 0;
      document.querySelector('main').replaceWith(window.initialMain.cloneNode(true));
      history.replaceState({portfolioRoute:route},'');
    },route);
    assert(await page.evaluate(prepare,{lastTab,hidden}));
    return page.locator('[role=tab][aria-selected=true]').getAttribute('id');
  };
  const ready = async i => {
    await page.waitForFunction(i => {
      const d = document.querySelector('canvas').dataset;
      return d.scene === String(i) && d.model === 'cloud';
    }, i);
    assert.deepEqual(await page.evaluate(() => transfers.map(t => t.id)), [i + 1],
      'fetch only the restored selection, without downloading the default or an intermediate tab');
  };
  async function choose(route, i, direction) {
    assert.equal(await mount(route,i), 'tab-' + i);
    await ready(i);
    await control('pause').click();
    await control('reset').click();
    await control(direction).click();
  }
  await choose('first',7,'left');
  await choose('second',6,'right');
  for (const [route,index,other,yaw] of [['first',7,6,-15],['second',6,7,15]]) {
    assert.equal(await mount(route,other),'tab-' + index,'each entry keeps its own model');
    await ready(index);
    assert.equal(await model.getAttribute('data-running'),'false');
    assert.equal(Number(await model.getAttribute('data-yaw')),yaw);
    assert.deepEqual(await page.evaluate(() => history.state),{portfolioRoute:route});
    assert.equal(await page.locator('dialog[open]').count(),0);
  }
  assert.equal(await mount('first',6,7),'tab-6','do not activate a filtered model');
  await ready(6);
  assert.equal(await mount('default',0),'tab-0');
  await ready(0);
  await page.evaluate(() => unmount());
}

// Page magnification is independent of the model's own 100–200% zoom.
async function checkPageZoom(page, toolbar, dialog, model) {
  const driver = await page.context().newCDPSession(page);
  const paint = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  async function magnify(factor) {
    await driver.send('Emulation.setPageScaleFactor', {pageScaleFactor:factor});
    await page.waitForFunction(value => Math.abs(visualViewport.scale - value) < .01, factor);
    await paint();
  }
  async function checkFit() {
    const result = await dialog.evaluate(node => {
      const {offsetLeft:x, offsetTop:y, width, height, scale} = visualViewport;
      const fits = element => {
        const b = element.getBoundingClientRect();
        return b.left >= x - 1 && b.top >= y - 1 && b.right <= x + width + 1 && b.bottom <= y + height + 1 &&
          Math.min(b.width, b.height) * scale >= 43.5 &&
          element.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
      };
      const canvas = node.querySelector('canvas');
      return {
        hidden: Array.from(node.querySelectorAll('button')).filter(b => !b.hidden && !fits(b)).map(b => b.dataset.sv),
        visible: fits(canvas),
        sharp: canvas.width >= canvas.getBoundingClientRect().width * scale - 1,
      };
    });
    assert.deepEqual(result, {hidden:[], visible:true, sharp:true}, 'the entire model and its controls fit the visible viewport');
  }
  await page.setViewportSize({width:390,height:844});
  await magnify(2);
  await toolbar.evaluate(node => node.click());
  await dialog.waitFor();
  await paint();
  await checkFit();
  await page.keyboard.press('+');
  await magnify(4);
  await checkFit();
  assert.equal(await model.getAttribute('data-zoom'), '125');
  await page.setViewportSize({width:667,height:375});
  await magnify(2);
  await checkFit();

  // A palette update must not end a touch gesture when motion is reduced.
  await page.keyboard.press('0');
  const point = await model.evaluate(canvas => {
    const b = canvas.getBoundingClientRect();
    return {x:b.left + b.width / 2 - visualViewport.offsetLeft, y:b.top + b.height / 2 - visualViewport.offsetTop};
  });
  const touch = (type, ...touchPoints) => driver.send('Input.dispatchTouchEvent', {type, touchPoints});
  await touch('touchStart', point);
  await page.evaluate(() => document.dispatchEvent(new Event('portfolio:theme')));
  await touch('touchMove', {...point, x:point.x + 30});
  await touch('touchEnd');
  await paint();
  assert(Math.abs(Number(await model.getAttribute('data-yaw'))) > 5, 'the drag continues through the theme update');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  assert(await toolbar.evaluate(node => document.activeElement === node && Math.abs(visualViewport.scale - 2) < .01));
  await magnify(1);
  await driver.detach();
}

async function categoryKeys(page) {
  const summary = page.locator('.lore-directory summary');
  const panel = page.locator('.lore-directory .directory-controls');
  const items = panel.locator('button');
  assert.equal(await panel.getAttribute('tabindex'), '-1', 'Tab should go directly to the categories');
  await page.emulateMedia({forcedColors:'active', reducedMotion:'reduce'});
  try {
    await panel.evaluate(el => {
      el.style.maxHeight = '138px';
      const list = el.querySelector('.filters');
      for (const name of ['Audio', 'Web', 'Design']) {
        const item = document.createElement('button');
        item.textContent = name;
        list.append(item);
      }
      list.firstElementChild.setAttribute('aria-pressed', 'true');
    });
    await summary.focus();
    await page.keyboard.press('Enter');
    assert(await panel.isVisible());
    assert(await summary.locator('span').last().evaluate(icon => ['::before', '::after'].every(part => {
      const stroke = getComputedStyle(icon, part);
      return stroke.borderBlockStartStyle === 'solid' && parseFloat(stroke.borderBlockStartWidth) >= 2;
    })), 'both icon strokes survive a forced background');
    await page.keyboard.press('Tab');
    assert(await items.first().evaluate(n => document.activeElement === n &&
      getComputedStyle(n).textDecorationLine.includes('underline') && getComputedStyle(n).outlineStyle === 'double'));
    for (const item of [items.last(), items.first()]) {
      // Isolate the local reveal from native document scrolling.
      assert(await item.evaluate(n => {
        n.focus({preventScroll:true});
        const outer = n.closest('.directory-controls').getBoundingClientRect(), inner = n.getBoundingClientRect();
        return inner.top >= outer.top + 4 && inner.bottom <= outer.bottom - 4;
      }), 'the focused choice and its outline stay inside the category list');
    }
    await page.evaluate(() => document.dispatchEvent(new Event('portfolio:filter')));
    assert(await summary.evaluate(n => document.activeElement === n && !n.closest('details').open));
  } finally {
    await panel.evaluate(el => {
      el.style.removeProperty('max-height');
      const first = el.querySelector('button');
      first.removeAttribute('aria-pressed');
      first.parentElement.replaceChildren(first);
    });
    await page.emulateMedia({forcedColors:'none', reducedMotion:'reduce'});
  }
}


module.exports = async function checkSkillView(browser) {
  // Desktop Chromium on macOS caps pinch zoom at 3× even with touch enabled.
  const page = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce', hasTouch:true,
    isMobile:browser.browserType().name() === 'chromium'});
  const errors = [], unexpected = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const origin = 'http://127.0.0.1';
  try {
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      const name = url.pathname.slice('/assets/'.length);
      if (url.origin === origin && url.pathname === '/skills.html') return route.fulfill({body:fixture(),contentType:'text/html'});
      if (url.pathname === '/favicon.ico') return route.fulfill({status:204,body:''});
      if (url.origin !== origin || !url.pathname.startsWith('/assets/') ||
          ![...styles,...scripts].includes(name) && !/^skills-0[1-8]\.bin$/.test(name)) {
        unexpected.push(url.href);
        return route.abort();
      }
      return route.fulfill({path:path.join(assets,name)});
    });
    await page.goto(origin + '/skills.html');
    await page.evaluate(() => {
      const connection = Object.assign(new EventTarget(), {saveData:true,effectiveType:'4g'});
      Object.defineProperty(navigator, 'connection', {value:connection,configurable:true});
      const get = window.fetch;
      window.transfers = [];
      window.warmRequests = [];
      window.warmSignals = new Map();
      window.fetch = (url, options) => {
        const id = Number(new URL(url).pathname.match(/skills-0(\d)\.bin/)?.[1]);
        if (id) transfers.push({id,cache:options.cache});
        if (id && options.priority === 'low') {
          warmRequests.push(id);
          warmSignals.set(id,options.signal);
        }
        return get(url, options);
      };
    });
    await page.addScriptTag({url:origin + '/assets/skill-particles.js'});
    assert(await page.evaluate(prepare));
    await page.addScriptTag({url:origin + '/assets/skill-view.js'});
    const model = page.locator('[data-lore-canvas]');
    const loaded = i => page.waitForFunction(i => {
      const data = document.querySelector('[data-lore-canvas]').dataset;
      return data.model === 'cloud' && data.phase === 'orbit' && data.scene === String(i);
    }, i);
    await loaded(0);
    const repetitions = await page.evaluate(async () => {
      const changes = [];
      const observer = new MutationObserver(records => changes.push(...records));
      observer.observe(document.getElementById('skill-view-name'), {childList:true});
      for (const control of document.querySelectorAll('[data-sv]')) {
        observer.observe(control, {attributes:true, attributeFilter:['aria-label','title']});
      }
      document.dispatchEvent(new CustomEvent('portfolio:skill', {detail:{index:0}}));
      document.dispatchEvent(new Event('portfolio:filter'));
      await new Promise(requestAnimationFrame);
      observer.disconnect();
      return changes.length;
    });
    assert.equal(repetitions, 0, 'keep live text and button names stable on a redundant refresh');
    const dialog = page.locator('dialog.skill-view-dialog[open]');
    const control = (name, root = page.locator('.skill-model')) => root.locator('[data-sv="' + name + '"]');
    const toolbar = control('open');
    await checkLoading(page, loaded, toolbar, dialog);
    await checkPreloads(page);
    await categoryKeys(page);
    for (const width of [320,390,768,1280]) {
      await page.setViewportSize({width,height:844});
      const buttons = page.locator('.skill-roster [role=tab]');
      assert.equal(await buttons.count(),8);
      assert(await buttons.evaluateAll(items => items.every(tab => {
        const r = tab.getBoundingClientRect();
        return r.width >= 44 && r.height >= 44 && r.left >= -1 && r.right <= innerWidth + 1;
      })), 'model tabs fit and maintain their touch area at ' + width);
      if (width === 390) {
        await page.keyboard.press('Tab');
        await buttons.nth(3).focus();
        assert(await buttons.nth(3).evaluate(tab => {
          const style = getComputedStyle(tab);
          return tab.matches(':focus-visible') && parseFloat(style.outlineWidth) >= 2 &&
            parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset) <= 0;
        }), 'keyboard focus stays inside the model tab beside the next button');
      }
    }
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator('article[role=tabpanel]').count(),0);
    assert.equal(await page.locator('[role=tabpanel]:visible').count(),1);
    assert.equal(await control('pause').isVisible(),false);
    assert.equal(await model.getAttribute('data-running'),'false');
    await control('right').tap();
    assert.equal(Number(await model.getAttribute('data-yaw')),15);
    await page.locator('#tab-5').click();
    await loaded(5);
    assert.equal(await page.locator('[role=tabpanel]:visible').getAttribute('aria-labelledby'),'tab-5');
    await toolbar.tap();
    await dialog.waitFor();
    assert.equal(await page.locator('[data-lore-canvas]').count(),1,'the dialog reuses the active model');
    await page.keyboard.press('ArrowUp');
    assert.equal(Number(await model.getAttribute('data-elevation')),-15);
    await control('plus',dialog).tap();
    assert.equal(await model.getAttribute('data-zoom'),'125');
    await page.keyboard.press('Shift+ArrowRight');
    assert.equal(Number(await model.getAttribute('data-yaw')),0,'shift and arrow pans instead of rotating');
    await page.keyboard.press('0');
    assert.equal(await model.getAttribute('data-zoom'),'100');
    assert.equal(Number(await model.getAttribute('data-elevation')),0);
    await control('next',dialog).tap();
    await loaded(6);
    assert.equal(await dialog.locator('#skill-view-name').textContent(),'object-6');
    const titles = new Set();
    for (const lang of ['zh-HK','en','zh-CN','ko','ja','th','ru']) {
      await page.evaluate(lang => {
        document.documentElement.lang = lang;
        document.dispatchEvent(new Event('portfolio:language'));
      },lang);
      // The two Chinese variants share some words, including 放大模型.
      titles.add(await control('left').getAttribute('aria-label'));
    }
    assert.equal(titles.size,7);
    for (const [width,height,zoom] of [[667,375,100],[320,568,200],[1366,900,100]]) {
      await page.evaluate(value => { document.documentElement.style.fontSize = value + '%'; },zoom);
      await page.setViewportSize({width,height});
      const fits = await dialog.locator('button:visible').evaluateAll(buttons => buttons.every(b => {
        const r = b.getBoundingClientRect();
        return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 &&
          r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 &&
          b.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2));
      }));
      assert(fits,'Controls fit at ' + width + 'px');
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    assert(await toolbar.evaluate(n => document.activeElement === n));
    assert.equal(await page.locator('.skill-model-slot [data-lore-canvas]').count(),1);
    // Only Chromium exposes CDP's page-scale and multi-touch controls.
    if (browser.browserType().name() === 'chromium') await checkPageZoom(page, toolbar, dialog, model);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await control('pause').click();
    assert.equal(await model.getAttribute('data-running'),'false');
    await toolbar.click();
    await page.evaluate(() => document.documentElement.classList.add('portfolio-session-checking'));
    await dialog.waitFor({state:'detached'});
    await page.evaluate(() => unmount());
    assert.equal(await page.locator('.skill-view-dialog, .skill-view-open, .skill-model, [data-skill-view]').count(),0);
    assert.equal(await page.locator('.skill-stage .skill-visual [data-lore-canvas]').count(),1);
    assert.equal(await page.locator('article[role=tabpanel]').count(),8);
    assert.equal(await page.locator('.lore-directory .directory-controls').getAttribute('tabindex'), null);
    await checkVisits(page, model, control);
    await checkRendererRetry(page, origin, loaded);
    assert.deepEqual(errors,[]);
    assert.deepEqual(unexpected,[]);
  } finally { await page.close(); }
};
