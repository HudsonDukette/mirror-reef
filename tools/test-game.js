/* Headless test for Mirror Reef. Opens index.html from disk (file://), plays all 24
   levels with real mouse clicks, checks for console errors, and writes screenshots.
   Needs Playwright:  NODE_PATH=/path/to/node_modules node tools/test-game.js
   Optional env: SHOTS=1 writes art/screenshots, BASE_URL=file:///... to use another copy. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const BASE = process.env.BASE_URL || ('file://' + path.join(root, 'index.html'));
const SHOTS = !!process.env.SHOTS;

/* Load the level solver the same way tools/solve.js does. */
const sandbox = { console, Math, Map, Set, Array, Object, Error };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/engine.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/levels.js'), 'utf8'), sandbox);
const Engine = sandbox.MirrorEngine;
const levels = sandbox.MirrorLevels.map(Engine.parse);
const solutions = levels.map(lv => {
  const s = Engine.solve(lv);
  if (!s) throw new Error('Level ' + lv.id + ' has no solution');
  return s.moves;
});

const wait = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
function check(ok, label, extra) {
  console.log((ok ? '  ok   ' : '  FAIL ') + label + (extra !== undefined ? '  [' + extra + ']' : ''));
  if (!ok) failures++;
}

async function state(page) { return page.evaluate(() => window.MirrorReefDebug.state()); }

async function clickTile(page, tileIndex, touch) {
  const lv = levels[(await state(page)).levelId - 1];
  const st = await state(page);
  const t = lv.rot[tileIndex];
  const box = await page.locator('#board').boundingBox();
  const x = box.x + st.ox + (t.x + 0.5) * st.cell;
  const y = box.y + st.oy + (t.y + 0.5) * st.cell;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

(async () => {
  if (SHOTS) fs.mkdirSync(path.join(root, 'art'), { recursive: true });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  const requests = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('request', r => requests.push(r.url()));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url()));

  console.log('Open ' + BASE);
  await page.goto(BASE);
  await wait(500);
  check(await page.locator('#screen-title.is-active').count() === 1, 'title screen shows');
  check(await page.title() === 'Mirror Reef', 'page title');
  const st0 = await state(page);
  check(st0.muted === false, 'sound is on by default');
  check(st0.unlocked === 1, 'only level 1 is open at start');
  if (SHOTS) { await page.screenshot({ path: path.join(root, 'art/title.png') }); }

  /* How to play dialog opens and closes. */
  await page.click('#btn-help');
  check(await page.locator('#help').isVisible(), 'help dialog opens');
  await page.click('#help-close');
  check(!(await page.locator('#help').isVisible()), 'help dialog closes');

  /* Levels screen: 24 buttons, 23 locked. */
  await page.click('#btn-levels');
  await wait(150);
  check(await page.locator('#level-grid .lv').count() === 24, 'level select has 24 levels');
  check(await page.locator('#level-grid .lv.is-locked').count() === 23, '23 levels locked at start');
  await page.click('#lv-back');
  await wait(150);

  /* Play all 24 levels through the real UI. */
  await page.click('#btn-play');
  await wait(350);
  const screenshotLevels = { 6: 'screenshot-1', 12: 'screenshot-2', 13: 'screenshot-3', 19: 'screenshot-4', 24: 'screenshot-5' };
  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i];
    let st = await state(page);
    if (st.levelId !== lv.id) {
      check(false, 'expected level ' + lv.id + ' but got ' + st.levelId);
      break;
    }
    const moves = solutions[i];
    for (let m = 0; m < moves.length; m++) {
      await clickTile(page, moves[m], false);
      await wait(35);
    }
    if (screenshotLevels[lv.id]) {
      await wait(260);
      if (SHOTS) await page.screenshot({ path: path.join(root, 'art', screenshotLevels[lv.id] + '.png') });
    }
    await page.locator('#win:not([hidden])').waitFor({ timeout: 4000 });
    await wait(750);
    st = await state(page);
    const starsText = await page.locator('#win-stars').getAttribute('aria-label');
    check(st.won && st.moves === moves.length && st.lit === st.prisms, 'L' + String(lv.id).padStart(2, '0') + ' ' + lv.name + ': cleared in ' + st.moves + ' moves (par ' + st.par + '), ' + starsText);
    if (lv.id === 24) {
      const kicker = await page.locator('#win-kicker').textContent();
      const line = await page.locator('#win-line').textContent();
      check(kicker === 'Reef complete', 'final win screen kicker', kicker);
      check(/72 of 72 stars/.test(line), 'final win screen totals', line);
      check((await page.locator('#win-next').textContent()) === 'Title', 'final button goes to title');
      if (SHOTS) await page.screenshot({ path: path.join(root, 'art/win-final.png') });
    } else if (lv.id === 12) {
      if (SHOTS) await page.screenshot({ path: path.join(root, 'art/win.png') });
    }
    await page.click('#win-next');
    await wait(160);
  }

  let st = await state(page);
  check(st.screen === 'title', 'final button returns to title', st.screen);
  check(await page.locator('#title-stars').textContent() === '72', 'title shows 72 of 72 stars');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mirror-reef-v1')));
  check(saved && saved.unlocked === 24 && Object.keys(saved.stars).length === 24, 'progress saved to localStorage');

  /* Level select after the run. */
  await page.click('#btn-levels');
  await wait(250);
  check(await page.locator('#level-grid .lv.is-locked').count() === 0, 'all levels open after the run');
  if (SHOTS) await page.screenshot({ path: path.join(root, 'art/levels.png') });

  /* Replay level 2 with extra moves: stars drop to 2. Also test reset and mute. */
  await page.locator('#level-grid .lv').nth(1).click();
  await wait(300);
  st = await state(page);
  check(st.levelId === 2 && st.moves === 0, 'level select opens level 2');
  const rot0 = levels[1].rot[0];
  await clickTile(page, 0, false);             // one wasted tap
  await wait(80);
  st = await state(page);
  check(st.moves === 1, 'move counter goes up');
  await page.click('#g-reset');
  await wait(120);
  st = await state(page);
  check(st.moves === 0 && st.lit === 0, 'reset clears moves and beam');
  /* mute toggle */
  await page.click('#g-sound');
  st = await state(page);
  check(st.muted === true && (await page.locator('#g-sound').getAttribute('aria-label')) === 'Unmute sound', 'mute button mutes');
  await page.click('#g-sound');
  st = await state(page);
  check(st.muted === false, 'mute button unmutes');
  /* one wasted full turn (4 taps), then the 4-move solution: 8 moves, 2 stars */
  for (let k = 0; k < 4; k++) { await clickTile(page, 0, false); await wait(40); }
  for (const mv of solutions[1]) { await clickTile(page, mv, false); await wait(40); }
  await page.locator('#win:not([hidden])').waitFor({ timeout: 4000 });
  await wait(800);
  check((await page.locator('#win-stars').getAttribute('aria-label')) === '2 of 3 stars', '8 moves on par 4 earns 2 stars', await page.locator('#win-line').textContent());
  const saved2 = await page.evaluate(() => JSON.parse(localStorage.getItem('mirror-reef-v1')));
  check(saved2.stars['2'] === 3, 'a lower score does not erase the 3 star best', 'stars[2]=' + saved2.stars['2']);
  /* replay keeps the overlay closed until a win */
  await page.click('#win-replay');
  await wait(150);
  check(!(await page.locator('#win').isVisible()) && (await state(page)).moves === 0, 'replay resets the level');
  await page.click('#g-back');
  await wait(150);
  check((await state(page)).screen === 'levels', 'back button goes to levels');

  /* No network requests, no console errors. */
  const external = requests.filter(u => !u.startsWith('file://') && !u.startsWith('data:'));
  check(external.length === 0, 'no network requests', requests.length + ' file:// requests, ' + external.length + ' external');
  check(errors.length === 0, 'no console errors or warnings', errors.join(' | ').slice(0, 400) || 'none');

  /* Phone-size run with touch taps on level 5, plus layout checks. */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const mp = await mctx.newPage();
  const merrors = [];
  mp.on('console', m => { if (m.type() === 'error') merrors.push(m.text()); });
  mp.on('pageerror', e => merrors.push('pageerror: ' + e.message));
  await mp.goto(BASE + '?fresh=1');
  await wait(400);
  /* wipe saved progress on this context, then reload */
  await mp.evaluate(() => localStorage.clear());
  await mp.reload();
  await wait(400);
  let fit = await mp.evaluate(() => ({
    sh: document.scrollingElement.scrollHeight, ih: window.innerHeight,
    sw: document.scrollingElement.scrollWidth, iw: window.innerWidth
  }));
  check(fit.sh <= fit.ih && fit.sw <= fit.iw, 'phone: title screen fits without scrolling', JSON.stringify(fit));
  await mp.locator('#btn-play').tap();
  await wait(400);
  fit = await mp.evaluate(() => {
    const cv = document.getElementById('board').getBoundingClientRect();
    const foot = document.querySelector('.game-foot').getBoundingClientRect();
    const bar = document.querySelector('#screen-game .topbar').getBoundingClientRect();
    return { sh: document.scrollingElement.scrollHeight, ih: window.innerHeight, sw: document.scrollingElement.scrollWidth, iw: window.innerWidth,
      cv: [Math.round(cv.left), Math.round(cv.top), Math.round(cv.right), Math.round(cv.bottom)], barBottom: Math.round(bar.bottom), footTop: Math.round(foot.top) };
  });
  check(fit.sh <= fit.ih && fit.sw <= fit.iw, 'phone: game screen fits without scrolling', JSON.stringify(fit));
  check(fit.cv[0] >= 0 && fit.cv[1] >= fit.barBottom - 1 && fit.cv[2] <= fit.iw && fit.cv[3] <= fit.footTop + 1, 'phone: board sits between top bar and footer');
  if (SHOTS) await mp.screenshot({ path: path.join(root, 'art/phone.png') });
  for (const mv of solutions[0]) { await clickTile(mp, mv, true); await wait(80); }
  await mp.locator('#win:not([hidden])').waitFor({ timeout: 4000 });
  await wait(800);
  st = await state(mp);
  check(st.won && st.moves === 2, 'phone: level 1 cleared with two touch taps');
  /* phone level select fits */
  await mp.locator('#win-levels').tap();
  await wait(300);
  fit = await mp.evaluate(() => ({ sh: document.scrollingElement.scrollHeight, ih: window.innerHeight, gridBottom: Math.round(document.getElementById('level-grid').getBoundingClientRect().bottom) }));
  check(fit.sh <= fit.ih && fit.gridBottom <= fit.ih, 'phone: level select fits without scrolling', JSON.stringify(fit));
  check(merrors.length === 0, 'phone: no console errors', merrors.join(' | ').slice(0, 300) || 'none');

  /* Cover art from the real title screen at 630x500. */
  if (SHOTS) {
    const cctx = await browser.newContext({ viewport: { width: 630, height: 500 }, deviceScaleFactor: 1 });
    const cp = await cctx.newPage();
    await cp.goto(BASE + '?cover=1');
    await wait(600);
    await cp.screenshot({ path: path.join(root, 'art/cover.png') });
    await cctx.close();
  }

  await browser.close();
  console.log(failures === 0 ? '\nALL CHECKS PASSED' : '\n' + failures + ' CHECK(S) FAILED');
  process.exit(failures === 0 ? 0 : 1);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
