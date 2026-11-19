import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch();
  for (const vp of [{w:1440,h:900,n:'desktop'}, {w:768,h:1024,n:'tablet'}, {w:375,h:812,n:'mobile'}]) {
    const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
    await page.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
    const out = await page.evaluate(() => {
      const sel = ['.hero','.hero-inner','#story','.story-spread','.story-main','.story-sidebar','.story-sticky','.story-sidebar .pull-quote','.story-sidebar .frame','#disciplines','#gallery'];
      const r = {};
      sel.forEach((s) => {
        const el = document.querySelector(s);
        if (el) {
          const b = el.getBoundingClientRect();
          r[s] = { w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top + scrollY) };
        }
      });
      return r;
    });
    console.log('===', vp.n, '===');
    console.log(JSON.stringify(out, null, 1));
    await page.close();
  }
  await browser.close();
})();
