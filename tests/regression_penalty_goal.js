// Regression test: penalty-flagged goals. Run: NODE_PATH=$(npm root -g) node tests/regression_penalty_goal.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const browser = await chromium.launch(); const failures = [];
  const check = (l, c, d) => { if (!c) failures.push(l); console.log((c ? 'PASS' : 'FAIL') + ' — ' + l + (c ? '' : '  [' + JSON.stringify(d) + ']')); };
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await page.addInitScript(() => { try { localStorage.setItem('nexteleven_team_lang', 'en'); } catch (e) {} });
  await page.route('**/rpc/get_public_team_data', r => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
  await page.goto('file://' + path.resolve(__dirname, '../team.html') + '?token=t'); await page.waitForTimeout(600);
  const r = await page.evaluate(() => {
    const g = { gameId: '1', date: '2026-12-19', gameTime: '14:00', actualKickoffAt: '2026-12-19T14:00:00Z', matchDurationMins: 80, secondHalfStartedAt: '2026-12-19T14:45:00Z', opponent: 'X', homeAway: 'Home', opponentScore: '0',
      goalScorers: [{ playerId: '1', goals: '2', calledUp: 'true' }, { playerId: '2', goals: '1', calledUp: 'true' }],
      goalEvents: [
        { scorerId: '1', scorerType: 'player', scoredAt: '2026-12-19T14:20:00Z', isPenalty: null },
        { scorerId: '1', scorerType: 'player', scoredAt: '2026-12-19T14:36:00Z', isPenalty: 'false' },
        { scorerId: '2', scorerType: 'player', scoredAt: '2026-12-19T15:05:00Z', isPenalty: 'true' } ] };
    const players = [{ playerId: '1', fullName: 'Caio Andrade' }, { playerId: '2', fullName: 'David Oliveira' }];
    const sum = buildMatchGoalSummary(g, g.goalScorers.map(x => ({ ...x, playerId: x.playerId, calledUp: true })), players.map(p => ({ ...p, playerId: p.playerId })), [], g.goalEvents);
    const t = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim(); };
    const cols = renderScorerColumns(g, { clubName: 'SLO' }, players, [], []);
    const res = renderResultScorers(g, players);
    return { pens: sum.ourGoals.map(x => !!x.penalty), cols: t(cols.html), res: t(res) };
  });
  check('only the flagged goal is a penalty ("false"/null are not)', JSON.stringify(r.pens.slice().sort()) === JSON.stringify([false, false, true]), r.pens);
  check('live card shows (P) on David only', /David[^C]*\(P\)/.test(r.cols) && !/Caio[^D]*\(P\)/.test(r.cols), r.cols);
  check('result expand shows (P) on the penalty', /\(P\)/.test(r.res) && /David/.test(r.res), r.res);
  const admin = await browser.newPage({ viewport: { width: 400, height: 800 } });
  await admin.goto('file://' + path.resolve(__dirname, '../index.html')); await admin.waitForTimeout(800);
  const a = await admin.evaluate(() => ({ fn: typeof cyclePenaltyGoals === 'function', cnt: penCount({ 'player:1': [{ isPenalty: true }, { isPenalty: false }, { isPenalty: true }] }, 'player', 1), none: penCount({}, 'player', 9) }));
  check('admin has the penalty cycle control and counts correctly', a.fn && a.cnt === 2 && a.none === 0, a);
  console.log('\n' + (failures.length ? failures.length + ' FAILURE(S)' : 'All checks passed.'));
  await browser.close(); process.exit(failures.length ? 1 : 0);
})();
