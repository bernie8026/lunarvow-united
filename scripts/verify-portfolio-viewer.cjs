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
  await page.keyboard.press('0');
  assert.equal(await control('reset').textContent(), '100%');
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
