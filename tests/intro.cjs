// FIRST-LAUNCH INTRO (src/intro.js; Oliver, 2026-12-15). The game as shipped (no lib/shipped.js shim).
//   A  a brand-new player (the page declares window.__CP_INTRO = true): the intro shows, the globe and Captain Contrail are drawn, every line
//      can be read with NEXT, the last button opens the start choice; the start choice has its globe and it turns to a tapped area
//   B  SKIP during the fly-round goes straight to the start choice; after a reload (still no start area) the intro does NOT play again
//   C  without the declaration, browser automation (navigator.webdriver) gets no intro: the start choice comes first, as every other test expects
//   D  a player with a start area never sees it, declaration or not
// Planted defects, each must FAIL the check named (revert with git checkout after):
//   A  sed -i "s/if (line + 1 < LINES.length) say(line + 1); else finish();/if (line + 1 < LINES.length) say(line + 1);/" src/intro.js   -> "A: the last button opens the start choice"
//   B  sed -i "s/save.introSeen = true; //" src/intro.js                                         -> "B: no intro after a reload"
//   C  sed -i "s/|| !navigator.webdriver ||/|| true ||/" src/intro.js                             -> "C: automation gets the start choice first"
//   (D has no plant in src/intro.js: the intro is only asked for from the start choice (src/ui.js askStart), which a save with a start area
//    never reaches, so removing introDue's own areas check changes nothing; measured 2026-12-15.)
// Run: python3 -m http.server 8000 & node tests/intro.cjs
const { chromium } = require('playwright-core');
const { ready } = require('./lib/ready.js');
const URL = process.env.URL || 'http://localhost:8000/';
let fails = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails++; };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const page = async (declare, seed) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    if (declare) await c.addInitScript(() => { window.__CP_INTRO = true; });
    const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
    if (seed) { await p.goto(URL); await p.evaluate(seed); }
    await p.goto(URL); await ready(p);
    return p;
  };
  const shown = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; }, sel);
  const inked = (p, sel) => p.evaluate(s => { const c = document.querySelector(s); if (!c) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }, sel);

  // A
  {
    const p = await page(true);
    await p.waitForSelector('#intro', { timeout: 10000 }).catch(() => {});
    check(await shown(p, '#intro'), 'A: a brand-new player sees the intro');
    check(!(await shown(p, '#startChoice')), 'A: the start choice waits behind it');
    await p.waitForTimeout(800);
    check((await inked(p, '#intro .globe')) > 5000, 'A: the globe is drawn');
    await p.waitForSelector('#intro.talk', { timeout: 9000 }).catch(() => {});
    check(await shown(p, '#intro .captain'), 'A: Captain Contrail appears after the fly-round');
    const lines = [];
    for (let i = 0; i < 12 && await p.$('#intro .bubble button'); i++) {
      await p.click('#intro .bubble button').catch(() => {}); await p.waitForTimeout(150);
      const t = await p.evaluate(() => (document.querySelector('#intro .bubble p') || {}).textContent || '');
      if (t && !lines.includes(t)) lines.push(t);
    }
    check(lines.some(t => /Captain Contrail/.test(t)) && lines.some(t => /where in the world/.test(t)), `A: the Captain's lines read whole (${lines.length})`);
    await p.waitForSelector('#startChoice', { timeout: 3000 }).catch(() => {}); await p.waitForSelector('#intro', { state: 'detached', timeout: 2000 }).catch(() => {});
    check(!(await p.$('#intro')) && await shown(p, '#startChoice'), 'A: the last button opens the start choice');
    check((await inked(p, '#startChoice .scglobe')) > 5000, 'A: the start choice has its globe');
    await p.click('[data-area="easia"]').catch(() => {}); await p.waitForTimeout(1500);
    const red = await p.evaluate(() => { const c = document.querySelector('#startChoice .scglobe'); if (!c) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 90 && d[i + 2] === 77) n++; return n; });
    check(red > 0, 'A: the globe turns to the tapped area and marks its home city');
    check(!p.errors.length, `A: no page errors ${p.errors.join(' | ')}`);
    await p.context().close();
  }
  // B
  {
    const p = await page(true);
    await p.waitForSelector('#intro .skip', { timeout: 10000 }).catch(() => {});
    await p.click('#intro .skip').catch(() => {});
    await p.waitForSelector('#startChoice', { timeout: 3000 }).catch(() => {}); await p.waitForSelector('#intro', { state: 'detached', timeout: 2000 }).catch(() => {});
    check(!(await p.$('#intro')) && await shown(p, '#startChoice'), 'B: SKIP goes straight to the start choice');
    await p.reload(); await ready(p); await p.waitForTimeout(1200);
    check(!(await p.$('#intro')) && await shown(p, '#startChoice'), 'B: no intro after a reload');
    await p.context().close();
  }
  // C
  {
    const p = await page(false);
    await p.waitForTimeout(1200);
    check(!(await p.$('#intro')) && await shown(p, '#startChoice'), 'C: automation gets the start choice first');
    await p.context().close();
  }
  // D
  {
    const p = await page(true);
    await p.waitForSelector('#startChoice', { timeout: 10000 }).catch(() => {});
    if (await p.$('#intro .skip')) await p.click('#intro .skip');
    await p.waitForSelector('#startChoice', { timeout: 3000 }).catch(() => {}); await p.waitForSelector('#intro', { state: 'detached', timeout: 2000 }).catch(() => {});
    await p.click('[data-area="weurope"]').catch(() => {}); await p.click('[data-city="LONDON"]').catch(() => {});
    await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/contrailPilot\.v2$/.test(k)) { const s = JSON.parse(localStorage.getItem(k)); s.introSeen = false; localStorage.setItem(k, JSON.stringify(s)); } } });
    await p.reload(); await ready(p); await p.waitForTimeout(1200);
    check(!(await p.$('#intro')) && !(await shown(p, '#startChoice')), 'D: a player with a start area never sees the intro (nor the start choice)');
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `intro: ${fails} FAILED` : 'intro: all ok');
  process.exit(fails ? 1 : 0);
})();
