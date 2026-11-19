import { chromium } from 'playwright';

const BASE = 'http://localhost:4321';
const PAGES = ['/', '/works', '/artists', '/projects', '/artworks/self-portrait', '/projects/bhutanese-refugee-inclusion-photobook', '/about'];
const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const path of PAGES) {
      await page.goto(new URL(path, BASE).href, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(400);
      const metrics = await page.evaluate(() => {
        const docW = document.documentElement.scrollWidth;
        const winW = window.innerWidth;
        const hScroll = docW > winW + 1;
        // find elements that overflow horizontally
        const overflowers = [];
        document.querySelectorAll('body *').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && (r.right > winW + 2 || r.left < -2)) {
            const s = getComputedStyle(el);
            if (s.position !== 'absolute' && s.position !== 'fixed' && !el.closest('.hero-wall') && !el.closest('.room-viewport') && !el.closest('.rail-track') && !el.closest('.marquee-wrap')) {
              overflowers.push(`${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]}@${Math.round(r.left)}..${Math.round(r.right)}`);
            }
          }
        });
        const story = document.querySelector('#story');
        const storyH = story ? Math.round(story.getBoundingClientRect().height) : null;
        const storyMain = document.querySelector('.story-main');
        const storyMainW = storyMain ? Math.round(storyMain.getBoundingClientRect().width) : null;
        const hero = document.querySelector('.hero');
        const heroH = hero ? Math.round(hero.getBoundingClientRect().height) : null;
        const title = document.querySelector('.hero-title');
        const titleCovered = title ? (() => {
          const r = title.getBoundingClientRect();
          // check scrim exists
          const scrim = document.querySelector('.hero-scrim');
          return { hasScrim: !!scrim, titleZ: getComputedStyle(title.parentElement).zIndex, scrimZ: scrim ? getComputedStyle(scrim).zIndex : null };
        })() : null;
        return { hScroll, docW, winW, overflowers: overflowers.slice(0, 6), storyH, storyMainW, heroH, titleCovered,
          totalH: Math.round(document.body.scrollHeight) };
      });
      console.log(`${vp.name} ${path}:`, JSON.stringify(metrics));
    }
  }
  console.log('CONSOLE ERRORS:', errors.length ? errors.slice(0, 10) : 'none');
  await browser.close();
})();
