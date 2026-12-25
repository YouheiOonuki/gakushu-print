// ===========================
// 印刷する紙を全部見せる画面（<dialog class="full">）。作る画面のどれも使う。形は style.css の「紙を全部見せる画面」
// はじめは画面の幅に合わせ、紙を押すと原寸（幅に収まる画面では、はじめから原寸）。中身は開いた時に #sheets から写す
// window.FullView({ width: 用紙の幅 mm を返す関数, fit: 原寸の時のボタンの字, actual: 幅に合わせている時のボタンの字, sheet: 紙 1 枚の選択子（無ければ .sheet） })
// 使う要素の id: btn-full・sheets・thumbs・made・full・full-h・full-zoom・full-close・full-sheets
// ===========================
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }

  window.FullView = function (o) {
    var full = $('full'), papers = $('full-sheets'), sheet = o.sheet || '.sheet';
    function open(page) {
      if ($('btn-full').disabled) return;
      $('full-h').textContent = $('made').textContent;
      ['letter', 'is-example'].forEach(function (c) { papers.classList.toggle(c, $('sheets').classList.contains(c)); });
      papers.innerHTML = $('sheets').innerHTML;
      full.showModal();
      actual(false);
      fit();
      papers.scrollTo(0, page ? papers.children[page].getBoundingClientRect().top - papers.children[0].getBoundingClientRect().top : 0);
    }
    function fit() {
      if (!full.open) return;
      var cs = getComputedStyle(papers), z = Math.min(1, (papers.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / (o.width() * 96 / 25.4));
      papers.style.setProperty('--fit', String(z));
      papers.classList.toggle('is-fit', z === 1);
      $('full-zoom').hidden = z === 1;
    }
    function actual(on) {
      papers.classList.toggle('is-actual', on);
      $('full-zoom').textContent = on ? o.fit : o.actual;
    }
    // 押した所（ボタンの時は画面の上の左）が、大きさを替えても同じ位置に来るようにする
    function toggle(sheet, x, y) {
      if ($('full-zoom').hidden) return;
      var a = sheet.getBoundingClientRect(), fx = (x - a.left) / a.width, fy = (y - a.top) / a.height;
      actual(!papers.classList.contains('is-actual'));
      var b = sheet.getBoundingClientRect();
      papers.scrollBy(b.left + fx * b.width - x, b.top + fy * b.height - y);
    }
    papers.addEventListener('click', function (e) {
      var s = e.target.closest(sheet);
      if (s) toggle(s, e.clientX, e.clientY);
    });
    $('full-zoom').addEventListener('click', function () {
      var top = papers.getBoundingClientRect().top;
      var s = Array.prototype.find.call(papers.children, function (x) { return x.getBoundingClientRect().bottom > top + 40; });
      var r = s.getBoundingClientRect();
      toggle(s, Math.max(r.left, 0), Math.max(r.top, top));
    });
    addEventListener('resize', fit);
    $('btn-full').addEventListener('click', function () { open(0); });
    $('sheets').addEventListener('click', function () { open(0); });
    $('thumbs').addEventListener('click', function (e) {
      var s = e.target.closest(sheet);
      if (s) open(1 + Array.prototype.indexOf.call(this.children, s));
    });
    $('full-close').addEventListener('click', function () { full.close(); });
    full.addEventListener('close', function () { papers.textContent = ''; });
  };
})();
