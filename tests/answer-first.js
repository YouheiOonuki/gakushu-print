'use strict';
// 型 A（yorozu-plans D900・D976・D992）の試験の下ごしらえ: <main> の最初の段落は答えの文で、前の最初の段落（「▶ …」のリンクなど）は字を変えずにその後ろ。
// 正本は youheioonuki.github.io の tools/common/answer-first.js。各 repo の tests/ か test/ に、tools/sync-common.mjs がまるごと配る（ここは手で直さない。yorozu-plans Q-1514）。
// 頁と字は、同じフォルダの試験のファイル（answer-first-*.test.js）だけが持ち、ここを require して answerFirst(PAGES, 引数) を呼ぶ。
// title・description・h1 は見ない（字は行のまま）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// 頁は repo の最上位から（このファイルは tests/ か test/ に在る）
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const firstP = (html) => {
  const main = html.slice(html.indexOf('<main'));
  return { main, text: main.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)[1] };
};

// pages: [頁, 答えの文, 答えの後ろに在る前の最初の段落の字] の並び。
// once: 答えの文が <main> の中に 1 つだけかも見る（D992 の回から）。after: 試験の名の「〜はその後ろ」の字
function answerFirst(pages, { once = false, after = 'リンクの段落' } = {}) {
  for (const [file, answer, before] of pages) {
    test(`型 A: ${file} の最初の段落は答えの文、${after}はその後ろ`, () => {
      const { main, text } = firstP(read(file));
      assert.equal(text, answer);
      assert.ok(main.indexOf(before) > main.indexOf(answer));
      if (once) assert.equal(main.split(answer).length - 1, 1);
    });
  }
}

module.exports = { answerFirst, read, firstP };
