'use strict';
const assert = require('node:assert/strict');

// Small in-memory chapter fixtures. No production text, form endpoints,
// browser clipboard, local files or account data are needed.
function documentFor(page, content) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="assets/industrial.css">
    <link rel="stylesheet" href="assets/portfolio-tools.css">
    <link rel="stylesheet" href="assets/portfolio-viewer.css">
    <style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui}
    main{padding:18px}textarea,input{display:block;width:100%}button{min-height:44px}
    main dialog{width:88%;max-height:80dvh}.masthead{position:sticky;top:0;z-index:50}
    .main-nav[data-open=false]{display:none}</style>
    <script src="assets/portfolio-finder.js" defer></script>
    <script src="assets/chapter-tools.js" defer></script>
    <script src="assets/portfolio-viewer.js" defer></script></head>
    <body data-page="${page}" data-theme="light"><header class="masthead">
    <a class="brand" href="index.html" data-internal>Example</a>
    <button class="menu-toggle" aria-expanded="false">Menu</button>
    <nav id="main-nav" class="main-nav" data-open="false"><a href="education.html" data-internal>
    <span class="nav-index">03</span><span data-i18n="title">Study</span></a></nav>
    <div class="header-tools"><div class="languages"><button data-language="en">EN</button></div>
    <button class="theme-toggle">Theme</button></div></header>
    <main id="main" tabindex="-1" class="${page==='experience'?'experience-neon-page':''}">${content}</main></body></html>`;
}

const contact = `<section class="contact-panel">
  <form id="contact-form"><label>Message<textarea name="message" maxlength="2000" required></textarea></label>
    <button data-form-ready>Prepare</button></form>
  <div id="message-result" hidden><pre id="message-preview" tabindex="0"></pre>
    <button id="copy-message">Copy</button><button id="download-message">Save</button></div>
  </section>
  <script>
    const form=document.getElementById('contact-form'),result=document.getElementById('message-result');
    const preview=document.getElementById('message-preview');
    let last;
    window.exportsMade=0;
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if (!form.elements.message.value.trim()) return;
      last=form.elements.message.value;
      preview.textContent=last;
      result.hidden=false;
      preview.focus();
    });
    for (const button of result.querySelectorAll('button')) button.onclick=()=>window.exportsMade++;
    document.addEventListener('portfolio:language',()=>{
      if(last){preview.textContent=last;result.hidden=false}
    });
  </script>`;

const photo = `<img width="184" height="104" alt="Studio"
  src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='368' height='208'%3E%3C/svg%3E">`;
const education = `<section class="edu-campus"><h2>Campus</h2>
  <figure class="edu-campus-photo"><div class="edu-campus-window">${photo}</div>
    <figcaption>Entrance</figcaption></figure></section>
  <section id="courses"><h2>Courses</h2><div class="edu-course-ledger">
  <details open><summary>Composition</summary><p>First lesson</p></details>
  <details><summary><span>02</span><span>Prototyping</span></summary><p>Second lesson</p></details>
  <details><summary>Studio lighting</summary><p>Third lesson</p></details>
  </div></section>`;

// Model the existing motion switch without loading or decoding a private film.
const experience = `<section class="work-hero">
  <div class="work-art"><video width="160" height="90" muted loop playsinline class="work-film"></video></div>
  <nav class="work-hero-links"><a href="#examples">Examples</a></nav></section>
  <article id="examples" class="work-record"><h2>Practice</h2><div class="work-browser">
    <div class="work-browser-bar">A long title that can wrap onto another line</div>${photo}</div></article>
  <footer class="footer-links"><button class="ambient-toggle">Motion</button></footer>
  <script>
    const film=document.querySelector('.work-film');
    let paused=false;
    Object.defineProperty(film,'paused',{get:()=>paused});
    film.pause=()=>{paused=true};
    film.play=async()=>{paused=false;film.dispatchEvent(new Event('play'))};
    document.querySelector('.ambient-toggle').onclick=()=>{
      if(document.body.classList.toggle('motion-paused'))film.pause();else film.play();
      document.dispatchEvent(new Event('portfolio:motion'));
    };
  </script>`;

const projects = `<section data-filter-zone="projects">
  <input type="search" data-search aria-label="Search">
  <button type="button" data-filter="all" aria-pressed="true">All</button>
  <button type="button" data-filter="one">One</button>
  <p data-result role="status"></p>
  <article class="project-entry" data-filter-item><h2>First</h2>
    <figure class="project-image">${photo}</figure>
    <a href="#original"><figure class="project-image">${photo}</figure></a></article>
  <article class="project-entry" data-filter-item><h2>Second</h2>
    <figure class="gear-flash-image"><span class="flash-picture" style="display:block">${photo}</span>
      <figcaption>Night<button>Preview effect</button></figcaption></figure></article>
  <div data-empty hidden><button data-reset>Reset</button></div>
  </section><dialog aria-label="Details"><div class="dialog-top"><span>Notes</span>
    <button class="dialog-close" data-close>×</button></div><p style="height:1900px">Long sample</p></dialog>
  <script>
    const find=selector=>document.querySelector(selector),search=find('[data-search]'),all=find('[data-filter=all]');
    const only=find('[data-filter=one]'),items=[...document.querySelectorAll('[data-filter-item]')];
    function update() {
      items.forEach((item,i)=>item.hidden=(i>0&&all.getAttribute('aria-pressed')==='false')||!item.textContent.includes(search.value));
      find('[data-empty]').hidden=items.some(n=>!n.hidden);
      find('[data-result]').textContent=String(items.filter(n=>!n.hidden).length);
      document.dispatchEvent(new Event('portfolio:filter'));
    }
    search.oninput=update;
    all.onclick=()=>{all.setAttribute('aria-pressed','true');update()};
    only.onclick=()=>{all.setAttribute('aria-pressed','false');update()};
    find('[data-reset]').onclick=()=>{search.value='';all.click();search.focus()};
    find('[data-close]').onclick=()=>find('dialog').close();
    update();
  </script>`;

async function detailZoom(page) {
  const driver = await page.context().newCDPSession(page);
  const dialog = page.locator('main dialog');
  const paint = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const magnify = async factor => {
    await driver.send('Emulation.setPageScaleFactor', {pageScaleFactor:factor});
    await page.waitForFunction(z => Math.abs(visualViewport.scale - z) < .01, factor);
    await paint();
  };
  const check = async fraction => {
    await paint();
    const result = await dialog.evaluate(d => {
      const v = visualViewport, box = d.getBoundingClientRect();
      const button = d.querySelector('[data-close]'), b = button.getBoundingClientRect();
      const heading = d.querySelector('.dialog-top').getBoundingClientRect();
      return {
        fits:box.left >= v.offsetLeft - 1 && box.top >= v.offsetTop - 1 &&
          box.right <= v.offsetLeft + v.width + 1 && box.bottom <= v.offsetTop + v.height + 1,
        space:box.bottom - heading.bottom,
        hit:button.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)),
        progress:d.scrollTop / (d.scrollHeight - d.clientHeight)
      };
    });
    assert(result.fits && result.hit && result.space >= 30, 'both the close button and notes fit at page zoom');
    assert(Math.abs(result.progress - fraction) < .02, 'keep reading progress while the dialog is open');
  };
  try {
    await magnify(2);
    await dialog.evaluate(d => d.showModal());
    await check(0);
    await dialog.evaluate(d => { d.scrollTop = (d.scrollHeight - d.clientHeight) * .4; });
    await check(.4);
    await magnify(4);
    await check(.4);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    await dialog.evaluate(d => d.showModal());
    await check(0);
    await dialog.locator('[data-close]').evaluate(button => button.click());
    await paint();
    assert(!await dialog.evaluate(d => d.open || d.hasAttribute('data-detail-zoom')));
    assert(Math.abs(await page.evaluate(() => visualViewport.scale) - 4) < .01);
  } finally {
    await magnify(1);
    await driver.detach();
  }
}

module.exports = async function verifyChapters(browser, base, locales) {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',
    isMobile:browser.browserType().name() === 'chromium'});
  const failures = [];
  page.setDefaultTimeout(6000);
  page.on('pageerror',err=>failures.push(err.message));
  const load = async (name, content) => {
    const url = base+'/'+name+'.html';
    await page.route(url,route=>route.fulfill({contentType:'text/html',body:documentFor(name,content)}));
    await page.goto(url);
    await page.locator('main[data-chapter-tools]').waitFor();
  };
  const localized = async selector => {
    const labels = new Set();
    for (const lang of locales) {
      await page.evaluate(lang=>{
        document.documentElement.lang=lang;
        document.dispatchEvent(new Event('portfolio:language'));
      },lang);
      const node=page.locator(selector);
      assert(await node.isVisible());
      labels.add(await node.innerText());
    }
    assert.equal(labels.size,locales.length,'each language has its own label');
  };
  try {
    await load('contact',contact);
    const message=page.locator('textarea'), submit=page.locator('[data-form-ready]');
    const result=page.locator('#message-result');
    // Leave only the first line of the message field in the viewport.
    await message.evaluate(node=>{
      const preceding=document.createElement('input');
      node.before(preceding);
      node.style.cssText='height:180px;margin:0 0 100vh';
      preceding.style.marginTop='100vh';
      preceding.focus({preventScroll:true});
      scrollBy({top:node.getBoundingClientRect().top-innerHeight+68,behavior:'instant'});
    });
    assert(await message.evaluate(node=>node.getBoundingClientRect().bottom>innerHeight));
    await page.keyboard.press('Tab');
    await page.waitForFunction(()=>{
      const field=document.querySelector('textarea'), box=field.getBoundingClientRect();
      return field===document.activeElement && box.bottom<=innerHeight &&
        box.top>=document.querySelector('.masthead').getBoundingClientRect().bottom;
    });
    await message.evaluate(node=>{
      node.previousElementSibling.remove();
      node.removeAttribute('style');
      scrollTo({top:0,behavior:'instant'});
    });
    await message.fill('First draft');
    assert.equal(await page.locator('.chapter-message-count').innerText(),'11 / 2000');
    await submit.tap();
    assert(await result.isVisible());
    await message.fill('Revised draft');
    assert(!await result.isVisible());
    await localized('.chapter-draft-note');
    assert(!await result.isVisible(),'locale changes never uncover an obsolete draft');
    await page.locator('#copy-message, #download-message').evaluateAll(buttons=>buttons.forEach(button=>button.click()));
    assert.equal(await page.evaluate(()=>window.exportsMade),0,'cannot export stale contents');
    await message.fill('   ');
    await submit.tap();
    assert(!await result.isVisible());
    await message.fill('Revised draft');
    await submit.tap();
    assert(await result.isVisible());
    assert.equal(await page.locator('#message-preview').innerText(),'Revised draft');
    await page.locator('#copy-message').tap();
    assert.equal(await page.evaluate(()=>window.exportsMade),1);
    assert(!await page.locator('.chapter-draft-note').isVisible());
    await load('education',education);
    const preview = page.locator('.pv-launch'), viewer = page.locator('dialog.pv-viewer[open]');
    await preview.tap();
    assert.equal(await viewer.locator('#pv-heading').innerText(),'Campus');
    assert.equal(await viewer.locator('.pv-caption').innerText(),'Entrance');
    await page.keyboard.press('Escape');
    assert(await preview.evaluate(button=>button===document.activeElement));
    const toggle=page.locator('.chapter-courses'),open=page.locator('details[open]');
    await localized('.chapter-courses');
    await toggle.click();
    assert.equal(await open.count(),3);
    await toggle.click();
    assert.equal(await open.count(),0);
    await page.keyboard.press('Control+k');
    await page.locator('.pf-input').fill('Prototyping');
    await page.keyboard.press('Enter');
    assert.equal(await open.count(),1);
    assert(await page.evaluate(()=>document.activeElement.matches('details[open] > summary')));
    assert((await open.innerText()).includes('Second lesson'));
    await load('projects',projects);
    const clear=page.locator('.chapter-results button'),search=page.locator('[data-search]');
    assert(!await clear.isVisible());
    assert.equal(await preview.count(),2);
    assert.equal(await page.locator('a .pv-launch').count(),0,'leave linked images alone');
    await preview.first().tap();
    assert.equal(await viewer.locator('.pv-count').innerText(),'1 / 2');
    await viewer.locator('[data-pv=next]').tap();
    assert.equal(await viewer.locator('#pv-heading').innerText(),'Second');
    assert.equal(await viewer.locator('.pv-caption').innerText(),'Night','omit flash controls');
    await viewer.locator('[data-pv=close]').tap();
    await page.locator('[data-filter=one]').tap();
    await preview.first().tap();
    assert.equal(await viewer.locator('.pv-count').textContent(),'1 / 1');
    assert(!await viewer.locator('.pv-browse').isVisible(),'hidden projects are excluded');
    await page.keyboard.press('Escape');
    await localized('.chapter-results button');
    await clear.tap();
    assert.equal(await page.locator('[data-result]').innerText(),'2');
    assert(await search.evaluate(node=>node===document.activeElement));
    await search.fill('None');
    assert(!await clear.isVisible());
    assert(await page.locator('[data-reset]').isVisible());
    await search.press('Escape');
    assert.equal(await search.inputValue(),'');
    assert.equal(await page.locator('[data-result]').innerText(),'2');
    await page.setViewportSize({width:568,height:320});
    await page.locator('main dialog').evaluate(dialog=>{
      dialog.showModal();
      dialog.scrollTop=dialog.scrollHeight;
    });
    assert(await page.locator('[data-close]').evaluate(button=>{
      const r=button.getBoundingClientRect();
      return r.height>=44 && r.width>=44 && button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),'close target stays visible at the end of long notes');
    await page.locator('[data-close]').tap();
    assert.equal(await page.locator('dialog[open]').count(),0);
    await detailZoom(page);
    await page.setViewportSize({width:390,height:844});
    await load('experience',experience);
    const motion=page.locator('.chapter-motion'), film=page.locator('.work-film');
    assert(!await motion.isVisible(),'respect the system motion preference');
    assert.equal(await film.getAttribute('tabindex'),'-1','skip the silent backdrop behind the heading');
    await film.evaluate(video=>{video.controls=true});
    await page.waitForSelector('video[controls]:not([tabindex])',{state:'attached'});
    await film.evaluate(video=>{video.tabIndex=0;video.controls=false});
    assert.equal(await film.getAttribute('tabindex'),'0','preserve author-defined keyboard access');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await motion.waitFor();
    const paused=()=>film.evaluate(video=>video.paused);
    const original=await motion.getAttribute('aria-label');
    assert.equal(await motion.count(),1);
    await page.keyboard.press('Control+k');
    await page.locator('.pf-input').waitFor();
    assert(await paused(),'pause only the covered background scene');
    await page.keyboard.press('Escape');
    assert(!await paused(),'resume a previously playing scene');
    await motion.tap();
    assert(await paused());
    assert.notEqual(await motion.getAttribute('aria-label'),original);
    await page.keyboard.press('Control+k');
    await page.keyboard.press('Escape');
    assert(await paused(),'respect the existing global pause');
    await page.locator('.ambient-toggle').evaluate(n=>n.click());
    assert.equal(await motion.getAttribute('aria-label'),original);
    assert(!await paused());
    assert(await preview.evaluate(button=>button.getBoundingClientRect().top >
      button.parentNode.querySelector('img').getBoundingClientRect().top),'preview avoids wrapped browser bar');
    assert.deepEqual(failures,[]);
  } finally { await page.close(); }
};
