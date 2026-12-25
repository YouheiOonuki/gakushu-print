'use strict';
// 紙を作る画面の形（yorozu-plans Q-2572・DESIGN 4.2）: 面（枚数と主のボタン 1 つ）→ 主な入力 → 見本 → 折りたたみの設定
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../calc.js'), S = require('../sheets.js'), KANJI = require('../constants.js').kanjiByGrade.value, TX = require('../text.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const urlOf = (f) => require('node:url').pathToFileURL(path.join(__dirname, '..', f)).href;

for (const [f, up] of [['index.html', './'], ['en/index.html', '../']]) test(f + ': 面 → 主な入力 → 見本 → 折りたたみの設定 → そのほかの順。主のボタンは 1 つで面の中', () => {
  const html = read(f);
  const at = ['<main class="v3-make">', '<h1>', 'class="v3-out"', 'id="made"', 'class="btn-primary"', 'class="v3-set"', 'name="type"', 'class="v3-sample"', 'id="sheets"', 'class="v3-fold"', 'id="opt-common"', 'class="v3-rest"', '</main>', '<dialog'].map((s) => html.indexOf(s));
  assert.ok(at[0] > 0);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.equal(html.split('btn-primary').length - 1, 1);
  assert.ok(html.indexOf(`href="${up}skin-v3.css"`) > html.indexOf(`href="${up}style.css"`));
  assert.doesNotMatch(html, /app-header|app-main|app-footer/);
});

const face = (o, lang) => {
  const st = C.normalizeState(Object.assign({ seed: 12345 }, o)), wb = C.buildWorkbook(st, KANJI, lang), T = TX.ui[lang];
  return Object.assign(T.face(st, wb, S.render(wb, st, lang)), { states: T.states(st, wb) });
};
test('面の字: 枚数・用紙・種類ごとの中身。問題番号は入れない', () => {
  const f = (o) => { const r = face(o, 'ja'); return r.made + '｜' + r.by; };
  assert.equal(f({}), 'A4 2枚｜たし算 20問／問題と答え');
  assert.equal(f({ arith: { op: 'mix' }, common: { answers: 'q' } }), 'A4 1枚｜たし算・ひき算 20問／問題だけ');
  assert.equal(f({ type: 'kuku', kuku: { dans: [2, 3] } }), 'A4 2枚｜九九 2・3の段 20問／問題と答え');
  assert.equal(f({ type: 'hyaku', hyaku: { op: 'mul' } }), 'A4 2枚｜百ます計算 かけ算／問題と答え');
  assert.equal(f({ type: 'kana', kana: { rows: ['a', 'ka', 'sa', 'ta'] } }).split('｜')[1], 'ひらがな あ行 ほか3行');
  assert.equal(f({ type: 'kana', kana: { source: 'words', words: '' } }), 'まだ印刷する紙がありません。｜');
  assert.equal(face({ common: { name: 'はなこ' } }, 'ja').states['opt-common'], 'はなこ・問題と答え・A4');
});
test('面の字（英語）: 枚数・用紙・種類ごとの中身', () => {
  const f = (o) => { const r = face(o, 'en'); return r.made + '｜' + r.by; };
  assert.equal(f({ type: 'kana', kana: { rows: ['a', 'ka'] } }), '1 page, A4｜Hiragana: a, ka');
  assert.equal(f({ type: 'genko', genko: { layout: 'grid', pages: 2 }, common: { paper: 'letter' } }).split('｜')[0], '2 pages, US Letter');
});

let hasPw = true;
try { require.resolve('playwright'); } catch (e) { hasPw = false; }
// 本物の画面: NODE_PATH=<playwright を入れた node_modules> node --test tests/v3-make.test.js
for (const [name, file, locale, types] of [
  ['日本語', 'index.html', 'ja-JP', ['arith', 'kuku', 'hyaku', 'clock', 'kana', 'kanji', 'maze', 'romaji']],
  ['英語', 'en/index.html', 'en-GB', ['kana', 'kanji', 'genko']],
]) for (const [width, height] of [[320, 568], [390, 844], [800, 900], [1280, 800]]) test(`${name} ${width}: どの設定を押しても、押した所・面の高さ・見本の高さが動かない。枚数が PDF と同じ`, { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width, height }, locale }), errs = [];
    p.on('pageerror', (e) => errs.push(String(e)));
    await p.route(/^https?:/, (r) => r.abort());
    await p.goto(urlOf(file));
    await p.addStyleTag({ content: '* { overflow-anchor: none !important }' });
    await p.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    const first = await p.evaluate(() => { const r = document.querySelector('#sheets .sheet').getBoundingClientRect(); return { h: r.height, bottom: r.bottom }; });
    if (width < 800) assert.ok(first.h <= 241 && first.h > 230, `見本の高さ ${first.h}`);
    if (width === 390 || width === 1280) assert.ok(first.bottom <= height, `1 枚目の全体が最初の画面に: ${first.bottom}`);
    const bad = await p.evaluate(async (types) => {
      const out = [], h = (s) => document.querySelector(s).getBoundingClientRect().height, shown = (e) => e.getClientRects().length > 0;
      const say = h('.v3-say2'), sample = h('.v3-sample');
      const step = async (el, act, name) => {
        el.scrollIntoView({ block: 'center' });
        const y = el.getBoundingClientRect().top;
        act();
        await new Promise((r) => setTimeout(r, 0));
        const z = el.getBoundingClientRect().top;
        if (Math.abs(z - y) > 1) out.push(`${name}: 動いた ${y} → ${z}`);
        if (Math.abs(h('.v3-say2') - say) > 1) out.push(`${name}: 面の高さ ${say} → ${h('.v3-say2')}`);
        if (innerWidth < 800 && Math.abs(h('.v3-sample') - sample) > 1) out.push(`${name}: 見本の高さ ${sample} → ${h('.v3-sample')}`);
        if (document.documentElement.scrollWidth > innerWidth) out.push(`${name}: 横にはみ出す ${document.documentElement.scrollWidth}`);
      };
      for (const t of types) {
        const tile = document.querySelector(`[name="type"][value="${t}"]`);
        await step(tile.closest('.tile'), () => tile.click(), t);
        for (const d of document.querySelectorAll('.v3-fold details')) d.open = shown(d);
        for (const e of document.querySelectorAll('.v3-set [data-k]:not([name="type"]), .v3-fold [data-k]')) {
          if (!shown(e) || e.tagName === 'TEXTAREA' || /^(text|number)$/.test(e.type)) continue;
          const nm = `${t} ${e.dataset.k}=${e.value}`;
          if (e.tagName === 'SELECT') for (const i of [e.options.length - 1, 0]) await step(e, () => { e.selectedIndex = i; e.dispatchEvent(new Event('change', { bubbles: true })); }, `${nm} ${i}`);
          else await step(e, () => e.click(), nm);
          if (e.type === 'checkbox') await step(e, () => e.click(), nm + ' 戻す');
        }
      }
      return out;
    }, types);
    assert.deepEqual(bad, []);
    for (const t of types) {
      await p.locator(`.tile:has([value="${t}"])`).click();
      const pdf = (await p.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g).length;
      const made = await p.textContent('#made');
      if (await p.locator('#print').isEnabled()) assert.equal(Number(made.replace('A4', '').match(/\d+/)[0]), pdf, `${t}: ${made}`);
      else assert.doesNotMatch(made, /\d/, t);
    }
    await p.locator(`.tile:has([value="${types[0]}"])`).click();
    await p.evaluate(() => localStorage.clear());
    await p.goto('about:blank');
    await p.goto(urlOf(file));
    await p.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    await p.click('#print');
    await p.waitForFunction(() => window.printed === 1);
    await p.click('#btn-full');
    assert.equal(await p.locator('#full .sheet').count(), await p.locator('#sheets .sheet').count());
    await p.click('#full-close');
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
});
