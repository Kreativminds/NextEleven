// Regression test: called-up player who did not show (no-show). Run: NODE_PATH=$(npm root -g) node tests/regression_no_show.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 400, height: 800 } });
  const failures = []; const check = (l, c, d) => { if (!c) failures.push(l); console.log((c ? 'PASS' : 'FAIL') + ' — ' + l + (c ? '' : '  [' + JSON.stringify(d) + ']')); };
  await page.goto('file://' + path.resolve(__dirname, '../index.html')); await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    try { I18n.set('EN'); } catch (e) {}
    const mk = () => ({ gameId: 1, playerId: 5, calledUp: true, role: 'Starter', playedFullGame: true, goals: 0 });
    const out = {};
    let g = applySquadStateRules(mk(), 'setNoShow');
    out.noShow = { c: g.calledUp, r: g.role, n: g.noShow, f: g.playedFullGame };
    g = applySquadStateRules(g, 'setCalledUp'); out.readded = { c: g.calledUp, n: g.noShow };
    g = applySquadStateRules(applySquadStateRules(mk(), 'setNoShow'), 'clearCalledUp'); out.cleared = { c: g.calledUp, n: g.noShow };
    g = applySquadStateRules(applySquadStateRules(mk(), 'setNoShow'), 'setStarter'); out.starter = { c: g.calledUp, r: g.role, n: g.noShow };
    out.hasFn = typeof markNoShow === 'function';
    out.en = I18n.t('gd_no_show'); out.enMark = I18n.t('gd_mark_no_show');
    I18n.set('PT'); out.pt = I18n.t('gd_no_show'); I18n.set('EN');
    return out;
  });
  check('marking a no-show: not called up, role cleared, flag set', r.noShow.c === false && r.noShow.r === null && r.noShow.n === true && r.noShow.f === false, r.noShow);
  check('adding them back clears the no-show flag', r.readded.c === true && r.readded.n === false, r.readded);
  check('unticking a player (never a no-show) leaves the flag off', r.cleared.c === false && r.cleared.n === false, r.cleared);
  check('selecting a no-show as starter makes them a normal starter again', r.starter.c === true && r.starter.r === 'Starter' && r.starter.n === false, r.starter);
  check('markNoShow exists', r.hasFn);
  check('labels in English and Portuguese', r.en === 'No-show' && r.enMark === 'Mark as no-show' && r.pt === 'Faltou', [r.en, r.enMark, r.pt]);
  console.log('\n' + (failures.length ? failures.length + ' FAILURE(S)' : 'All checks passed.'));
  await browser.close(); process.exit(failures.length ? 1 : 0);
})();
