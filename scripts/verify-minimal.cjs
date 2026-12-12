'use strict';
// Exercise only the public stylesheets, in the order injected by the worker.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const read = name => fs.readFileSync(path.join(__dirname, '../protection/assets', name), 'utf8');
const industrial = read('industrial.css');
const loading = read('transition-loading.css');
const boundary = industrial.indexOf('/* Portfolio minimal */');
const pages = ['index', 'about', 'experience', 'education', 'projects', 'photography', 'equipment', 'stem', 'contact', 'sitemap'];

const projects = `<main id="main">
    <div class="showcase-stage"><div class="showcase-panel is-active"><div class="showcase-art">
      <div class="showcase-depth"><div class="showcase-flight"><img alt="Sample" width="140" height="90"
        src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='90'/%3E"></div></div>
      <span class="showcase-watermark" aria-hidden="true">01</span>
    </div></div></div>
</main>`;

const skills = `
  <header class="masthead"><nav class="main-nav" id="main-nav">
    <a aria-current="page"><span class="nav-index">04</span><span>Page</span></a>
  </nav><button class="theme-toggle">Theme</button></header>
  <main id="main">
    <section class="skills-console skills-enhanced skills-fitted">
      <section class="page-heading">
        <div class="heading-meta"><span>ARCHIVE / 04</span></div>
        <span class="skills-title-code" aria-hidden="true">SKILLS</span>
        <h1 lang="zh-HK">專業技能</h1>
      </section>
      <div class="skill-visual"><canvas data-lore-canvas></canvas></div>
      <canvas data-lore-orbit></canvas>
      <div class="directory-controls"><div class="filters"><button aria-pressed="true">All</button></div></div>
    </section>
  </main>
  <footer class="footer"><div class="footer-directory"><a>Link</a></div></footer>
  ${['intro', 'page', 'departure'].map(mode => `
    <div class="boot-screen boot-screen--cinematic" data-mode="${mode}">
      <div class="boot-screen__console"><span class="boot-screen__percentage">50%</span>
        <div class="boot-screen__bar"><span></span></div>
      </div>
    </div>`).join('')}`;

function render(page, theme, name, css = industrial) {
  const shell = name === 'skills' ? skills : name === 'projects' ? projects : '<main id="main"><h1>Page</h1></main>';
  const body = name ? `<body data-page="${name}" data-theme="${theme}">${shell}</body>` : '<body data-protected-gate></body>';
  return page.setContent(`<!doctype html><html data-theme="${theme}"><head>
    <style>${css}</style><style>${loading}</style></head>${body}</html>`);
}

function skillsSnapshot() {
  const props = ['display', 'opacity', 'background', 'color', 'font', 'letter-spacing', 'border', 'border-radius',
    'padding', 'box-shadow', 'content', '--lore-signal', '--lore-panel', '--lore-ink', '--ap-bg', '--ap-ink'];
  return [...document.querySelectorAll('html, body, body *')].flatMap(node =>
    [null, '::before', '::after'].map(pseudo => {
      const style = getComputedStyle(node, pseudo);
      return { element: (node.className || node.tagName) + (pseudo || ''),
        ...Object.fromEntries(props.map(key => [key, style.getPropertyValue(key)])) };
    }));
}

function palette() {
  const style = getComputedStyle(document.body);
  return {
    ink: style.getPropertyValue('--ap-ink').trim(), bg: style.getPropertyValue('--ap-bg').trim(),
    text: style.color, surface: style.backgroundColor,
  };
}

function checkNeutral(value, light, label) {
  assert.match(value, /^rgb\(\d+, \d+, \d+\)$/, label);
  const channels = value.match(/\d+/g).map(Number);
  assert(Math.max(...channels) - Math.min(...channels) <= 10, `${label} is neutral (${value})`);
  assert(channels.every(v => light ? v >= 210 : v <= 55), `${label} has the expected brightness (${value})`);
}

async function run() {
  assert(boundary > 0, 'Missing Portfolio minimal stylesheet boundary');
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL });
  try {
    const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' });
    for (const width of [390, 1366]) {
      await page.setViewportSize({ width, height: 844 });
      for (const theme of ['dark', 'light']) {
        const label = `${theme} ${width}px`;
        await render(page, theme, 'skills', industrial.slice(0, boundary));
        const before = await page.evaluate(skillsSnapshot);
        await render(page, theme, 'skills');
        assert.deepEqual(await page.evaluate(skillsSnapshot), before, `Skills changed at ${label}`);
        const heading = await page.locator('.skills-console .page-heading').evaluate(node => {
          const style = getComputedStyle(node);
          const title = node.querySelector('h1');
          return { background: style.backgroundColor, grid: style.backgroundImage,
            border: style.borderBottomWidth, badge: getComputedStyle(node.querySelector('.skills-title-code')).display,
            lines: Math.round(title.offsetHeight / parseFloat(getComputedStyle(title).lineHeight)) };
        });
        assert.deepEqual(heading, {background:'rgba(0, 0, 0, 0)', grid:'none', border:'0px',
          badge:'none', lines:1}, `The chapter title belongs to the scene at ${label}`);
        await render(page, theme, null);
        const gate = await page.evaluate(palette);
        assert(!gate.ink && !gate.bg, `Minimal palette leaked into the gate at ${label}`);
        for (const name of pages) {
          await render(page, theme, name);
          if (name === 'projects') {
            assert(await page.locator('.showcase-flight img').isVisible(), 'project artwork remains visible');
            assert(await page.locator('.showcase-watermark').isHidden(), 'only the decorative number is hidden');
          }
          const colors = await page.evaluate(palette);
          assert(colors.ink && colors.bg, `Missing minimal palette on ${name} ${label}`);
          checkNeutral(colors.text, theme === 'dark', `${name} ${label} text`);
          checkNeutral(colors.surface, theme === 'light', `${name} ${label} background`);
        }
      }
    }
    console.log('Minimal palette verified on 10 pages in both themes and widths. Skills and the gate remain isolated.');
  } finally { await browser.close(); }
}

if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { run };
