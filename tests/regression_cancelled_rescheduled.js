// Regression test: cancelled + rescheduled fixtures (team.html parents page, index.html admin).
// Run: NODE_PATH=$(npm root -g) node tests/regression_cancelled_rescheduled.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const failures = [];
  const check = (label, cond, detail) => { if (!cond) failures.push(label); console.log((cond ? 'PASS' : 'FAIL') + ' — ' + label + (cond ? '' : '  [' + JSON.stringify(detail) + ']')); };

  // ── Parents page ──
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await page.addInitScript(() => { try { localStorage.setItem('nexteleven_team_lang', 'en'); } catch (e) {} });
  await page.route('**/rpc/get_public_team_data', r => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
  await page.goto('file://' + path.resolve(__dirname, '../team.html') + '?token=test');
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => {
    const cancelled = { gameId: '257', date: '2026-11-21', gameTime: '14:00', opponent: 'Palmense', homeAway: 'Home', round: '8', fixtureStatus: 'cancelled', rescheduledToGameId: '275' };
    const resched = { gameId: '275', date: '2026-12-01', gameTime: '14:00', opponent: 'Palmense', homeAway: 'Home', round: '8', fixtureStatus: 'confirmed', rescheduledFromGameId: '257', venue: 'Campo Branca Lucas' };
    const plain = { gameId: '258', date: '2026-12-05', gameTime: '14:00', opponent: 'Sacavenense', homeAway: 'Home', round: '10', fixtureStatus: 'confirmed' };
    _gamesById = new Map([cancelled, resched, plain].map(g => [String(g.gameId), g]));
    const txt = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim(); };
    const out = {};
    out.isCancelled = isCancelledGame(cancelled) && !isCancelledGame(resched) && !isCancelledGame(plain);
    out.card = txt(renderCancelledCard([cancelled]));
    out.cardEmpty = renderCancelledCard([]) === '';
    out.rowResched = txt(renderUpcomingMatchRow(resched, 0));
    out.rowPlain = txt(renderUpcomingMatchRow(plain, 1));
    const host = document.createElement('div'); host.style.width = '328px'; host.innerHTML = renderCancelledCard([cancelled]) + renderUpcomingMatchRow(resched, 0); document.body.prepend(host);
    out.overflow = host.scrollWidth > host.clientWidth + 1;
    // no new date yet
    out.noDate = txt(renderCancelledCard([Object.assign({}, cancelled, { rescheduledToGameId: undefined })]));
    return out;
  });
  check('cancelled detection', r.isCancelled);
  check('cancelled card shows opponent, date, Cancelled and the new date', /Palmense/.test(r.card) && /Cancelled/.test(r.card) && /Rescheduled to/.test(r.card) && /01\/12|1 Dec|2026/.test(r.card), r.card);
  check('no card when nothing is cancelled', r.cardEmpty);
  check('rescheduled game shows a Rescheduled tag with the original date', /Rescheduled/.test(r.rowResched) && /Originally/.test(r.rowResched), r.rowResched);
  check('an ordinary game has no rescheduled tag', !/Rescheduled/.test(r.rowPlain), r.rowPlain);
  check('cancelled without a new date says so', /New date to be confirmed/.test(r.noDate), r.noDate);
  check('no horizontal overflow at phone width', !r.overflow);

  // ── Admin app logic ──
  const admin = await browser.newPage({ viewport: { width: 400, height: 800 } });
  await admin.goto('file://' + path.resolve(__dirname, '../index.html'));
  await admin.waitForTimeout(800);
  const a = await admin.evaluate(() => {
    try { I18n.set('EN'); } catch (e) {}
    const past = { gameId: 1, seasonId: 6, date: '2020-01-01', gameTime: '14:00', opponent: 'X', fixtureStatus: 'confirmed' };
    const canc = Object.assign({}, past, { fixtureStatus: 'cancelled' });
    const m = new Map([[6, { seasonId: 6 }]]);
    const resched = Object.assign({}, past, { fixtureStatus: 'confirmed', rescheduledFromGameId: 1 });
    const t = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim(); };
    return {
      pastVisible: isGameResultVisible(past, m), cancelledVisible: isGameResultVisible(canc, m),
      badgeCancelled: t(fixtureStatusBadge(canc)), badgeResched: t(fixtureStatusBadge(resched)), badgePlain: t(fixtureStatusBadge(past)),
      option: !!document.querySelector('#gf-fixture-status option[value="cancelled"]'),
    };
  });
  check('a past confirmed game counts as played', a.pastVisible === true, a);
  check('a cancelled game never counts as played (no 0-0 result, no stats)', a.cancelledVisible === false, a);
  check('admin badge reads Cancelled', /Cancelled/.test(a.badgeCancelled), a.badgeCancelled);
  check('admin badge shows Rescheduled on the new game', /Rescheduled/.test(a.badgeResched), a.badgeResched);
  check('plain game badge unchanged', /Confirmed/.test(a.badgePlain) && !/Rescheduled/.test(a.badgePlain), a.badgePlain);
  check('game form offers the Cancelled status', a.option);

  console.log('\n' + (failures.length ? failures.length + ' FAILURE(S)' : 'All checks passed.'));
  await browser.close();
  process.exit(failures.length ? 1 : 0);
})();
