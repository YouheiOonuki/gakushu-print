'use strict';
// 紙を作る画面の形（yorozu-plans Q-2573・DESIGN 4.2）: 暗号メーカー・暗記カード・おでかけ冊子
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = (f) => path.join(__dirname, '..', f);
const PAGES = ['angou', 'anki', 'booklet'];

for (const g of PAGES) test(`${g}/index.html: 面 → 主な入力 → 見本 → 折りたたみの設定 → そのほかの順。主のボタンは 1 つで面の中`, () => {
  const html = fs.readFileSync(file(g + '/index.html'), 'utf8');
  const at = ['<main class="v3-make">', '<h1>', 'class="v3-out"', 'id="made"', 'class="btn-primary"', 'class="v3-set"', 'class="v3-sample"', 'id="sheets"', 'class="v3-fold"', 'class="v3-rest"', '</main>', '<dialog'].map((s) => html.indexOf(s));
  assert.ok(at[0] > 0);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.equal(html.split('class="btn-primary"').length - 1, 1);
  assert.ok(html.indexOf('href="../skin-v3.css"') > html.indexOf('href="../style.css"'));
  assert.doesNotMatch(html, /app-header|app-main|app-footer|PDF に保存/);
  assert.doesNotMatch(fs.readFileSync(file(g + '/guide.html'), 'utf8'), /PDF に保存」/);
});

let hasPw = true;
try { require.resolve('playwright'); } catch (e) { hasPw = false; }
// 本物の画面: NODE_PATH=<playwright を入れた node_modules> node --test tests/v3-make-sub.test.js
const FIRST = {
  angou: { made: '例 A4 3枚。ずらし 3', by: '暗号文・解読シート・答え', pdf: 3 },
  anki: { made: '例 A4 1枚。カード 6枚', by: '名刺サイズ 10面・両面', pdf: 2 },
  booklet: { made: 'A5 の冊子。12ページ', by: 'A4 3枚・両面印刷・短辺とじ', pdf: 6 },
};
for (const g of PAGES) for (const [width, height] of [[320, 568], [390, 844], [800, 900], [1280, 800]]) test(`${g} ${width}: 開いた時の面と見本、どの設定を押しても面の高さが動かず横にはみ出さない、紙を全部見せる画面`, { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width, height }, locale: 'ja-JP' }), errs = [], F = FIRST[g];
    p.on('pageerror', (e) => errs.push(String(e)));
    await p.route(/^https?:/, (r) => r.abort());
    await p.addInitScript(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    await p.goto(require('node:url').pathToFileURL(file(g + '/index.html')).href);
    assert.equal(await p.textContent('#made'), F.made);
    assert.equal(await p.textContent('#made-by'), F.by);
    const r = await p.evaluate(() => { const x = document.querySelector('#sheets > *').getBoundingClientRect(); return { h: x.height, bottom: x.bottom }; });
    if (width < 800) assert.ok(r.h <= 241, `見本の高さ ${r.h}`);
    if (width === 390 || width === 1280) assert.ok(r.bottom <= height, `1 枚目の全体が最初の画面に: ${r.bottom}`);
    assert.equal((await p.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g).length, F.pdf);
    const bad = await p.evaluate(async () => {
      const out = [], h = () => document.querySelector('.v3-say2').getBoundingClientRect().height, say = h();
      document.querySelectorAll('.v3-fold details').forEach((d) => { d.open = true; });
      for (const e of document.querySelectorAll('.v3-set input[type=radio], .v3-fold :is(input[type=radio], input[type=checkbox], select)')) {
        if (!e.getClientRects().length || e.disabled) continue;
        const act = () => { if (e.tagName === 'SELECT') { e.selectedIndex = e.options.length - 1; e.dispatchEvent(new Event('change', { bubbles: true })); } else e.click(); };
        act();
        await new Promise((ok) => setTimeout(ok, 0));
        if (Math.abs(h() - say) > 1) out.push(`${e.id || e.value}: 面の高さ ${say} → ${h()}`);
        if (document.documentElement.scrollWidth > innerWidth) out.push(`${e.id || e.value}: 横にはみ出す`);
        if (e.type === 'checkbox') act();
      }
      return out;
    });
    assert.deepEqual(bad, []);
    await p.click('#print');
    assert.equal(await p.evaluate(() => window.printed), 1);
    await p.click('#btn-full');
    assert.equal(await p.locator('#full-sheets > *').count(), await p.locator('#sheets > *').count());
    if (await p.locator('#full-zoom').isVisible()) {
      await p.click('#full-zoom');
      const w = await p.evaluate(() => document.querySelector('#full-sheets > *').getBoundingClientRect().width);
      assert.ok(Math.abs(w - (g === 'booklet' ? 297 : 210) * 96 / 25.4) < 1, `原寸 ${w}`);
    }
    await p.click('#full-close');
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
});
