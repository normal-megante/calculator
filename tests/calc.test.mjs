// 式の読み取り・計算（js/calc.js）、キーのきまり（js/keys.js）、表示（js/format.js）のテスト
// 実行方法（calculator フォルダで）： node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../js/num.js';
import { evaluate, preview, doubleDotMarks, textToItems, itemsToCopyText } from '../js/calc.js';
import { pressKey, insertRef } from '../js/keys.js';
import * as F from '../js/format.js';

// '2+3×4' のような文字 → 部品の並び
const items = (s) => [...s];
// 計算して、四捨五入した 20 桁の文字にする
function calc(s) {
  const { value } = evaluate(items(s));
  return F.compact(value, 20).text;
}

test('四則演算の順番（× ÷ が先）', () => {
  assert.equal(calc('2+3×4'), '14');
  assert.equal(calc('(2+3)×4'), '20');
  assert.equal(calc('10−4−3'), '3');
  assert.equal(calc('100÷10÷5'), '2');
  assert.equal(calc('6÷2(1+2)'), '9'); // 記号を省いたかけ算も × と同じ順番
});

test('マイナスの数・累乗', () => {
  assert.equal(calc('−2²'), '−4');
  assert.equal(calc('(−2)²'), '4');
  assert.equal(calc('2^3^2'), '512');
  assert.equal(calc('2^−2'), '0.25');
  assert.equal(calc('5×−3'), '−15');
  assert.equal(calc('3−−2'), '5');
});

test('√ と 記号を省いたかけ算', () => {
  assert.equal(calc('√16'), '4');
  assert.equal(calc('2√9'), '6');
  assert.equal(calc('√(9+16)'), '5');
  assert.equal(calc('√2^2'), '2');
  assert.equal(calc('2(3+4)'), '14');
  assert.equal(calc('(1+2)(3+4)'), '21');
});

test('% のきまり', () => {
  assert.equal(calc('50%'), '0.5');
  assert.equal(calc('200+10%'), '220');
  assert.equal(calc('200−10%'), '180');
  assert.equal(calc('200×10%'), '20');
  assert.equal(calc('200÷10%'), '2,000');
  assert.equal(calc('100+50+10%'), '165');
  const { notes } = evaluate(items('200+10%'));
  assert.equal(notes[0].kind, 'percent');
  assert.equal(F.compact(notes[0].part).text, '20');
});

test('閉じていない ( は最後に閉じる', () => {
  assert.equal(calc('2×(3+4'), '14');
  assert.equal(calc('((1+2'), '3');
});

test('誤差が出ない', () => {
  assert.equal(calc('0.1+0.2'), '0.3');
  assert.equal(calc('1÷3×3'), '1');
  assert.equal(calc('1.1×1.1'), '1.21');
  assert.equal(calc('0.3−0.1'), '0.2');
});

test('式がおかしいときのエラー', () => {
  assert.throws(() => evaluate(items('2+')), (e) => e.kind === 'incomplete');
  assert.throws(() => evaluate(items('×2')), (e) => e.kind === 'syntax');
  assert.throws(() => evaluate(items('2)')), (e) => e.kind === 'syntax');
  assert.throws(() => evaluate(items('1.2.3')), (e) => e.kind === 'syntax');
  assert.throws(() => evaluate(items('5÷0')), (e) => e.kind === 'math');
  assert.throws(() => evaluate([]), (e) => e.kind === 'incomplete');
});

test('＝を押さなくても出る答え（途中の式）', () => {
  assert.equal(preview(items('12')), null); // 数1つだけなら出さない
  assert.equal(F.compact(preview(items('12+3')).value).text, '15');
  assert.equal(F.compact(preview(items('12+3×')).value).text, '15'); // 最後の × は無視
  assert.equal(F.compact(preview(items('2×(3+4')).value).text, '14');
  assert.equal(F.compact(preview(items('2×(3+')).value).text, '6');
  assert.deepEqual(preview(items('5÷0')), { error: '0 で割ることはできません' });
  assert.equal(preview(items('×')), null);
});

test('前の答え（部品）を式に使う', () => {
  const third = N.div(N.frac(1n), N.frac(3n));
  const ref = { ref: third, label: '0.33333333…' };
  const { value } = evaluate([ref, '×', '3']);
  assert.equal(N.isInteger(value) && value.n, 1n); // 全部の桁を持っているので ぴったり 1
  assert.ok(preview([ref])); // 部品1つでも答えを出す
});

// ---- キーのきまり ----
function type(keys, start = { items: [], caret: 0 }) {
  let s = start;
  for (const k of keys) s = pressKey(s, k) ?? s;
  return s;
}
const text = (s) => s.items.join('');

test('キー：数字と小数点', () => {
  assert.equal(text(type(['0', '7'])), '7'); // 先頭の 0 は置きかえ
  assert.equal(text(type(['.', '5'])), '0.5');
  assert.equal(text(type(['1', '.', '2', '.', '3'])), '1.23'); // 小数点は1つだけ
  assert.equal(text(type(['1', '00'])), '100');
  assert.equal(text(type(['00'])), '0');
  assert.equal(pressKey({ items: ['0'], caret: 1 }, '0'), null);
});

test('キー：電卓では小数点の2つ目も打てる（赤くして、答えは出さない）', () => {
  const multi = (keys, start = { items: [], caret: 0 }) => keys.reduce((st, k) => pressKey(st, k, { multiDot: true }) ?? st, start);
  assert.equal(text(multi(['1', '.', '2', '.', '3'])), '1.2.3');
  assert.equal(text(multi(['1', '.', '.'])), '1.');                       // 「..」と続けては打てない
  assert.equal(pressKey({ items: items('1.5'), caret: 1 }, '.', { multiDot: true }), null); // 「.」のすぐ前も
  assert.deepEqual([...doubleDotMarks(items('2+1.2.3×4'))], [2, 3, 4, 5, 6]);
  assert.equal(doubleDotMarks(items('1.5+2.25')).size, 0);
  assert.equal(preview(items('1.2.3+1')), null);
  assert.throws(() => evaluate(items('1.2.3')), /小数点が2つ/);
});

test('キー：演算子の置きかえ', () => {
  assert.equal(text(type(['5', '+', '×'])), '5×');
  assert.equal(text(type(['5', '×', '−'])), '5×−');
  assert.equal(text(type(['5', '×', '−', '+'])), '5+');
  assert.equal(text(type(['5', '+', '−'])), '5−');
  assert.equal(pressKey({ items: [], caret: 0 }, '×'), null);
  assert.equal(text(type(['−', '5'])), '−5');
});

test('キー：かっこと % ²', () => {
  assert.equal(pressKey({ items: ['2'], caret: 1 }, ')'), null); // ( がないのに ) は入らない
  assert.equal(text(type(['(', '2', '+', '3', ')', '²'])), '(2+3)²');
  assert.equal(pressKey({ items: ['2', '+'], caret: 2 }, '%'), null);
});

test('キー：途中の数字を直す（カーソルを動かす）', () => {
  // 「123+456」の 2 のうしろ（カーソル2）で ⌫ → 「13+456」、そこへ 9 → 「193+456」
  let s = { items: items('123+456'), caret: 2 };
  s = pressKey(s, 'back');
  assert.deepEqual(s, { items: items('13+456'), caret: 1 });
  s = pressKey(s, '9');
  assert.equal(text(s), '193+456');
  s = pressKey(pressKey(s, 'left'), 'left');
  assert.equal(s.caret, 0);
  assert.equal(pressKey(s, 'left'), null);
  assert.equal(pressKey(s, 'back'), null);
});

test('キー：部品を入れる', () => {
  const ref = { ref: N.frac(5n), label: '5' };
  const s = insertRef({ items: ['2', '×'], caret: 2 }, ref);
  assert.equal(s.caret, 3);
  assert.equal(s.items[2], ref);
});

// ---- 表示 ----
test('表示：ふだんの形', () => {
  const first = (x) => F.mainForms(x)[0];
  assert.equal(first(N.frac(1234567n)).text, '1,234,567');
  assert.equal(first(N.frac(1n, 3n)).text, '0.3333333333333333');
  assert.equal(first(N.frac(1n, 3n)).rounded, true);
  assert.equal(first(N.frac(2n, 3n)).text, '0.6666666666666667'); // 四捨五入
  assert.equal(first(N.pow(N.frac(10n), N.frac(40n))).text, '10,000,000,000,000,000,000,000,000,000,000,000,000,000');
  assert.equal(first(N.neg(N.parseDecimal('0.5'))).text, '−0.5');
  const big = N.pow(N.frac(2n), N.frac(200n));
  assert.equal(F.mainForms(big)[0].text, '1.60693804426×10^60');
});

test('表示：全部の桁・くり返し・分数', () => {
  const third = F.fullDigits(N.frac(1n, 3n));
  assert.equal(third.kind, 'repeating');
  assert.deepEqual(third.repeat, { start: 1, digits: '3' });
  const sixth = F.fullDigits(N.frac(1n, 6n));
  assert.deepEqual(sixth.repeat, { start: 2, digits: '6' });
  const r7 = F.fullDigits(N.frac(1n, 7n));
  assert.deepEqual(r7.repeat, { start: 1, digits: '142857' });
  const eighth = F.fullDigits(N.frac(1n, 8n));
  assert.equal(eighth.kind, 'finite');
  assert.equal(eighth.text, '0.125');
  assert.equal(F.fullDigits(N.frac(-1234n)).text, '−1,234');
  assert.deepEqual(F.fractionForm(N.frac(5n, 3n)), { text: '5/3', mixed: '1と2/3' });
  assert.equal(F.fractionForm(N.frac(5n)), null);
});

test('表示：万・億・兆の読み方', () => {
  assert.equal(F.japaneseReading(N.frac(1234n)), null);
  assert.equal(F.japaneseReading(N.frac(100000005n)).text, '1億5');
  assert.equal(F.japaneseReading(N.frac(123456789012n)).text, '1234億5678万9012');
  assert.equal(F.japaneseReading(N.frac(10n ** 68n)).text, '1無量大数');
  assert.equal(F.japaneseReading(N.frac(10n ** 72n)).over, true);
  assert.equal(F.japaneseReading(N.frac(-50000n)).text, 'マイナス 5万');
});

// ---- 関数電卓（ステップ8） ----
// 部品の並びを直接書く（'sin(' などは1つの部品）
const run = (list, angle = 'deg') => F.compact(evaluate(list, { angle }).value, 20).text;

test('関数：sin・log・π・!・nCr', () => {
  assert.equal(run(['sin(', '3', '0']), '0.5');
  assert.equal(run(['sin(', '3', '0', ')', '+', 'cos(', '6', '0', ')']), '1');
  assert.equal(run(['2', 'sin(', '3', '0']), '1');                      // 2sin(30) は かけ算
  assert.equal(run(['sin(', 'π', '÷', '6'], 'rad'), '0.5');
  assert.equal(run(['asin(', '0', '.', '5']), '30');
  assert.equal(run(['log(', '1', '0', '0', '0']), '3');
  assert.equal(run(['1', '0', '^', '(', '3']), '1,000');
  assert.equal(run(['5', '!']), '120');
  assert.equal(run(['3', '!', '!']), '720');
  assert.equal(run(['5', 'C', '2']), '10');
  assert.equal(run(['2', '×', '5', 'C', '2']), '20');                   // nCr は × より先
  assert.equal(run(['5', 'P', '2', '+', '1']), '21');
  assert.equal(run(['4', '⁻¹']), '0.25');
  assert.equal(run(['2', 'π']), F.compact(N.mul(N.frac(2n), N.pi()), 20).text);
  assert.throws(() => evaluate(['tan(', '9', '0']), /値がありません/);
  assert.throws(() => evaluate(['sin(', ')']), /中が空/);
});

test('関数：角度のモードと注意書き・計算の順番', () => {
  const r = evaluate(['sin(', '3', '0', ')', '×', '2'], { angle: 'deg' });
  assert.deepEqual(r.notes, [{ kind: 'angle', angle: 'deg' }]);
  assert.deepEqual(r.steps.map((s) => s.op), ['sin', '×']);
  assert.equal(r.steps[0].angle, 'deg');
  assert.equal(evaluate(['5', 'C', '2'], { angle: 'rad' }).notes.length, 0);
  assert.notEqual(run(['sin(', '3', '0'], 'rad'), '0.5');
});

test('関数：＝なしの答え', () => {
  assert.equal(F.compact(preview(['sin(', '3', '0'], { angle: 'deg' }).value).text, '0.5');
  assert.equal(preview(['sin(']), null);
  assert.equal(preview(['5', 'C']), null);                                  // 数1つだけなら出さない
  assert.equal(F.compact(preview(['5', 'C', '2', '×'], { angle: 'deg' }).value).text, '10');
  assert.ok(preview(['π']).value);                                     // π だけでも答えを出す
  assert.equal(preview(['3', '!', '×'], { angle: 'deg' }).value.n, 6n);
  assert.match(preview(['(', '−', '1', ')', '!']).error, /0 以上の整数/);
});

test('キー：関数の部品', () => {
  const press = (keys) => keys.reduce((s, k) => pressKey(s, k) ?? s, { items: [], caret: 0 });
  assert.deepEqual(press(['sin(', '3', '0', ')']).items, ['sin(', '3', '0', ')']);
  assert.equal(pressKey({ items: ['sin('], caret: 1 }, '×'), null);      // sin( のすぐ後に × は入らない
  assert.equal(pressKey({ items: [], caret: 0 }, '!'), null);
  assert.deepEqual(press(['5', '!']).items, ['5', '!']);
  assert.deepEqual(press(['5', 'C', 'P']).items, ['5', 'P']);            // 演算子の連打は置きかえ
  assert.deepEqual(press(['2', 'pow10']).items, ['2', '×', '1', '0', '^', '(']);
  assert.deepEqual(press(['pow10']).items, ['1', '0', '^', '(']);
  assert.deepEqual(press(['exp']).items, ['e', '^', '(']);
  assert.deepEqual(press(['sin(', 'back']).items, []);                   // sin( はまとめて消える
  assert.deepEqual(press(['log(', '5', ')', ')']).items, ['log(', '5', ')']); // 閉じる ( がなければ ) は入らない
});

// ---- ステップ14：関数を増やす ----
test('関数（ステップ14）：式の中で', () => {
  assert.equal(run(['log(', '2', ',', '8', ')']), '3');
  assert.equal(run(['log(', '1', '0', '0']), '2');                  // 数だけなら 10 が底
  assert.equal(run(['root(', '3', ',', '−', '8']), '−2');
  assert.equal(run(['gcd(', '1', '2', ',', '1', '8', ',', '8']), '2');
  assert.equal(run(['lcm(', '4', ',', '6']), '12');
  assert.equal(run(['1', '7', 'mod', '5']), '2');
  assert.equal(run(['2', '×', '7', 'mod', '4']), '2');               // × と同じ順番：(2×7) mod 4
  assert.equal(run(['1', '+', '7', 'mod', '4']), '4');               // ＋ より先
  assert.equal(run(['7', '!!']), '105');
  assert.equal(run(['1', '0', '#']), '210');
  assert.equal(run(['sf(', '4']), '288');
  assert.equal(run(['hf(', '3']), '108');
  assert.equal(run(['Γ(', '5']), '24');
  assert.equal(run(['abs(', '−', '3']), '3');
  assert.equal(run(['cosh(', '0']), '1');
  assert.equal(run(['2', 'gcd(', '4', ',', '6', ')']), '4');         // 2 × gcd(4, 6)
  assert.throws(() => evaluate(['root(', '8']), /n と数/);
  assert.throws(() => evaluate(['gcd(', '8']), /2つ以上/);
  assert.throws(() => evaluate(['sin(', '1', ',', '2']), /1つだけ/);
  assert.throws(() => evaluate(['1', ',', '2']), /区切る/);
  assert.throws(() => evaluate(['(', '1', ',', '2', ')']), /区切る/);
  assert.throws(() => evaluate(['log(', '2', ',', '3', ',', '4']), /log\(底, 数\)/);
  assert.throws(() => evaluate(['gcd(', '4', ',', ')']), /「,」のあとに数がありません/);
  const r = evaluate(['7', '!!', '+', 'sinh(', '1', ')']);
  assert.deepEqual(r.notes, [{ kind: 'fn', name: 'dfact' }, { kind: 'fn', name: 'hyp' }]);
  assert.equal(r.notes.some((n) => n.kind === 'angle'), false);      // sinh は角度のモードに関係なし
  assert.deepEqual(evaluate(['log(', '2', ',', '8']).steps.map((s) => s.op), ['logb']);
  assert.equal(preview(['log(', '2', ',']), null);                   // 「,」で終わっているときは出さない
  assert.equal(F.compact(preview(['log(', '2', ',', '8']).value).text, '3');
});

test('キー：ステップ14の部品', () => {
  const press = (keys) => keys.reduce((s, k) => pressKey(s, k) ?? s, { items: [], caret: 0 });
  assert.deepEqual(press(['5', '!', '!']).items, ['5', '!!']);          // ! を2回で二重階乗
  assert.deepEqual(press(['5', '!', '!', '!']).items, ['5', '!!']);
  assert.deepEqual(press(['5', '#']).items, ['5', '#']);
  assert.equal(pressKey({ items: [], caret: 0 }, '#'), null);
  assert.deepEqual(press(['gcd(', '4', ',', '6']).items, ['gcd(', '4', ',', '6']);
  assert.equal(pressKey({ items: ['4'], caret: 1 }, ','), null);                // ( の外では打てない
  assert.equal(pressKey({ items: ['(', '4'], caret: 2 }, ','), null);           // ふつうの ( の中も
  assert.equal(pressKey({ items: ['sin(', '4'], caret: 2 }, ','), null);        // 数が1つだけの関数も
  assert.equal(pressKey({ items: ['gcd('], caret: 1 }, ','), null);             // 数の前は打てない
  const nested = ['log(', '(', '1', '+', '1', ')', ',', '8'];
  assert.deepEqual(press(nested).items, nested);
  assert.equal(pressKey({ items: ['gcd(', '4', ','], caret: 3 }, '×'), null);   // 「,」のすぐ後に × は入らない
  assert.deepEqual(press(['7', 'mod', '3']).items, ['7', 'mod', '3']);
  assert.deepEqual(press(['7', '×', 'mod']).items, ['7', 'mod']);               // 演算子の置きかえ
});

// ---- 式のコピー・貼り付け（ステップ18） ----
const val = (list) => F.compact(evaluate(list, { angle: 'deg' }).value, 30).text;

test('貼り付け：いろいろな書き方を読む', () => {
  const t = (str) => textToItems(str).join('');
  assert.equal(t('12×(3+4)'), '12×(3+4)');
  assert.equal(t('12*(3+4) - 5/2'), '12×(3+4)−5÷2');
  assert.equal(t('１２＋３４'), '12+34');              // 全角
  assert.equal(t('1,234,567+1'), '1234567+1');         // 3桁ごとのカンマは飛ばす
  assert.equal(t('gcd(12,18)'), 'gcd(12,18)');          // 区切りの「,」はそのまま
  assert.equal(t('gcd(1,234, 6)'), 'gcd(1,234,6)');     // gcd( の中のカンマは区切り
  assert.equal(t('12×7 = 84'), '12×7');                 // 「=」の左
  assert.equal(t('= 84'), '84');
  assert.equal(t('0.333…'), '0.333');
  assert.equal(t('2^10'), '2^10');
  assert.equal(t('2**10'), '2^10');
  assert.equal(t('10³'), '10^3');
  assert.equal(t('5²'), '5²');
  assert.equal(t('2⁻²'), '2^(−2)');
  assert.equal(t('1.5E3'), '1.5×10^3');
  assert.equal(t('1E-5'), '1×10^(−5)');
  // 小文字の e も、数のすぐ後ろで数字が続けば 10 の〜乗（くわしい表示の「コピー」の形）
  assert.equal(t('1.5e3'), '1.5×10^3');
  assert.equal(t('-1.2e-30'), '−1.2×10^(−30)');
  assert.equal(t('2.5e+8'), '2.5×10^8');
  assert.equal(t('6.02e23×2'), '6.02×10^23×2');
  // それ以外の e はネイピア数
  assert.equal(t('2e'), '2e');
  assert.equal(t('e+1'), 'e+1');
  assert.equal(t('2×e+3'), '2×e+3');
  assert.equal(t('3e^(2)'), '3e^(2)');
  assert.equal(t('SIN(30)+cos(60)'), 'sin(30)+cos(60)');
  assert.equal(t('sin⁻¹(0.5)'), 'asin(0.5)');
  assert.equal(t('arctan(1)'), 'atan(1)');
  assert.equal(t('ⁿ√(3, 8)'), 'root(3,8)');
  assert.equal(t('H(3)+Γ(5)'), 'hf(3)+Γ(5)');
  assert.equal(t('pi×2'), 'π×2');
  assert.equal(t('exp(1)'), 'e^(1)');
  assert.equal(t('7 mod 3'), '7mod3');
  assert.equal(t('5!!+5C2+3x4'), '5!!+5C2+3×4');
  assert.equal(t('200−10%'), '200−10%');
  assert.throws(() => textToItems('sin30'), /\( をつけて/);
  assert.throws(() => textToItems('12+abc'), /読めない文字/);
  assert.throws(() => textToItems('〔答え〕+1'), /答え/);
  assert.throws(() => textToItems('   '), /ありません/);
});

test('コピーした式を貼り付けると、同じ式にもどる', () => {
  const cases = [
    items('12×(3+4)'), items('1.5+2.25÷3'), items('−2²'), items('200+10%'),
    ['sin(', '3', '0', ')', '+', 'asin(', '1', ')'], ['root(', '3', ',', '8', ')'], ['gcd(', '1', '2', ',', '1', '8', ')'],
    ['hf(', '3', ')', '+', 'Γ(', '5', ')', '+', '5', '!!', '+', '7', '#'], ['1', '0', '⁻¹', '+', '2', 'mod', '3'],
    ['π', '+', 'e', '+', '5', 'C', '2', '+', '5', 'P', '2'], ['2', '^', '(', '1', '+', '2', ')'],
    ['2', 'e'], ['2', 'e', '×', '3'], ['2', 'e', '−', 'π'],
  ];
  for (const list of cases) {
    assert.deepEqual(textToItems(itemsToCopyText(list, F.pasteText)), list, itemsToCopyText(list, F.pasteText));
  }
  // 数の後ろの e の後ろに数が続くときは「×e」（1.5e3 のような 10 の〜乗とまちがえないように）
  assert.equal(itemsToCopyText(['2', 'e', '+', '3'], F.pasteText), '2×e+3');
  assert.equal(itemsToCopyText(['2', 'e', '3'], F.pasteText), '2×e3');
  assert.equal(val(textToItems(itemsToCopyText(['2', 'e', '+', '3'], F.pasteText))), val(['2', 'e', '+', '3']));
});

test('くわしい表示の「コピー」（1.2e-30 の形）を貼り付けると、同じ数', () => {
  const tiny = N.neg(evaluate(['√', '2', '÷', '1', '0', '^', '3', '0']).value);
  const plain = F.fullDigits(tiny).plain;
  assert.match(plain, /^-1\.41421356\d+e-30$/);                // マイナスはどれも「-」（ほかのアプリでも読める）
  assert.equal(val(textToItems(plain)), F.compact(tiny, 30).text);
  const huge = evaluate(['√', '2', '×', '1', '0', '^', '8', '0']).value;
  const hp = F.fullDigits(huge).plain;
  assert.match(hp, /^1\.41421356\d+e80$/);
  assert.equal(val(textToItems(hp)), F.compact(huge, 30).text);
});

test('コピー：答えの部品は数で（割り切れなければ 1÷3 のまま、ぴったり）', () => {
  const third = { ref: N.div(N.frac(1n), N.frac(3n)), label: '答え' };
  const neg = { ref: N.frac(-7n), label: '−7' };
  const quarter = { ref: N.div(N.frac(1n), N.frac(4n)), label: '0.25' };
  assert.equal(F.pasteText(third.ref), '1÷3');
  assert.equal(F.pasteText(neg.ref), '−7');
  assert.equal(F.pasteText(quarter.ref), '0.25');
  assert.equal(itemsToCopyText([third], F.pasteText), '1÷3');               // 1つだけなら ( ) はいらない
  assert.equal(itemsToCopyText([third, '×', '3'], F.pasteText), '(1÷3)×3');
  assert.equal(itemsToCopyText(['2', neg], F.pasteText), '2(−7)');           // くっつく数とは分ける
  assert.equal(itemsToCopyText(['5', '+', quarter], F.pasteText), '5+0.25');
  assert.equal(itemsToCopyText(['2', quarter], F.pasteText), '2(0.25)');
  // 貼り付けると同じ答え（1÷3×3 ＝ ぴったり 1）
  assert.equal(val(textToItems(itemsToCopyText([third, '×', '3'], F.pasteText))), '1');
  assert.equal(val(textToItems(itemsToCopyText(['2', neg], F.pasteText))), '−14');
  // √2 などの概数は50桁
  const root2 = evaluate(items('√2')).value;
  const text2 = F.pasteText(root2);
  assert.match(text2, /^1\.4142135623730950488016887242096980785696718753769$/);
  const big = evaluate(['1', '0', '^', '1', '0', '0', '÷', '3']).value;
  assert.equal(F.pasteText(big), `1${'0'.repeat(100)}÷3`);
  const tiny = evaluate(['√', '2', '÷', '1', '0', '^', '3', '0']).value;
  assert.match(F.pasteText(tiny), /^1\.41421356\d+×10\^−30$/);
  assert.equal(val(textToItems(F.pasteText(tiny))), F.compact(tiny, 30).text);
});
