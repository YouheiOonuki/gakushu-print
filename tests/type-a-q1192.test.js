'use strict';
// 型 A（yorozu-plans D976・Q-1192）: <main> の最初の段落は答えの文。今の最初の段落（「▶ …」のリンク）は字を変えずにその後ろ。
// title・description・h1 は変えない（このテストは見ない。字は行のまま）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const firstP = html => {
  const main = html.slice(html.indexOf('<main'));
  return { main, text: main.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)[1] };
};

const PAGES = [
  ['guide.html',
    'たし算・ひき算、九九、百ます計算、時計の読み方、ひらがな・カタカナ、漢字練習、迷路、ローマ字の 8 種類のプリントを作って、A4 縦で印刷できます。「プリントの種類」を選び、「内容」でむずかしさ・問題の数・枚数を選んで、「印刷する・PDF に保存」を押します。',
    '<a href="./">▶ 学習プリントメーカーを使う</a>'],
];

for (const [file, answer, link] of PAGES) {
  test(`型 A: ${file} の最初の段落は答えの文、リンクの段落はその後ろ`, () => {
    const { main, text } = firstP(read(file));
    assert.equal(text, answer);
    assert.ok(main.indexOf(link) > main.indexOf(answer));
  });
}
