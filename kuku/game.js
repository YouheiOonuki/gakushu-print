// ===========================
// 九九ゲーム — 問題・判定・記録（画面から切り離した純粋関数）
// 問題の並びは学習プリントの九九（calc.js の genKuku）と同じ作り方（ばらばらは全部を一巡してから次、同じ問題を続けない）
// ブラウザでは window.KukuGame、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  var Calc = root.Calc || (typeof require !== 'undefined' ? require('../calc.js') : null);

  var COUNTS = [10, 20, 0];          // 0 = 選んだ段の全部（段の数 × 9）
  var MAX_MISS_KEYS = 200;
  var MAX_BEST = 100;
  var ALL_DANS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  // にがての決め方（yorozu-plans 企画書 33 の 11.3）
  var SLOW_TIMES = 2;                // おそかった: その回の中央値の何倍を超えたら
  var SLOW_MS = 3000;                // おそかった: かつ、この時間を超えたら
  var SLOW_MAX_MS = 6000;            // おそかった: 中央値に関わらず、この時間を超えたら
  var CLEAR_STREAK = 2;              // にがてから外れる: 続けて何回すぐに答えたら
  // にがてだけのプリント（企画書 33 の 11.5）: この数以下なら、くり返して REPEAT_TO 問にする
  var REPEAT_MAX = 4;
  var REPEAT_TO = 10;
  // 記録が無いときに見せるプリントの見本
  var SAMPLE = ['7×8', '6×7', '4×8', '8×6', '9×7', '7×4'];

  function uniqSorted(a) {
    return (Array.isArray(a) ? a : []).map(Number)
      .filter(function (x, i, arr) { return x >= 1 && x <= 9 && x % 1 === 0 && arr.indexOf(x) === i; })
      .sort(function (x, y) { return x - y; });
  }

  /** 設定をそろえる。dir: fwd（式→答え）／rev（答え→式）、order: seq（1 から順）／random、count: 10・20・0（全部） */
  function normalizeSettings(v) {
    var o = v && typeof v === 'object' ? v : {};
    var dans = uniqSorted(o.dans);
    var dir = o.dir === 'rev' ? 'rev' : 'fwd';
    var order = o.order === 'seq' ? 'seq' : 'random';
    if (dir === 'rev') order = 'random';     // 逆は答えの並びをばらばらにだけ出す
    var count = COUNTS.indexOf(Number(o.count)) >= 0 ? Number(o.count) : 20;
    if (order === 'seq') count = 0;           // 順番どおりは選んだ段の全部
    return { dir: dir, dans: dans.length ? dans : ALL_DANS.slice(), order: order, count: count };
  }

  /** 選んだ段の答え（重なりなし、小さい順）。逆のときの問題のもと */
  function products(dans) {
    var seen = {}, out = [];
    dans.forEach(function (d) { for (var i = 1; i <= 9; i++) if (!seen[d * i]) { seen[d * i] = true; out.push(d * i); } });
    return out.sort(function (x, y) { return x - y; });
  }

  /** 1〜9 どうしで p になる式（a × b の組。6×7 と 7×6 は別に数える） */
  function pairsOf(p) {
    var out = [];
    for (var a = 1; a <= 9; a++) if (p % a === 0 && p / a >= 1 && p / a <= 9) out.push([a, p / a]);
    return out;
  }

  /** 問題の数（count が 0 のときは段の数 × 9。逆は答えの種類の数） */
  function totalOf(s) {
    if (s.count) return s.count;
    return s.dir === 'rev' ? products(s.dans).length : s.dans.length * 9;
  }

  /**
   * 問題の並びを作る。fwd は {a, b}、rev は {p}
   * @param {object} s normalizeSettings 済み
   * @param {number} seed
   */
  function makeQuestions(s, seed) {
    var n = totalOf(s);
    if (s.dir === 'fwd') {
      var list = Calc.genKuku({ dans: s.dans, order: s.order === 'seq' ? 'seq' : 'random' }, seed, n);
      return list.slice(0, n).map(function (q) { return { a: q.a, b: q.b }; });
    }
    var rng = Calc.makeRng(seed, 808);
    var pool = products(s.dans), out = [], bag = [];
    while (out.length < n) {
      if (!bag.length) bag = rng.shuffle(pool);
      var p = bag.pop();
      var prev = out[out.length - 1];
      if (prev && prev.p === p && bag.length) { bag.unshift(p); continue; }
      out.push({ p: p });
    }
    return out;
  }

  /** 問題の答えの桁数（fwd）。逆は 2（□ × □ の 2 つ） */
  function needDigits(q) { return q.p ? 2 : String(q.a * q.b).length; }

  /** 判定。digits は押した数字の文字列（'42'、逆は '67' で 6×7） */
  function judge(q, digits) {
    var d = String(digits || '');
    if (q.p) {
      if (d.length !== 2) return false;
      var x = Number(d[0]), y = Number(d[1]);
      return x >= 1 && y >= 1 && x * y === q.p;
    }
    return d !== '' && Number(d) === q.a * q.b && /^\d+$/.test(d);
  }

  /** まちがえた記録のキー（fwd は 6×7、rev は =42） */
  function missKey(q) { return q.p ? '=' + q.p : q.a + '×' + q.b; }

  /** 記録のキー（設定ごとのいちばん速い記録） */
  function bestKey(s) { return [s.dir, s.dans.join(''), s.order, s.count].join('|'); }

  /** 記録（localStorage・ファイル）をそろえる */
  function normalizeRecords(v) {
    var o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    var best = {}, miss = {};
    var b = o.best && typeof o.best === 'object' ? o.best : {};
    Object.keys(b).slice(0, MAX_BEST).forEach(function (k) {
      if (!/^(fwd|rev)\|[1-9]{1,9}\|(seq|random)\|(0|10|20)$/.test(k)) return;
      var r = b[k] || {};
      var ms = Math.round(Number(r.ms));
      if (!(ms > 0 && ms < 3600000)) return;
      best[k] = { ms: ms, date: typeof r.date === 'string' ? r.date.slice(0, 10) : '' };
    });
    var m = o.miss && typeof o.miss === 'object' ? o.miss : {};
    Object.keys(m).slice(0, MAX_MISS_KEYS).forEach(function (k) {
      if (!/^([1-9]×[1-9]|=\d{1,2})$/.test(k)) return;
      var n = Math.round(Number(m[k]));
      if (n > 0) miss[k] = Math.min(n, 9999);
    });
    var plays = Math.round(Number(o.plays));
    return { best: best, miss: miss, state: normalizeKukuState(o.state, miss), plays: plays > 0 ? Math.min(plays, 999999) : 0 };
  }

  /** 問題のキー（6×7、逆は =42）が指す九九。逆は、その答えになる式の全部 */
  function kukuKeys(k) {
    return k[0] === '=' ? pairsOf(Number(k.slice(1))).map(function (ab) { return ab[0] + '×' + ab[1]; }) : [k];
  }

  /**
   * 九九ごとの今の状態をそろえる: { '6×7': { s: 'm' まちがえた／'s' おそかった／'q' すぐ答えた, q: にがての間に続けてすぐ答えた回数 } }
   * まだ出ていない九九は持たない。state の無い前の形の記録は、まちがえた数（miss）の在る九九を「まちがえた」にする
   */
  function normalizeKukuState(v, miss) {
    var out = {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      Object.keys(miss).forEach(function (k) { kukuKeys(k).forEach(function (t) { out[t] = { s: 'm', q: 0 }; }); });
      return out;
    }
    Object.keys(v).forEach(function (k) {
      var e = v[k];
      if (!/^[1-9]×[1-9]$/.test(k) || !e || ['m', 's', 'q'].indexOf(e.s) < 0) return;
      var q = Math.round(Number(e.q));
      out[k] = { s: e.s, q: e.s !== 'q' && q > 0 ? Math.min(q, CLEAR_STREAK - 1) : 0 };
    });
    return out;
  }

  /**
   * 端末に在った中身（JSON を読んだ物。読めなければ null）から、画面が使う形を作る。
   * 前の頁は開いただけで出し方（2 の段・ばらばら・10 問）を保存していたので、1 回も遊んでいない前の形の出し方は今の既定にする
   */
  function loadData(raw) {
    var o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var records = normalizeRecords(o.records);
    var untouched = !records.plays && !(o.records && o.records.state) && o.settings && bestKey(normalizeSettings(o.settings)) === 'fwd|2|random|10';
    return { settings: normalizeSettings(untouched ? null : o.settings), records: records };
  }

  function median(a) {
    var b = a.slice().sort(function (x, y) { return x - y; }), h = b.length >> 1;
    return !b.length ? 0 : b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2;
  }

  /**
   * 1 回分の答えを、まちがえた・おそかった・すぐ答えた に分ける
   * まちがえたあと、答えを見てからもう一度出た問題は数えない
   * @param {{q: object, digits: string, ok: boolean, ms: number}[]} answers 答えた順。ms は問題が出てから押し終わるまで（0 は計れなかった）
   * @param {number} [base] 中央値を前の回から引き継ぐとき（まちがえた問題だけの回）
   * @returns {{median: number, wrongs: string[], missed: string[], slow: string[], events: {k: string, s: string}[]}}
   *   wrongs はまちがえた問題のキー（重なりあり）、missed はその重なりなし、slow はおそかった九九、events は状態の動き
   */
  function judgeRound(answers, base) {
    var wrongs = [], gone = {}, first = [], events = [];
    answers.forEach(function (x) {
      var keys = x.ok ? [x.q.p ? x.digits[0] + '×' + x.digits[1] : missKey(x.q)] : kukuKeys(missKey(x.q));
      if (!x.ok) wrongs.push(missKey(x.q));
      keys.forEach(function (k) {
        if (gone[k]) return;
        if (!x.ok) { gone[k] = true; events.push({ k: k, s: 'm' }); }
        else if (x.ms > 0) { var e = { k: k, s: 'q', ms: x.ms }; first.push(e); events.push(e); }
      });
    });
    var med = base || median(first.map(function (e) { return e.ms; }));
    first.forEach(function (e) { if ((e.ms > med * SLOW_TIMES && e.ms > SLOW_MS) || e.ms > SLOW_MAX_MS) e.s = 's'; });
    var uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); };
    return {
      median: med, wrongs: wrongs, missed: uniq(wrongs),
      slow: uniq(first.filter(function (e) { return e.s === 's' && !gone[e.k]; }).map(function (e) { return e.k; })),
      events: events.map(function (e) { return { k: e.k, s: e.s }; }),
    };
  }

  /** 状態を 1 回分だけ進める（元は変えない）。にがての九九は、続けて CLEAR_STREAK 回すぐに答えたら外れる */
  function applyEvents(state, events) {
    var out = JSON.parse(JSON.stringify(state));
    events.forEach(function (e) {
      var cur = out[e.k];
      if (e.s === 'q' && cur && cur.s !== 'q' && cur.q + 1 < CLEAR_STREAK) out[e.k] = { s: cur.s, q: cur.q + 1 };
      else out[e.k] = { s: e.s, q: 0 };
    });
    return out;
  }

  /**
   * 1 回を終えたときの記録の更新（元の記録は変えずに新しいものを返す）
   * @param {object} rec normalizeRecords 済み
   * @param {object|null} s 設定。null は「まちがえた問題だけ」の回（いちばん速い時間と回数は動かさない）
   * @param {number} ms かかった時間
   * @param {object} round judgeRound の戻り値
   * @param {string} date YYYY-MM-DD
   * @returns {{rec: object, isBest: boolean, prevMs: number|null}}
   */
  function addResult(rec, s, ms, round, date) {
    var r = normalizeRecords(JSON.parse(JSON.stringify(rec)));
    var prev = null, isBest = false;
    if (s) {
      var k = bestKey(s);
      prev = r.best[k] ? r.best[k].ms : null;
      isBest = prev === null || ms < prev;
      if (isBest) r.best[k] = { ms: Math.round(ms), date: date };
      r.plays++;
    }
    round.wrongs.forEach(function (m) { r.miss[m] = (r.miss[m] || 0) + 1; });
    r.state = applyEvents(r.state, round.events);
    return { rec: normalizeRecords(r), isBest: isBest, prevMs: prev };
  }

  /** 今のにがて（まちがえた・おそかった）。段の順 */
  function weakKeys(rec) {
    return Object.keys(rec.state).filter(function (k) { return rec.state[k].s !== 'q'; }).sort();
  }

  /**
   * 遊んだ後の画面の形（企画書 33 の 11.4）
   * @returns {'weak'|'both'|'clear'} weak: 頭はプリント／both: この回は全部すぐで、前からのにがてが残る（結果の次にプリント）／clear: にがて 0
   */
  function resultView(round, rec) {
    if (round.missed.length || round.slow.length) return 'weak';
    return weakKeys(rec).length ? 'both' : 'clear';
  }

  /** 秒の表示（12.3） */
  function secText(ms) { return (Math.floor(ms / 100) / 10).toFixed(1); }

  /**
   * にがてだけのプリントの並び。REPEAT_MAX より多ければ 1 回ずつ。以下なら、同じ九九を続けずに順番を変えながら REPEAT_TO 問までくり返す
   * 1 つだけのときは、掛ける順を入れ替えた九九と交互（7×7 は入れ替えても同じなので、そのままくり返す）
   */
  function weakList(keys, rng) {
    if (!keys.length || keys.length > REPEAT_MAX) return rng.shuffle(keys);
    var out = [];
    if (keys.length === 1) {
      var k = keys[0], turned = k[2] + '×' + k[0];
      while (out.length < REPEAT_TO) out.push(out.length % 2 ? turned : k);
      return out;
    }
    var prev = '', round;
    while (out.length < REPEAT_TO) {
      do round = rng.shuffle(keys);
      while (round[0] === out[out.length - 1] || (keys.length > 2 && round.join() === prev));
      prev = round.join();
      out = out.concat(round);
    }
    return out.slice(0, REPEAT_TO);
  }

  /**
   * プリント 1 部の中身（学習プリントの九九と同じ作り。calc.js の buildWorkbook → sheets.js の render）
   * @param {object} o kind: weak（keys の九九だけ。並びは weakList）／dan（dans の段。order は seq か random）／all（81 問）
   * @param {number} seed
   * @returns {{wb: object, state: object}} そのまま Sheets.render に渡す
   */
  function buildPrint(o, seed) {
    var dans = o.kind === 'dan' ? uniqSorted(o.dans) : ALL_DANS;
    var seq = o.kind === 'dan' && o.order === 'seq';
    var rng = Calc.makeRng(seed, 909);
    var keys = o.kind === 'weak' ? weakList(o.keys, rng) : [];
    if (o.kind !== 'weak') dans.forEach(function (d) { for (var i = 1; i <= 9; i++) keys.push(d + '×' + i); });
    var n = keys.length;
    // 1 枚の問題数は、紙の少ないほう（同じ枚数なら字の大きいほう）
    var count = Math.ceil(n / 20) <= Math.ceil(n / 30) ? 20 : 30;
    var state = Calc.normalizeState({ type: 'kuku', seed: seed >>> 0, kuku: {
      dans: dans, order: seq ? 'seq' : 'random', count: count, customMode: 'only',
      custom: seq ? '' : (o.kind === 'weak' ? keys : rng.shuffle(keys)).join('\n'),
    } });
    if (o.kind === 'weak') state.kuku.sub = 'にがてな 九九';
    var wb = Calc.buildWorkbook(state, {});
    if (n <= 10) wb.pages.forEach(function (p) { p.count = 10; });   // 10 問までは、たし算の 10 問と同じ大きい字
    return { wb: wb, state: state };
  }

  var api = {
    COUNTS: COUNTS, SAMPLE: SAMPLE, normalizeSettings: normalizeSettings, products: products, pairsOf: pairsOf, totalOf: totalOf,
    makeQuestions: makeQuestions, needDigits: needDigits, judge: judge, missKey: missKey, bestKey: bestKey,
    normalizeRecords: normalizeRecords, loadData: loadData, judgeRound: judgeRound, applyEvents: applyEvents,
    addResult: addResult, weakKeys: weakKeys, resultView: resultView, secText: secText, buildPrint: buildPrint,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KukuGame = api;
})(this);
