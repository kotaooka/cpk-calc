const S = require('../js/stats.js');
const R = require('./reference.json');

let n = 0; const fails = [];
function same(name, got, exp) { n++; if (got !== exp) fails.push(`${name}: 計算 ${got} / 期待 ${exp}`); }
function check(name, got, exp, tol = 1e-10) {
  n++;
  const ok = got === exp || (got == null && exp == null) ||
    (typeof got === 'number' && typeof exp === 'number' && Math.abs(got - exp) <= tol * Math.max(1, Math.abs(exp)));
  if (!ok) fails.push(`${name}: 計算 ${got} / 参照 ${exp}`);
}

for (const r of R.norm) { check(`norm.cdf(${r.x})`, S.normCdf(r.x), r.cdf, 1e-13); check(`norm.sf(${r.x})`, S.normSf(r.x), r.sf, 1e-13); check(`norm.pdf(${r.x})`, S.normPdf(r.x), r.pdf, 1e-13); }
for (const r of R.norm) if (r.cdf > 0) { n++; const rel = Math.abs(S.normCdf(r.x) / r.cdf - 1); if (rel > 1e-12) fails.push(`norm.cdf 相対誤差 x=${r.x}: ${rel}`); }
for (const r of R.normppf) check(`norm.ppf(${r.p})`, S.normPpf(r.p), r.v, 1e-12);
for (const r of R.chi2) check(`chi2.cdf(${r.x},${r.k})`, S.chi2Cdf(r.x, r.k), r.cdf, 1e-12);
for (const r of R.chi2ppf) check(`chi2.ppf(${r.p},${r.k})`, S.chi2Ppf(r.p, r.k), r.v, 1e-10);
for (const r of R.t) { check(`t.cdf(${r.t},${r.df})`, S.tCdf(r.t, r.df), r.cdf, 1e-12); check(`t.pdf(${r.t},${r.df})`, S.tPdf(r.t, r.df), r.pdf, 1e-12); }
for (const r of R.tppf) check(`t.ppf(${r.p},${r.df})`, S.tPpf(r.p, r.df), r.v, 1e-10);
for (const r of R.f) { check(`f.sf(${r.f},${r.d1},${r.d2})`, S.fSf(r.f, r.d1, r.d2), r.sf, 1e-12); check(`f.pdf(${r.f},${r.d1},${r.d2})`, S.fPdf(r.f, r.d1, r.d2), r.pdf, 1e-12); }
for (const r of R.fppf) check(`f.ppf(${r.p},${r.d1},${r.d2})`, S.fPpf(r.p, r.d1, r.d2), r.v, 1e-10);

for (const d of R.desc) {
  check(`${d.name} 平均`, S.mean(d.x), d.mean, 1e-12);
  check(`${d.name} 標準偏差`, S.sd(d.x), d.sd, 1e-12);
  check(`${d.name} 歪度`, S.skewness(d.x), d.skew, 1e-10);
  if (d.kurt != null) check(`${d.name} 尖度`, S.kurtosis(d.x), d.kurt, 1e-10);
  const sw = S.shapiro(d.x);
  check(`${d.name} Shapiro-Wilk W`, sw.W, d.W, 1e-6);
  check(`${d.name} Shapiro-Wilk p`, sw.p, d.p, 1e-5);
}

const T = R.tests;
const f = S.fTest(T.a, T.b);
check('F値', f.F, T.F, 1e-12); check('F 自由度(分子)', f.dfn, T.dfn); check('F 自由度(分母)', f.dfd, T.dfd); check('F 検定 p', f.p, T.pF, 1e-11);
const tp = S.tTest(T.a, T.b, 'pooled'), tw = S.tTest(T.a, T.b, 'welch'), tr = S.tTest(T.a, T.c, 'paired');
check('t 等分散 t', tp.t, T.pooled[0], 1e-12); check('t 等分散 p', tp.p, T.pooled[1], 1e-11);
check('t Welch t', tw.t, T.welch[0], 1e-12); check('t Welch p', tw.p, T.welch[1], 1e-11);
check('t 対応あり t', tr.t, T.paired[0], 1e-12); check('t 対応あり p', tr.p, T.paired[1], 1e-11);
const co = S.correlation(T.a, T.c);
check('相関係数', co.r, T.r, 1e-12); check('回帰 傾き', co.slope, T.fit[0], 1e-10); check('回帰 切片', co.intercept, T.fit[1], 1e-10);

for (const c of R.cap) {
  const r = S.capability(R.capx, c.usl, c.lsl, c.m, c.ddof);
  const tag = `工程能力 n=${c.m} USL=${c.usl} LSL=${c.lsl} ddof=${c.ddof}`;
  check(`${tag} σ群内`, r.sigmaWithin, c.sw, 1e-12); check(`${tag} s`, r.sigmaOverall, c.s, 1e-12);
  check(`${tag} Cp`, r.Cp, c.Cp, 1e-12); check(`${tag} Cpk`, r.Cpk, c.Cpk, 1e-12);
  check(`${tag} Pp`, r.Pp, c.Pp, 1e-12); check(`${tag} Ppk`, r.Ppk, c.Ppk, 1e-12);
  check(`${tag} Ppk下限`, r.PpkCI[0], c.PpkCI[0], 1e-10); check(`${tag} Ppk上限`, r.PpkCI[1], c.PpkCI[1], 1e-10);
  check(`${tag} Pp下限`, r.PpCI[0], c.PpCI[0], 1e-10); check(`${tag} Pp上限`, r.PpCI[1], c.PpCI[1], 1e-10);
}

for (const r of R.ppm) {
  const e = S.expectedPpm(r.mu, r.sig, r.usl, r.lsl);
  check(`ppm 上側 μ=${r.mu}`, e.upper, r.upper, 1e-9); check(`ppm 下側 μ=${r.mu}`, e.lower, r.lower, 1e-9);
  check(`ppm 合計 μ=${r.mu}`, e.total, (r.upper || 0) + (r.lower || 0), 1e-9);
}
const ob = S.observedOut([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 8.5, 1.5);
check('規格外れの個数 上側', ob.upper, 2); check('規格外れの個数 下側', ob.lower, 1); check('規格外れ ppm', ob.ppm, 300000);
{
  const G = R.groups, w = S.sigmaFromGroups(G.groups);
  check('可変サブグループ σ(群内)', w.sigma, G.sigma, 1e-12); check('可変サブグループ 除外数', w.excluded, 2);
  const cc = S.controlCharts(null, 0, G.groups);
  check('可変サブグループ 中心線', cc.main.cl[0], G.xbb, 1e-12);
  G.ucl.forEach((v, i) => check(`可変 X̄ UCL ${i}`, cc.main.ucl[i], v, 1e-12));
  G.rucl.forEach((v, i) => check(`可変 R UCL ${i}`, cc.range.ucl[i], v, 1e-12));
  G.scl.forEach((v, i) => check(`可変 s CL ${i}`, cc.s.cl[i], v, 1e-12));
  G.sucl.forEach((v, i) => check(`可変 s UCL ${i}`, cc.s.ucl[i], v, 1e-12));
  const capG = S.capability(G.groups.flat(), 22, 18, 5, 1, 0.05, G.groups);
  check('可変サブグループ Cpk の σ', capG.sigmaWithin, G.sigma, 1e-12);
}
{
  const E = R.equal, cc = S.controlCharts(E.x, 5);
  check('X̄ UCL = X̄̄ + A2·R̄', cc.main.ucl[0], E.ucl, 1e-12); check('X̄ LCL', cc.main.lcl[3], E.lcl, 1e-12);
  check('R CL = R̄', cc.range.cl[0], E.rcl, 1e-12); check('R UCL = D4·R̄', cc.range.ucl[5], E.rucl, 1e-12);
  check('s CL = s̄', cc.s.cl[0], E.scl, 1e-12); check('s UCL = B4·s̄', cc.s.ucl[2], E.sucl, 1e-12);
}
{
  const chart = pts => ({ points: pts, cl: pts.map(() => 0), sigma: pts.map(() => 1), ucl: pts.map(() => 3), lcl: pts.map(() => -3) });
  const rules = pts => S.runRules(chart(pts)).map(h => `${h.rule}:${h.from}-${h.to}`).join(' ');
  same('ルール1', rules([0.2, -0.3, 3.4, 0.1, -3.2]), '1:2-2 1:4-4');
  same('ルール2', rules([-0.2, 0.3, 0.5, 0.2, 0.4, 0.6, 0.1, 0.3, 0.2, 0.5, -0.1]), '2:1-9');
  same('ルール3', rules([0.1, -0.5, -0.2, 0.0, 0.3, 0.5, 0.8, -0.4]), '3:1-6');
  same('ルール4', rules(Array.from({ length: 14 }, (_, i) => (i % 2 ? 0.4 : -0.4) * (1 + i * 0.01))), '4:0-13');
  same('ルール5', rules([0.1, 2.3, -0.4, 2.5, 0.2]), '5:1-3');
  same('ルール6', rules([1.2, 1.5, -0.3, 1.1, 1.8, -0.2]), '6:0-4');
  same('ルール7', rules(Array.from({ length: 15 }, (_, i) => [0.3, 0.5, -0.2, 0.4, -0.6, 0.1, -0.3, 0.2, 0.7, -0.1, 0.6, -0.4, 0.2, -0.5, 0.35][i])), '7:0-14');
  same('ルール8', rules([1.5, -1.6, 1.4, 1.7, -1.3, 1.2, -1.8, 1.5]), '8:0-7');
  same('当たらない並び', rules([0.5, -0.4, 0.3, 1.2, -0.8, 0.1, -1.1, 0.6]), '');
}

for (const r of R.reqn) check(`必要データ数 Ppk=${r.c} 目標=${r.t} α=${r.a}`, S.requiredN(r.c, r.t, r.a), r.n);
{
  const P = require('../js/spec.js').parseTolerance;
  const t = (txt, exp) => { const r = P(txt); same(`図面表記「${txt}」`, JSON.stringify(r.error ? 'エラー' : [r.usl, r.lsl, r.nominal]), JSON.stringify(exp)); };
  t('10±0.1', [10.1, 9.9, 10]); t('１０．０５±０．０２', [10.07, 10.03, 10.05]); t('φ10 0/-0.05', [10, 9.95, 10]);
  t('10 +0.1 -0.05', [10.1, 9.95, 10]); t('10+0.1/-0.05', [10.1, 9.95, 10]); t('10 (+0.1, -0.05)', [10.1, 9.95, 10]);
  t('10 -0.05 +0.1', [10.1, 9.95, 10]); t('25.4 +0.2 +0.1', [25.6, 25.5, 25.4]); t('R5 0 -0.3', [5, 4.7, 5]);
  t('9.9～10.1', [10.1, 9.9, null]); t('10.1 〜 9.9', [10.1, 9.9, null]); t('0.5~1.5mm', [1.5, 0.5, null]);
  t('≦0.05', [0.05, null, null]); t('<=0.05', [0.05, null, null]); t('0.05以下', [0.05, null, null]); t('MAX 0.05', [0.05, null, null]); t('0.05 max', [0.05, null, null]);
  t('≧5', [null, 5, null]); t('5以上', [null, 5, null]); t('MIN 5', [null, 5, null]);
  t('0.3±0.03', [0.33, 0.27, 0.3]); t('100.00 +0.015 -0.010', [100.015, 99.99, 100]);
  t('10 5 3', 'エラー'); t('10±0', 'エラー'); t('abc', 'エラー'); t('', 'エラー'); t('10 +0.1 +0.1', 'エラー');
}

for (const m of Object.keys(S.FACTORS).map(Number)) {
  let s = 0; const h = 0.001;
  for (let x = -12; x < 12; x += h) { const P = S.normCdf(x + h / 2); s += (1 - (1 - P) ** m - P ** m) * h; }
  n++; if (Math.abs(Math.round(s * 1000) / 1000 - S.factor(m, 'd2')) > 1e-9) fails.push(`d2 n=${m}: 表 ${S.factor(m, 'd2')} / 積分 ${s}`);
}

for (const r of R.attr) {
  const c = S.attrChart(r.kind, r.d, r.n), tag = `${r.kind} 管理図 k=${r.d.length}`;
  check(`${tag} 中心線`, c.cl[0], r.cl, 1e-12);
  r.points.forEach((v, i) => check(`${tag} 点 ${i}`, c.points[i], v, 1e-12));
  r.ucl.forEach((v, i) => check(`${tag} UCL ${i}`, c.ucl[i], v, 1e-12));
  r.lcl.forEach((v, i) => check(`${tag} LCL ${i}`, c.lcl[i], v, 1e-12));
  r.sigma.forEach((v, i) => check(`${tag} σ ${i}`, c.sigma[i], v, 1e-12));
}
same('p 管理図 不良 0 件は null', S.attrChart('p', [0, 0, 0], [10, 10, 10]), null);
same('c 管理図 欠点 0 件は null', S.attrChart('c', [0, 0], null), null);
for (const r of R.propci) {
  const cp = S.propCI(r.x, r.n), cp90 = S.propCI(r.x, r.n, 0.10), w = S.wilsonCI(r.x, r.n);
  check(`Clopper-Pearson 下限 ${r.x}/${r.n}`, cp[0], r.cp[0], 1e-9); check(`Clopper-Pearson 上限 ${r.x}/${r.n}`, cp[1], r.cp[1], 1e-9);
  check(`Clopper-Pearson 90% 下限 ${r.x}/${r.n}`, cp90[0], r.cp90[0], 1e-9); check(`Clopper-Pearson 90% 上限 ${r.x}/${r.n}`, cp90[1], r.cp90[1], 1e-9);
  check(`Wilson 下限 ${r.x}/${r.n}`, w[0], r.wilson[0], 1e-12); check(`Wilson 上限 ${r.x}/${r.n}`, w[1], r.wilson[1], 1e-12);
}
for (const r of R.twoprop) {
  const t = S.twoProp(r.x1, r.n1, r.x2, r.n2), tag = `2群 ${r.x1}/${r.n1} vs ${r.x2}/${r.n2}`;
  check(`${tag} z`, t.z, r.z, 1e-12); check(`${tag} z の p`, t.pZ, r.pz, 1e-11);
  check(`${tag} Fisher p`, t.pFisher, r.fisher, 1e-10);
  check(`${tag} 差の下限`, t.diffCI[0], r.ci[0], 1e-12); check(`${tag} 差の上限`, t.diffCI[1], r.ci[1], 1e-12);
}
for (const r of R.propchi2) {
  const t = S.propChi2(r.x, r.n), tag = `χ² ${r.x.length} 群`;
  check(`${tag} χ²`, t.chi2, r.chi2, 1e-12); check(`${tag} 自由度`, t.df, r.df); check(`${tag} p`, t.p, r.p, 1e-11);
}

// 英語版（tools/make-en.js・i18n/en.json・js/i18n.js）
{
  const fs = require('fs'), path = require('path'), assert = require('assert');
  const en = (name, fn) => { n++; try { fn(); } catch (e) { fails.push(`英語版：${name}: ${e.message.slice(0, 600)}`); } };
  const EN = require('../tools/make-en.js');
  const { scan } = require('../tools/i18n-scan.js');
  const DICT = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'i18n', 'en.json'), 'utf8'));
  const onDisk = f => { try { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return null; } };
  // data-v は画面の状態と設定ファイルの値（日英で共通）で、表示しない
  const visible = html => html.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<script(?! type="application\/ld\+json")[\s\S]*?<\/script>| data-v="[^"]*"/g, '');
  let built = null;
  en('make-en.js で作れる', () => { built = EN.build(); });
  if (built) {
    en('index.html の文に全部訳がある', () => assert.deepStrictEqual(built.missing, []));
    en('en/index.html が作り直されている', () => assert.ok(onDisk('en/index.html') === built.html, 'node tools/make-en.js を実行してください'));
    en('js/i18n-en.js が作り直されている', () => assert.ok(onDisk('js/i18n-en.js') === built.js, 'node tools/make-en.js を実行してください'));
    en('en/manifest.webmanifest が作り直されていて、英語で英語版を開く', () => {
      assert.ok(onDisk('en/manifest.webmanifest') === built.manifest, 'node tools/make-en.js を実行してください');
      const m = JSON.parse(built.manifest);
      assert.strictEqual(m.lang, 'en');
      assert.ok(!EN.JA.test(m.name + m.short_name + m.description));
      assert.ok(built.html.includes('<link rel="manifest" href="manifest.webmanifest">'));
    });
    en('en/index.html に日本語が残っていない（言語のリンクを除く）', () => {
      const left = visible(built.html).replace('>日本語</a>', '></a>').split('\n').filter(l => EN.JA.test(l));
      assert.deepStrictEqual(left, []);
    });
    en('英語版の解説は日本語版と見出し・表・コードの数が同じ', () => {
      const part = h => (h.match(/<!--EXPLAIN-START-->([\s\S]*?)<!--EXPLAIN-END-->/) || [, ''])[1];
      const count = h => ['<h2', '<h3', '<h4', '<table', '<tr', '<pre', '<li'].map(t => `${t} ${part(h).split(t).length - 1}`).join(', ');
      assert.strictEqual(count(built.html), count(onDisk('index.html')));
    });
    en('head：hreflang・og:locale・JSON-LD', () => {
      const ja = onDisk('index.html'), e = built.html;
      for (const s of ['hreflang="ja" href="https://kotaooka.github.io/cpk-calc/"', 'hreflang="en" href="https://kotaooka.github.io/cpk-calc/en/"', 'hreflang="x-default" href="https://kotaooka.github.io/cpk-calc/"', '"@type": "WebApplication"'])
        assert.ok(ja.includes(s) && (e.includes(s) || e.includes(s.replace(/": "/g, '":"'))), s);
      assert.ok(e.includes('<link rel="canonical" href="https://kotaooka.github.io/cpk-calc/en/">'));
      assert.ok(e.includes('<meta property="og:locale" content="en_US">') && e.includes('<meta property="og:locale:alternate" content="ja_JP">'));
      assert.ok(e.includes('content="https://kotaooka.github.io/cpk-calc/og-en.png"'));
      const t = e.match(/<title>(.*?)<\/title>/)[1], og = e.match(/<meta property="og:title" content="(.*?)">/)[1];
      assert.strictEqual(t, og);
      const ld = JSON.parse(e.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      assert.deepStrictEqual([ld.url, ld.inLanguage, ld.name], ['https://kotaooka.github.io/cpk-calc/en/', 'en', 'Process Capability Analysis']);
    });
  }
  const lits = scan();
  en('JS のテンプレート文字列に日本語を直接書かない', () => assert.deepStrictEqual(lits.templates.map(t => `${t.file}: ${t.text.slice(0, 80)}`), []));
  en('JS の日本語の文に全部訳がある', () => {
    const miss = [...new Set(lits.strings.filter(s => EN.JA.test(s.text) && !(s.text in DICT)).map(s => s.text))];
    assert.deepStrictEqual(miss, []);
  });
  en('使っていない訳が無い', () => {
    const used = new Set([...(built ? built.used : []), ...lits.strings.map(s => s.text)]);
    assert.deepStrictEqual(Object.keys(DICT).filter(k => !used.has(k)), []);
  });
  en('訳に日本語が混ざらず、{0} などの差し込みが原文と同じ', () => {
    for (const [k, v] of Object.entries(DICT)) {
      assert.ok(!EN.JA.test(v), `日本語が残る：${v}`);
      const ph = s => [...new Set(s.match(/\{\d+\}/g) || [])].sort().join();
      assert.strictEqual(ph(v), ph(k), `差し込みが違う：${k}`);
    }
  });
  en('読み込むファイルの見出し（USL・LSL など）は訳さない', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
    for (const w of ["'上限'", "'規格上限'", "'LSL'", "'下限規格値'"]) assert.ok(src.includes(w), w);
    for (const w of ['上限', '規格上限', '下限', '規格下限', 'USL', 'LSL']) assert.ok(!(w in DICT), w);
  });
  en('t() が訳と差し込みを返す', () => {
    global.I18N_EN = DICT;
    global.document = { documentElement: { lang: 'en' } };
    const load = () => { delete require.cache[require.resolve('../js/i18n.js')]; require('../js/i18n.js'); };
    load();
    assert.strictEqual(global.I18N.t('規格外れが{0}個あります（{1}）', 3, '1.2 ppm'), '3 values are out of specification (1.2 ppm)');
    assert.strictEqual(global.I18N.t('Cpk'), 'Cpk');
    global.document.documentElement.lang = 'ja';
    load();
    assert.strictEqual(global.I18N.t('規格外れが{0}個あります（{1}）', 3, '1.2 ppm'), '規格外れが3個あります（1.2 ppm）');
    delete global.document; delete global.I18N; delete global.I18N_EN;
  });
  en('Node で読むと stats.js の注意は日本語のまま', () => {
    const c = S.capability(Array.from({ length: 20 }, (_, i) => (i * 7) % 5), 10, -1, 5);
    assert.ok(c.notes.some(s => s.startsWith('サブグループ数が')), c.notes.join(' / '));
  });
}

(async () => {
  try { await require('./test-xlsx.js')(check, fails, () => n++); }
  catch (e) { fails.push('Excel 入出力のテストで例外: ' + (e.stack || e)); }
  for (const f of fails) console.log('NG ' + f);
  console.log(fails.length ? `${fails.length} 件不一致 / ${n} 件` : `全 ${n} 件一致`);
  process.exitCode = fails.length ? 1 : 0;
})();
