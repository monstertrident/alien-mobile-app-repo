const ROOT = require('path').resolve(__dirname, '..'); require('fs').mkdirSync(ROOT + '/test/shots', { recursive: true });
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [name, opt] of [['phone', { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }], ['wide', { viewport: { width: 1280, height: 860 } }]]) {
    const ctx = await b.newContext(opt); await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:8765' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
    console.log(name, 'button:', await p.textContent('#cp'), '|', await p.textContent('#st'));
    await p.click('#cp'); await p.waitForTimeout(300);
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    const file = require('fs').readFileSync(ROOT + '/XENOBROOD.js', 'utf8');
    console.log(name, 'after click:', await p.textContent('#st'), '| clipboard matches script:', clip === file);
    await p.screenshot({ path: ROOT + '/test/shots/page_' + name + '.png', fullPage: name === 'phone' });
    console.log(name, 'errors:', errs.join(' | ') || 'none');
    await ctx.close();
  }
  await b.close();
})();
