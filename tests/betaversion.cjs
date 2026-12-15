// THE BETA NUMBER (src/version.js shownVersion; Oliver, 2026-12-15). Plain Node. Named lines:
//  1. 0.81.0 is Beta 0.1.0, 0.81.3 is Beta 0.1.3, 0.82.0 is Beta 0.2.0, 0.95.12 is Beta 0.15.12;
//  2. a version from before the beta (0.80.2) or a 1.x one is shown as it is (v0.80.2, v1.0.0);  3. SHOWN_VERSION is the label of VERSION.
// Plants (tools/plants.tsv): the offset off by one.  Run: node tests/betaversion.cjs
(async () => {
  const V = await import('../src/version.js');
  const fails = [], check = (c, m) => { if (!c) fails.push(m); };
  const s = V.shownVersion;
  check(s('0.81.0') === 'Beta 0.1.0' && s('0.81.3') === 'Beta 0.1.3' && s('0.82.0') === 'Beta 0.2.0' && s('0.95.12') === 'Beta 0.15.12', `1. the beta numbers: ${s('0.81.0')}, ${s('0.82.0')}`);
  check(s('0.80.2') === 'v0.80.2' && s('1.0.0') === 'v1.0.0', `2. before the beta / 1.x as it is: ${s('0.80.2')}, ${s('1.0.0')}`);
  check(V.SHOWN_VERSION === s(V.VERSION), '3. SHOWN_VERSION is the label of VERSION');
  if (fails.length) { console.log(`FAIL betaversion:\n - ${fails.join('\n - ')}`); process.exit(1); }
  console.log(`PASS betaversion: ${V.VERSION} is shown as ${V.SHOWN_VERSION}`);
})();
