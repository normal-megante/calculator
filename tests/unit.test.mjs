// 単位の変換（js/unit.js）のテスト
// 実行方法（calculator フォルダで）： node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../js/num.js';
import {
  CATS, catByKey, unitOf, baseUnit, convert, convertAll, toBase, fromBase, valueText, plainDecimal, factorText,
  factorLabel, sameValue, dmsText, withMolar, substanceOf, validMolarText, SUBSTANCES, log10, buaiText,
} from '../js/unit.js';

const d = (t) => N.parseDecimal(t);
const eq = (a, b, msg) => assert.equal(N.cmp(a, b), 0, msg ?? `${JSON.stringify(N.serialize(a))} と ${JSON.stringify(N.serialize(b))}`);
const conv = (cat, a, b, x) => convert(catByKey(cat), a, b, typeof x === 'string' ? d(x) : x);

test('種類と単位のそろい方', () => {
  for (const c of CATS) {
    const keys = c.units.map((u) => u.key);
    assert.equal(new Set(keys).size, keys.length, `${c.name} の key が重なっている`);
    assert.ok(baseUnit(c), `${c.name} の基準の単位`);
    assert.ok(unitOf(c, c.from) && unitOf(c, c.to) && c.from !== c.to, `${c.name} の最初の単位`);
    for (const u of c.units) assert.ok(u.affine || N.sign(u.inv ?? u.log?.a ?? u.f) > 0, `${u.sym} の大きさ`);
  }
});

test('天文の長さ・小さい長さ・磁場', () => {
  eq(conv('len', 'au', 'km', '1'), d('149597870.7'));
  eq(conv('len', 'ly', 'km', '1'), d('9460730472580.8'));
  eq(conv('len', 'ly', 'au', '1'), N.div(d('9460730472580800'), d('149597870700')));
  assert.equal(valueText(conv('len', 'pc', 'ly', '1')).text, '3.26156377717…');
  assert.equal(valueText(conv('len', 'pc', 'au', '1')).text, '206,264.806247…');
  eq(conv('len', 'nm', 'um', '1000'), N.ONE);
  eq(conv('len', 'um', 'mm', '1000'), N.ONE);
  eq(conv('mag', 'T', 'G', '1'), d('10000'));
  eq(conv('mag', 'mT', 'G', '1'), d('10'));
  eq(conv('mag', 'uT', 'nT', '1'), d('1000'));
});

test('時間・力・仕事率・周波数・電気量・密度・放射線', () => {
  eq(conv('time', 'day', 's', '1'), d('86400'));
  eq(conv('time', 'year', 'day', '1'), d('365'));
  eq(conv('time', 's', 'day', '1000000'), N.div(d('1000000'), d('86400')));
  eq(conv('force', 'kgf', 'N', '1'), d('9.80665'));
  eq(conv('force', 'N', 'dyn', '1'), d('100000'));
  eq(conv('power', 'PS', 'W', '100'), d('73549.875'));
  eq(conv('power', 'kcalh', 'W', '3600'), d('4184'));
  assert.equal(valueText(conv('power', 'HP', 'PS', '1')).text, '1.01386966542…');
  eq(conv('freq', 'rpm', 'Hz', '3000'), d('50'));
  eq(conv('freq', 'GHz', 'MHz', '2.4'), d('2400'));
  eq(conv('charge', 'mAh', 'C', '1000'), d('3600'));
  eq(conv('charge', 'C', 'e', '1.602176634'), N.frac(N.pow10(19)));
  eq(conv('density', 'gcm3', 'kgm3', '1'), d('1000'));
  eq(conv('dose', 'mSv', 'uSv', '1'), d('1000'));
  eq(conv('dose', 'rem', 'mSv', '1'), d('10'));
  eq(conv('activity', 'Ci', 'GBq', '1'), d('37'));
});

test('燃費（L/100km は割り算で変換）', () => {
  eq(conv('fuel', 'kmL', 'l100', '20'), d('5'));
  eq(conv('fuel', 'l100', 'kmL', '5'), d('20'));
  eq(conv('fuel', 'l100', 'l100', '7.3'), d('7.3'));
  assert.equal(valueText(conv('fuel', 'kmL', 'mpg', '10')).text, '23.5214583333…');
  assert.equal(valueText(conv('fuel', 'mpg', 'l100', '30')).text, '7.84048611111…');
  const fuel = catByKey('fuel');
  assert.ok(convertAll(fuel, 'kmL', N.ZERO).error);
  assert.ok(convertAll(fuel, 'l100', d('-1')).error);
  assert.ok(!convertAll(fuel, 'l100', d('5')).error);
});

test('長さ・重さ', () => {
  eq(conv('len', 'in', 'cm', '1'), d('2.54'));
  eq(conv('len', 'ft', 'cm', '1'), d('30.48'));
  eq(conv('len', 'mi', 'km', '1'), d('1.609344'));
  eq(conv('len', 'ken', 'shaku', '1'), d('6'));
  eq(conv('len', 'shaku', 'sun', '1'), d('10'));
  assert.equal(valueText(conv('len', 'cm', 'in', '1')).text, '0.393700787402…');
  eq(conv('mass', 'lb', 'kg', '1'), d('0.45359237'));
  eq(conv('mass', 'lb', 'oz', '1'), d('16'));
  eq(conv('mass', 'kan', 'monme', '1'), d('1000'));
  eq(conv('mass', 'kin', 'monme', '1'), d('160'));
  assert.equal(valueText(conv('mass', 'kg', 'lb', '1')).text, '2.20462262185…');
});

test('面積：坪・畳', () => {
  eq(conv('area', 'tsubo', 'm2', '1'), N.frac(400n, 121n));
  eq(conv('area', 'jo', 'tsubo', '6'), d('2.9403'));   // 6畳 ＝ 9.72m² ＝ 2.9403坪
  eq(conv('area', 'tan', 'tsubo', '1'), d('300'));
  eq(conv('area', 'ha', 'a', '1'), d('100'));
  eq(conv('area', 'ac', 'ft2', '1'), d('43560'));
  assert.equal(valueText(conv('area', 'tsubo', 'm2', '1')).text, '3.30578512397…');
});

test('体積：合・升・カップ', () => {
  eq(conv('vol', 'sho', 'go', '1'), d('10'));
  eq(conv('vol', 'sho', 'L', '1'), N.frac(2401n, 1331n));
  assert.equal(valueText(conv('vol', 'go', 'mL', '1')).text, '180.390683696…');
  eq(conv('vol', 'cup', 'tbsp', '1'), N.frac(40n, 3n));
  eq(conv('vol', 'gal', 'floz', '1'), d('128'));
  eq(conv('vol', 'gal', 'uscup', '1'), d('16'));
});

test('温度（足し引きもある変換）', () => {
  eq(conv('temp', 'c', 'f', '100'), d('212'));
  eq(conv('temp', 'c', 'f', N.neg(d('40'))), N.neg(d('40')));
  eq(conv('temp', 'f', 'c', '98.6'), d('37'));
  eq(conv('temp', 'k', 'c', '0'), N.neg(d('273.15')));
  eq(conv('temp', 'c', 'k', '25'), d('298.15'));
  const cat = catByKey('temp');
  assert.match(convertAll(cat, 'c', N.neg(d('300'))).error, /絶対零度/);
  assert.match(convertAll(cat, 'k', N.neg(d('0.01'))).error, /絶対零度/);
  assert.equal(convertAll(cat, 'k', d('0')).error, undefined);
});

test('速さ・データ・エネルギー・圧力', () => {
  eq(conv('speed', 'kmh', 'ms', '36'), d('10'));
  eq(conv('speed', 'kn', 'kmh', '1'), d('1.852'));
  eq(conv('speed', 'mph', 'kmh', '1'), d('1.609344'));
  eq(conv('data', 'B', 'bit', '1'), d('8'));
  eq(conv('data', 'GiB', 'MiB', '1'), d('1024'));
  assert.equal(valueText(conv('data', 'GB', 'GiB', '1')).text, '0.931322574615…');
  eq(conv('data', 'TB', 'bit', '1'), d('8000000000000'));
  eq(conv('energy', 'kcal', 'kJ', '1'), d('4.184'));
  eq(conv('energy', 'kWh', 'kJ', '1'), d('3600'));
  eq(conv('press', 'atm', 'hPa', '1'), d('1013.25'));
  eq(conv('press', 'mmHg', 'atm', '760'), N.ONE);
  assert.equal(valueText(conv('press', 'psi', 'kPa', '1')).text, '6.89475729317…');
});

test('どの単位からどの単位へも、もどすと元の数（ぴったり）', () => {
  const xs = [d('1'), d('0.001'), d('123456.789'), N.frac(1n, 3n)];
  for (const c of CATS) {
    for (const a of c.units) {
      for (const b of c.units) {
        for (const x of xs) {
          const y = convert(c, a.key, b.key, x);
          // 対数の単位（マグニチュード）は概数なので、上から50桁で
          if (a.log || b.log) assert.ok(sameValue(convert(c, b.key, a.key, y), x), `${c.name} ${a.sym}→${b.sym}`);
          else eq(convert(c, b.key, a.key, y), x, `${c.name} ${a.sym}→${b.sym}`);
        }
      }
    }
  }
  // 基準の単位を通しても同じ
  const area = catByKey('area');
  const jo = unitOf(area, 'jo');
  eq(fromBase(jo, toBase(jo, d('6'))), d('6'));
});

test('全部の単位にいっぺんに', () => {
  const r = convertAll(catByKey('len'), 'in', d('10'));
  eq(r.base, d('0.254'));
  eq(r.values.get('cm'), d('25.4'));
  eq(r.values.get('in'), d('10'));
  assert.equal(r.values.size, catByKey('len').units.length);
});

test('表示の形', () => {
  assert.deepEqual(plainDecimal(d('2.54')), { text: '2.54', neg: false });
  assert.deepEqual(plainDecimal(N.frac(1n, 20n)), { text: '0.05', neg: false });
  assert.deepEqual(plainDecimal(N.neg(d('0.5'))), { text: '0.5', neg: true });
  assert.deepEqual(plainDecimal(d('123')), { text: '123', neg: false });
  assert.equal(plainDecimal(N.frac(1n, 3n)), null);
  assert.equal(plainDecimal(d('0.000000001')), null);                 // 小数が 8 桁より長い
  assert.equal(plainDecimal(d('1234567890123')), null);               // 整数が 12 桁より長い
  assert.equal(factorText(d('0.0254')), '0.0254');
  assert.equal(factorText(d('3600000')), '3,600,000');
  assert.equal(factorText(N.frac(400n, 121n)), '400/121');
  assert.equal(valueText(d('2.9403')).text, '2.9403');
  assert.equal(valueText(N.frac(1n, 3n)).text, '0.333333333333…');
});

test('角度：度・ラジアン・π rad・回転・分・秒・度分秒', () => {
  eq(conv('angle', 'pirad', 'deg', '0.5'), d('90'));        // π/2 rad ＝ 90度（ぴったり）
  eq(conv('angle', 'deg', 'pirad', '45'), d('0.25'));
  eq(conv('angle', 'deg', 'pirad', '60'), N.frac(1n, 3n));  // 60度 ＝ π/3 rad
  eq(conv('angle', 'turn', 'amin', '1'), d('21600'));
  eq(conv('angle', 'grad', 'deg', '100'), d('90'));
  eq(conv('angle', 'asec', 'amin', '90'), d('1.5'));
  // rad は π を使うので概数（50桁）
  const deg = conv('angle', 'rad', 'deg', '1');
  assert.equal(deg.q, false);
  assert.equal(valueText(deg, 50).text, '57.295779513082320876798154814105170332405472466564…');
  assert.equal(valueText(conv('angle', 'deg', 'rad', '180'), 50).text, '3.1415926535897932384626433832795028841971693993751…');
  assert.ok(sameValue(conv('angle', 'deg', 'rad', conv('angle', 'rad', 'deg', '2')), d('2')));
  assert.ok(!sameValue(d('1'), d('1.0000001')));
  assert.equal(factorLabel(catByKey('angle').units.find((u) => u.key === 'rad')), '180/π');
  // 度分秒
  assert.equal(dmsText(d('12.5')), '12°30′00″');
  assert.equal(dmsText(d('0.0125')), '0°00′45″');
  assert.equal(dmsText(N.neg(d('0.5'))), '−0°30′00″');
  assert.equal(dmsText(d('359.99999')), '約 359°59′59.96″');
  assert.equal(dmsText(d('359.999999999')), '約 360°00′00″');   // 四捨五入で繰り上がる
  assert.equal(dmsText(deg), '約 57°17′44.81″');
  assert.equal(dmsText(d('1000000000')), null);
});

test('2026-12-14 に足した単位（長さ・重さ・面積・体積・速さ・エネルギー・圧力・データ）', () => {
  eq(conv('len', 'nm', 'A', '1'), d('10'));
  eq(conv('len', 'in', 'pt', '1'), d('72'));
  eq(conv('len', 'fath', 'ft', '1'), d('6'));
  eq(conv('len', 'jo', 'shaku', '1'), d('10'));
  eq(conv('len', 'cho', 'ken', '1'), d('60'));
  eq(conv('len', 'ri', 'cho', '1'), d('36'));
  eq(conv('len', 'lsec', 'km', '1'), d('299792.458'));
  eq(conv('mass', 'ct', 'g', '5'), d('1'));
  eq(conv('mass', 'ozt', 'gr', '1'), d('480'));
  eq(conv('mass', 'lb', 'gr', '1'), d('7000'));
  eq(conv('mass', 'st', 'lb', '1'), d('14'));
  eq(conv('mass', 'mg', 'ug', '1'), d('1000'));
  eq(conv('area', 'se', 'tsubo', '1'), d('30'));
  eq(conv('area', 'cho', 'tan', '1'), d('10'));
  eq(conv('area', 'dome', 'm2', '2'), d('93510'));
  eq(conv('vol', 'L', 'dL', '1'), d('10'));
  eq(conv('vol', 'cm3', 'mL', '7'), d('7'));
  eq(conv('vol', 'go', 'shakuv', '1'), d('10'));
  eq(conv('vol', 'to', 'sho', '1'), d('10'));
  eq(conv('vol', 'koku', 'to', '1'), d('10'));
  eq(conv('vol', 'bbl', 'gal', '1'), d('42'));
  eq(conv('vol', 'ukgal', 'L', '1'), d('4.54609'));
  eq(conv('vol', 'dome', 'm3', '1'), d('1240000'));
  eq(conv('speed', 'kms', 'kmh', '1'), d('3600'));
  eq(conv('speed', 'mach', 'kmh', '1'), d('1225.044'));
  eq(conv('speed', 'c', 'kms', '1'), d('299792.458'));
  eq(conv('energy', 'eV', 'J', '1'), d('0.0000000000000000001602176634'));
  eq(conv('energy', 'MJ', 'kWh', '3.6'), d('1'));
  eq(conv('press', 'mbar', 'hPa', '1013'), d('1013'));
  eq(conv('press', 'Torr', 'mmHg', '1'), d('1'));
  eq(conv('data', 'PB', 'TB', '1'), d('1000'));
  eq(conv('data', 'PiB', 'TiB', '1'), d('1024'));
});

test('通信速度・加速度・割合', () => {
  eq(conv('net', 'Mbps', 'MBs', '100'), d('12.5'));        // 100Mbps ＝ 12.5MB/s
  eq(conv('net', 'Gbps', 'Mbps', '1'), d('1000'));
  eq(conv('net', 'MBs', 'Mbps', '1'), d('8'));
  eq(conv('accel', 'G', 'ms2', '1'), d('9.80665'));
  eq(conv('accel', 'ms2', 'gal', '1'), d('100'));
  eq(conv('accel', 'kmhs', 'ms2', '18'), d('5'));
  eq(conv('ratio', 'wari', 'pct', '3.5'), d('35'));         // 3割5分 ＝ 35%
  eq(conv('ratio', 'rin', 'bu', '1'), d('0.1'));
  eq(conv('ratio', 'pct', 'ppm', '1'), d('10000'));
  eq(conv('ratio', 'x', 'permil', '0.025'), d('25'));
});

test('物質量（mol）：個・気体・重さ（物質をえらぶ）', () => {
  eq(conv('amount', 'mol', 'n', '1'), d('602214076000000000000000'));
  eq(conv('amount', 'mmol', 'umol', '1'), d('1000'));
  // 0℃・1気圧の気体 1 mol ＝ 22.41396954… L
  assert.equal(valueText(conv('amount', 'mol', 'gasL', '1')).text, '22.413969545…');
  // 標準の物質は水（18.015 g/mol）
  eq(conv('amount', 'mol', 'g', '2'), d('36.03'));
  eq(conv('amount', 'g', 'mol', '18.015'), N.ONE);
  eq(conv('amount', 'kg', 'mol', '18.015'), d('1000'));
  // 物質をかえる
  const amount = catByKey('amount');
  const co2 = withMolar(amount, { key: 'co2' });
  eq(convert(co2, 'mol', 'g', d('1')), d('44.009'));
  eq(convert(co2, 'mg', 'mmol', d('44.009')), N.ONE);
  assert.equal(unitOf(co2, 'g').read, '二酸化炭素 CO₂');
  assert.equal(unitOf(co2, 'g').def, '1 ÷ 44.009 mol（二酸化炭素 CO₂ は 1 mol ＝ 44.009 g）');
  assert.equal(unitOf(co2, 'mg').def, '1 ÷ 44,009 mol（二酸化炭素 CO₂ は 1 mol ＝ 44,009 mg）');
  // 自分で打った 1 mol の重さ
  const own = withMolar(amount, { key: 'custom', m: '40' });
  eq(convert(own, 'g', 'mol', d('10')), d('0.25'));
  assert.equal(unitOf(own, 'g').read, '1 mol ＝ 40 g の物質');
  assert.equal(own.substance.custom, true);
  // 打った数がおかしければ水に
  assert.equal(substanceOf({ key: 'custom', m: '0' }).key, 'water');
  assert.equal(substanceOf({ key: 'nothing' }).key, 'water');
  assert.ok(validMolarText('58.44'));
  assert.ok(!validMolarText('0'));
  assert.ok(!validMolarText('1.1234567'));
  assert.ok(!validMolarText('-3'));
  // 一覧の物質は、どれも 0 より大きい数で key が重ならない
  assert.equal(new Set(SUBSTANCES.map((s) => s.key)).size, SUBSTANCES.length);
  for (const s of SUBSTANCES) assert.ok(validMolarText(s.m), s.name);
  // 物質量でない種類はそのまま
  assert.equal(withMolar(catByKey('len'), { key: 'co2' }), catByKey('len'));
});

test('地震：マグニチュードとエネルギー（10 の累乗）', () => {
  // M 6.8 → 10^(1.5 × 6.8 ＋ 4.8) ＝ 10^15 J（ちょうど）
  eq(conv('quake', 'M', 'J', '6.8'), N.frac(N.pow10(15)));
  eq(conv('quake', 'PJ', 'M', '1'), d('6.8'));
  eq(conv('quake', 'J', 'M', '1000000000000000000'), d('8.8'));
  // M 7 は概数
  const j7 = conv('quake', 'M', 'J', '7');
  assert.equal(j7.q, false);
  assert.equal(valueText(j7, 30).text.startsWith('1,995,262,314,968,879.6'), true);
  assert.ok(sameValue(conv('quake', 'J', 'M', j7), d('7')));
  // M が 1 大きいと 約31.6倍、2 大きいと 1000倍
  assert.equal(valueText(N.div(conv('quake', 'M', 'J', '8'), conv('quake', 'M', 'J', '7'))).text.startsWith('31.6227766'), true);
  eq(N.div(conv('quake', 'M', 'J', '8.8'), conv('quake', 'M', 'J', '6.8')), d('1000'));
  // エネルギーは 0 より大きい数、M は −100〜100
  const quake = catByKey('quake');
  assert.ok(convertAll(quake, 'J', N.ZERO).error.startsWith('エネルギーは'));
  assert.ok(convertAll(quake, 'TJ', d('-1')).error);
  assert.ok(!convertAll(quake, 'M', d('-2')).error);         // 小さい地震はマイナスもある
  assert.ok(convertAll(quake, 'M', d('101')).error);
  assert.equal(log10(d('0.001')).n, -3n);
});

test('割合：毛・糸・忽と、歩合の言い方（3割2分5厘）', () => {
  eq(conv('ratio', 'rin', 'mo', '1'), d('10'));
  eq(conv('ratio', 'mo', 'shi', '1'), d('10'));
  eq(conv('ratio', 'shi', 'kotsu', '1'), d('10'));
  eq(conv('ratio', 'kotsu', 'ppm', '1'), d('1'));            // 1忽 ＝ 100万分の1 ＝ 1ppm
  assert.equal(buaiText(d('3.25')), '3割2分5厘');
  assert.equal(buaiText(d('3.05')), '3割5厘');                 // 0 の位は言わない
  assert.equal(buaiText(d('1.23456')), '1割2分3厘4毛5糸6忽');
  assert.equal(buaiText(d('0.001')), '1毛');                    // 0.001割 ＝ 0.0001 ＝ 1毛
  assert.equal(buaiText(d('12')), '12割');
  assert.equal(buaiText(N.ZERO), '0割');
  assert.equal(buaiText(N.frac(10n, 3n)), '約 3割3分3厘3毛3糸3忽');
  assert.equal(buaiText(d('0.0000001')), '約 0割');
  assert.equal(buaiText(N.neg(d('0.5'))), '−5分');
  assert.equal(buaiText(d('2000000000000')), null);
  // 割の行は、打った数をいろいろな単位で（35% → 3割5分）
  const r = convertAll(catByKey('ratio'), 'pct', d('35'));
  assert.equal(buaiText(r.values.get('wari')), '3割5分');
});
