// ===========================
// 紙を作る画面の、面（出来上がる紙の 1 行・中身）・見本・上端の帯に書く。暗号メーカー・暗記カード・おでかけ冊子が使う
// screen.js・full.js・text.js の後に読む。HTML の形は 3 ページとも同じ（main.v3-make と dialog.full）
// var page = window.MakePage({ width: 用紙の幅 mm, sheet: 紙 1 枚の選択子（無ければ .sheet） })
// page.show({ html: 紙の HTML（空なら印刷するものが無い）, made: 紙の 1 行, by: 中身の 1 行, example: 例の値か, empty: 紙が無い時の中身の 1 行,
//             info: 見本の横の枚数, all: 紙を全部見るボタンの字, hideBar: 上端の帯を出さないか })
// ===========================
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  // 面の 1 行の長さ（全角 1、半角 0.6）。11 までは大きい字、14 までは 1 段小さく、それより長ければもう 1 段小さく（skin-v3.css の data-len）
  function lenOf(t) {
    var w = Array.from(t).reduce(function (n, c) { return n + (c < '\u2000' ? 0.6 : 1); }, 0);
    return w <= 11 ? '' : w <= 14 ? 'm' : 'l';
  }

  window.MakePage = function (o) {
    var T = window.TEXT.ui.ja, print = $('print');
    window.FullView({ width: function () { return o.width; }, fit: T.fullFit, actual: T.fullActual, sheet: o.sheet });
    // 面が画面の外にある間、上端に「印刷する」の 1 行（SCREEN.md 1.1「v3 の頁」）
    var bar = window.YorozuScreen.fixedBar({ bar: 'fixbar', watch: 'print', jump: 'result-card', text: 'fixbar-text', onClick: function () { print.click(); } });
    return { show: function (v) {
      var has = !!v.html, made = has ? (v.example ? '例 ' : '') + v.made : 'まだ印刷する紙がありません。';
      $('sheets').innerHTML = $('thumbs').innerHTML = v.html;
      if (has) $('thumbs').removeChild($('thumbs').firstChild);   // 1 枚目は大きい見本に出ている
      ['sheets', 'thumbs', 'result-card'].forEach(function (id) { $(id).classList.toggle('is-example', has && !!v.example); });
      print.disabled = $('btn-full').disabled = !has;
      $('made').textContent = made;
      $('made').setAttribute('data-len', has ? lenOf(made) : 't');
      $('made-by').textContent = has ? v.by : v.empty;
      $('preview-info').textContent = has ? v.info : '';
      $('btn-full').textContent = v.all;
      bar.set(has && !v.hideBar ? made : '');
      document.documentElement.classList.remove('js-loading');
    } };
  };
})();
