'use strict';
// Runs against the same small, synthetic local page as verify-ui-clarity.cjs.
const assert = require('node:assert/strict');
const languages = ['zh-HK', 'en', 'zh-CN', 'ja', 'ko', 'th', 'ru'];
const words = ['無人機', 'drone flight', '模拟', 'ドローン', '드론', 'โดรน', 'дрон'];
const focus = (page, selector) => page.locator(selector).evaluate(node => node === document.activeElement);
const state = page => page.evaluate(() => [JSON.stringify(localStorage), JSON.stringify(sessionStorage)]);

async function filmFocus(page) {
  // A failed clip temporarily replaces its toolbar with a Retry button.
  const figure = page.locator('#focus-film');
  await page.evaluate(() => {
    const player = document.createElement('figure');
    player.id = 'focus-film';
    player.innerHTML = '<video controls data-ref-video></video><div data-ref-film-tools>' +
      '<button data-film="next">Next</button><button data-film="retry" hidden>Retry</button></div>';
    document.querySelector('main').append(player);
  });
  try {
    await figure.locator('[data-film="next"]').focus();
    for (const failed of [true,false]) {
      await page.keyboard.press('/');
      assert(await focus(page, '.pf-input'));
      await figure.evaluate((el, failed) => {
        el.querySelector('[data-film="next"]').hidden = failed;
        el.querySelector('[data-film="retry"]').hidden = !failed;
      }, failed);
      assert(await focus(page, '.pf-input'));
      await page.keyboard.press('Escape');
      assert(await focus(page, failed ? '#focus-film [data-film="retry"]' : '#focus-film video'));
    }
  } finally { await figure.evaluate(el => el.remove()); }
}

async function olderDirectory(page) {
  await page.addStyleTag({content:`
    .footer { display:grid; grid-template-columns: 1fr auto 35px; gap:24px; }
    .footer-brand { white-space:nowrap; }
    .footer-links { display:flex; gap:16px; }
    .footer-note { grid-column:1/3; grid-row:2; }
  `});
  await page.locator('footer').evaluate(footer => {
    document.documentElement.style.fontSize='200%';
    const groups = Array.from({length:5}, (_, i) =>
      '<section class="footer-directory-group"><h2>Section ' + i + '</h2>' +
      '<ul><li><a href="#main">Photography</a></li></ul></section>');
    footer.innerHTML='<nav class="footer-directory">' + groups.join('') + '</nav>' +
      '<div class="footer-brand">ALEX EXAMPLE<small>DESIGN AND PHOTOGRAPHY</small></div>' +
      '<div class="footer-links"><button class="site-lock">Повторить проверку</button></div>' +
      '<div class="footer-note">Portfolio</div><a class="back-top" href="#main">↑</a>';
  });
  for (const [width, expected] of [[320,2],[768,3],[1024,5]]) {
    await page.setViewportSize({width,height:844});
    const geometry = await page.locator('footer').evaluate(footer => {
      const grid = footer.querySelector('.footer-directory');
      const lock = footer.querySelector('.site-lock');
      const top = footer.querySelector('.back-top');
      return [getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        footer.scrollWidth <= footer.clientWidth + 1,
        lock.scrollWidth <= lock.clientWidth + 1 && lock.offsetHeight >= 44,
        top.offsetWidth >= 44 && top.offsetHeight >= 44];
    });
    assert.deepEqual(geometry,[expected,true,true,true],'directory fits at 200% on ' + width);
  }
  await page.setViewportSize({width:320,height:568});
  await page.evaluate(() => { document.body.dataset.page = 'skills'; });
  const lock = page.locator('footer .site-lock');
  for (const theme of ['dark', 'light']) {
    await page.evaluate(theme => { document.body.dataset.theme = theme; }, theme);
    await page.keyboard.press('Tab');
    await lock.focus();
    for (const focused of [true, false]) {
      if (!focused) await lock.blur();
      const contrast = await lock.evaluate(button => {
        const luminance = value => value.match(/\d+/g).slice(0,3)
          .map(n => Number(n)/255)
          .map(n => n <= .04045 ? n/12.92 : ((n+.055)/1.055)**2.4)
          .reduce((sum,n,i) => sum+n*[.2126,.7152,.0722][i],0);
        const style = getComputedStyle(button);
        if (style.backgroundColor.startsWith('rgba')) return 0;
        const ink = luminance(style.color), paper = luminance(style.backgroundColor);
        return (Math.max(ink,paper)+.05)/(Math.min(ink,paper)+.05);
      });
      assert(contrast >= 4.5, theme + ' Skills footer lock, focused=' + focused);
    }
  }
  await page.evaluate(() => {
    document.body.dataset.page='sitemap';
    document.querySelector('main').innerHTML='<div class="sitemap-grid">' +
      '<a class="sitemap-entry" href="#main" style="display:grid;grid-template-columns:24px 1fr 16px">' +
      '<span class="row-number">01</span><div><h3>Chapter</h3><p>Summary</p></div>' +
      '<span aria-hidden="true">→</span></a></div>';
  });
  assert(await page.locator('.sitemap-entry').evaluate(row => {
    const [number, text, arrow] = [...row.children].map(n => n.getBoundingClientRect());
    return number.height < 55 && number.right < arrow.left && text.top >= number.bottom - 1 &&
      text.left <= number.left + 1 && text.right >= arrow.right - 1;
  }), 'the map number stays on one line above the enlarged title');
}

async function availableTabs(page, url) {
  await page.goto(url);
  await page.locator('.pf-trigger').waitFor();
  const input = page.locator('.pf-input'), result = page.locator('.pf-option');
  await page.setViewportSize({width:390,height:844});
  const driver = await page.context().newCDPSession(page);
  for (const chapter of ['skills','projects']) {
    const skill = chapter === 'skills';
    await page.evaluate(({chapter,skill}) => {
      history.replaceState(null,'',chapter + '.html');
      document.body.dataset.page = chapter;
      const main = document.querySelector('main');
      const group = document.createElement('section');
      if (skill) group.className = 'skills-console';
      else group.setAttribute('data-project-showcase','');
      group.innerHTML = '<div class="' + (skill ? 'skill-roster' : 'showcase-tabs') +
        '" role="tablist" aria-label="Collection"></div>';
      const list = group.firstElementChild;
      window.tabVisits = [];
      for (const [i,name] of ['Initial','Second object','Filtered name','Disabled name','Unrelated name'].entries()) {
        const button = document.createElement('button'), panel = document.createElement('div');
        button.className = skill ? 'skill-index-entry' : 'showcase-tab';
        button.id = 'pick-' + i;
        button.type = 'button';
        button.setAttribute('role','tab');
        button.setAttribute('aria-selected', String(!i));
        button.textContent = String(i + 1);
        if (skill) {
          button.title = name;
          if (i === 1) button.setAttribute('aria-description','Camera and optics');
        } else button.setAttribute('aria-label', '0' + (i + 1) + ' ' + name);
        panel.id = 'pane-' + i;
        panel.setAttribute('role','tabpanel');
        panel.setAttribute('aria-labelledby', i === 4 ? 'another-tab' : button.id);
        button.setAttribute('aria-controls',panel.id);
        if (i === 2) button.hidden = true;
        if (i === 3) button.disabled = true;
        panel.hidden = !!i;
        panel.textContent = 'Unindexed article body';
        button.addEventListener('click', () => {
          window.tabVisits.push(i);
          button.setAttribute('aria-selected','true');
          panel.hidden = false;
        });
        list.append(button);
        group.append(panel);
      }
      main.replaceChildren(group);
    },{chapter,skill});
    const before = page.url();
    await page.keyboard.press('/');
    await input.waitFor();
    await page.locator('.pf-filter').nth(2).click();
    assert.equal(await result.count(),2);
    assert.doesNotMatch((await result.allInnerTexts()).join(' '),/Filtered name|Disabled name|Unrelated name|Unindexed/);
    await input.fill(skill ? 'optics' : 'second object');
    assert.equal(await result.count(),1);
    await input.press('Enter');
    assert(await focus(page,'#pick-1'));
    assert.equal(page.url(),before);
    await page.keyboard.press('/');
    await input.fill('initial');
    await page.locator('#pick-0').evaluate(tab => tab.setAttribute('aria-controls','pane-1'));
    await input.press('Enter');
    assert.deepEqual(await page.evaluate(() => window.tabVisits),[1],'a changed panel must not be activated');

    // Put the result below the first screen. Keep the same selected tab
    // and the visitor's page scale when the finder closes.
    await page.evaluate(() => {
      const group = document.querySelector('main > section');
      group.style.paddingBlock = '125vh';
      document.querySelector('#pick-1').style.cssText = 'width:56px;height:48px;';
    });
    for (const scale of [2,4]) {
      await page.evaluate(() => window.scrollTo({top:0,left:0,behavior:'instant'}));
      await page.keyboard.press('/');
      await input.fill(skill ? 'optics' : 'second object');
      await driver.send('Emulation.setPageScaleFactor',{pageScaleFactor:scale});
      await page.waitForFunction(value => Math.abs(visualViewport.scale - value) < .01, scale);
      await input.press('Enter');
      assert(await page.locator('#pick-1').evaluate(async (tab, scale) => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const box = tab.getBoundingClientRect(), v = visualViewport;
        const top = Math.max(v.offsetTop, document.querySelector('.masthead').getBoundingClientRect().bottom);
        return document.activeElement === tab && Math.abs(v.scale - scale) < .01 &&
          box.left >= v.offsetLeft - 1 && box.right <= v.offsetLeft + v.width + 1 &&
          box.top >= top - 1 && box.bottom <= v.offsetTop + v.height + 1;
      },scale), chapter + ' search result remains visible at ' + scale + 'x');
      assert.equal(page.url(),before);
      await driver.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
    }

    // The page router positions a linked section on history changes. The
    // heading the visitor wanted can be well below that section's start.
    await page.evaluate(() => {
      const group = document.querySelector('main > section');
      group.id = 'deep-section';
      group.insertAdjacentHTML('beforeend','<h3 id="deep-title">Specific result</h3>');
      window.addEventListener('popstate', () => group.scrollIntoView({behavior:'instant'}), {once:true});
    });
    await page.keyboard.press('/');
    await input.fill('Specific result');
    await input.press('Enter');
    assert(await page.locator('#deep-title').evaluate(async heading => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const box = heading.getBoundingClientRect();
      return location.hash === '#deep-section' && document.activeElement === heading &&
        box.top >= document.querySelector('.masthead').getBoundingClientRect().bottom - 1 &&
        box.bottom <= innerHeight + 1;
    }), 'the matched heading stays visible after the section jump');
  }
  await driver.detach();
}

async function keyboardAtZoom(page, url) {
  const driver = await page.context().newCDPSession(page);
  const settle = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const zoom = async scale => {
    await driver.send('Emulation.setPageScaleFactor', {pageScaleFactor:scale});
    await page.waitForFunction(s => Math.abs(visualViewport.scale - s) < .01, scale);
    await settle();
  };
  try {
    // With a rail the next control begins four pixels inside the visible
    // window. On a short phone the header scroll padding can exceed its height.
    for (const [width,height,scale] of [[1024,768,2],[568,320,4]]) {
      await page.setViewportSize({width,height});
      await page.goto(url);
      await page.locator('.pf-trigger').waitFor();
      const before = await page.evaluate(wide => {
        const area = document.querySelector('main');
        area.innerHTML = '<button id="near">Prev</button><button id="edge">Next</button>';
        const layout = wide ? [[312,180],[508,180]] : [[20,84],[20,174]];
        for (const [i,button] of [...area.children].entries()) {
          button.style.cssText = 'position:absolute;top:0;left:0;width:68px;height:46px';
          const origin = button.getBoundingClientRect();
          button.style.left = (layout[i][0] - origin.left) + 'px';
          button.style.top = (layout[i][1] - origin.top) + 'px';
        }
        window.scrollTo({top:0,behavior:'instant'});
        document.getElementById('near').focus({preventScroll:true});
        return getComputedStyle(document.documentElement).scrollPaddingBlockStart;
      },width>1000);
      await zoom(scale);
      for (const [key,id] of [['Tab','edge'],['Shift+Tab','near']]) {
        await page.keyboard.press(key);
        await settle();
        const result = await page.evaluate(() => {
          const target = document.activeElement, r = target.getBoundingClientRect(), v = visualViewport;
          const bar = document.querySelector('.masthead').getBoundingClientRect();
          const rail = bar.width < innerWidth - 2;
          const left = Math.max(v.offsetLeft, rail ? bar.right : 0);
          const top = Math.max(v.offsetTop, rail ? 0 : bar.bottom);
          return {
            id:target.id, scale:v.scale, padding:getComputedStyle(document.documentElement).scrollPaddingBlockStart,
            full:r.left >= left-1 && r.right <= v.offsetLeft+v.width+1 && r.top >= top-1 && r.bottom <= v.offsetTop+v.height+1,
            hit:target.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2))
          };
        });
        assert.deepEqual(result,{id,scale,padding:before,full:true,hit:true},
          key + ' shows the entire control at ' + scale + 'x and restores normal scroll padding');
      }
      await zoom(1);
    }
  } finally {
    await driver.detach();
  }
}

async function verifyFinder(browser, url) {
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, reducedMotion:'reduce',
    isMobile:browser.browserType().name() === 'chromium'});
  const errors = [], network = [], titles = new Set();
  page.on('pageerror', error => errors.push(error.message));
  const input = page.locator('.pf-input'), dialog = page.locator('.pf-dialog'), trigger = page.locator('.pf-trigger');
  const result = page.locator('.pf-option'), chosen = page.locator('.pf-option[aria-selected=true]');
  const tapSearch = async () => {
    await trigger.tap();
    assert(await focus(page, '.pf-input'));
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
    assert.equal(await input.inputValue(), '');
    assert.equal(await result.count(), 16, 'ten pages, five visible headings and one directory shortcut');
  };
  page.setDefaultTimeout(7000);
  try {
    await page.goto(url);
    await trigger.waitFor();
    await page.evaluate(() => {
      document.querySelector('main').insertAdjacentHTML('beforeend',
        '<textarea id="writing"></textarea><div id="rich" contenteditable></div>' +
        '<section hidden id="ignore"><h2>Hidden</h2></section><section id="disabled" inert><h2>Inactive</h2></section>');
      document.querySelector('footer').insertAdjacentHTML('beforeend',
        '<div class="footer-directory"><a data-internal href="equipment.html#flash">Studio flash</a>' +
        '<a data-internal href="equipment.html#flash">Duplicate page fragment</a></div>' +
        '<a data-internal href="https://example.org/sitemap.html">Foreign</a>' +
        '<a data-internal href="sitemap.html" download>Download</a>' +
        '<a data-internal href="sitemap.html" aria-disabled="true">Disabled</a>');
      window.visits = [];
      document.addEventListener('click', event => {
        const link = event.target.closest('a');
        if (!link) return;
        event.preventDefault();
        window.visits.push(link.getAttribute('href'));
      });
    });
    page.on('request', request => {
      if (!request.url().endsWith('/favicon.ico')) network.push(request.resourceType());
    });
    const before = await state(page);
    const languageButtons = page.locator('.languages button[data-language]');
    assert.equal(await page.locator('#main-nav').getAttribute('tabindex'),'-1',
      'the menu links are the tab stops inside a scrollable menu');
    assert(await languageButtons.evaluateAll(buttons => buttons.length === 7 && buttons.every(button =>
      button.lang === button.dataset.language && button.getAttribute('aria-label') && button.title)));
    for (const [code, name] of [['en','EN · English'], ['ru','RU · Русский'], ['th','ไทย']]) {
      assert.equal(await page.locator('.languages button[data-language="' + code + '"]').getAttribute('aria-label'), name);
    }
    await languageButtons.first().focus();
    await page.keyboard.press('ArrowLeft');
    assert(await focus(page, '[data-language="ru"]'));
    await page.keyboard.press('ArrowRight');
    assert(await focus(page, '[data-language="zh-HK"]'));
    await page.keyboard.press('End');
    assert(await focus(page, '[data-language="ru"]'));
    await page.keyboard.press('Home');
    assert(await focus(page, '[data-language="zh-HK"]'));
    assert.equal(await page.locator('html').getAttribute('lang'),'zh-HK','moving focus does not change language');
    const spacing = await page.addStyleTag({content:`
      html { font-size: 200% !important; }
      .languages button { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }
    `});
    try {
      for (const [width, height] of [[320,568], [568,320], [896,414]]) {
        await page.setViewportSize({width, height});
        const labels = await languageButtons.evaluateAll(buttons => buttons.map(button => {
          const target = button.getBoundingClientRect(), text = document.createRange();
          text.selectNodeContents(button);
          const label = text.getBoundingClientRect();
          const fits = target.width >= 43.9 && target.height >= 43.9 && target.left >= -1 && target.right <= innerWidth + 1 &&
            label.width > 0 && label.left >= target.left - 1 && label.right <= target.right + 1;
          return {lang:button.lang, top:target.top, button:target.width, text:label.width, fits};
        }));
        assert(labels.length === 7 && labels.every(item => item.fits && item.top === labels[0].top),
          'enlarged and spaced language labels must fit on ' + width + 'px ' + JSON.stringify(labels));
      }
    } finally { await spacing.evaluate(style => style.remove()); }
    const menuNames = [];
    const layouts = [[390,844], [667,375], [320,568], [740,360], [741,360], [624,360], [360,780]];
    for (const [index, language] of languages.entries()) {
      const [width,height] = layouts[index];
      await page.setViewportSize({width,height});
      await page.locator('[data-language="'+language+'"]').tap();
      const geometry = await page.locator('.masthead').evaluate(header => {
        const buttons = [...header.querySelectorAll('button')].map(button => button.getBoundingClientRect());
        const languages = [...header.querySelectorAll('.languages button')];
        return buttons.every(r => r.width >= 43.9 && r.height >= 43.9 && r.left >= -1 && r.right <= innerWidth + 1) &&
          new Set(languages.map(n => n.getBoundingClientRect().y)).size === 1 && document.documentElement.scrollWidth <= innerWidth + 1;
      });
      assert(geometry, 'touch controls fit on '+width+'px');
      const names = await page.locator('#main-nav a > span[data-i18n]').allTextContents();
      assert.equal(names.length, 8);
      menuNames.push(names);
      await page.locator('.menu-toggle').tap();
      assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'true');
      assert(await page.locator('.nav-index').evaluateAll(numbers => numbers.every(number => {
        const text = document.createRange();
        text.selectNodeContents(number);
        return text.getClientRects().length === 1;
      })), 'chapter numbers fit on one line');
      await tapSearch();
      assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'false');
      titles.add(await dialog.getAttribute('aria-label'));
      const expected = await page.locator('#main-nav a').last().getAttribute('href');
      await input.fill(words[index]);
      assert.equal(await result.count(), 1, language+' matches a chapter in its own language');
      assert.equal(await chosen.locator('.pf-symbol').textContent(), '08');
      assert.equal(await chosen.getAttribute('id'), await input.getAttribute('aria-activedescendant'));
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => window.visits.pop()), expected, 'dispatches through the real translated link');
      assert.equal(await dialog.isVisible(), false);
      assert.equal(await input.inputValue(), '');
      assert.equal(await result.count(), 0);
    }
    assert.equal(titles.size, 7);
    // A query can come from another language, or from copying a menu
    // entry with its number. The result must keep the current UI language.
    await tapSearch();
    const mismatches = await page.evaluate(names => {
      const field = document.querySelector('.pf-input');
      const expected = [...document.querySelectorAll('#main-nav a > span[data-i18n]')].map(n => n.textContent);
      const wrong = [];
      function check(q, index) {
        field.value = q;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        const first = document.querySelector('.pf-option');
        if (first?.querySelector('.pf-label')?.textContent !== expected[index] ||
            field.getAttribute('aria-activedescendant') !== first.id) wrong.push(q);
      }
      for (const locale of names) locale.forEach((name, i) => {
        check(name, i);
        check(String(i + 1).padStart(2, '0') + name.replaceAll(' ', ''), i);
      });
      for (const q of ['第 ６ 章', '第六章', 'Chapter 06', '제6장', 'บทที่ 6', 'Глава 6']) check(q, 5);
      return wrong;
    }, menuNames);
    assert.deepEqual(mismatches, []);
    await input.fill('STEM實驗室');
    const translated = await page.locator('#main-nav a').last().getAttribute('href');
    await input.press('Enter');
    assert.equal(await page.evaluate(() => window.visits.pop()), translated);
    await tapSearch();
    await page.locator('.pf-filter').nth(2).click();
    await input.fill('第七章');
    assert.equal(await result.count(), 0, 'a chapter match cannot override This page');
    await input.press('Escape');
    // Keep the final result in view as large text reflows. The Russian
    // shortcuts used to spill out of the footer on a tablet at 200%.
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.setViewportSize({width:1366,height:900});
    await tapSearch();
    const finalId = await result.last().getAttribute('id');
    await input.press('ArrowUp');
    for (const [width, height] of [[320,568], [820,612], [621,521], [667,246], [1366,900]]) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(() => {
        const panel = document.querySelector('.pf-dialog');
        return parseFloat(panel.style.getPropertyValue('--pf-height')) === window.visualViewport.height;
      });
      assert.equal(await input.getAttribute('aria-activedescendant'), finalId);
      assert(await chosen.evaluate(row => {
        const panel = row.closest('dialog'), list = row.parentElement.getBoundingClientRect();
        const item = row.getBoundingClientRect();
        return panel.scrollWidth <= panel.clientWidth + 1 &&
          Math.min(list.bottom, item.bottom) - Math.max(list.top, item.top) >= Math.min(list.height, item.height) - 1;
      }), 'selected result and search footer fit after resizing to ' + width);
    }
    assert(await dialog.locator('.pf-hints').isVisible(), 'wide layouts keep the keyboard guide');
    const list = dialog.locator('.pf-list');
    await list.dispatchEvent('wheel', {deltaY:-180});
    await list.evaluate(node => { node.scrollTop = 0; });
    await page.setViewportSize({width:820,height:612});
    await page.waitForFunction(() => document.querySelector('.pf-dialog').style.getPropertyValue('--pf-height') === '612px');
    assert.equal(await list.evaluate(node => node.scrollTop), 0, 'resizing respects a manual scroll');
    await input.press('ArrowDown');
    await input.press('ArrowUp');
    assert(await list.evaluate(node => node.scrollTop > 0), 'reached the end of a long list');
    await input.press('Escape');
    assert(await focus(page, '.pf-trigger'));
    await tapSearch();
    assert.equal(await chosen.getAttribute('id'), await result.first().getAttribute('id'));
    assert.equal(await list.evaluate(node => node.scrollTop), 0, 'a fresh search starts at the visible first choice');
    await input.press('Escape');

    // A short landscape screen at 200% text used to leave a 32px scroll
    // port for links taller than 90px. Exercise both ends of the menu.
    for (const [width, height] of [[320,568], [480,320], [568,320], [624,320], [741,390]]) {
      await page.setViewportSize({width,height});
      const toggle = page.locator('.menu-toggle');
      await toggle.focus();
      await page.keyboard.press('Enter');
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      const links = page.locator('#main-nav a');
      for (let i = 0; i < await links.count(); i++) {
        await page.keyboard.press('Tab');
        assert(await links.nth(i).evaluate(link => {
          const item = link.getBoundingClientRect(), box = link.closest('nav').getBoundingClientRect();
          const toolbar = document.querySelector('.menu-toggle').getBoundingClientRect();
          const hit = document.elementFromPoint(item.x+item.width/2, item.y+item.height/2);
          return document.activeElement === link && link.contains(hit) && toolbar.top >= 0 &&
            item.top >= box.top-1 && item.bottom <= Math.min(innerHeight, box.bottom)+1 &&
            item.height >= 44 && document.documentElement.scrollWidth <= innerWidth+1;
        }), 'entire active link '+(i+1)+' visible at '+width+'px with large text');
      }
      await toggle.tap();
    }
    await page.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
    await page.setViewportSize({width:360,height:780});
    const driver = await page.context().newCDPSession(page);
    const toggle = page.locator('.menu-toggle'), chapters = page.locator('#main-nav a');
    await toggle.focus();
    await page.keyboard.press('Enter');
    for (let i = 0; i < await chapters.count(); i++) await page.keyboard.press('Tab');
    // Preserve the last focused chapter when a pinch changes the available
    // columns. Check the actual text, including long translated names.
    for (const scale of [2,4,1]) {
      await driver.send('Emulation.setPageScaleFactor', {pageScaleFactor:scale});
      await page.waitForFunction(value => Math.abs(visualViewport.scale - value) < .01, scale);
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      assert(await chapters.last().evaluate(link => {
        const {offsetLeft:x, offsetTop:y, width, height} = visualViewport;
        const inside = r => r.left >= x-1 && r.top >= y-1 && r.right <= x+width+1 && r.bottom <= y+height+1;
        const toolbar = document.querySelector('.menu-toggle').getBoundingClientRect();
        const box = link.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(link.querySelector('span[data-i18n]'));
        const hit = document.elementFromPoint(box.x+box.width/2, box.y+box.height/2);
        return document.activeElement === link && link.contains(hit) && inside(toolbar) && inside(box) &&
          inside(text.getBoundingClientRect()) && toolbar.bottom <= box.top+1;
      }), 'last chapter and Close stay in view at '+scale+'x');
    }
    await page.locator('main a[href]').first().focus();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false', 'leaving the header reveals the page');
    assert(!await page.locator('.masthead').evaluate(h => h.hasAttribute('data-pf-menu')));

    await tapSearch();
    // Pinch zoom narrows the visual viewport while CSS breakpoints and the
    // layout viewport retain their original width.
    await input.fill('STEM');
    for (const scale of [2,3,1]) {
      await driver.send('Emulation.setPageScaleFactor', {pageScaleFactor:scale});
      await page.waitForFunction(value => Math.abs(visualViewport.scale - value) < .01, scale);
      await page.waitForFunction(() => {
        const panel = document.querySelector('.pf-dialog');
        return Math.abs(parseFloat(panel.style.getPropertyValue('--pf-height')) - visualViewport.height) < 1;
      });
      assert(await dialog.evaluate(panel => {
        const {offsetLeft, offsetTop, width, height} = visualViewport;
        return ['.pf-input','.pf-clear','.pf-close','.pf-option[aria-selected=true]'].every(selector => {
          const node = panel.querySelector(selector), box = node.getBoundingClientRect();
          return box.width >= 24 && box.height >= 24 && box.left >= offsetLeft - 1 && box.top >= offsetTop - 1 &&
            box.right <= offsetLeft + width + 1 && box.bottom <= offsetTop + height + 1;
        });
      }), 'input, Clear, Close and the chosen result fit at ' + scale + 'x');
    }
    await driver.detach();
    for (const [number, terms] of Object.entries({
      '04': ['３Ｄ模型','終末地'],
      '05': ['網頁設計','web design','网页设计','ウェブデザイン','웹 디자인','การออกแบบเว็บ','веб-дизайн',
        '網站設計','网 站 设计','website design','projects'],
      '06': ['攝影','Photography','摄影','写真','사진','ภาพถ่าย','Фотография','cosplay'],
      '07': ['Nikon D5300','攝影器材','摄影器材'],
      '08': ['STEM 創作','STEM projects','STEM 创作','STEM 作品','STEM 프로젝트','โครงการ STEM','проекты STEM',
        'ＳＴＥＭ創作','Tello EDU','無人機編程'],
      '09': ['電郵','聯絡我','联系我','聯繫我','contact me'],
    })) {
      for (const term of terms) {
        await input.fill(term);
        assert.equal(await chosen.locator('.pf-symbol').textContent(), number, term);
      }
    }
    await input.fill('ＦＬＡＳＨ studio');
    assert.deepEqual(await chosen.locator('mark').allTextContents(), ['Studio','flash'],
      'separate search terms keep the label in its original case and order');
    await input.fill('studio flash');
    assert.equal(await result.count(), 1);
    await result.first().tap();
    assert.match(await page.evaluate(() => window.visits.pop()), /equipment\.html\?lang=ru#flash$/);
    await tapSearch();
    await page.keyboard.press('Shift+Tab');
    assert(await focus(page, '.pf-filter:last-child'));
    await page.keyboard.press('Tab');
    assert(await focus(page, '.pf-input'));
    await page.keyboard.press('ArrowUp');
    assert.equal(await chosen.getAttribute('id'), await result.last().getAttribute('id'));
    await page.keyboard.press('ArrowDown');
    assert.equal(await chosen.getAttribute('id'), await result.first().getAttribute('id'));
    await input.fill('<img src="example.invalid">');
    assert.equal(await result.count(), 0);
    assert.equal(await dialog.locator('img').count(), 0);
    assert.equal(await input.getAttribute('aria-activedescendant'), null);
    assert(await page.locator('.pf-empty').isVisible());
    await page.locator('.pf-clear').tap();
    await input.fill('STEM');
    assert.equal(await chosen.locator('mark').count(), 1);
    await page.locator('.pf-close').tap();
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');

    for (const shortcut of ['/', 'Control+k', 'Meta+k']) {
      await trigger.focus();
      await page.keyboard.press(shortcut);
      assert(await focus(page, '.pf-input'));
      await page.keyboard.press('Escape');
      assert(await focus(page, '.pf-trigger'));
    }
    await filmFocus(page);
    for (const selector of ['#writing', '#rich']) {
      await page.locator(selector).focus();
      await page.keyboard.press('/');
      assert.equal(await dialog.isVisible(), false);
    }
    await trigger.focus();
    await trigger.dispatchEvent('keydown',{key:'/', isComposing:true});
    assert.equal(await dialog.isVisible(), false);
    await tapSearch();
    await input.dispatchEvent('keydown',{key:'Enter', isComposing:true});
    assert(await dialog.isVisible());
    await page.locator('.pf-filter').nth(1).click();
    assert.equal(await result.count(),11);
    await page.locator('.pf-filter').nth(2).click();
    assert.equal(await result.count(),5);
    await page.setViewportSize({width:667,height:206});
    await page.waitForFunction(() => document.querySelector('.pf-dialog').hasAttribute('data-compact'));
    assert(await result.first().evaluate(node => {
      const r = node.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    }));
    await page.setViewportSize({width:390,height:844});
    await result.first().tap();
    assert.equal(new URL(page.url()).hash, '#selected-work');
    assert(await focus(page, '#home-lunar-title'));
    assert(await page.evaluate(() => document.querySelector('#home-lunar-title').getBoundingClientRect().top >=
      document.querySelector('.masthead').getBoundingClientRect().bottom - 1), 'a sticky header does not cover the heading');

    await tapSearch();
    await input.fill('08');
    await page.evaluate(() => document.querySelector('#main-nav a:last-child').setAttribute('href','https://example.org/stem.html'));
    await page.keyboard.press('Enter');
    assert.deepEqual(await page.evaluate(() => window.visits), [], 'changed target must not be visited');
    await trigger.tap();
    await input.fill('STEM 創作');
    assert.equal(await result.count(), 0, 'a welcome phrase cannot add a missing chapter link');
    await input.fill('第八章');
    assert.equal(await result.count(), 0, 'a number cannot create a missing chapter link');
    await input.press('Escape');
    await page.evaluate(() => {
      document.querySelector('#main-nav a:last-child').setAttribute('href','stem.html');
      for (let i = 0; i < 8; i++) document.dispatchEvent(new Event('portfolio:navigated'));
    });
    assert.equal(await trigger.count(), 1);
    assert.equal(await dialog.count(), 1);
    await tapSearch();
    await input.fill('work');
    await page.evaluate(() => document.documentElement.classList.add('portfolio-session-checking'));
    assert.equal(await dialog.isVisible(), false);
    assert.equal(await input.inputValue(), '');
    assert.equal(await result.count(), 0);
    assert.deepEqual(await state(page), before, 'the finder never stores the search or results');
    assert.deepEqual(network, [], 'no network access while typing or browsing');
    await olderDirectory(page);
    await availableTabs(page,url);
    await keyboardAtZoom(page,url);
    assert.deepEqual(errors, []);
    console.log('PASS local portfolio search in seven languages, touch, keyboard, session cleanup and private navigation');
  } finally {
    await page.close();
  }
}
module.exports = verifyFinder;
