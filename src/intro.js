// FIRST-LAUNCH INTRO (Oliver, 2026-12-15: "a small animation when they first open the app, like the trailer ... Captain Contrail's like,
// welcome to this game, and then they select where they start"). A brand-new player sees, once, before the start choice (src/startchoice.js):
//   1. the globe turning, the Comet flying round it with a contrail behind, the title fading in (FLY_MS);
//   2. Captain Contrail (assets/ui/captain-stand.png) welcomes them in a speech bubble, a tap per line (LINES);
//   3. the last line's button hands over to the start choice.
// SKIP (top right) ends it at any moment. Either way save.introSeen is set, so it never plays again.
// Who sees it (declared, not guessed): introDue(save) = a save with no start area, no flights, the tutorial not done and introSeen unset.
// Browser automation (navigator.webdriver: the tests, the trailer recorder) does not see it unless the page declares window.__CP_INTRO = true,
// so the 19 tests that drive the start choice keep working; tests/intro.cjs declares it and checks the intro itself.
import { SIZE, frameAt, paint } from './globe.js';

export const FLY_MS = 5200;
export const LINES = [
  "Welcome aboard, pilot! I'm Captain Contrail.",
  'Fly round the world, dodge the storms, and help nature grow back below you.',
  'First things first: where in the world do you want to start?',
];

export const introDue = save => !!save && !save.introSeen && !(save.areas && save.areas.length) && !save.tutorialDone && !(save.flights > 0)
  && (typeof navigator === 'undefined' || !navigator.webdriver || (typeof window !== 'undefined' && window.__CP_INTRO === true));

const CSS = `
#intro { position: fixed; inset: 0; z-index: 45; overflow: hidden; background: radial-gradient(circle at 50% 38%, #24305e 0%, #141a38 55%, #0b0e22 100%);
  font-family: Pixel, monospace; color: #fffbe8; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
#intro .stars { position: absolute; inset: 0; width: 100%; height: 100%; }
#intro .stage { position: absolute; left: 50%; top: 40%; width: min(78vw, 46vh, 360px); aspect-ratio: 1; transform: translate(-50%, -50%);
  transition: top 0.9s ease, width 0.9s ease; }
#intro.talk .stage { top: 27%; width: min(52vw, 30vh, 240px); }
#intro .stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
#intro .stage .back, #intro .stage .front { inset: -40%; width: 180%; height: 180%; image-rendering: auto; }
#intro .title { position: absolute; left: 0; right: 0; top: calc(40% + min(39vw, 23vh, 180px) + 14px); text-align: center; font-size: 22px; letter-spacing: 2px;
  color: #ffd34d; text-shadow: 0 3px 0 #1b1b2f; opacity: 0; transition: opacity 1s ease, top 0.9s ease; }
#intro.titled .title { opacity: 1; }
#intro.talk .title { top: calc(27% + min(26vw, 15vh, 120px) + 8px); font-size: 16px; }
#intro .skip { position: absolute; top: max(12px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); font: 10px Pixel, monospace;
  background: rgba(255, 251, 232, 0.14); color: #fffbe8; border: 2px solid rgba(255, 251, 232, 0.6); padding: 6px 10px; cursor: pointer; }
#intro .talkbox { position: absolute; left: 50%; bottom: max(28px, calc(env(safe-area-inset-bottom) + 16px)); width: min(360px, calc(100% - 32px));
  transform: translate(-50%, 40px); opacity: 0; transition: transform 0.5s ease, opacity 0.5s ease; display: flex; align-items: flex-end; gap: 6px; }
#intro.talk .talkbox { transform: translate(-50%, 0); opacity: 1; }
#intro .captain { width: 96px; height: 112px; image-rendering: pixelated; flex: none; animation: introBob 1.6s ease-in-out infinite; }
@keyframes introBob { 50% { transform: translateY(-4px); } }
#intro .bubble { position: relative; flex: 1; min-height: 92px; margin-bottom: 30px; background: #fffbe8; color: #1a1a22; padding: 10px 12px 34px;
  font: 11px/1.6 Pixel, monospace; box-shadow: 0 -3px 0 0 #1a1a22, 0 3px 0 0 #1a1a22, -3px 0 0 0 #1a1a22, 3px 0 0 0 #1a1a22, 0 7px 0 0 rgba(0,0,0,.35); }
#intro .bubble::before { content: ''; position: absolute; left: -11px; bottom: 18px; border: 6px solid transparent; border-right: 8px solid #1a1a22; }
#intro .bubble p { margin: 0; }
#intro .bubble button { position: absolute; right: 8px; bottom: 8px; font: 10px Pixel, monospace; background: #4caf50; color: #fff; border: 3px solid #1a1a22; padding: 5px 8px; cursor: pointer; }
#intro .bubble button.big { background: #ff8a3d; }
@media (prefers-reduced-motion: reduce) { #intro .captain { animation: none; } }
`;

// The Comet, seen from the side, flies a tilted circle round the globe. t in 0..1 is once round; depth > 0 is in front of the globe.
const orbit = (t, R) => { const a = t * Math.PI * 2; return { x: Math.cos(a) * R * 1.32, y: Math.sin(a) * R * 0.36 - Math.cos(a) * R * 0.18, depth: Math.sin(a), dir: -Math.sin(a) }; };

// Play the intro over the page; resolves when it ends (the last line's button or SKIP). save is marked introSeen and saved via store(save).
export function playIntro(save, store = () => {}) {
  return new Promise(done => {
    if (!document.getElementById('introCss')) { const st = document.createElement('style'); st.id = 'introCss'; st.textContent = CSS; document.head.appendChild(st); }
    const el = document.createElement('section');
    el.id = 'intro'; el.setAttribute('aria-label', 'Welcome');
    el.innerHTML = `<canvas class="stars"></canvas>
      <div class="stage"><canvas class="back"></canvas><canvas class="globe" width="${SIZE}" height="${SIZE}"></canvas><canvas class="front"></canvas></div>
      <div class="title">CONTRAIL PILOT</div>
      <button type="button" class="skip">SKIP</button>
      <div class="talkbox"><img class="captain" src="assets/ui/captain-stand.png" alt="Captain Contrail"><div class="bubble"><p></p><button type="button">NEXT</button></div></div>`;
    document.body.appendChild(el);
    const $ = s => el.querySelector(s), globe = $('.globe'), back = $('.back'), front = $('.front'), stars = $('.stars');
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const plane = new Image(); plane.src = 'assets/plane-comet.png';

    // The night sky: fixed little stars, drawn once.
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    stars.width = innerWidth * dpr; stars.height = innerHeight * dpr;
    const sg = stars.getContext('2d'); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { sg.fillStyle = `rgba(255,251,232,${0.25 + rnd() * 0.6})`; const s = (rnd() < 0.15 ? 2 : 1) * dpr; sg.fillRect(rnd() * stars.width, rnd() * stars.height, s, s); }

    let ended = false, raf = 0, line = -1, typing = 0;
    const t0 = performance.now();
    const trail = [];   // the contrail: recent orbit positions (t), oldest first
    const finish = () => {
      if (ended) return; ended = true; cancelAnimationFrame(raf); clearInterval(typing);
      save.introSeen = true; try { store(save); } catch (e) { /* the save is written again after the start choice */ }
      el.style.transition = 'opacity 0.35s ease'; el.style.opacity = '0'; el.style.pointerEvents = 'none';
      done();   // the start choice opens now, under the fading intro, so the menu behind never shows between them
      setTimeout(() => el.remove(), reduce ? 0 : 350);
    };
    $('.skip').onclick = finish;
    // The clock starts once the loading screen (src/loader.js) has gone, so the fly-round is seen whole.
    const go = () => {
      if (ended) return;
      if (document.getElementById('loader')) { setTimeout(go, 120); return; }
      setTimeout(() => el.classList.add('titled'), reduce ? 0 : 1400);
      setTimeout(talk, reduce ? 300 : FLY_MS);
    };

    // Captain Contrail's lines: typed out; a tap while typing shows the whole line, a tap after it goes on.
    const bubble = $('.bubble p'), next = $('.bubble button');
    const say = i => {
      line = i; clearInterval(typing);
      const txt = LINES[i]; let n = reduce ? txt.length : 0;
      bubble.textContent = txt.slice(0, n);
      const last = i === LINES.length - 1;
      next.textContent = last ? 'CHOOSE MY START' : 'NEXT'; next.classList.toggle('big', last);
      if (n < txt.length) typing = setInterval(() => { n += 1; bubble.textContent = txt.slice(0, n); if (n >= txt.length) clearInterval(typing); }, 28);
    };
    const advance = () => {
      if (line < 0) return;
      if (bubble.textContent.length < LINES[line].length) { clearInterval(typing); bubble.textContent = LINES[line]; return; }
      if (line + 1 < LINES.length) say(line + 1); else finish();
    };
    next.onclick = e => { e.stopPropagation(); advance(); };
    $('.bubble').onclick = advance;
    const talk = () => { if (ended || el.classList.contains('talk')) return; el.classList.add('titled', 'talk'); say(0); };
    // A tap on the sky during the fly-round jumps to the Captain.
    el.addEventListener('click', e => { if (e.target === el || e.target === stars || e.target.closest('.stage')) talk(); });
    go();

    // Every other frame: the globe turns (west to east, the way the Earth does), the plane goes round, the contrail follows.
    let frame = 0;
    const draw = now => {
      if (ended) return;
      raf = requestAnimationFrame(draw);
      if (frame++ % 2 && !reduce) return;
      const s = (now - t0) / 1000;
      paint(globe, frameAt(18, 10 - s * 14), [], 1);
      const W = back.clientWidth * dpr, H = back.clientHeight * dpr;
      if (!W || !H) return;
      if (back.width !== W) { back.width = front.width = W; back.height = front.height = H; }
      const R = W / 1.8 / 2, cx = W / 2, cy = H / 2;   // the globe's radius in the back/front canvases (they are 1.8x the stage)
      const t = (s / 4.2) % 1;
      trail.push(t); if (trail.length > 70) trail.shift();
      const gb = back.getContext('2d'), gf = front.getContext('2d');
      gb.clearRect(0, 0, W, H); gf.clearRect(0, 0, W, H);
      trail.forEach((u, i) => {
        const p = orbit(u, R), a = (i / trail.length) * 0.75, g = p.depth > 0 ? gf : gb;
        g.fillStyle = `rgba(255,255,255,${(p.depth > 0 ? a : a * 0.45).toFixed(3)})`;
        const w = (2 + (1 - i / trail.length) * 5) * dpr; g.beginPath(); g.arc(cx + p.x, cy + p.y, w, 0, Math.PI * 2); g.fill();
      });
      const p = orbit(t, R), g = p.depth > 0 ? gf : gb;
      if (plane.complete && plane.naturalWidth) {
        const k = (p.depth > 0 ? 1.15 : 0.8) * R / 95;   // a little bigger in front, smaller behind
        g.save(); g.imageSmoothingEnabled = false; g.translate(cx + p.x, cy + p.y); if (p.dir < 0) g.scale(-1, 1);
        g.globalAlpha = p.depth > 0 ? 1 : 0.7; g.drawImage(plane, -31 * k, -14 * k, 62 * k, 27 * k); g.restore();
      }
    };
    raf = requestAnimationFrame(draw);
  });
}
