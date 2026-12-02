'use strict';
// 型 A: <main> の最初の段落は答えの文、前の最初の段落はその後ろ（下ごしらえは同じフォルダの answer-first.js。正本は youheioonuki.github.io の tools/common/answer-first.js）。
// 足した回: yorozu-plans D976・Q-1192
const { answerFirst } = require('./answer-first.js');

const PAGES = [
  ['guide.html',
    'たし算・ひき算、九九、百ます計算、時計の読み方、ひらがな・カタカナ、漢字練習、迷路、ローマ字の 8 種類のプリントを作って、A4 縦で印刷できます。「プリントの種類」を選び、「内容」でむずかしさ・問題の数・枚数を選んで、「印刷する・PDF に保存」を押します。',
    '<a href="./">▶ 学習プリントメーカーを使う</a>'],
];

answerFirst(PAGES);
