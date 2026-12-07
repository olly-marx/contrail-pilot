// DELETE MY PILOT (2026-12-01, src/pilot.js deletePilot, src/online.js deleteMyPilot). 390x844, real taps, Supabase stubbed (no network).
// A seeded save with a stored pilot: the PILOT tab shows 'delete my pilot'; tapping it and confirming calls rpc/delete_my_pilot once,
// then the device forgets the pilot (no name, no code, no auth session), the PILOT tab opens on the NEW-name form (not 'lost pilot'),
// and the game save stays (landings kept). Dismissing the confirm calls nothing. A failed rpc keeps the pilot and says so.
// Control: a save with no pilot shows no delete button.
// In page.evaluate localStorage is season2.js's proxy (adds the s2: prefix itself); the init script runs before it, so it writes s2: keys.
// Run: python3 -m http.server 8000 & node tests/deletepilot.cjs
const { chromium } = require('playwright-core');
const { ready } = require('./lib/ready.js');
const PAGE = process.env.URL || 'http://localhost:8000/';
const seed = { areas: ['weurope'], homeArea: 'weurope', homeCity: 'AMSTERDAM', city: 'AMSTERDAM', visited: ['AMSTERDAM'], tutorialDone: true, muted: true, priceVersion: 2, seenTips: ['*'], tours: ['*'], freeGiven: true,
  freeProjectGiven: true, freeUpgrade: false, landings: 12, flights: 20, seeds: 0, crystals: 0, missionsDone: ['L1', 'L2', 'L3', 'L4', 'L5'], pilotNamed: true, codeSeen: true, fleet: { plane: 'comet', planes: { comet: {} }, systems: {}, gadgets: {} } };
const pilot = { first: 'Tester', word: 'Puffin', tag: 42 };
const session = { access_token: 'x.e30.x', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
  user: { id: 'a0000000-0000-0000-0000-00000000000a', aud: 'authenticated', role: 'authenticated', is_anonymous: true } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const fails = [], log = [], check = (c, m) => { if (!c) fails.push(m); };
  const open = async (withPilot, rpcOk = true) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
    p.calls = [];
    await p.route('https://mkucbsjzbipjaiqzrlkj.supabase.co/**', r => {
      const u = new URL(r.request().url()); p.calls.push(u.pathname);
      if (u.pathname === '/rest/v1/rpc/delete_my_pilot') return rpcOk ? r.fulfill({ status: 204, body: '' }) : r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' });
      if (u.pathname.startsWith('/auth/v1/signup') || u.pathname.startsWith('/auth/v1/token')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(session) });
      if (u.pathname.startsWith('/auth/v1/logout')) return r.fulfill({ status: 204, body: '' });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await p.addInitScript(([s, pl, c]) => { if (!sessionStorage.getItem('fresh')) { localStorage.clear(); localStorage.setItem('s2:contrailPilot.v2', JSON.stringify(s));
      if (pl) { localStorage.setItem('s2:contrailPilot.pilot', JSON.stringify(pl)); localStorage.setItem('s2:contrailPilot.code', JSON.stringify(c)); } sessionStorage.setItem('fresh', '1'); } },
      [withPilot ? seed : { ...seed, pilotNamed: false }, withPilot ? pilot : null, 'Otter Comet Robin Hare Swift 42']);
    await p.goto(PAGE); await ready(p); await p.waitForTimeout(1000);
    await p.evaluate(() => game.registry.get('ui').go('pilot')); await p.waitForTimeout(700);
    return { ctx, p };
  };
  const vis = (p, id) => p.evaluate(i => { const e = document.getElementById(i); return !!e && !e.hidden && e.getClientRects().length > 0; }, id);
  const deletes = p => p.calls.filter(c => c === '/rest/v1/rpc/delete_my_pilot').length;
  try {
    { const { ctx, p } = await open(true);
      check(await vis(p, 'pDelete'), 'a pilot: no delete button on the PILOT tab');
      p.once('dialog', d => d.dismiss()); await p.click('#pDelete'); await p.waitForTimeout(500);
      check(deletes(p) === 0, 'dismissed confirm still called delete_my_pilot');
      p.on('dialog', d => d.accept()); await p.click('#pDelete'); await p.waitForTimeout(2500); await ready(p); await p.waitForTimeout(800);
      await p.evaluate(() => game.registry.get('ui').go('pilot')); await p.waitForTimeout(700);
      const st = await p.evaluate(() => ({ pilot: localStorage.getItem('contrailPilot.pilot'), code: localStorage.getItem('contrailPilot.code'), auth: localStorage.getItem('contrailPilot.auth'),
        save: JSON.parse(localStorage.getItem('contrailPilot.v2') || '{}') }));
      const ui = { lost: await vis(p, 'pLost'), edit: await vis(p, 'pEdit'), del: await vis(p, 'pDelete') };
      log.push(`after delete: rpc calls ${deletes(p)}, ${JSON.stringify({ pilot: st.pilot, code: st.code, auth: !!st.auth, landings: st.save.landings, named: st.save.pilotNamed, ...ui })}`);
      check(deletes(p) === 1, `delete_my_pilot called ${deletes(p)} times (want 1)`);
      check(!st.pilot && !st.code && !st.auth, 'the device still remembers the pilot, code or account');
      check(st.save.landings === 12, 'the game save on this device was lost');
      check(!ui.lost && ui.edit && !ui.del, `after delete the PILOT tab should show the new-name form only: ${JSON.stringify(ui)}`);
      check(!p.errs.length, `page errors: ${p.errs.join('; ')}`); await ctx.close(); }
    { const { ctx, p } = await open(true, false);   // the server refuses
      p.on('dialog', d => d.accept()); await p.click('#pDelete'); await p.waitForTimeout(1500);
      const kept = await p.evaluate(() => !!localStorage.getItem('contrailPilot.pilot')), msg = await p.textContent('#pDelMsg');
      log.push(`rpc fails: pilot kept ${kept}, message "${msg}"`);
      check(kept && /No internet/.test(msg), 'a failed delete forgot the pilot or said nothing'); await ctx.close(); }
    { const { ctx, p } = await open(false);   // control
      check(!(await vis(p, 'pDelete')), 'no pilot: the delete button is shown'); await ctx.close(); }
  } finally { await b.close(); }
  console.log(log.join('\n'));
  console.log(fails.length ? `FAIL deletepilot:\n - ${fails.join('\n - ')}` : 'PASS deletepilot: delete asks first, calls the database once, forgets the pilot, keeps the game; a failure keeps the pilot');
  process.exit(fails.length ? 1 : 0);
})();
