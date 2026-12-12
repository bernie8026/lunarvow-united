'use strict';
const assert = require('node:assert/strict');

// Cover both the original linear project card and the split copy / preview.
// Only synthetic titles, artwork and routes are used here.
module.exports = async function verifyHomeLayout(browser, url, locales) {
  const page = await browser.newPage({ viewport: {width:390, height:844}, hasTouch:true, reducedMotion:'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(url);
    await page.locator('[data-portfolio-identity]').waitFor();
    await page.evaluate(() => {
      const footer = document.querySelector('.footer');
      const group = document.createElement('section');
      group.className = 'footer-directory-group';
      group.innerHTML = '<h2>Directory</h2><a data-internal href="projects.html">Projects</a>';
      footer.prepend(group);
      const lock = document.createElement('button');
      lock.className = 'site-lock';
      lock.textContent = 'Repeat verification';
      footer.querySelector('.footer-links').append(lock);
    });
    for (const split of [false, true]) {
      if (split) await page.evaluate(() => {
        const section = document.querySelector('#selected-work');
        const preview = section.querySelector('.home-browser');
        const copy = document.createElement('div');
        copy.className = 'home-section-copy';
        while (section.firstChild !== preview) copy.append(section.firstChild);
        copy.querySelector('.home-lead').classList.add('home-feature-description');
        section.prepend(copy);
        section.classList.add('home-lunar');
      });
      for (const [width, height, zoom] of [[320,568,100], [390,844,100], [390,844,200], [1024,768,100]]) {
        await page.setViewportSize({width, height});
        await page.evaluate(size => { document.documentElement.style.fontSize = size + '%'; }, zoom);
        for (const locale of locales) {
          await page.evaluate(lang => document.querySelector('[data-language="' + lang + '"]').click(), locale);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          const shape = await page.evaluate(() => {
            const rect = selector => document.querySelector(selector).getBoundingClientRect();
            const buttons = [...document.querySelectorAll('[data-identity-page]')].map(a => a.getBoundingClientRect());
            const work = rect('#selected-work');
            const image = rect('#selected-work .home-browser img');
            return {
              language: document.documentElement.lang,
              fits: document.documentElement.scrollWidth <= innerWidth + 1 &&
                image.left >= work.left - 1 && image.right <= work.right + 1 && image.width > 0,
              actions: buttons.length === 3 && buttons.every((r, i) => r.height >= 44 && r.width >= 44 &&
                r.left >= 0 && r.right <= innerWidth + 1 && buttons.slice(i + 1).every(b =>
                  b.left >= r.right || b.right <= r.left || b.top >= r.bottom || b.bottom <= r.top)),
              rows: buttons[1].bottom > buttons[2].top && buttons[2].bottom > buttons[1].top,
              footer: [...document.querySelectorAll('.footer-directory-group a,.footer-links a,.site-lock')]
                .every(n => n.getBoundingClientRect().height >= 44),
              slides: [...document.querySelectorAll('[data-slide-to], [data-carousel-pause], .hero-project-link')]
                .every(n => n.getBoundingClientRect().height >= 44 && n.scrollWidth <= n.clientWidth + 2),
              imageTop:image.top + scrollY,
            };
          });
          const label = [locale, width, zoom, split].join(' / ');
          assert.equal(shape.language, locale);
          assert(shape.fits && shape.actions && shape.footer && shape.slides, label + ' ' + JSON.stringify(shape));
          if (width === 320) assert(shape.rows, label + ' secondary links share a row');
          if (split && width === 390 && zoom === 100 && locale === 'zh-HK') {
            assert(shape.imageTop < height - 90, label + ' the first project preview is visible');
          }
        }
      }
    }
    await page.setViewportSize({width:390,height:844});
    for (const colorScheme of ['light','dark']) {
      await page.emulateMedia({forcedColors:'active', colorScheme});
      if (!await page.evaluate(() => matchMedia('(forced-colors:active)').matches)) continue;
      for (const [lang, slide] of [['en',1],['zh-HK',2]]) {
        await page.locator('[data-language="' + lang + '"]').tap();
        await page.locator('[data-slide-to="' + slide + '"]').tap();
        const visible = await page.evaluate(() =>
          ['.languages button', '.hero-pagination button'].every(selector => {
            const selected = document.querySelector(selector + '[aria-pressed="true"]');
            const other = document.querySelector(selector + '[aria-pressed="false"]');
            return getComputedStyle(selected).textDecorationLine.includes('underline') &&
              !getComputedStyle(other).textDecorationLine.includes('underline');
          }));
        assert(visible, colorScheme + ' contrast theme keeps the language and slide selection visible');
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
};
