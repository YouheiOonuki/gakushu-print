// ===========================
// ローマ字 — かなをローマ字にする（プリント）
// DOM に触らない純粋関数。ブラウザでは window.Romaji、Node（テスト）では module.exports で使う
//
// つづりの根拠（出典と確認日は constants.js の romajiRule）:
// - 'hep': 「ローマ字のつづり方」（令和7年12月22日 内閣告示第4号）の本表。し shi・ち chi・つ tsu・ふ fu・じ／ぢ ji・ず／づ zu・を o・しゃ sha…
// - 'kun': 同じ告示の「（付）対照表」にある、昭和29年内閣告示第1号の第1表のつづり（いわゆる訓令式）。
//          し si・ち ti・つ tu・ふ hu・じ／ぢ zi・づ zu・しゃ sya・ちゃ tya・じゃ zya…
// - 長音は、添え書き 3 (2) の「母音字を並べる」書き方（現代仮名遣いと同様のつづり。おかあさん okaasan、とうきょう toukyou）。
//   符号（ō）を付ける書き方は、かなだけでは長音かどうか決められないので出さない
// - 撥音「ん」は n。次が母音字か y のときは n'（添え書き 1・4）。促音「っ」は次の子音字を重ねる（ch は c を重ねる。添え書き 2）
// ===========================
(function (root) {
  'use strict';

  // 1 字のかな → 本表（ヘボン式）のつづり
  var K1 = {
    'あ': 'a', 'い': 'i', 'う': 'u', 'え': 'e', 'お': 'o',
    'か': 'ka', 'き': 'ki', 'く': 'ku', 'け': 'ke', 'こ': 'ko',
    'さ': 'sa', 'し': 'shi', 'す': 'su', 'せ': 'se', 'そ': 'so',
    'た': 'ta', 'ち': 'chi', 'つ': 'tsu', 'て': 'te', 'と': 'to',
    'な': 'na', 'に': 'ni', 'ぬ': 'nu', 'ね': 'ne', 'の': 'no',
    'は': 'ha', 'ひ': 'hi', 'ふ': 'fu', 'へ': 'he', 'ほ': 'ho',
    'ま': 'ma', 'み': 'mi', 'む': 'mu', 'め': 'me', 'も': 'mo',
    'や': 'ya', 'ゆ': 'yu', 'よ': 'yo',
    'ら': 'ra', 'り': 'ri', 'る': 'ru', 'れ': 're', 'ろ': 'ro',
    'わ': 'wa', 'を': 'o',
    'が': 'ga', 'ぎ': 'gi', 'ぐ': 'gu', 'げ': 'ge', 'ご': 'go',
    'ざ': 'za', 'じ': 'ji', 'ず': 'zu', 'ぜ': 'ze', 'ぞ': 'zo',
    'だ': 'da', 'ぢ': 'ji', 'づ': 'zu', 'で': 'de', 'ど': 'do',
    'ば': 'ba', 'び': 'bi', 'ぶ': 'bu', 'べ': 'be', 'ぼ': 'bo',
    'ぱ': 'pa', 'ぴ': 'pi', 'ぷ': 'pu', 'ぺ': 'pe', 'ぽ': 'po',
  };
  // 訓令式（昭和29年告示 第1表）で本表とちがうもの。対照表のとおり
  var KUN1 = { 'し': 'si', 'ち': 'ti', 'つ': 'tu', 'ふ': 'hu', 'じ': 'zi', 'ぢ': 'zi' };

  // 拗音（2 字）。YOON が本表、YOON_KUN は第1表で本表とちがうもの
  var YOON = {};
  var YOON_KUN = {};
  (function () {
    var small = { 'ゃ': 'a', 'ゅ': 'u', 'ょ': 'o' };
    var plain = { 'き': 'ky', 'に': 'ny', 'ひ': 'hy', 'み': 'my', 'り': 'ry', 'ぎ': 'gy', 'び': 'by', 'ぴ': 'py' };
    Object.keys(plain).forEach(function (k) {
      Object.keys(small).forEach(function (s) { YOON[k + s] = plain[k] + small[s]; });
    });
    Object.keys(small).forEach(function (s) {
      var v = small[s];
      YOON['し' + s] = 'sh' + v; YOON_KUN['し' + s] = 'sy' + v;
      YOON['ち' + s] = 'ch' + v; YOON_KUN['ち' + s] = 'ty' + v;
      YOON['じ' + s] = 'j' + v; YOON_KUN['じ' + s] = 'zy' + v;
      YOON['ぢ' + s] = 'j' + v; YOON_KUN['ぢ' + s] = 'zy' + v;
    });
  })();

  var VOWEL_Y = /^[aiueoy]/;

  function toHira(s) {
    return String(s).replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }

  /** かなを「かたまり」（1 字か拗音の 2 字）に分ける。持っていない字があれば null */
  function chunks(kana) {
    var a = Array.from(toHira(kana)), out = [];
    for (var i = 0; i < a.length; i++) {
      var two = a[i] + (a[i + 1] || '');
      if (YOON[two]) { out.push(two); i++; continue; }
      if (a[i] === 'っ' || a[i] === 'ん' || K1[a[i]]) { out.push(a[i]); continue; }
      return null;
    }
    return out;
  }

  /** そのかたまりの代表のつづり（sys: 'hep' 本表 ／ 'kun' 第1表） */
  function mainSpell(ch, sys) {
    if (YOON[ch]) return sys === 'kun' && YOON_KUN[ch] ? YOON_KUN[ch] : YOON[ch];
    if (sys === 'kun' && KUN1[ch]) return KUN1[ch];
    return K1[ch];
  }

  /**
   * 書くときのローマ字（プリント・お手本）。小文字。固有名詞は呼ぶ側で頭を大文字にする
   * @param {string} kana ひらがな（カタカナも可）
   * @param {'hep'|'kun'} sys
   */
  function spell(kana, sys) {
    var cs = chunks(kana);
    if (!cs) return '';
    var out = '';
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (c === 'ん') {
        var nx = cs[i + 1] && cs[i + 1] !== 'っ' && cs[i + 1] !== 'ん' ? mainSpell(cs[i + 1], sys) : '';
        out += VOWEL_Y.test(nx) ? "n'" : 'n';
      } else if (c === 'っ') {
        var nx2 = cs[i + 1] && cs[i + 1] !== 'っ' && cs[i + 1] !== 'ん' ? mainSpell(cs[i + 1], sys) : '';
        out += /^[bcdfghjkmpqrstvwxz]/.test(nx2) ? nx2[0] : 'xtu';   // ch は c を重ねる（matcha → maccha）
      } else out += mainSpell(c, sys);
    }
    return out;
  }

  /** ローマ字表に出すかな（行ごと）。プリントのローマ字表が使う */
  var TABLE = {
    seion: ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や・ゆ・よ', 'らりるれろ', 'わ・・・を', 'ん'],
    dakuon: ['がぎぐげご', 'ざじずぜぞ', 'だぢづでど', 'ばびぶべぼ', 'ぱぴぷぺぽ'],
    yoon: ['きゃきゅきょ', 'しゃしゅしょ', 'ちゃちゅちょ', 'にゃにゅにょ', 'ひゃひゅひょ', 'みゃみゅみょ', 'りゃりゅりょ', 'ぎゃぎゅぎょ', 'じゃじゅじょ', 'びゃびゅびょ', 'ぴゃぴゅぴょ'],
  };
  /** 表の 1 行をマスに分ける（'・' は空きのマス） */
  function tableRow(row) {
    var a = Array.from(row), out = [];
    for (var i = 0; i < a.length; i++) {
      if (a[i + 1] && /[ゃゅょ]/.test(a[i + 1])) { out.push(a[i] + a[i + 1]); i++; } else out.push(a[i] === '・' ? '' : a[i]);
    }
    return out;
  }

  var api = { TABLE: TABLE, chunks: chunks, spell: spell, tableRow: tableRow };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Romaji = api;
})(this);
