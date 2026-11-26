// バックアップを読んだ中身の正規化など、この repo だけの確かめ。形の確かめは共通の本体（同じフォルダの backup.test.js。値は backup.values.json）にある（yorozu-plans 7.271）。
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildBackup, parseBackup, normalizeState, normalizePresets } = require('../calc.js');

const TOOL = 'gakushu-print';
const REQUIRED = ['settings', 'presets'];

test('書き出し → 読み込み → 正規化で、設定とよく使う設定が元に戻る', () => {
  const state = normalizeState({ type: 'arith', seed: 99, common: { name: 'たろう' }, arith: { op: 'sub', level: 'teen', carry: 'with', custom: '15-9\n12-3' } });
  const presets = normalizePresets([{ id: 'a', name: 'たろう 計算', state: state }, { id: 'b', name: 'はなこ ひらがな', state: { type: 'kana', kana: { source: 'words', words: 'はなこ りんご' } } }]);
  const text = JSON.stringify(buildBackup(TOOL, { settings: state, presets }));
  const r = parseBackup(text, TOOL, REQUIRED);
  assert.equal(r.ok, true);
  assert.deepEqual(normalizeState(r.data.settings), state);
  assert.deepEqual(normalizePresets(r.data.presets), presets);
  assert.equal(presets[1].state.kana.words, 'はなこ りんご');
  assert.equal(presets[0].state.seed, undefined, 'よく使う設定は種を持たない');
});

test('読み込んだ中身はそのまま信じない（おかしな値は既定に戻す）', () => {
  const r = parseBackup(JSON.stringify(buildBackup(TOOL, { settings: { type: 'evil', seed: -5, arith: { count: 999, pages: 500, level: 'x' }, common: { name: 123 } }, presets: 'x' })), TOOL, REQUIRED);
  assert.equal(r.ok, true);
  const s = normalizeState(r.data.settings);
  assert.equal(s.type, 'arith');
  assert.equal(s.seed, 0);
  assert.equal(s.arith.count, 20);
  assert.equal(s.arith.pages, 10);
  assert.equal(s.arith.level, 'd1');
  assert.equal(s.common.name, '');
  assert.deepEqual(normalizePresets(r.data.presets), []);
  const many = normalizePresets(Array.from({ length: 50 }, (_, i) => ({ id: 'x', name: 'n' + i })));
  assert.equal(many.length, 30);
  assert.equal(new Set(many.map((p) => p.id)).size, 30, 'id は重ならない');
});
