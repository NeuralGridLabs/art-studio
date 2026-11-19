import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  for (const path of ['/', '/projects/bhutanese-refugee-inclusion-photobook']) {
    await page.goto('http://localhost:4321' + path, { waitUntil: 'networkidle' });
    const out = await page.evaluate(() => {
      const winW = window.innerWidth;
      const list = [];
      document.querySelectorAll('body *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right > winW + 1 && r.width > 0) {
          const s = getComputedStyle(el);
          list.push({
            tag: el.tagName.toLowerCase(),
            cls: (el.className || '').toString().slice(0, 60),
            left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width),
            pos: s.position, overflow: s.overflowX,
            parent: el.parentElement ? el.parentElement.tagName.toLowerCase() + '.' + (el.parentElement.className || '').toString().slice(0,30) : ''
          });
        }
      });
      return { winW, scrollW: document.documentElement.scrollWidth, list: list.slice(0, 25) };
    });
    console.log('===', path, '===');
    console.log(JSON.stringify(out, null, 1));
  }
  await browser.close();
})();
