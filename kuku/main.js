// ===========================
// 九九ゲーム — 画面の制御（メニュー・出題・テンキー・プリント・結果・記録）
// 問題と判定と記録とプリントの中身は game.js、紙の HTML は学習プリントの ../sheets.js。保存のキーは gakushu-print_kuku（サイト README 12）
// ===========================
(function () {
  'use strict';

  var G = window.KukuGame, C = window.Calc, S = window.Sheets;
  var esc = C.esc;
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'gakushu-print_kuku';
  var FEEDBACK_MS = 1100;      // まちがえたとき、答えを見せる時間

  function load() {
    try { var v = localStorage.getItem(KEY); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 保存できなくても遊べる */ }
  }
  // 開いただけでは保存しない（読めなかった記録を、遊ぶ前に上書きしない）
  var data = G.loadData(load());

  function newSeed() {
    try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch (e) { return Math.floor(Math.random() * 4294967296); }
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function show(id) {
    ['scr-menu', 'scr-play', 'scr-result'].forEach(function (s) { $(s).hidden = s !== id; });
    $('r-btns').hidden = id !== 'scr-result';
    var playing = id === 'scr-play';
    ['sec-preview', 'scr-rest'].forEach(function (s) { $(s).hidden = playing; });
    document.body.classList.toggle('playing', playing);
    if (playing) { $('sheets').innerHTML = ''; $('sec-map').hidden = true; }
    else { renderPrint(); renderMap(); renderRecords(); }
    window.scrollTo(0, 0);
  }
  function keyLabel(k) { return k[0] === '=' ? '□×□＝' + k.slice(1) : k; }
  function settingsLabel(s) {
    return (s.dir === 'rev' ? '逆・' : '') + (s.dans.length === 9 ? 'ぜんぶの段' : s.dans.join('・') + 'の段') + '・' +
      (s.order === 'seq' ? '1 から順' : 'ばらばら') + '・' + G.totalOf(s) + '問';
  }

  // --- メニュー ⇄ 設定 ---
  function writeMenu() {
    var s = data.settings;
    document.querySelectorAll('input[name="dir"]').forEach(function (r) { r.checked = r.value === s.dir; });
    document.querySelectorAll('input[name="dan"]').forEach(function (c) { c.checked = s.dans.indexOf(Number(c.value)) >= 0; });
    document.querySelectorAll('input[name="order"]').forEach(function (r) { r.checked = r.value === s.order; });
    document.querySelectorAll('input[name="count"]').forEach(function (r) { r.checked = Number(r.value) === s.count; });
    updateMenu();
  }
  function readMenu() {
    var v = function (n) { var r = document.querySelector('input[name="' + n + '"]:checked'); return r ? r.value : null; };
    var dans = Array.prototype.filter.call(document.querySelectorAll('input[name="dan"]'), function (c) { return c.checked; }).map(function (c) { return Number(c.value); });
    data.settings = G.normalizeSettings({ dir: v('dir'), dans: dans, order: v('order'), count: v('count') });
    // 段を全部外したときは、正規化でぜんぶの段になるので画面もそろえる
    if (!dans.length) writeMenu();
    updateMenu();
    save();
  }
  // 1 画面目に見せる問題は、スタートで最初に出る問題と同じ（同じ種で作る）
  var nextSeed = newSeed();
  function questionHtml(q) {
    return q.p ? '<span class="slot">&nbsp;</span> × <span class="slot">&nbsp;</span> ＝ ' + q.p
      : q.a + ' × ' + q.b + ' ＝ <span class="slot wide">&nbsp;</span>';
  }
  function updateMenu() {
    var s = data.settings;
    $('preview').innerHTML = questionHtml(G.makeQuestions(s, nextSeed)[0]);
    $('ready-count').textContent = '1 / ' + G.totalOf(s);
    $('set-state').textContent = settingsLabel(s);
    $('order-row').hidden = s.dir === 'rev';
    $('count-row').hidden = s.order === 'seq';
    var all = G.totalOf({ dir: s.dir, dans: s.dans, order: s.order, count: 0 });
    $('count-all').textContent = 'ぜんぶ（' + all + '）';
    var b = data.records.best[G.bestKey(s)];
    $('best-line').textContent = b ? 'いちばん速い記録 ' + G.secText(b.ms) + ' びょう（' + b.date + '）' : '';
  }
  /** 段がぜんぶ選ばれているときに 1 つ押したら、その段だけにする（1 つの段にするのに 8 回外さなくてよい） */
  function soloDan(box) {
    box.addEventListener('change', function (e) {
      var all = Array.prototype.slice.call(box.querySelectorAll('input'));
      if (!e.target.checked && all.every(function (c) { return c === e.target || c.checked; })) all.forEach(function (c) { c.checked = c === e.target; });
    });
  }
  soloDan($('dans'));
  soloDan($('pdans'));
  $('set-box').addEventListener('change', readMenu);
  $('dan-all').addEventListener('click', function () {
    document.querySelectorAll('input[name="dan"]').forEach(function (c) { c.checked = true; });
    readMenu();
  });

  // --- 記録（メニューの折りたたみ） ---
  function renderRecords() {
    var r = data.records;
    var keys = Object.keys(r.best).sort(function (a, b) { return r.best[a].ms - r.best[b].ms; }).slice(0, 10);
    $('rec-state').textContent = r.plays ? r.plays + ' 回あそんだ' : 'まだありません';
    $('rec-table').innerHTML = keys.length ? '<tr><th>出し方</th><th>いちばん速い</th></tr>' + keys.map(function (k) {
      var p = k.split('|');
      var s = G.normalizeSettings({ dir: p[0], dans: p[1].split('').map(Number), order: p[2], count: Number(p[3]) });
      return '<tr><td>' + esc(settingsLabel(s)) + '</td><td class="num">' + G.secText(r.best[k].ms) + ' 秒</td></tr>';
    }).join('') : '';
  }

  // --- 九九の表（九九ごとの今の状態。印と字で出し、色だけに頼らない） ---
  var MARKS = { q: ['○', 'すぐ こたえた'], s: ['△', 'おそかった'], m: ['×', 'まちがえた'], n: ['・', 'まだ'] };
  function renderMap() {
    var st = data.records.state;
    $('sec-map').hidden = !Object.keys(st).length;
    var h = '<tr><td></td>', a, b;
    for (b = 1; b <= 9; b++) h += '<th scope="col">×' + b + '</th>';
    h += '</tr>';
    for (a = 1; a <= 9; a++) {
      h += '<tr><th scope="row">' + a + '</th>';
      for (b = 1; b <= 9; b++) {
        var k = a + '×' + b, s = st[k] ? st[k].s : 'n';
        h += '<td class="st-' + s + '"><span aria-hidden="true">' + MARKS[s][0] + '</span><span class="visually-hidden">' + k + ' ' + MARKS[s][1] + '</span></td>';
      }
      h += '</tr>';
    }
    $('kuku-map').innerHTML = h;
    $('map-key').innerHTML = ['m', 's', 'q', 'n'].map(function (s) { return '<li><span class="st-' + s + '">' + MARKS[s][0] + '</span> ' + MARKS[s][1] + '</li>'; }).join('');
  }

  // --- プリント（見本の HTML がそのまま印刷される。Ctrl+P でも同じ） ---
  var printSeed = newSeed();
  function checkedOf(name) { return document.querySelector('input[name="' + name + '"]:checked'); }
  function setKind(v) { document.querySelectorAll('input[name="kind"]').forEach(function (r) { r.checked = r.value === v; }); }
  function renderPrint() {
    var weak = G.weakKeys(data.records);
    var none = !Object.keys(data.records.state).length;      // 記録が無い: 見本だけ
    $('kind-weak').hidden = !weak.length && !none;            // にがて 0: 「段をえらぶ」「ぜんぶ」だけ
    if ($('kind-weak').hidden && checkedOf('kind') && checkedOf('kind').value === 'weak') setKind('');
    var kind = checkedOf('kind') ? checkedOf('kind').value : '';
    var sample = kind === 'weak' && none;
    $('pdan-box').hidden = kind !== 'dan';
    $('print-row').hidden = !kind || sample;
    $('pv-title').textContent = kind === 'weak' ? 'にがてな九九の プリント' + (sample ? '（みほん）' : '') : 'プリント';
    if (!kind) { $('sheets').innerHTML = ''; return; }
    var p = G.buildPrint({
      kind: kind, keys: sample ? G.SAMPLE : weak, order: checkedOf('porder').value,
      dans: Array.prototype.map.call(document.querySelectorAll('input[name="pdan"]:checked'), function (c) { return Number(c.value); }),
    }, printSeed);
    var r = S.render(p.wb, p.state);
    $('sheets').innerHTML = r.html;
    $('pv-info').textContent = '問題 ' + r.questions + ' 枚・答え ' + r.answers + ' 枚';
    fitPreview();
  }
  /** 見本の縮小率（A4 の幅 210mm ≒ 794px。1 枚目と、その 3 割の答えのページを横に並べる） */
  function fitPreview() {
    var w = $('sheets').clientWidth;
    if (!w) return;
    var z = Math.min(0.4, (w - 16) / 794 / 1.3);
    $('sheets').style.setProperty('--z', String(z));
    $('sheets').style.setProperty('--zs', String(z * 0.3));
  }
  addEventListener('resize', fitPreview);
  $('pdans').addEventListener('change', function (e) {
    if (!document.querySelector('input[name="pdan"]:checked')) e.target.checked = true;   // 段は 1 つ以上
  });
  $('sec-preview').addEventListener('change', renderPrint);
  $('print').addEventListener('click', function () { window.print(); });

  // --- 出題 ---
  var play = null;   // { s, queue, done, total, start, digits, answers[], shown（今の問題が出た時刻。0 は計らない）, locked, timerId, onlyMissed, base }

  function start(settings, questions, base) {
    var s = settings;
    var qs = questions || G.makeQuestions(s, nextSeed);
    if (!questions) nextSeed = newSeed();
    setKind('weak');
    play = { s: s, queue: qs.slice(), total: qs.length, done: 0, start: 0, digits: '', answers: [], shown: 0, locked: false, timerId: 0, onlyMissed: !!questions, base: base || 0 };
    show('scr-play');
    renderQuestion();
    play.start = play.shown = performance.now();
    play.timerId = setInterval(tick, 100);
    tick();
  }
  function tick() {
    if (!play) return;
    $('timer').textContent = G.secText(performance.now() - play.start);
  }
  function renderQuestion(state) {
    var q = play.queue[0];
    var d = play.digits;
    var cls = state === 'ok' ? ' ok' : state === 'ng' ? ' ng' : '';
    $('question').className = 'question' + cls;
    if (q.p) {
      var x = d[0] || '', y = d[1] || '';
      $('question').innerHTML = '<span class="slot">' + (x || '&nbsp;') + '</span> × <span class="slot">' + (y || '&nbsp;') + '</span> ＝ ' + q.p;
      $('question').setAttribute('aria-label', 'なに かける なに が ' + q.p);
    } else {
      $('question').innerHTML = q.a + ' × ' + q.b + ' ＝ <span class="slot wide">' + (d || '&nbsp;') + '</span>';
      $('question').setAttribute('aria-label', q.a + ' かける ' + q.b + ' は');
    }
    $('progress').textContent = Math.min(play.done + 1, play.total) + ' / ' + play.total;
  }
  function press(d) {
    if (!play || play.locked) return;
    var q = play.queue[0];
    if (d === 'back') { play.digits = play.digits.slice(0, -1); renderQuestion(); return; }
    if (q.p && d === '0') return;                  // 逆は 1〜9 だけ
    if (play.digits.length >= G.needDigits(q)) return;
    play.digits += d;
    renderQuestion();
    if (play.digits.length < G.needDigits(q)) return;
    var ok = G.judge(q, play.digits);
    play.answers.push({ q: q, digits: play.digits, ok: ok, ms: play.shown ? performance.now() - play.shown : 0 });
    if (ok) {
      $('fb').className = 'fb ok';
      $('fb').textContent = q.p ? 'せいかい　' + G.pairsOf(q.p).map(function (ab) { return ab[0] + '×' + ab[1]; }).join('・') : 'せいかい';
      renderQuestion('ok');
      play.locked = true;
      setTimeout(function () { next(true); }, q.p ? 450 : 180);
    } else {
      $('fb').className = 'fb ng';
      $('fb').textContent = q.p ? 'こたえ: ' + G.pairsOf(q.p).map(function (ab) { return ab[0] + '×' + ab[1]; }).join('・') : 'こたえ: ' + q.a + '×' + q.b + '＝' + q.a * q.b;
      renderQuestion('ng');
      play.locked = true;
      setTimeout(function () { next(false); }, FEEDBACK_MS);
    }
  }
  function next(ok) {
    var q = play.queue.shift();
    if (ok) play.done++;
    else play.queue.push(q);              // まちがえた問題は、最後にもう一度
    play.digits = '';
    play.locked = false;
    $('fb').textContent = '';
    if (!play.queue.length) return finish();
    play.shown = performance.now();
    renderQuestion();
  }
  // 画面を離れた（電話・ロック）問題は、かかった時間を計らない
  document.addEventListener('visibilitychange', function () { if (play && document.hidden) play.shown = 0; });
  function stopTimer() { if (play) clearInterval(play.timerId); }

  $('pad').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-d]');
    if (b) press(b.getAttribute('data-d'));
  });
  // パソコンのキーボードでも
  document.addEventListener('keydown', function (e) {
    if ($('scr-play').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { press('back'); e.preventDefault(); }
    else if (e.key === 'Escape') { quit(); }
  });
  function quit() { stopTimer(); play = null; show('scr-menu'); updateMenu(); }
  $('quit').addEventListener('click', quit);

  // --- 結果 ---
  var last = null;
  function finish() {
    stopTimer();
    var ms = performance.now() - play.start;
    var p = play;
    play = null;
    var round = G.judgeRound(p.answers, p.base);
    var res = G.addResult(data.records, p.onlyMissed ? null : p.s, ms, round, today());
    data.records = res.rec;
    save();
    last = { s: p.s, round: round };
    var time = G.secText(ms) + ' びょう';
    var view = G.resultView(round, data.records);
    var clean = view !== 'weak';
    $('r-title').textContent = clean ? (view === 'both' ? 'この回は ' : '') + 'ぜんぶ すぐに こたえられました' : time;
    $('r-title').classList.toggle('is-text', clean);
    $('r-time').textContent = time;
    $('r-time').hidden = !clean;
    $('r-new').hidden = !(res.isBest && res.prevMs !== null);
    $('r-sub').textContent = settingsLabel(p.s) + (p.onlyMissed ? '（まちがえた問題だけ）' : '') + '・まちがい ' + round.wrongs.length + ' 回' +
      (res.prevMs !== null && !res.isBest ? '・いちばん速い記録 ' + G.secText(res.prevMs) + ' びょう' : '');
    fillKeys('r-miss', round.missed);
    fillKeys('r-slow', round.slow);
    $('r-weak').hidden = !round.missed.length;
    printSeed = newSeed();
    // プリントの場所: この回のにがてが在れば頭、前からのにがてだけなら結果の次、0 ならボタンの下（企画書 33 の 11.4）
    $('app').insertBefore($('sec-preview'), $({ weak: 'scr-result', both: 'r-btns', clear: 'sec-map' }[view]));
    show('scr-result');
    $(view === 'clear' ? 'again' : 'print').focus({ preventScroll: true });
  }
  function fillKeys(id, keys) {
    $(id + '-box').hidden = !keys.length;
    $(id).innerHTML = keys.map(function (k) { return '<li>' + esc(keyLabel(k)) + '</li>'; }).join('');
  }
  $('again').addEventListener('click', function () { start(last ? last.s : data.settings); });
  $('r-weak').addEventListener('click', function () {
    var qs = last.round.missed.map(function (k) { return k[0] === '=' ? { p: Number(k.slice(1)) } : { a: Number(k[0]), b: Number(k[2]) }; });
    start(last.s, qs, last.round.median);
  });
  $('to-menu').addEventListener('click', function () { show('scr-menu'); updateMenu(); });
  $('start').addEventListener('click', function () { readMenu(); start(data.settings); });

  // --- 書き出し・読み込み・消去（サイト README 20。ファイルは端末の中で作るだけで、送信しない） ---
  $('rec-export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(C.buildBackup(C.TOOL, { kuku: data }), null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = C.backupFileName(C.TOOL + '-kuku');
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    $('rec-msg').textContent = 'ファイルに書き出しました。新しい端末では「ファイルから読み込む」で戻せます。';
  });
  $('rec-import').addEventListener('click', function () { $('rec-file').click(); });
  $('rec-file').addEventListener('change', function () {
    var f = this.files && this.files[0];
    this.value = '';
    if (!f) return;
    if (f.size > 1024 * 1024) { $('rec-msg').textContent = 'ファイルが大きすぎます。'; return; }
    f.text().then(function (text) {
      var r = C.parseBackup(text, C.TOOL, ['kuku']);
      if (!r.ok) { $('rec-msg').textContent = r.error; return; }
      if (!window.confirm('ファイルの内容で、いまの九九ゲームの記録を置き換えます。よろしいですか？')) return;
      data = G.loadData(r.data.kuku);
      save(); writeMenu(); setKind('weak'); renderPrint(); renderMap(); renderRecords();
      $('rec-msg').textContent = 'ファイルから読み込みました。';
    }, function () { $('rec-msg').textContent = 'ファイルを読み取れませんでした。'; });
  });
  // 記録を消すのは全ツール共通の「保存したデータをすべて削除」ボタン（../reset-storage.js）

  writeMenu();
  show('scr-menu');
})();
