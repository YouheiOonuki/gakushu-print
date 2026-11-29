'use strict';
// 型 A（yorozu-plans D992・Q-1200）: <main> の最初の段落は答えの文。今の最初の段落（「▶ …」のリンク）は字を変えずにその後ろ。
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
  ["anki/guide.html",
    "入力欄に 1 行 1 枚で「表,裏」を入れ、名刺サイズ 10 面か A4 2 面を選んで、倍率 100% で印刷します。Excel・Google スプレッドシートの 2 列は、コピーしてそのまま貼れます。両面印刷では、プリンターの両面の設定と「くわしい設定」のとじ方を同じにします。",
    "▶ 暗記カードを作る"],
  ["booklet/guide.html",
    "おでかけ冊子は、迷路・点つなぎ・見つけたらビンゴ・ことばさがしなどを入れた冊子です。A5 の冊子は、A4 の紙をよこにして両面に 2 ページずつ印刷します。プリンターの設定は、両面印刷・短辺とじ・用紙 A4・拡大縮小なし（100%）です。両面印刷ができないときは、A4 1 枚の片面に 8 ページを並べる「ミニブック」か、「切ってとじる」を選びます。",
    "▶ おでかけ冊子を作る"],
];

for (const [file, answer, link] of PAGES) {
  test(`型 A: ${file} の最初の段落は答えの文、リンクの段落はその後ろ`, () => {
    const { main, text } = firstP(read(file));
    assert.equal(text, answer);
    assert.ok(main.indexOf(link) > main.indexOf(answer));
    assert.equal(main.split(answer).length - 1, 1);
  });
}
