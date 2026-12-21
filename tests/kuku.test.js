// 九九ゲーム（問題・判定・にがて・記録・プリント）のテスト: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../kuku/game.js');
const C = require('../calc.js');
const S = require('../sheets.js');

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ans = (k, ms, ok = true) => ({ q: { a: Number(k[0]), b: Number(k[2]) }, digits: '', ok, ms });
const NO_REC = { best: {}, miss: {}, state: {}, plays: 0 };

test('設定の正規化: 段なしはぜんぶの段・20 問、逆はばらばら、順番どおりは全部', () => {
  assert.deepEqual(G.normalizeSettings({}), { dir: 'fwd', dans: ALL, order: 'random', count: 20 });
  assert.deepEqual(G.normalizeSettings({ dir: 'rev', dans: [7, 3, 3, 12, 0], order: 'seq', count: 20 }), { dir: 'rev', dans: [3, 7], order: 'random', count: 20 });
  assert.deepEqual(G.normalizeSettings({ dans: [9], order: 'seq', count: 10 }), { dir: 'fwd', dans: [9], order: 'seq', count: 0 });
  assert.equal(G.totalOf(G.normalizeSettings({ dans: [1, 2, 3, 4, 5, 6, 7, 8, 9], count: 0 })), 81);
});

test('式→答え: 1 から順は段ごとに 1〜9、ばらばらは全部を一巡するまで重ならず、続けて同じ問題を出さない', () => {
  const seq = G.makeQuestions(G.normalizeSettings({ dans: [3, 6], order: 'seq' }), 1);
  assert.deepEqual(seq.map((q) => q.a + '×' + q.b), [1, 2, 3, 4, 5, 6, 7, 8, 9].map((b) => '3×' + b).concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map((b) => '6×' + b)));
  for (let seed = 1; seed <= 50; seed++) {
    const all = G.makeQuestions(G.normalizeSettings({ dans: [1, 2, 3, 4, 5, 6, 7, 8, 9], count: 0 }), seed);
    assert.equal(all.length, 81);
    assert.equal(new Set(all.map((q) => q.a + '×' + q.b)).size, 81);
    const twenty = G.makeQuestions(G.normalizeSettings({ dans: [7], count: 20 }), seed);
    assert.equal(twenty.length, 20);
    for (let i = 1; i < 20; i++) assert.ok(!(twenty[i].a === twenty[i - 1].a && twenty[i].b === twenty[i - 1].b));
    assert.ok(twenty.every((q) => q.a === 7));
  }
});

test('答え→式（逆）: 選んだ段の答えから出し、1〜9 どうしのどの式でも正解', () => {
  assert.deepEqual(G.products([7]), [7, 14, 21, 28, 35, 42, 49, 56, 63]);
  assert.equal(G.products([1, 2, 3, 4, 5, 6, 7, 8, 9]).length, 36);   // 九九の答えは 36 種類
  assert.deepEqual(G.pairsOf(24), [[3, 8], [4, 6], [6, 4], [8, 3]]);
  assert.deepEqual(G.pairsOf(49), [[7, 7]]);
  const qs = G.makeQuestions(G.normalizeSettings({ dir: 'rev', dans: [7], count: 0 }), 5);
  assert.equal(qs.length, 9);
  assert.deepEqual(qs.map((q) => q.p).sort((a, b) => a - b), G.products([7]));
  assert.equal(G.judge({ p: 24 }, '38'), true);
  assert.equal(G.judge({ p: 24 }, '64'), true);
  assert.equal(G.judge({ p: 24 }, '46'), true);
  assert.equal(G.judge({ p: 24 }, '212'), false);
  assert.equal(G.judge({ p: 24 }, '55'), false);
  assert.equal(G.needDigits({ p: 24 }), 2);
});

test('判定: 答えの桁数で決まる。0 や先頭の 0 はまちがい', () => {
  assert.equal(G.judge({ a: 6, b: 7 }, '42'), true);
  assert.equal(G.judge({ a: 6, b: 7 }, '24'), false);
  assert.equal(G.judge({ a: 1, b: 1 }, '1'), true);
  assert.equal(G.needDigits({ a: 1, b: 9 }), 1);
  assert.equal(G.needDigits({ a: 2, b: 5 }), 2);
  for (let a = 1; a <= 9; a++) for (let b = 1; b <= 9; b++) assert.equal(G.judge({ a, b }, String(a * b)), true);
});

test('にがて: おそかったは、中央値の 2 倍を超え、かつ 3 秒を超えた九九だけ', () => {
  const fast = ['2×1', '2×2', '2×3', '2×4', '2×5'].map((k) => ans(k, 1000));
  // 中央値 1 秒: 2 倍（2 秒）は超えても 3 秒を超えない物と、ちょうど 3 秒は入らない
  let r = G.judgeRound([...fast, ans('7×8', 2900), ans('6×7', 3000), ans('8×7', 3001)]);
  assert.equal(r.median, 1000);
  assert.deepEqual(r.slow, ['8×7']);
  assert.deepEqual(r.missed, []);
  // 中央値 2 秒: 3 秒を超えても、ちょうど 2 倍までは入らない
  r = G.judgeRound([...fast.map((x) => ({ ...x, ms: 2000 })), ans('7×8', 4000), ans('6×7', 4001)]);
  assert.deepEqual(r.slow, ['6×7']);
  // 計れなかった問題（画面を離れた）は、おそいにも速いにもしない
  r = G.judgeRound([...fast, ans('9×9', 0)]);
  assert.deepEqual(r.slow, []);
  assert.ok(!r.events.some((e) => e.k === '9×9'));
  assert.deepEqual(G.judgeRound([]), { median: 0, wrongs: [], missed: [], slow: [], events: [] });
});

test('にがて: 6 秒を超えた九九は、中央値に関わらず「おそかった」。ちょうど 6 秒は入らない', () => {
  const keys = ['2×1', '3×4', '5×5', '7×8', '9×6'];
  // どの九九も同じに 8 秒: 中央値の 2 倍の線には 1 つも掛からない
  const r = G.judgeRound(keys.map((k) => ans(k, 8000)));
  assert.equal(r.median, 8000);
  assert.deepEqual(r.slow, keys);
  assert.deepEqual(r.missed, []);
  const rec = G.addResult(G.normalizeRecords({}), G.normalizeSettings({}), 40000, r, '2026-12-22').rec;
  assert.deepEqual(G.weakKeys(rec), keys);
  assert.equal(G.resultView(r, rec), 'weak');
  assert.deepEqual(G.judgeRound(keys.map((k) => ans(k, 6000))).slow, []);
  assert.deepEqual(G.judgeRound([...keys.slice(1).map((k) => ans(k, 6000)), ans('2×1', 6001)]).slow, ['2×1']);
  assert.deepEqual(G.judgeRound([ans('7×8', 6001)], 5000).slow, ['7×8']);   // まちがえた問題だけの回
});

test('遊んだ後の形: この回のにがてが在る／全部すぐで前からのにがてが残る／にがて 0', () => {
  const s = G.normalizeSettings({});
  const play = (rec, ...a) => { const round = G.judgeRound(a); const next = G.addResult(rec, s, 1000, round, '2026-12-22').rec; return { rec: next, view: G.resultView(round, next) }; };
  const a = play(G.normalizeRecords({}), ans('7×8', 1000, false), ans('2×1', 1000));
  assert.equal(a.view, 'weak');
  const b = play(a.rec, ans('2×1', 1000), ans('2×2', 1000));      // 7×8 は出ていない
  assert.equal(b.view, 'both');
  assert.deepEqual(G.weakKeys(b.rec), ['7×8']);
  const c = play(b.rec, ans('7×8', 1000));                          // 1 回目のすぐ: まだ残る
  assert.equal(c.view, 'both');
  assert.equal(play(c.rec, ans('7×8', 1000)).view, 'clear');        // 2 回目のすぐ: 外れる
});

test('にがて: まちがえた九九は、答えを見たあとの答え直しを数えない。まちがえた問題だけの回は前の中央値で決める', () => {
  const r = G.judgeRound([ans('2×1', 1000), ans('7×8', 5000, false), ans('2×2', 1000), ans('7×8', 9000, false), ans('7×8', 800)]);
  assert.deepEqual(r.wrongs, ['7×8', '7×8']);
  assert.deepEqual(r.missed, ['7×8']);
  assert.deepEqual(r.slow, []);
  assert.deepEqual(r.events, [{ k: '2×1', s: 'q' }, { k: '7×8', s: 'm' }, { k: '2×2', s: 'q' }]);
  assert.equal(r.median, 1000);
  assert.deepEqual(G.judgeRound([ans('7×8', 6000)]).slow, []);
  assert.deepEqual(G.judgeRound([ans('7×8', 6000)], 1000).slow, ['7×8']);
});

test('にがて（逆）: まちがえた答えは、その答えになる式の全部。正しく答えたら、答えた式', () => {
  const r = G.judgeRound([
    { q: { p: 24 }, digits: '55', ok: false, ms: 1000 }, { q: { p: 42 }, digits: '67', ok: true, ms: 1000 },
    { q: { p: 49 }, digits: '77', ok: true, ms: 1000 }, { q: { p: 56 }, digits: '78', ok: true, ms: 5000 }, { q: { p: 24 }, digits: '38', ok: true, ms: 900 }]);
  assert.deepEqual(r.missed, ['=24']);
  assert.deepEqual(r.slow, ['7×8']);
  const st = G.applyEvents({}, r.events);
  assert.deepEqual(G.weakKeys({ state: st }), ['3×8', '4×6', '6×4', '7×8', '8×3']);
  assert.equal(st['6×7'].s, 'q');
  assert.equal(st['7×6'], undefined);
});

test('にがては、続けて 2 回すぐに答えたら外れる。間でおそい・まちがいが在れば数え直し', () => {
  const q = [{ k: '7×8', s: 'q' }], m = [{ k: '7×8', s: 'm' }], s = [{ k: '7×8', s: 's' }];
  const run = (...rounds) => rounds.reduce((st, e) => G.applyEvents(st, e), {});
  const weak = (st) => G.weakKeys({ state: st });
  assert.deepEqual(weak(run(q)), []);
  assert.deepEqual(weak(run(m, q)), ['7×8']);
  assert.deepEqual(weak(run(m, q, q)), []);
  assert.deepEqual(weak(run(s, q, s, q)), ['7×8']);
  assert.deepEqual(weak(run(m, q, m, q)), ['7×8']);
  assert.deepEqual(weak(run(m, q, q, m)), ['7×8']);
  const before = run(m);
  G.applyEvents(before, q);
  assert.deepEqual(before, { '7×8': { s: 'm', q: 0 } });   // 元は変えない
});

test('記録: いちばん速い記録・まちがえた数・状態。壊れた記録は捨てる', () => {
  const s = G.normalizeSettings({ dans: [7], count: 10 });
  const miss = (...ks) => G.judgeRound(ks.map((k) => (k[0] === '=' ? { q: { p: Number(k.slice(1)) }, digits: '11', ok: false, ms: 1 } : ans(k, 1000, false))));
  const r1 = G.addResult(G.normalizeRecords({}), s, 21000, miss('7×8', '7×6', '7×8'), '2026-09-25');
  assert.equal(r1.isBest, true);
  assert.equal(r1.prevMs, null);
  assert.deepEqual(r1.rec.best['fwd|7|random|10'], { ms: 21000, date: '2026-09-25' });
  assert.deepEqual(r1.rec.miss, { '7×8': 2, '7×6': 1 });
  assert.deepEqual(G.weakKeys(r1.rec), ['7×6', '7×8']);
  const r2 = G.addResult(r1.rec, s, 18000, miss(), '2026-09-26');
  assert.equal(r2.isBest, true);
  assert.equal(r2.prevMs, 21000);
  const r3 = G.addResult(r2.rec, s, 30000, miss('=42'), '2026-09-27');
  assert.equal(r3.isBest, false);
  assert.equal(r3.rec.plays, 3);
  assert.deepEqual(G.weakKeys(r3.rec), ['6×7', '7×6', '7×8']);
  // まちがえた問題だけの回: 速い記録と回数は動かず、状態は動く
  const r4 = G.addResult(r3.rec, null, 500, G.judgeRound([ans('7×8', 900), ans('7×8', 900)]), '2026-09-27');
  assert.equal(r4.rec.plays, 3);
  assert.deepEqual(r4.rec.best, r3.rec.best);
  assert.equal(r4.isBest, false);
  assert.deepEqual(G.weakKeys(r4.rec), ['6×7', '7×6']);
  const bad = G.normalizeRecords({ best: { 'fwd|7|random|10': { ms: 'x' }, 'zzz': { ms: 100 }, 'rev|123|random|20': { ms: 5000, date: '2026-09-25T10:00' } }, miss: { '7×8': 2, '0×1': 1, '=100': 1, 'a': 1 }, plays: -3,
    state: { '7×8': { s: 's', q: 7 }, '6×7': { s: 'zz' }, '10×1': { s: 'm' }, '2×2': null, '3×3': { s: 'q', q: 1 }, '4×4': 'm' } });
  assert.deepEqual(bad, { best: { 'rev|123|random|20': { ms: 5000, date: '2026-09-25' } }, miss: { '7×8': 2 }, state: { '7×8': { s: 's', q: 1 }, '3×3': { s: 'q', q: 0 } }, plays: 0 });
});

test('前から端末に在る記録: 速い記録・まちがえた数・回数・出し方は残り、まちがえた九九がにがてになる', () => {
  const old = { settings: { dir: 'fwd', dans: [2], order: 'random', count: 10 },
    records: { best: { 'fwd|2|random|10': { ms: 22100, date: '2026-12-22' } }, miss: { '2×6': 1, '2×3': 1, '=49': 2 }, plays: 1 } };
  const d = G.loadData(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(d.settings, old.settings);
  assert.deepEqual(d.records.best, old.records.best);
  assert.deepEqual(d.records.miss, old.records.miss);
  assert.equal(d.records.plays, 1);
  assert.deepEqual(G.weakKeys(d.records), ['2×3', '2×6', '7×7']);
  // 保存し直して開いても同じ（外れたにがてが、まちがえた数から戻らない）
  assert.deepEqual(G.loadData(JSON.parse(JSON.stringify(d))), d);
  const cleared = G.addResult(d.records, null, 1, G.judgeRound([ans('2×6', 900), ans('2×6', 900)]), '2026-12-23').rec;
  assert.deepEqual(G.weakKeys(G.loadData(JSON.parse(JSON.stringify({ settings: d.settings, records: cleared }))).records), ['2×3', '7×7']);
});

test('前から端末に在る記録: 遊んでいない前の既定だけを今の既定にし、選んだ出し方は残す。読めない物は空から', () => {
  const now = G.normalizeSettings({});
  const oldDefault = { dir: 'fwd', dans: [2], order: 'random', count: 10 };
  assert.deepEqual(G.loadData({ settings: oldDefault, records: { best: {}, miss: {}, plays: 0 } }).settings, now);
  assert.deepEqual(G.loadData({ settings: { ...oldDefault, dans: [7] }, records: { best: {}, miss: {}, plays: 0 } }).settings.dans, [7]);
  assert.deepEqual(G.loadData({ settings: oldDefault, records: NO_REC }).settings, oldDefault);   // 今の頁で 2 の段・10 問を選んだ
  for (const x of [null, undefined, [], 'こわれた', 5, { settings: 3, records: [] }, { records: { best: 1, miss: null, state: [], plays: 'x' } }]) {
    assert.deepEqual(G.loadData(x), { settings: now, records: NO_REC }, JSON.stringify(x));
  }
});

const itemsOf = (p) => p.wb.pages.flatMap((x) => x.items.map((i) => i.a + '×' + i.b));
test('プリント: にがてだけは、4 つ以下なら 10 問になるまでくり返す。同じ九九を続けない', () => {
  for (let seed = 1; seed <= 200; seed++) {
    for (const keys of [['7×8', '6×7'], ['6×7', '7×6'], ['7×7', '7×8'], ['7×8', '6×7', '4×8'], ['7×8', '6×7', '4×8', '9×9']]) {
      const list = itemsOf(G.buildPrint({ kind: 'weak', keys }, seed));
      assert.equal(list.length, 10);
      list.forEach((k, i) => assert.notEqual(k, list[i - 1], list.join()));
      const n = keys.map((k) => list.filter((x) => x === k).length);
      assert.equal(n.reduce((x, y) => x + y), 10);
      assert.ok(Math.max(...n) - Math.min(...n) <= 1, list.join());
      const m = keys.length;                                         // 1 巡目と 2 巡目は順番がちがう
      if (m > 2) assert.notDeepEqual(list.slice(0, m), list.slice(m, m * 2));
    }
  }
});

test('プリント: にがてが 1 つなら掛ける順を入れ替えた九九と交互、7×7 はそのまま。5 つからは 1 回ずつ', () => {
  const list = (keys) => itemsOf(G.buildPrint({ kind: 'weak', keys }, 5));
  assert.deepEqual(list(['7×8']), [1, 2, 3, 4, 5].flatMap(() => ['7×8', '8×7']));
  assert.deepEqual(list(['7×7']), Array(10).fill('7×7'));
  const five = ['7×8', '6×7', '4×8', '9×9', '3×7'];
  assert.deepEqual(list(five).sort(), [...five].sort());
  for (const keys of [['7×8'], ['7×7'], ['7×8', '6×7'], five.slice(0, 4), five]) {
    const p = G.buildPrint({ kind: 'weak', keys }, 5), r = S.render(p.wb, p.state);
    assert.deepEqual([r.questions, r.answers], [1, 1]);
  }
});

test('プリント: にがてだけ 5 つは、その九九だけを 1 回ずつ。答えのページつき', () => {
  const keys = ['7×8', '6×7', '4×8', '9×9', '3×7'];
  const p = G.buildPrint({ kind: 'weak', keys }, 123);
  assert.deepEqual(itemsOf(p).sort(), [...keys].sort());
  assert.deepEqual(keys, ['7×8', '6×7', '4×8', '9×9', '3×7']);
  const r = S.render(p.wb, p.state);
  assert.equal(r.questions, 1);
  assert.equal(r.answers, 1);
  assert.match(r.html, /にがてな 九九/);
  assert.match(r.html, /<span class="ans-fill">56<\/span>/);
  assert.match(r.html, /ar-c10/);
  assert.equal(G.SAMPLE.length, 6);
  assert.equal(new Set(itemsOf(G.buildPrint({ kind: 'weak', keys: G.SAMPLE }, 1))).size, 6);
});

test('プリント: 段をえらぶは 9 問ずつ（順番どおり・ばらばら）、ぜんぶは 81 問。重なりなし', () => {
  const seq = G.buildPrint({ kind: 'dan', dans: [7, 3], order: 'seq' }, 1);
  assert.deepEqual(itemsOf(seq), [3, 7].flatMap((a) => ALL.map((b) => a + '×' + b)));
  assert.match(S.render(seq.wb, seq.state).html, /3・7 のだん</);
  const rnd = G.buildPrint({ kind: 'dan', dans: [7, 3], order: 'random' }, 1);
  assert.notDeepEqual(itemsOf(rnd), itemsOf(seq));
  assert.deepEqual(itemsOf(rnd).sort(), itemsOf(seq).sort());
  assert.match(S.render(rnd.wb, rnd.state).html, /3・7 のだん（ばらばら）/);
  const all = G.buildPrint({ kind: 'all' }, 9);
  assert.equal(new Set(itemsOf(all)).size, 81);
  assert.equal(itemsOf(all).length, 81);
  assert.deepEqual(all.wb.pages.map((x) => x.items.length), [30, 30, 21]);
  assert.equal(S.render(all.wb, all.state).answers, 3);
  assert.deepEqual(G.buildPrint({ kind: 'dan', dans: [1, 2, 3, 4], order: 'seq' }, 1).wb.pages.map((x) => x.items.length), [20, 16]);
});

test('時間の表示', () => assert.equal(G.secText(12345), '12.3'));
