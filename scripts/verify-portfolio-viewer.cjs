'use strict';
// Exercise the real presentation script on the reference-media test server.
// The host runner rejects all requests outside the loopback fixture.
const assert = require('node:assert/strict');

async function viewerInteractions(page, chapter) {
  const opener = page.locator('[data-reference-media] .pv-launch:visible').first();
  const dialog = page.locator('dialog.pv-viewer[open]');
  const control = action => dialog.locator('[data-pv="' + action + '"]');
  const image = dialog.locator('.pv-image');
  const loaded = async () => {
    await image.waitFor({state:'visible'});
    await image.evaluate(node => node.decode());
    assert(await image.getAttribute('alt'));
    assert.equal(await dialog.locator('[aria-busy="true"]').count(), 0);
  };
  const verifyExit = async () => {
    await dialog.waitFor({state:'detached'});
    assert.equal(await page.locator('.portfolio-viewing, .pv-viewer').count(), 0);
  };
  const series = chapter !== 'equipment';
  const original = page.url();
  await page.setViewportSize({width:390, height:844});
  await page.evaluate(() => window.__fixtureLanguage('zh-HK'));
  if (chapter === 'photography') {
    await opener.focus();
    await page.keyboard.press('ArrowRight');
    assert(await page.locator('[data-ref-photo-slide="1"] .pv-launch').evaluate(node => node === document.activeElement));
    await page.keyboard.press('Home');
  }
  await opener.click();
  await loaded();
  assert(await control('close').evaluate(node => node === document.activeElement));
  assert.equal(await control('next').isVisible(), series);
  assert.equal(await control('overview').isVisible(), series);
  assert(await dialog.locator('.pv-attribution').textContent());
  assert.equal(await control('close').getAttribute('aria-label'), '關閉');
  await page.evaluate(() => window.__fixtureLanguage('en'));
  assert.equal(await control('close').getAttribute('aria-label'), 'Close');
  assert.match(await opener.getAttribute('aria-label'), /^View full image/);
  await control('info').click();
  assert.equal(await dialog.locator('#pv-details').isVisible(), false);
  await control('info').click();
  assert.equal(await dialog.locator('#pv-details').isVisible(), true);
  const source = await image.getAttribute('src');
  await page.keyboard.press('=');
  await page.keyboard.press('=');
  assert.equal(await control('reset').textContent(), '200%');
  await page.keyboard.press('ArrowRight');
  assert.equal(await image.getAttribute('src'), source, 'an enlarged image pans in place');
  if (series) {
    const layout = () => page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    if (chapter === 'photography') {
      const crop = () => image.evaluate(node => {
        const plane = node.closest('.pv-plane');
        const fit = Math.min(plane.clientWidth / node.naturalWidth, plane.clientHeight / node.naturalHeight);
        const transform = new DOMMatrixReadOnly(getComputedStyle(node).transform);
        return {point:transform.e / (fit * transform.a), fit, zoom:transform.a};
      });
      const before = await crop();
      assert(before.point < -1);
      await page.setViewportSize({width:320, height:640});
      await layout();
      const small = await crop();
      assert(small.fit < before.fit);
      assert.equal(small.zoom, before.zoom);
      assert(Math.abs(small.point - before.point) < 1, 'keep the chosen detail centred after resizing');
      // Landscape can force a narrow photo to the centre. Remember the
      // requested crop when there is space to return to it in portrait.
      await page.setViewportSize({width:390, height:844});
      await layout();
      await page.mouse.move(110, 220);
      await page.mouse.down();
      await page.mouse.move(145, 215);
      await layout();
      const dragged = await crop();
      assert(dragged.point > before.point);
      await page.setViewportSize({width:844, height:390});
      await layout();
      await page.mouse.move(146, 215);
      await page.mouse.up();
      await page.setViewportSize({width:390, height:844});
      await layout();
      assert(Math.abs((await crop()).point - dragged.point) < 1, 'rotation cancels stale drag coordinates');
      await page.mouse.move(145, 215);
      await page.mouse.down();
      await page.mouse.move(110, 220);
      await page.mouse.up();
      await layout();
      assert(Math.abs((await crop()).point - before.point) < 1, 'the next drag uses the new frame');
    }
    const position = await image.evaluate(node => node.style.transform);
    await control('overview').click();
    const tiles = dialog.locator('.pv-tile');
    assert.equal(await tiles.count(), 3);
    assert.equal(await dialog.locator('#pv-heading').innerText(), 'Image overview');
    assert(await tiles.first().evaluate(n => n.getAttribute('aria-current') === 'true' && n === document.activeElement));
    assert.equal(await dialog.locator('.pv-plane').isVisible(), false);
    await page.keyboard.press('End');
    assert(await tiles.last().evaluate(n => n === document.activeElement));
    if (chapter === 'photography') {
      const board = dialog.locator('.pv-board');
      const focusedInView = () => tiles.last().evaluate(tile => {
        const row = tile.getBoundingClientRect(), box = tile.closest('.pv-board').getBoundingClientRect();
        return document.activeElement === tile && row.top >= box.top && row.bottom <= box.bottom;
      });
      await page.setViewportSize({width:844, height:390});
      await layout();
      assert(await focusedInView(), 'rotation keeps the focused thumbnail in view');
      assert.equal(await tiles.first().getAttribute('aria-current'), 'true', 'focus does not change the photo');
      await board.evaluate(node => {
        node.dispatchEvent(new WheelEvent('wheel', {deltaY:-300, bubbles:true}));
        node.scrollTop = 0;
      });
      await page.setViewportSize({width:844, height:360});
      await layout();
      assert.equal(await board.evaluate(node => node.scrollTop), 0, 'respect a manual scroll');
      await page.keyboard.press('End');
      assert(await focusedInView(), 'the next navigation key resumes following focus');
      await page.setViewportSize({width:390, height:844});
      await layout();
    }
    await page.evaluate(() => window.__fixtureLanguage('zh-HK'));
    assert.equal(await dialog.locator('#pv-heading').innerText(), '圖片總覽');
    assert(await tiles.last().evaluate(n => n === document.activeElement));
    await page.keyboard.press('Tab');
    assert(await control('back').evaluate(n => n === document.activeElement));
    await page.keyboard.press('Escape');
    assert(await control('overview').evaluate(n => n === document.activeElement));
    assert.equal(await tiles.count(), 0, 'leaving the overview releases its images');
    assert.equal(await image.evaluate(node => node.style.transform), position, 'browsing preserves the zoom and pan');
    await page.evaluate(() => window.__fixtureLanguage('en'));
    await control('overview').click();
    await page.keyboard.press('ArrowRight');
    assert(await tiles.nth(1).evaluate(n => n === document.activeElement));
    await page.keyboard.press('Enter');
    await loaded();
    assert.equal(await control('reset').textContent(), '100%');
    assert.notEqual(await image.getAttribute('src'), source);
    assert(!/\/preview-/.test(await image.getAttribute('src')), 'open the full plate');
    await page.keyboard.press('Home');
    await loaded();
    assert.equal(await image.getAttribute('src'), source);
  }
  await page.keyboard.press('0');
  assert.equal(await control('reset').textContent(), '100%');
  if (chapter === 'photography') {
    const burst = await dialog.evaluate(async dialog => {
      const plane = dialog.querySelector('.pv-plane');
      const image = dialog.querySelector('.pv-image');
      const reset = dialog.querySelector('[data-pv="reset"]');
      const box = plane.getBoundingClientRect();
      let transforms = 0, percentages = 0;
      const changes = new MutationObserver(list => {
        for (const entry of list) {
          if (entry.target === image) transforms++;
          if (entry.target === reset) percentages++;
        }
      });
      changes.observe(image, {attributes:true, attributeFilter:['style']});
      changes.observe(reset, {childList:true});
      const wheel = () => plane.dispatchEvent(new WheelEvent('wheel', {
        deltaY:-12, clientX:box.x + box.width / 2, clientY:box.y + box.height / 2,
        bubbles:true, cancelable:true
      }));
      const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      for (let i=0; i<40; i++) wheel();
      await paint();
      const result = [transforms, percentages, reset.textContent];
      changes.disconnect();
      wheel();
      reset.click();
      await paint();
      return [...result, reset.textContent];
    });
    assert.deepEqual(burst, [1, 1, Math.round(Math.exp(480/360) * 100) + '%', '100%'],
      'apply every wheel delta in one paint and let reset supersede pending input');
  }
  if (series) {
    await page.keyboard.press('ArrowRight');
    await loaded();
    assert.notEqual(await image.getAttribute('src'), source);
    assert.match(await dialog.locator('.pv-count').textContent(), /^2 \/ /);
  }
  await page.setViewportSize({width:667, height:375});
  const fits = await dialog.locator('button:visible').evaluateAll(nodes => nodes.every(node => {
    const r = node.getBoundingClientRect();
    return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 &&
      r.width >= 44 && r.height >= 44;
  }));
  assert(fits, chapter + ' keeps touch targets usable in landscape');
  await page.keyboard.press('Escape');
  await verifyExit();
  assert(await page.evaluate(() => document.activeElement.matches('.pv-launch:enabled')));
  if (chapter === 'photography') {
    assert.equal(await page.locator('[data-ref-photo-select="1"]').getAttribute('aria-pressed'), 'true');
    assert(await page.locator('[data-ref-photo-slide="1"] .pv-launch').evaluate(n => n === document.activeElement),
      'continue navigating from the photo selected in the viewer');
    await page.keyboard.press('Home');
    // A failed image must be recoverable without leaving the open viewer.
    const inline = page.locator('[data-ref-photo-slide]:visible > img');
    await inline.evaluate(node => { node.src = 'data:image/png;base64,AA=='; });
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-ref-photo-slide]:not([hidden]) > img');
      return node.complete && !node.naturalWidth;
    });
    await opener.click();
    await control('retry').waitFor();
    await inline.evaluate(async (node, src) => { node.src = src; await node.decode(); }, source);
    await control('retry').click();
    await loaded();
    await control('close').click();
    await verifyExit();
  }
  await opener.click();
  await loaded();
  if (series) await control('overview').click();
  await page.evaluate(() => document.documentElement.classList.add('portfolio-session-checking'));
  await verifyExit();
  await page.evaluate(() => document.documentElement.classList.remove('portfolio-session-checking'));
  assert.equal(page.url(), original, 'the viewer does not change the route');
  await page.setViewportSize({width:1440, height:1000});
}

async function viewerNavigation(page) {
  await page.locator('[data-reference-media] .pv-launch:visible').first().click();
  await page.locator('dialog.pv-viewer[open]').waitFor();
  await page.evaluate(() => window.__fixtureNavigate('about'));
  assert.equal(await page.locator('.portfolio-viewing, .pv-viewer, .pv-launch, [data-pv-frame]').count(), 0);
}

module.exports = { viewerInteractions, viewerNavigation };
