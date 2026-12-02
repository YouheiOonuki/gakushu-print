'use strict';
// 型 A: <main> の最初の段落は答えの文、前の最初の段落はその後ろ（下ごしらえは同じフォルダの answer-first.js。正本は youheioonuki.github.io の tools/common/answer-first.js）。
// 足した回: yorozu-plans D992・Q-1200
const { answerFirst } = require('./answer-first.js');

const PAGES = [
  ["anki/guide.html",
    "入力欄に 1 行 1 枚で「表,裏」を入れ、名刺サイズ 10 面か A4 2 面を選んで、倍率 100% で印刷します。Excel・Google スプレッドシートの 2 列は、コピーしてそのまま貼れます。両面印刷では、プリンターの両面の設定と「くわしい設定」のとじ方を同じにします。",
    "▶ 暗記カードを作る"],
  ["booklet/guide.html",
    "おでかけ冊子は、迷路・点つなぎ・見つけたらビンゴ・ことばさがしなどを入れた冊子です。A5 の冊子は、A4 の紙をよこにして両面に 2 ページずつ印刷します。プリンターの設定は、両面印刷・短辺とじ・用紙 A4・拡大縮小なし（100%）です。両面印刷ができないときは、A4 1 枚の片面に 8 ページを並べる「ミニブック」か、「切ってとじる」を選びます。",
    "▶ おでかけ冊子を作る"],
];

answerFirst(PAGES, { once: true });
