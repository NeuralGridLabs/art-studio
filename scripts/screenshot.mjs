import { chromium } from 'playwright';

const routes = [
  { path: '/', name: 'home' },
  { path: '/works', name: 'works' },
  { path: '/artists', name: 'artists' },
  { path: '/projects', name: 'projects' },
  { path: '/artworks/piet', name: 'artwork-piet' },
  { path: '/projects/world-refugee-day-photo-exhibition', name: 'project-refugee' },
  { path: '/about', name: 'about' },
  { path: '/contact', name: 'contact' },
];

const widths = [375, 768, 1440];

(async () => {
  const fs = require('fs');
  if (!fs.existsSync('./screenshots')) fs.mkdirSync('./screenshots', { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage();

  // Start the dev server on port 4321 if not running; otherwise point at it
  const base = 'http://localhost:4321';

  for (const route of routes) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 375 ? 812 : width === 768 ? 1024 : 900 });
      const url = base + route.path;
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
      } catch (e) {
        console.log('SKIP (unreachable)', route.path, width);
        continue;
      }
      const file = `./screenshots/${route.name}-${width}w.png`;
      await page.screenshot({ path: file, fullPage: true });
      console.log('OK', file);
    }
  }

  await browser.close();
  console.log('DONE');
})();
