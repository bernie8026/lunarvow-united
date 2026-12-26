'use strict';
// Synthetic catalogue for verify-human-check. All keys are local to a run.
const { createCipheriv, randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const html = '<div class="about-now" data-profile-now="1"><div data-now-lang="zh-HK">' +
  '<div class="now-leisure"><div class="now-shelf"><ul><li><bdi>Example</bdi></li></ul></div>' +
  '<div class="now-play"><ul><li><bdi>Example</bdi></li></ul></div></div></div></div>';

function prepare(source) {
  const key = randomBytes(32);
  fs.writeFileSync(path.join(source,'assets/library-access.bin'),key);
  return folder => {
    const dir = path.join(folder,'assets/library');
    fs.mkdirSync(dir,{recursive:true});
    function write(id,content) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm',key,iv);
      cipher.setAAD(Buffer.from('assets/library/' + id + '.bin'));
      fs.writeFileSync(path.join(dir,id + '.bin'), Buffer.concat([
        Buffer.from('LVG1'),iv,cipher.update(content),cipher.final(),cipher.getAuthTag()
      ]));
      return id;
    }
    const text = s => Object.fromEntries(['en','zh-HK','zh-CN','ja','ko','ru','th'].map(lang => [lang,s]));
    const image = () => write(randomBytes(12).toString('hex'),
      Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvB8ABAAdQqI4Ur/+BiOh/AAA=','base64'));
    // A small silent, first-party reference film stands in for a preview.
    const video = write(randomBytes(12).toString('hex'),
      fs.readFileSync(path.join(folder,'assets/references/studio-lighting-demo.mp4')));
    const entry = {
      names:text('Example'), genre:text('Puzzle'), summary:text('A synthetic puzzle.'), studio:text('Studio'),
      kind:'games', steam:'Example', playing:true, cover:image(), art:[image(),image()], minutes:null
    };
    write('catalog',JSON.stringify({version:1,entries:[
      {...entry,video}, {...entry,names:text('Practice'),steam:'',playing:false,cover:image(),minutes:90}
    ]}));
    key.fill(0);
  };
}

async function exercise(page) {
  const cards = page.locator('.gl-card');
  await cards.first().waitFor();
  assert.equal(await cards.count(),2);
  assert(!await page.locator('.now-leisure').isVisible());
  assert.equal(await page.locator('.gl-feature-name').textContent(),'Example');
  assert.equal(await page.locator('.gl-toggle').getAttribute('data-icon'),'play');
  assert.equal(await page.locator('.gl-film').count(),0,'reduced motion keeps previews still');
  const film = await page.evaluate(async () => {
    const catalogue = await (await fetch('assets/library/catalog.bin')).json();
    const resource = 'assets/library/' + catalogue.entries[0].video + '.bin';
    const r = await fetch(resource,{headers:{Range:'bytes=4-7'}});
    return [r.status,r.headers.get('Content-Type'),r.headers.get('Cache-Control'),await r.text()];
  });
  assert.deepEqual(film,[206,'video/mp4','no-store','ftyp']);
  await cards.first().click();
  assert.equal(await page.locator('#gl-detail .gl-toggle:visible').count(),1);
  await page.waitForFunction(() => document.querySelector('#gl-detail .gl-art img')?.naturalWidth > 0);
  assert.equal(await page.locator('.gl-duration').textContent(),'-');
  const src = await page.locator('.gl-art img').getAttribute('src');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(first => {
    const img = document.querySelector('.gl-art img');
    return img?.naturalWidth && img.src !== first;
  }, src);
  await page.keyboard.press('PageDown');
  assert.equal(await page.locator('#gl-name').textContent(),'Practice');
  assert.equal(await page.locator('#gl-detail .gl-toggle:visible').count(),0,'old entries keep their art controls');
  assert.equal(await page.locator('.gl-duration').textContent(),'1.5 hours');
  await page.keyboard.press('Escape');
  await page.locator('#gl-detail').waitFor({state:'detached'});
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Practice');
  await page.locator('.gl-tab').nth(2).click();
  assert.equal(await cards.count(),1);
  assert.equal(await page.evaluate(() => fetch('assets/library-access.bin').then(r=>r.status)),404);
}
module.exports = {html,prepare,exercise};
