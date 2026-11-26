// 名前を guide-date.test.js から変えた（2026-11-27）: 共通の本体（root の tools/common/guide-date.test.js）は「ページ → 値 1 つ」で比べるが、gakushu-print は「guide に並ぶ外のリンクを url・urls に持つ値の checked の古いほう」で比べるので、repo だけの型として残す。
// guide の「最終確認日」が、そのページが挙げる出どころの constants.js の checked と同じか（Q-257、yorozu-plans の QUEUE 2026-11-16 朝。otasuke の tests/guide-date.test.js と同じ型）。
// constants.js は値ごとに checked を持つので、比べる相手はファイル全体の最古ではなく、guide に並ぶ外の出どころ（yorozu-craft.com 以外のリンク）を url・urls に持つ値の checked の古いほう。
// guide.html は静的な HTML なので日付は guide に持ったまま。ずれたらここで落とす。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const CONSTANTS = require('../constants.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
// 「最終確認日 <time datetime="…">…</time>」と「最終確認日 2026-10-02」の両方を読む
const guideDate = (f) => {
  const h = read(f);
  const t = h.match(/最終確認日 <time datetime="(\d{4}-\d{2}-\d{2})">([^<]+)<\/time>/);
  if (t) return t[1];
  const p = h.match(/最終確認日 (\d{4}-\d{2}-\d{2})/);
  return p ? p[1] : null;
};
const outLinks = (f) => [...new Set([...read(f).matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]))]
  .filter((u) => !/^https:\/\/yorozu-craft\.com\//.test(u));
const entriesOf = (u) => Object.entries(CONSTANTS).filter(([, c]) => c.url === u || (c.urls || []).includes(u));

const guides = ['guide.html', 'en/guide.html', ...fs.readdirSync(ROOT, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(ROOT, e.name, 'guide.html')))
  .map((e) => e.name + '/guide.html')].filter((g) => fs.existsSync(path.join(ROOT, g)));
// 日付のある guide（無いものは比べない。日付を足すと画面の文が増える、D406）
const dated = guides.filter((g) => guideDate(g));

test('日付のある guide が 1 枚以上ある（読み取りの型が壊れていない）', () => {
  assert.ok(dated.length >= 3, dated.join(','));
});

for (const g of dated) {
  test(`${g} の最終確認日が、挙げた出どころの checked（古いほう）と同じ`, () => {
    const links = outLinks(g);
    assert.ok(links.length > 0, `${g} に外の出どころが無い`);
    const checked = [];
    for (const u of links) {
      const es = entriesOf(u);
      assert.ok(es.length > 0, `${u} が constants.js の url・urls に無い`);
      for (const [, c] of es) checked.push(c.checked);
    }
    const t = read(g).match(/最終確認日 <time datetime="(\d{4}-\d{2}-\d{2})">([^<]+)<\/time>/);
    if (t) {
      const [y, m, d] = t[1].split('-').map(Number);
      assert.ok(t[2] === t[1] || t[2] === `${y}年${m}月${d}日`, `${g}: datetime と表示が違う`);
    }
    assert.equal(guideDate(g), checked.sort()[0]);
  });
}
