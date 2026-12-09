// 日本語版と英語版に同じ入力を入れて、数値が一致すること・英語版に日本語が残らないことをブラウザで確かめる
// 使い方：node tools/check-en.js（Playwright が要る。NODE_PATH で playwright のある node_modules を指してもよい）
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { JA } = require('./make-en');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.xlsx': 'application/octet-stream' };
const GRID_KEY = 'cpk-calc-grid-v1', SRC_KEY = 'cpk-calc-src';

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// 測定値（列の名前は英数字だけ。利用者のデータは訳さないので、日本語が残る確認から外すため）
const lots = Array.from({ length: 30 }, (_, i) => `L${String(1 + Math.floor(i / 5)).padStart(2, '0')}`);
const xs = Array.from({ length: 30 }, (_, i) => (10 + ((i * 7) % 9 - 4) * 0.006 + (i > 20 ? 0.01 : 0)).toFixed(3));
const spike = Array.from({ length: 30 }, (_, i) => (i === 15 ? 13 : 10 + ((i * 3) % 5 - 2) * 0.1).toFixed(1));
const ys = Array.from({ length: 30 }, (_, i) => (50 + ((i * 5) % 7 - 3) * 0.02).toFixed(2));
const ns = [200, 150, 250, 200, 180, 220, 200, 160, 240, 200, 190, 210, 200, 170, 230, 200, 150, 200, 250, 210];
const ds = [5, 4, 9, 6, 4, 7, 5, 3, 8, 6, 5, 6, 7, 4, 7, 5, 13, 6, 8, 5];
const MODEL = {
  cols: [{ name: 'Lot', type: 'text' }, { name: 'OD', type: 'num' }, { name: 'LEN', type: 'num' }, { name: 'N', type: 'num' }, { name: 'NG', type: 'num' }, { name: 'SHORT', type: 'num' }, { name: 'SPIKE', type: 'num' }],
  rows: xs.map((x, i) => [lots[i], x, ys[i], i < 20 ? String(ns[i]) : '', i < 20 ? String(ds[i]) : '', i < 3 ? String(i + 1) : '', spike[i]]),
};

// 工程能力解析の条件。sub はサブグループサイズ、gb はサブグループの分け方、std・basis は解析オプション
const CAP = [
  { sub: '5', gb: '', std: 'サンプル標準偏差', basis: 'Cpk', specs: { OD: { draw: '10 +0.05/-0.03' }, LEN: { usl: '50.15', lsl: '49.85' } } },
  { sub: '5', gb: 'Lot', std: '母集団標準偏差', basis: 'PpkLow', specs: { OD: { draw: '9.9~10.1' }, LEN: { draw: 'MAX 50.1' } } },
  { sub: '1', gb: '', std: 'サンプル標準偏差', basis: 'Ppk', specs: { OD: { draw: '≧9.99' }, LEN: { usl: '50.03', lsl: '49.97' } } },
  { sub: '3', gb: '', std: 'サンプル標準偏差', basis: 'Cpk', specs: { OD: { draw: 'abc' }, LEN: { usl: '49', lsl: '51' }, SHORT: { usl: '5', lsl: '0' } } },
  { sub: '1', gb: '', std: 'サンプル標準偏差', basis: 'Cpk', specs: { SPIKE: { usl: '15', lsl: '5' }, OD: { draw: '10 +0.05/-0.03' } } },
];
const TESTS = [
  { a: 'OD', b: 'LEN', kind: 'welch', overlay: true, corr: true },
  { a: 'OD', b: 'LEN', kind: 'paired', overlay: false, corr: false },
  { a: 'N', b: 'NG', kind: 'pooled', overlay: true, corr: true },
];
const ATTR = [
  { kind: 'p', d: 'NG', n: 'N' }, { kind: 'np', d: 'NG', n: '', nConst: '200' }, { kind: 'np', d: 'NG', n: 'N' },
  { kind: 'u', d: 'NG', n: 'N' }, { kind: 'c', d: 'NG' }, { kind: 'p', d: 'NG', n: '', nConst: '' },
];
const PROP = [
  [['A', '300', '12'], ['B', '310', '4']],
  [['', '50', '0'], ['', '40', '1']],
  [['A', '200', '5'], ['B', '210', '9'], ['C', '190', '2']],
  [['A', '10', '12'], ['B', '20', '1']],
];

const nums = s => (String(s).match(/-?\d[\d,]*(\.\d+)?(e[+-]?\d+)?/gi) || []);

async function capState(page) {
  return page.evaluate(() => ({
    summary: [...document.querySelectorAll('#summary td')].map(td => td.innerText),
    kv: [...document.querySelectorAll('#capDetail dd')].map(d => d.innerText),
    log: document.querySelectorAll('#capLog li').length,
    charts: document.querySelectorAll('#capDetail svg').length,
    ruleLog: [...document.querySelectorAll('#capLog li.warn')].filter(li => /(管理図ルール|chart test )\d/.test(li.textContent)).length,
    ruleHits: document.querySelectorAll('#capDetail .rulehits li').length,
  }));
}

async function leftovers(page) {
  return page.evaluate(re => {
    const ja = new RegExp(re);
    const out = [];
    const text = document.body.innerText.replace('日本語', '');
    text.split('\n').forEach(l => { if (ja.test(l)) out.push(l); });
    document.querySelectorAll('[aria-label],[title],[placeholder],[alt],optgroup[label]').forEach(el => {
      for (const a of ['aria-label', 'title', 'placeholder', 'alt', 'label']) { const v = el.getAttribute(a); if (v && ja.test(v)) out.push(`${a}=${v}`); }
    });
    document.querySelectorAll('option').forEach(o => { if (ja.test(o.textContent)) out.push(o.textContent); });
    document.querySelectorAll('svg text').forEach(t => { if (ja.test(t.textContent)) out.push('svg: ' + t.textContent); });
    if (ja.test(document.title)) out.push(document.title);
    return out;
  }, JA.source);
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true });
  const errors = [];
  const problems = [];
  const dialogs = [];
  const open = async url => {
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${url}: ${m.text()}`); });
    page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
    await page.goto(base + 'index.html');
    await page.evaluate(([gk, sk, model]) => { localStorage.clear(); localStorage.setItem(gk, JSON.stringify({ model, spec: {}, targets: [], known: [], sameSpec: false })); localStorage.setItem(sk, JSON.stringify('grid')); }, [GRID_KEY, SRC_KEY, MODEL]);
    await page.goto(base + url);
    await page.waitForSelector('#specBody tr');
    return page;
  };
  const left = async (page, where) => { const l = await leftovers(page); if (l.length) problems.push(`英語版に日本語が残る（${where}）: ${l.join(' | ')}`); };
  const same = (what, a, b) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`数値が違う（${what}）\n  ja ${JSON.stringify(a).slice(0, 600)}\n  en ${JSON.stringify(b).slice(0, 600)}`);
  };
  let compared = 0;

  const ja = await open(''), en = await open('en/');
  const both = async fn => { await fn(ja); await fn(en); };

  // 工程能力解析
  let ruleCases = 0;
  for (const [i, c] of CAP.entries()) {
    await both(async p => {
      await p.evaluate(() => { document.querySelectorAll('#targetChips input').forEach(x => { x.checked = false; }); document.querySelector('#selNone').click(); });
      for (const t of Object.keys(c.specs)) await p.check(`#targetChips input[value="${t}"]`);
      for (const [t, s] of Object.entries(c.specs)) {
        if (s.draw != null) await p.fill(`#specBody input[data-t="${t}"][data-k="draw"]`, s.draw);
        else { await p.fill(`#specBody input[data-t="${t}"][data-k="usl"]`, s.usl); await p.fill(`#specBody input[data-t="${t}"][data-k="lsl"]`, s.lsl); }
      }
      await p.selectOption('#groupBy', c.gb);
      if (!c.gb) await p.selectOption('#subgroup', c.sub);
      await p.click(`#stdSeg button[data-v="${c.std}"]`);
      await p.selectOption('#judgeBasis', c.basis);
      await p.click('#runCap');
      await p.waitForTimeout(150);
    });
    const a = await capState(ja), b = await capState(en);
    for (const [lang, x] of [['ja', a], ['en', b]]) if (x.ruleHits !== x.ruleLog) problems.push(`工程能力 ${i}（${lang}）: 対象の欄の管理図ルールの一覧 ${x.ruleHits} 件が、記録の ${x.ruleLog} 件と合わない`);
    ruleCases += a.ruleLog > 0 ? 1 : 0;
    same(`工程能力 ${i}`, { s: a.summary.map(nums), kv: a.kv.map(nums), log: a.log, charts: a.charts }, { s: b.summary.map(nums), kv: b.kv.map(nums), log: b.log, charts: b.charts });
    compared++;
    await left(en, `工程能力 ${i}`);
  }
  if (!ruleCases) problems.push('管理図ルールに当てはまる条件が無く、対象の欄の一覧を確かめられない');
  // 結果の Excel・設定の JSON を書き出して、見出しに日本語が残らないか
  for (const id of ['#dlCap', '#exportSettings', '#gSave']) {
    const [dl] = await Promise.all([en.waitForEvent('download'), en.click(id)]);
    const name = dl.suggestedFilename();
    if (JA.test(name)) problems.push(`英語版の書き出しのファイル名に日本語: ${name}`);
    if (id === '#dlCap' || id === '#gSave') {
      const buf = fs.readFileSync(await dl.path());
      const text = await en.evaluate(async b64 => {
        const wb = await window.CpkXlsx.readXlsx(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
        return wb.sheets.map(s => s.name + '\n' + s.cells.map(c => c[2]).join('\n')).join('\n');
      }, buf.toString('base64'));
      const jaLines = text.split('\n').filter(l => JA.test(l));
      // 計算対象の方向など、設定の内部の値（列方向・サンプル標準偏差）は設定ファイルと共通なので、Excel には訳して書く
      if (jaLines.length) problems.push(`英語版の Excel（${id}）に日本語: ${jaLines.slice(0, 8).join(' | ')}`);
    }
  }
  // 解析オプションのチェック・表示の切り替え
  for (const b of ['#themeBtn', '#themeBtn', '#themeBtn', '#selAll', '#sameSpec']) {
    await en.click(b);
    await left(en, `${b} の後`);
  }
  await en.click('#sameSpec');

  // 2群の検定
  await both(p => p.click('nav.tabs button[data-tab="test"]'));
  for (const [i, c] of TESTS.entries()) {
    await both(async p => {
      await p.selectOption('#tA', c.a); await p.selectOption('#tB', c.b); await p.selectOption('#tKind', c.kind);
      await p.setChecked('#doOverlay', c.overlay); await p.setChecked('#doCorr', c.corr);
      await p.click('#runTest'); await p.waitForTimeout(100);
    });
    const st = p => p.evaluate(() => ({ dd: [...document.querySelectorAll('#testCards dd')].map(d => d.innerText), v: document.querySelectorAll('#testCards .verdict.sig').length, charts: document.querySelectorAll('#testCharts svg').length }));
    const a = await st(ja), b = await st(en);
    same(`検定 ${i}`, { dd: a.dd.map(nums), v: a.v, c: a.charts }, { dd: b.dd.map(nums), v: b.v, c: b.charts });
    compared++;
    await left(en, `検定 ${i}`);
  }
  for (const id of ['#dlTest']) {
    const [dl] = await Promise.all([en.waitForEvent('download'), en.click(id)]);
    const buf = fs.readFileSync(await dl.path());
    const text = await en.evaluate(async b64 => { const wb = await window.CpkXlsx.readXlsx(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); return wb.sheets.map(s => s.name + '\n' + s.cells.map(c => c[2]).join('\n')).join('\n'); }, buf.toString('base64'));
    const jaLines = text.split('\n').filter(l => JA.test(l));
    if (jaLines.length) problems.push(`英語版の Excel（${id}）に日本語: ${jaLines.join(' | ')}`);
  }
  await both(async p => { await p.selectOption('#tA', 'OD'); await p.selectOption('#tB', 'OD'); await p.click('#runTest'); await p.waitForTimeout(50); });
  await left(en, '検定で同じ対象を選んだとき');

  // 計数値の管理図
  await both(p => p.click('nav.tabs button[data-tab="attr"]'));
  for (const [i, c] of ATTR.entries()) {
    await both(async p => {
      await p.click(`#attrKind button[data-v="${c.kind}"]`);
      await p.selectOption('#attrD', c.d);
      if (c.kind !== 'c') { await p.selectOption('#attrN', c.n); if (!c.n) await p.fill('#attrNConst', c.nConst); }
      await p.click('#runAttr'); await p.waitForTimeout(100);
    });
    const st = p => p.evaluate(() => ({ dd: [...document.querySelectorAll('#attrKv dd')].map(d => d.innerText), hits: [...document.querySelectorAll('#attrHits li')].map(l => l.textContent), log: [...document.querySelectorAll('#attrLog li')].map(l => l.className), charts: document.querySelectorAll('#attrCharts svg').length }));
    const a = await st(ja), b = await st(en);
    same(`計数値 ${i}`, { dd: a.dd.map(nums), hits: a.hits.map(nums), log: a.log, c: a.charts }, { dd: b.dd.map(nums), hits: b.hits.map(nums), log: b.log, c: b.charts });
    compared++;
    await left(en, `計数値 ${JSON.stringify(c)}`);
  }
  {
    await both(async p => { await p.click('#attrKind button[data-v="p"]'); await p.selectOption('#attrN', 'N'); await p.click('#runAttr'); });
    const [dl] = await Promise.all([en.waitForEvent('download'), en.click('#dlAttr')]);
    const buf = fs.readFileSync(await dl.path());
    const text = await en.evaluate(async b64 => { const wb = await window.CpkXlsx.readXlsx(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); return wb.sheets.map(s => s.name + '\n' + s.cells.map(c => c[2]).join('\n')).join('\n'); }, buf.toString('base64'));
    const jaLines = text.split('\n').filter(l => JA.test(l));
    if (jaLines.length) problems.push(`英語版の Excel（#dlAttr）に日本語: ${jaLines.join(' | ')}`);
  }

  // 不良率の比較
  for (const [i, rows] of PROP.entries()) {
    await both(async p => {
      await p.evaluate(n => { while (document.querySelectorAll('#propBody tr').length < n) document.querySelector('#propAdd').click(); while (document.querySelectorAll('#propBody tr').length > n) document.querySelector('#propBody [data-del]').click(); }, rows.length);
      for (const [r, row] of rows.entries()) for (const [k, key] of ['name', 'n', 'x'].entries()) await p.fill(`#propBody input[data-i="${r}"][data-k="${key}"]`, row[k]);
      await p.click('#runProp'); await p.waitForTimeout(100);
    });
    const st = p => p.evaluate(() => ({ td: [...document.querySelectorAll('#propTable td')].map(d => d.innerText), dd: [...document.querySelectorAll('#propCards dd')].map(d => d.innerText), v: document.querySelectorAll('#propCards .verdict.sig').length, log: [...document.querySelectorAll('#propLog li')].map(l => l.className) }));
    const a = await st(ja), b = await st(en);
    // 名前を入れない群は「群1」「Group 1」になるので、名前の列は比べない
    const strip = s => ({ td: s.td.filter((_, j) => j % 6 !== 0).map(nums), dd: s.dd.map(nums), v: s.v, log: s.log });
    same(`不良率の比較 ${i}`, strip(a), strip(b));
    compared++;
    await left(en, `不良率の比較 ${i}`);
  }
  await en.click('#propExample'); await en.click('#runProp');
  await left(en, '例を入れる');
  {
    const [dl] = await Promise.all([en.waitForEvent('download'), en.click('#dlProp')]);
    const buf = fs.readFileSync(await dl.path());
    const text = await en.evaluate(async b64 => { const wb = await window.CpkXlsx.readXlsx(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); return wb.sheets.map(s => s.name + '\n' + s.cells.map(c => c[2]).join('\n')).join('\n'); }, buf.toString('base64'));
    const jaLines = text.split('\n').filter(l => JA.test(l));
    if (jaLines.length) problems.push(`英語版の Excel（#dlProp）に日本語: ${jaLines.join(' | ')}`);
  }

  // 必要なデータ数・解説
  await both(p => p.click('nav.tabs button[data-tab="cap"]'));
  for (const [c, t, a] of [['1.67', '1.33', '0.05'], ['1.2', '1.33', '0.10'], ['2', '1.33', '0.01'], ['', '1', '0.05']]) {
    await both(async p => { await p.evaluate(() => { document.querySelector('#planner').open = true; }); await p.fill('#pnC', c); await p.fill('#pnT', t); await p.selectOption('#pnA', a); });
    const st = p => p.evaluate(() => document.querySelector('#pnOut').textContent);
    same(`必要なデータ数 ${c}/${t}/${a}`, nums(await st(ja)).sort(), nums(await st(en)).sort());
    compared++;
    await left(en, `必要なデータ数 ${c}/${t}`);
  }
  await en.click('nav.tabs button[data-tab="explain"]');
  await left(en, '解説');

  // ファイル・貼り付け：サンプルデータと貼り付け（規格値の行「上限」「下限」は日英とも規格値として読む）
  await both(async p => { await p.click('nav.tabs button[data-tab="cap"]'); await p.click('#srcSeg button[data-v="file"]'); await p.click('#sampleBtn'); await p.waitForSelector('#targetChips input[value="A"]'); });
  await left(en, 'サンプルデータの読み込み');
  const tsv = 'No\tA\tB\n上限\t1.3\t1.2\n下限\t-0.3\t-0.2\n' + Array.from({ length: 25 }, (_, i) => `${i + 1}\t${(0.5 + ((i * 7) % 11 - 5) * 0.05).toFixed(2)}\t${(0.4 + ((i * 3) % 7 - 3) * 0.06).toFixed(2)}`).join('\n');
  await both(async p => {
    await p.evaluate(t => { const dt = new DataTransfer(); dt.setData('text/plain', t); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, tsv);
    await p.waitForTimeout(100);
    await p.click('#selAll'); await p.selectOption('#subgroup', '5'); await p.selectOption('#groupBy', ''); await p.click('#runCap'); await p.waitForTimeout(150);
  });
  {
    const a = await capState(ja), b = await capState(en);
    same('貼り付け（上限・下限の行）', { s: a.summary.map(nums), kv: a.kv.map(nums) }, { s: b.summary.map(nums), kv: b.kv.map(nums) });
    compared++;
    const spec = await en.evaluate(() => [...document.querySelectorAll('#specBody input[data-k="usl"], #specBody input[data-k="lsl"]')].map(i => i.value));
    if (spec.join() !== '1.3,-0.3,1.2,-0.2') problems.push('英語版で規格値の行（上限・下限）を読めない: ' + spec);
  }
  await both(async p => { await p.click('#srcSeg button[data-v="grid"]'); });
  await en.click('#gClear');
  await en.click('#gAddCol');
  await left(en, '入力を消す・項目を追加');

  const link = await en.evaluate(() => { const a = document.querySelector('a.lang'); return [a.getAttribute('href'), a.textContent, a.getAttribute('lang'), document.querySelector('a.home').getAttribute('href')]; });
  if (link.join() !== '../,日本語,ja,https://kotaooka.github.io/qc-workbench/en/') problems.push('言語のリンクが違う: ' + link);
  const jaLink = await ja.evaluate(() => { const a = document.querySelector('a.lang'); return [a.getAttribute('href'), a.textContent, a.getAttribute('lang')]; });
  if (jaLink.join() !== 'en/,English,en') problems.push('日本語版の言語のリンクが違う: ' + jaLink);
  dialogs.filter(d => JA.test(d)).forEach(d => problems.push('英語版か日本語版の確認ダイアログ: ' + d));
  await browser.close();
  srv.close();
  errors.forEach(e => problems.push('コンソールのエラー ' + e));
  console.log(`日英の数値の比較 ${compared} 組`);
  if (problems.length) { problems.forEach(p => console.log('✕ ' + p)); process.exit(1); }
  console.log('問題なし');
})();
