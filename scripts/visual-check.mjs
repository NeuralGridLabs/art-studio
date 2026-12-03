import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:4321';
const LABEL = process.env.LABEL ?? 'after';
const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'works', path: '/works' },
  { name: 'projects', path: '/projects' },
  { name: 'project-detail', path: '/projects/world-refugee-day-photo-exhibition' },
  { name: 'artists', path: '/artists' },
  { name: 'artist-detail', path: '/artists/mara-ellis' },
  { name: 'artwork', path: '/artworks/piet' },
  { name: 'artwork-long-title', path: '/artworks/jar-with-tubular-handles-peonies-endless-knot-pendant-balls' },
  { name: 'about', path: '/about' },
  { name: 'contact', path: '/contact' },
  { name: 'saved', path: '/saved' },
];
const VIEWPORTS = [
  { name: '375', width: 375, height: 812 },
  { name: '768', width: 768, height: 1024 },
  { name: '1440', width: 1440, height: 900 },
];

const root = `screenshots/${LABEL}`;
mkdirSync(root, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: 'no-preference' });
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`${msg.text()}`);
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

for (const vp of VIEWPORTS) {
  const dir = `${root}/${vp.name}`;
  mkdirSync(dir, { recursive: true });
  await page.setViewportSize({ width: vp.width, height: vp.height });
  for (const route of ROUTES) {
    try {
      const response = await page.goto(new URL(route.path, BASE).href, {
        waitUntil: 'networkidle',
        timeout: 30000,
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${dir}/${route.name}.png`, fullPage: true });
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      const overflow = metrics.scrollWidth > metrics.innerWidth + 1;
      console.log(
        `${response?.status() ?? '?'} ${vp.name}/${route.name} overflow=${overflow ? `${metrics.scrollWidth}>${metrics.innerWidth}` : 'no'}`,
      );
    } catch (error) {
      console.log(`FAIL ${vp.name}/${route.name}: ${error.message}`);
    }
  }
}

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(BASE, { waitUntil: 'networkidle' });
const hero = await page.evaluate(() => {
  const root = document.querySelector('[data-carousel]');
  if (!root) return { slides: 0 };
  const slides = [...root.querySelectorAll('[data-slide]')];
  const first = slides[0];
  const next = root.querySelector('[data-carousel-next]');
  const pause = root.querySelector('[data-carousel-pause]');
  const image = first?.querySelector('.hero-image');
  const blur = first?.querySelector('.hero-blur');
  return {
    slides: slides.length,
    categories: [...new Set(slides.map((slide) => slide.dataset.category))],
    objectFit: image ? getComputedStyle(image).objectFit : null,
    blurFilter: blur ? getComputedStyle(blur).filter : null,
    firstActive: first?.classList.contains('is-active') ?? false,
    hasNext: Boolean(next),
    hasPause: Boolean(pause),
  };
});
console.log('hero:', JSON.stringify(hero));
const beforeAuto = await page.evaluate(() => {
  const slides = [...document.querySelectorAll('[data-hero-root] [data-slide]')];
  return slides.findIndex((slide) => slide.classList.contains('is-active'));
});
await page.waitForTimeout(5900);
const afterAuto = await page.evaluate(() => {
  const slides = [...document.querySelectorAll('[data-hero-root] [data-slide]')];
  return slides.findIndex((slide) => slide.classList.contains('is-active'));
});
console.log('hero auto:', JSON.stringify({ beforeAuto, afterAuto, advanced: afterAuto !== beforeAuto }));
await page.goto(new URL('/artworks/jar-with-tubular-handles-peonies-endless-knot-pendant-balls', BASE).href, {
  waitUntil: 'networkidle',
});
const artworkDetail = await page.evaluate(() => {
  const title = document.querySelector('.artwork-info h1');
  return {
    titleSize: title ? getComputedStyle(title).fontSize : null,
    titleClass: title?.className ?? '',
    hasArtistSummary: Boolean(document.querySelector('.artist-summary')?.textContent?.trim()),
    hasWhatsApp: document.body.innerText.includes('WhatsApp'),
  };
});
console.log('artwork detail:', JSON.stringify(artworkDetail));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.click('[data-theme-toggle]');
const themeAfterToggle = await page.evaluate(() => ({
  theme: document.documentElement.dataset.theme,
  stored: localStorage.getItem('theme'),
}));
await page.click('a[href="/works"]');
await page.waitForLoadState('networkidle');
const themeAfterNav = await page.evaluate(() => ({
  theme: document.documentElement.dataset.theme,
  stored: localStorage.getItem('theme'),
  path: location.pathname,
}));
console.log('theme persistence:', JSON.stringify({ themeAfterToggle, themeAfterNav }));
await page.goto(new URL('/admin/', BASE).href, { waitUntil: 'networkidle' });
const cms = await page.evaluate(async () => {
  const response = await fetch('/admin/config.yml');
  const config = await response.text();
  return {
    title: document.title,
    status: response.status,
    hasArtworks: config.includes('name: artworks'),
    hasProjects: config.includes('name: projects'),
    hasSite: config.includes('name: site'),
  };
});
console.log('cms:', JSON.stringify(cms));
console.log('console errors:', errors.length ? JSON.stringify(errors, null, 2) : 'none');
await browser.close();
