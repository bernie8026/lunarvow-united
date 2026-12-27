'use strict';

// Exercise the post-unlock layout against synthetic markup only. The same
// compatibility fixture is tested without the enhancement by verify-ui-clarity.
const assert = require('node:assert/strict');
const path = require('node:path');

const projects = '<section class="page-heading"><h1>Projects</h1></section>' +
  '<section id="selected-work"><h2>Slideshow</h2></section>' +
  '<section data-filter-zone="projects"><div class="directory-controls"><button data-reset>Clear</button></div>' +
  '<div class="project-list">' + ['lunar', 'aerovate', 'photography'].map((id, i) => [
    '<article id="' + id + '" class="project-entry" data-filter-item>',
    '<div class="project-copy"><h2>Example project ' + i + '</h2><p class="lead">Summary</p>',
    '<p class="muted">Tools ' + i + '</p><dialog id="dialog-' + id + '"><p>Process ' + i + '</p></dialog>',
    '<p class="credit">Photo credit</p><button data-dialog>More</button></div>',
    '<div class="gear-panel"><h3>Equipment</h3><p id="spec-' + i + '">Details</p></div></article>',
  ].join('')).join('') + '</div></section>';

const photo = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2296%22 height=%2260%22/%3E';
const about = [
  '<section class="about-apple-hero"><h1>Profile</h1></section>',
  '<div class="gl-notice" hidden>Retry</div><div class="about-now" data-library="ready">',
  '<section class="now-study">Current studies</section><section class="now-leisure">Text list</section></div>',
  '<section id="game-library" class="gl-library"><h2>Library</h2><div class="gl-grid">',
  '<img class="gl-cover" alt="" src="' + photo + '"></div></section>',
  '<section class="about-apple-story" id="my-story"><h2>My story</h2></section>',
  '<section class="about-apple-approach"><h2 id="about-approach-title">Principles</h2></section>',
].join('');

const lab = [
  '<div class="ref-chapter ref-stem"><section class="ref-hero"><h1>Overview</h1></section>',
  '<section class="flight-lab" id="flight-lab"><h2>Preview</h2><div class="flight-lab-deck">',
  '<div class="flight-lab-stage" id="test-route"><button data-flight-action="run">Run</button></div>',
  '<div class="flight-lab-workbench"><label>Command <input value="3"></label></div></div></section>',
  '<section id="drone-reference"><h2>Parts</h2></section></div>',
].join('');

// Reproduce the original gallery's sizing rules with a local placeholder.
const gallery = [
  '<style>.ref-photo-thumbs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}',
  '.ref-photo-thumb{min-width:0;min-height:60px}.ref-photo-thumb img{flex:none}</style>',
  '<div class="ref-chapter ref-photography"><section class="ref-hero">',
  '<div class="ref-hero-copy"><h1 id="ref-photo-title">Gallery</h1></div>',
  '<div class="ref-photo-gallery"><div class="ref-photo-thumbs">',
  ...['First', 'Middle', 'Last'].map(label =>
    '<button class="ref-photo-thumb"><img alt="" src="' + photo + '"><span>' + label + '</span></button>'),
  '</div></div></section><section><h2 id="ref-photo-compare-title">Compare</h2></section></div>',
].join('');

async function checkFoldingNavigation(page, frame) {
  const header = page.locator('#folio-header'), rail = header.locator('.folio-toggle');
  const menu = header.locator('.menu-toggle'), nav = header.locator('#main-nav');
  const expanded = async (button, state) => {
    await frame();
    assert.equal(await button.getAttribute('aria-expanded'), String(state));
    if (button === menu) assert.equal(await nav.isVisible(), state);
    else assert.equal((await header.boundingBox()).width > 200, state);
  };
  const positions = () => page.evaluate(() => {
    return [...document.querySelectorAll('#main, #main-nav > a > svg, .folio-toggle > svg')].map(el => {
      const box = el.getBoundingClientRect();
      return [box.x, box.y, box.width, box.height];
    });
  });
  await expanded(rail, false);
  assert.equal(await menu.isVisible(), false);
  assert((await header.boundingBox()).width <= 80);
  const before = await positions();
  await rail.tap();
  await expanded(rail, true);
  assert.deepEqual(await positions(), before, 'opening the rail leaves the article and icons in place');
  await page.touchscreen.tap(650, 300);
  await expanded(rail, false);
  await page.mouse.move(610, 280);
  await nav.locator('[data-destination="skills"]').hover({position:{x:22, y:18}});
  await expanded(rail, true);
  await page.mouse.move(610, 280);
  await expanded(rail, false);

  for (const control of [rail, menu]) {
    if (control === menu) {
      await rail.tap();
      await expanded(rail, true);
      await page.setViewportSize({width:834, height:1194});
      await expanded(menu, false);
      assert.equal(await rail.isVisible(), false);
    }
    await control.tap();
    await expanded(control, true);
    // Scrolling a list sends pointercancel while the user can still be
    // touching it. Do not close the menu until the last touch has ended.
    await nav.evaluate(el => {
      el.dispatchEvent(new PointerEvent('pointerdown', {pointerType:'touch', bubbles:true}));
      el.dispatchEvent(new Event('touchstart', {bubbles:true}));
      el.dispatchEvent(new PointerEvent('pointercancel', {pointerType:'touch', bubbles:true}));
    });
    await page.clock.fastForward(8200);
    await expanded(control, true);
    await nav.evaluate(el => el.dispatchEvent(Object.assign(new Event('touchend', {bubbles:true}), {touches:[]})));
    await page.clock.fastForward(8200);
    await expanded(control, false);
    await control.press('Enter');
    await page.clock.fastForward(8200);
    await expanded(control, true);
    await page.keyboard.press('Escape');
    await expanded(control, false);
    assert(await control.evaluate(el => el === document.activeElement));
  }
  await page.setViewportSize({width:390, height:844});
  await menu.tap();
  await expanded(menu, true);
  await page.evaluate(() => scrollBy({top:180, behavior:'instant'}));
  await expanded(menu, false);
}

async function checkPinchZoom(page) {
  const driver = await page.context().newCDPSession(page);
  const zoom = async scale => {
    await driver.send('Emulation.setPageScaleFactor', {pageScaleFactor:scale});
    await page.waitForFunction(value => Math.abs(visualViewport.scale - value) < .01, scale);
  };
  const visible = selector => page.waitForFunction(selector => {
    const element = document.querySelector(selector);
    if (!element) return false;
    const box = element.getBoundingClientRect(), v = visualViewport;
    return box.left >= v.offsetLeft - 1 && box.top >= v.offsetTop - 1 &&
      box.right <= v.offsetLeft + v.width + 1 && box.bottom <= v.offsetTop + v.height + 1 &&
      Math.min(box.width, box.height) * v.scale >= 43;
  }, selector);
  try {
    for (const [width, height] of [[390, 844], [844, 390]]) {
      await page.setViewportSize({width, height});
      await zoom(4);
      await page.locator('.menu-toggle').press('Enter');
      await visible('#folio-header[data-pf-menu] #main-nav');
      await visible('.menu-toggle');
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        await visible('#main-nav > a:focus');
      }
      await page.locator('.menu-toggle').press('Enter');
      await page.locator('.folio-language').press('ArrowDown');
      await visible('.languages[data-zoomed]');
      await page.keyboard.press('Escape');
      await zoom(1);
    }
  } finally {
    await driver.detach();
  }
}

module.exports = async function checkPortfolioLayout(browser, base, locales) {
  const chromium = browser.browserType().name() === 'chromium';
  const page = await browser.newPage({viewport:{width:1440, height:900}, isMobile:chromium, hasTouch:true, reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const frame = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const asset = file => base + '/assets/portfolio-layout.' + file;

  async function visit(name, html, hash = '') {
    await page.goto(base + '/index.html');
    await page.locator('[data-portfolio-identity]').waitFor();
    await page.evaluate(({name, html, hash}) => {
      history.replaceState(null, '', '/' + name + '.html?lang=zh-HK' + hash);
      // The original page router runs before the layout on a traversal.
      history.scrollRestoration = 'manual';
      window.addEventListener('popstate', event => {
        if (event.state?.portfolioRoute) scrollTo({top:0, behavior:'instant'});
      });
      document.body.dataset.page = name;
      const main = document.getElementById('main');
      if (html) {
        main.className = name === 'about' ? 'about-apple-page' : '';
        main.innerHTML = html;
      }
      const links = document.querySelector('.footer-links');
      const map = document.createElement('a');
      map.href = 'sitemap.html';
      map.dataset.internal = '';
      map.textContent = 'Sitemap';
      links.append(map);
      for (const link of links.querySelectorAll('a')) link.classList.add('footer-link');
      const directory = document.createElement('nav');
      directory.className = 'footer-directory';
      for (let i = 0; i < 5; i++) {
        const group = document.createElement('div');
        group.className = 'footer-directory-group';
        group.append(document.createElement('ul'));
        directory.append(group);
      }
      links.before(directory);
      // The real page router owns cleanup and subscriptions. This fixture
      // navigates away from the entire document after each case.
      window.PORTFOLIO_PAGES = {
        register(_name, _url, mount) {
          mount({
            memory:{}, MutationObserver, cleanup() {},
            on(target, type, fn, options) { target.addEventListener(type, fn, options); },
          });
        },
      };
    }, {name, html, hash});
    await page.addStyleTag({url:asset('css')});
    await page.addScriptTag({url:asset('js')});
    await frame();
  }

  const homeSections = ['selected-work', 'explore', 'chapters'];
  async function view(id, visible = [id]) {
    await page.locator('#main[data-view="' + id + '"]').waitFor();
    await frame();
    assert.equal(await page.locator('.folio-view[aria-current]').getAttribute('data-view'), id);
    assert.equal(await page.locator('#main h1:visible').count(), 1);
    assert.deepEqual(await page.locator('[data-folio-part]:visible').evaluateAll(nodes =>
      [...new Set(nodes.map(node => node.dataset.folioPart))]), visible);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id + ' fits the page');
  }

  try {
    for (const type of ['css', 'js']) {
      await page.route(asset(type), route => route.fulfill({
        path:path.join(__dirname, '../protection/assets/portfolio-layout.' + type),
        contentType:type === 'css' ? 'text/css' : 'text/javascript',
      }));
    }
    await visit('index');
    // Give the synthetic sections realistic height. Adjacent sections
    // should remain readable even when a different link is active.
    await page.addStyleTag({content:'.home-page > :is(#selected-work, #explore, #chapters) {min-height: 900px !important}'});
    await view('selected-work', homeSections);
    assert.equal(await page.locator('#main-nav > a[data-destination]').count(), 12);
    assert.equal(await page.locator('#main-nav > a[aria-current]').getAttribute('data-destination'), 'index');
    assert(await page.evaluate(() => document.querySelector('.home-hero').nextElementSibling.matches('.folio-views') &&
      document.querySelector('.folio-views').nextElementSibling.id === 'selected-work'));
    const titles = new Set();
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({width, height:844});
      for (const lang of locales) {
        await page.locator('.folio-language').click();
        await page.locator('[data-language="' + lang + '"]').click();
        assert.equal(await page.locator('.folio-language').getAttribute('aria-expanded'), 'false');
        await view('selected-work', homeSections);
        titles.add(await page.locator('[data-view="explore"].folio-view').innerText());
      }
    }
    assert.equal(titles.size, locales.length);
    if (chromium) await checkPinchZoom(page);
    await page.locator('.folio-language').press('ArrowDown');
    assert(await page.locator('[data-language][aria-pressed="true"]').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Escape');
    assert(await page.locator('.folio-language').evaluate(el => el === document.activeElement));
    await page.locator('.folio-view[data-view="explore"]').press('Enter');
    await view('explore', homeSections);
    assert(await page.locator('#explore').evaluate(el => el === document.activeElement));
    const original = await page.evaluate(() => [location.hash, history.length]);
    await page.locator('#chapters').evaluate(el => el.scrollIntoView({block:'start', behavior:'instant'}));
    await frame();
    assert.equal(await page.locator('.folio-view[aria-current]').getAttribute('data-view'), 'chapters');
    assert.deepEqual(await page.evaluate(() => [location.hash, history.length]), original);
    assert(await page.evaluate(() =>
      document.querySelector('#chapters').getBoundingClientRect().top >=
      document.querySelector('.folio-view-list').getBoundingClientRect().bottom - 1));
    // The address still names Explore. Activating the same fragment again
    // must return to its section without inserting a duplicate visit.
    await page.locator('.folio-view[data-view="explore"]').press('Enter');
    await view('explore', homeSections);
    assert.deepEqual(await page.evaluate(() => [location.hash, history.length]), original);
    await page.goBack();
    await view('selected-work', homeSections);
    await page.goForward();
    await view('explore', homeSections);
    await page.locator('.folio-directory-toggle').click();
    const workshop = page.locator('.footer-directory [data-folio-destination="flight-lab"]');
    await workshop.waitFor();
    await page.locator('.pf-trigger').click();
    const query = page.locator('.pf-input');
    for (const term of ['Flight lab', '編程試飛', '비행 실습']) {
      await query.fill(term);
      await frame();
      assert.equal(await page.locator('.pf-option .pf-label').first().textContent(), await workshop.textContent(),
        'a translated workshop title outranks generic chapter keywords');
    }
    await query.fill('STEM');
    await frame();
    assert.equal(await page.locator('.pf-option .pf-symbol').first().textContent(), '08');
    await page.keyboard.press('Escape');

    await page.setViewportSize({width:390, height:844});
    await visit('projects', projects);
    await view('collection');
    assert.equal(await page.locator('.folio-project:visible').count(), 3);
    assert.deepEqual(await page.locator('.folio-notes:visible').allTextContents(), ['Process 0', 'Process 1', 'Process 2']);
    assert.deepEqual(await page.locator('.folio-tools:visible').allTextContents(), ['Tools 0', 'Tools 1', 'Tools 2']);
    // A tap on a visible card under an open menu must dismiss the menu
    // without following the card, even on browsers that synthesise clicks.
    for (const selector of ['.folio-language', '.menu-toggle']) {
      await page.locator(selector).tap();
      const spot = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('.folio-project')];
        for (const card of cards) {
          const {left, top, width, height} = card.getBoundingClientRect();
          const x = left + width / 2, y = top + height / 2;
          if (document.elementFromPoint(x, y)?.id === 'folio-header') return {x, y};
        }
      });
      assert(spot, 'a project should be visible behind the menu');
      await page.touchscreen.tap(spot.x, spot.y);
      await frame();
      assert.equal(await page.locator(selector).getAttribute('aria-expanded'), 'false');
      await view('collection');
    }
    const printedProjects = async (cards, entries) => {
      await page.emulateMedia({media:'print'});
      assert.equal(await page.locator('.folio-project:visible').count(), cards);
      assert.equal(await page.locator('.project-entry:visible').count(), entries);
      assert.equal(await page.locator('#folio-header:visible, #folio-footer:visible').count(), 0);
      await page.emulateMedia({media:'screen'});
    };
    await printedProjects(3, 0);
    await page.evaluate(() => {
      document.querySelector('#photography').hidden = true;
      document.dispatchEvent(new Event('portfolio:filter'));
    });
    assert.equal(await page.locator('.folio-project:visible').count(), 2);
    await printedProjects(2, 0);
    await page.locator('.folio-project[data-project=aerovate] a').click();
    await view('aerovate');
    await printedProjects(0, 1);
    assert.match(await page.title(), /^Example project 1/);
    assert.match(await page.locator('#aerovate .folio-related').getAttribute('href'), /stem\.html\?lang=zh-HK#flight-lab$/);
    await page.locator('.folio-previous').click();
    await view('lunar');
    await page.evaluate(() => { location.hash = 'spec-0'; });
    await page.locator('#lunar .folio-spec[open]').waitFor();
    await page.goBack();
    await view('lunar');

    // Model the router's unique history entries and its initial scroll to
    // the top. Two visits to Lunar must retain different reading positions.
    await page.addStyleTag({content:'#main { min-height: 2000px !important }'});
    const visits = [['lunar', 330], ['aerovate', 125], ['lunar', 245]];
    for (const [index, [id, top]] of visits.entries()) {
      if (index) await page.locator('.folio-view[data-view="' + id + '"]').evaluate(el => el.click());
      await view(id);
      await page.evaluate(({index, top}) => {
        history.replaceState({portfolioRoute:'test-' + index}, '', location.href);
        window.dispatchEvent(new Event('pageshow'));
        scrollTo({top, behavior:'instant'});
      }, {index, top});
      await frame();
      assert.equal(await page.evaluate(() => scrollY), top);
    }
    for (const [move, index] of [['goBack', 1], ['goBack', 0], ['goForward', 1], ['goForward', 2]]) {
      const [id, top] = visits[index];
      await page[move]();
      await view(id);
      assert.equal(await page.evaluate(() => scrollY), top);
    }

    await visit('about', about, '#game-library');
    await view('game-library');
    assert.equal(await page.locator('#main-nav > a[aria-current]').getAttribute('data-destination'), 'games');
    const profile = ['my-story', 'now', 'about-approach-title'];
    await page.locator('.folio-view[data-view="my-story"]').click();
    await view('my-story', profile);
    assert(await page.locator('#my-story').evaluate(el => el.getClientRects().length > 0));
    await page.locator('.folio-library-preview img').waitFor();
    await page.locator('.folio-library-preview').click();
    await view('game-library');
    assert.equal(await page.locator('.folio-library-preview').isVisible(), false);
    await page.evaluate(() => {
      document.getElementById('game-library').hidden = true;
      document.querySelector('.about-now').dataset.library = 'error';
      document.querySelector('.gl-notice').hidden = false;
    });
    await page.locator('.now-leisure').waitFor();
    assert.equal(await page.locator('.now-study').isVisible(), false);
    await page.locator('.folio-view[data-view="my-story"]').click();
    await view('my-story', profile);
    assert.equal(await page.locator('.folio-library-preview').isVisible(), false);

    // The campus, programme, courses and study methods stay in the same
    // article. A jump should keep the expanded course and its contents.
    const studies = ['campus', 'programme', 'courses', 'methods'];
    await visit('education', [
      '<section class="edu-study-section"><h1>Campus</h1></section>',
      '<section class="edu-program"><p class="edu-program-note">Programme</p></section>',
      '<section class="edu-course-section"><h2>Courses</h2><details><summary>Math</summary>Calculus</details></section>',
      '<section class="edu-cycle-section"><h2>Methods</h2></section>',
    ].join(''));
    await page.addStyleTag({content:'#main [data-folio-part] {min-height: 900px !important}'});
    await view('campus', studies);
    await page.locator('.folio-courses').press('Enter');
    await view('courses', studies);
    await page.locator('#courses summary').click();
    await page.locator('.folio-view[data-view="methods"]').click();
    await view('methods', studies);
    assert.equal(await page.locator('#courses details[open]').count(), 1);
    await page.setViewportSize({width:844, height:390});
    await frame();
    assert.equal(await page.locator('.folio-views[data-pinned]').count(), 0);
    await page.setViewportSize({width:390, height:844});
    await frame();
    assert.equal(await page.locator('.folio-views[data-pinned]').count(), 1);
    // On a tall tablet two choices can land at the same scroll offset.
    await page.addStyleTag({content:'#main [data-folio-part] {min-height: 360px !important}'});
    await page.setViewportSize({width:1024, height:1366});
    await page.locator('.folio-view[data-view="courses"]').click();
    await view('courses', studies);
    const bottom = await page.evaluate(() => scrollY);
    assert(bottom > 0);
    await page.locator('.folio-view[data-view="methods"]').click();
    await view('methods', studies);
    assert.equal(await page.evaluate(() => scrollY), bottom);
    await page.setViewportSize({width:390, height:844});

    await visit('stem', lab, '#mission');
    await page.evaluate(() => { document.body.dataset.portfolioMedia = 'stem'; });
    await view('flight-lab');
    await page.locator('.folio-edit').click();
    await page.locator('.flight-lab-workbench input').fill('9');
    await page.locator('.folio-map').click();
    assert.equal(await page.locator('.flight-lab-workbench').isVisible(), false);
    await page.locator('.folio-view[data-view="overview"]').click();
    await view('overview', ['overview', 'drone-reference']);
    await page.locator('.folio-view[data-view="flight-lab"]').click();
    await view('flight-lab');
    await page.locator('.folio-edit').click();
    assert.equal(await page.locator('.flight-lab-workbench input').inputValue(), '9');

    // A change in window width must resize the thumbnails and their labels
    // together, including when WebKit keeps the same gallery subgrid.
    await page.setViewportSize({width:1024, height:768});
    await visit('photography', gallery);
    await page.evaluate(() => { document.body.dataset.portfolioMedia = 'photography'; });
    await view('ref-photo-title', ['ref-photo-title', 'ref-photo-compare-title']);
    for (const width of [1133, 1440, 840, 1194]) {
      await page.setViewportSize({width, height:722});
      await frame();
      assert(await page.locator('.ref-photo-thumb').evaluateAll(els => els.length === 3 &&
        els.every(el => el.clientHeight > 0 && el.scrollHeight <= el.clientHeight + 1)), 'Thumbnails fit at ' + width);
    }

    // The site map is the last link. It should fit in landscape on a
    // tablet and remain reachable in a shorter, scrollable sidebar.
    await page.setViewportSize({width:1133, height:680});
    await visit('sitemap', '<h1>Site map</h1><div style="height:1800px"></div>');
    const sidebar = page.locator('#main-nav');
    const active = sidebar.locator('[aria-current="page"]');
    assert.equal(await active.getAttribute('data-destination'), 'sitemap');
    assert(await sidebar.evaluate(el => el.scrollHeight <= el.clientHeight + 1));
    await page.locator('.folio-language').tap();
    assert(await active.evaluate(el => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    }), 'language choices leave the last link reachable');
    await page.keyboard.press('Escape');
    const search = page.locator('#folio-header .pf-trigger');
    assert(await search.evaluate(el => {
      const box = el.getBoundingClientRect();
      return el.getAttribute('aria-label') && box.width >= 44 && box.height >= 44 &&
        document.querySelector('#folio-header .brand').getBoundingClientRect().right <= box.left;
    }));
    await page.setViewportSize({width:744, height:1080});
    await page.locator('.menu-toggle').tap();
    await sidebar.waitFor();
    await page.evaluate(() => scrollTo(0, 300));
    await page.setViewportSize({width:1133, height:490});
    await frame();
    const fitsSidebar = el => {
      const box = el.parentElement.getBoundingClientRect(), item = el.getBoundingClientRect();
      return item.top >= box.top - 1 && item.bottom <= box.bottom + 1;
    };
    assert(await active.evaluate(fitsSidebar));
    const projectsLink = sidebar.locator('[data-destination="projects"]');
    for (const action of ['tap', 'click']) {
      await sidebar.locator('a').first().focus();
      assert(await sidebar.locator('a').first().evaluate(fitsSidebar));
      // With the current chapter offscreen, focus from a pointer press
      // must not shift the link out from under the finger or mouse.
      await projectsLink.evaluate(el => {
        delete el.dataset.activated;
        el.addEventListener('click', event => {
          event.preventDefault();
          el.dataset.activated = 'yes';
        }, {once:true});
      });
      await projectsLink[action]();
      assert.equal(await projectsLink.getAttribute('data-activated'), 'yes', action + ' activates the requested link');
    }
    assert.equal(await page.evaluate(() => scrollY), 300);
    await page.clock.install();
    await page.setViewportSize({width:1194, height:834});
    await visit('index', '<h1>Home</h1><div style="height:1800px"></div>');
    await checkFoldingNavigation(page, frame);
    assert.deepEqual(errors, []);
    console.log('PASS chapter layouts, folding navigation, translations, filters, history, gallery resizing, short sidebar, library fallback and flight editor');
  } finally {
    await page.close();
  }
};
