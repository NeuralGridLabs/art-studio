import { chromium } from 'playwright';

const BASE = 'http://localhost:4321';
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'works', path: '/works' },
  { name: 'artists', path: '/artists' },
  { name: 'projects', path: '/projects' },
  { name: 'artwork', path: '/artworks/self-portrait' },
  { name: 'project', path: '/projects/bhutanese-refugee-inclusion-photobook' },
  { name: 'about', path: '/about' },
];
const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const dir = `screenshots/${vp.name}`;
    for (const pg of PAGES) {
      const url = new URL(pg.path, BASE).href;
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
        await page.waitForTimeout(1500);
        await page.screenshot({
          path: `${dir}/${pg.name}.png`,
          fullPage: true,
        });
        console.log(`OK ${vp.name}/${pg.name}.png`);
      } catch (err) {
        console.error(`FAIL ${vp.name}/${pg.name}: ${err.message}`);
      }
    }
  }

  await browser.close();
  console.log('Done. Screenshots in ./screenshots');
})();
