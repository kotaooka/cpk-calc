(function () {
  'use strict';
  const tr = I18N.t, LOC = I18N.lang === 'en' ? 'en-US' : 'ja-JP';
  const cap1 = s => String(s).charAt(0).toUpperCase() + String(s).slice(1), low1 = s => String(s).charAt(0).toLowerCase() + String(s).slice(1), grpName = i => tr('群{0}', i + 1);
  // 英語版（en/）からも同じ場所のファイルを使う
  const BASE = new URL('..', document.currentScript.src);
  const S = window.CpkStats, X = window.CpkXlsx, C = window.CpkCharts, SP = window.CpkSpec, G = window.CpkGrid;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const st = {
    wb: null, fileName: '', sheet: 0, firstRowData: false, firstColData: false, dir: '列方向',
    table: null, targets: [], spec: {}, sameSpec: false, subgroup: 5, std: 'サンプル標準偏差',
    show: { hist: true, qq: true, density: false, xbar: true, r: true, s: true },
    groupBy: '', rules: true, judge: { basis: 'Cpk', ex: 1.67, gd: 1.33, wa: 1.00 },
    capResult: null, testResult: null,
  };
  const charts = [];

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2600);
  }
  const fmt = (v, d = 3) => v == null || !Number.isFinite(v) ? '―' : v.toFixed(d);
  const sig = (v, n = 5) => {
    if (v == null || !Number.isFinite(v)) return '―';
    if (v === 0) return '0';
    const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(v))));
    return v.toFixed(Math.min(d, 10));
  };
  const num = v => v == null || !Number.isFinite(v) ? '―' : String(+v.toPrecision(10));
  const fmtPpm = v => v == null || !Number.isFinite(v) ? '―' : v === 0 ? '0' : v < 0.01 ? '< 0.01' : v < 10 ? v.toFixed(2) : v < 1000 ? v.toFixed(1) : Math.round(v).toLocaleString(LOC);
  const fmtPct = v => v == null || !Number.isFinite(v) ? '―' : v === 0 ? '0' : v < 0.01 ? '< 0.000001' : (v / 1e4).toPrecision(3);
  const ppmPct = v => v == null || !Number.isFinite(v) ? '―' : tr('{0} ppm（{1} %）', fmtPpm(v), fmtPct(v));
  const fmtP = p => p == null ? '―' : p < 0.0001 ? p.toExponential(2) : p.toFixed(4);
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
  const safeName = s => String(s).replace(/[\\/:*?"<>|\s]+/g, '_');
  function download(data, name, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  function toNum(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v !== 'string') return null;
    const s = v.trim().replace(/,/g, '');
    return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s) ? Number(s) : null;
  }
  function segInit(id, onChange) {
    const seg = $(id);
    seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      onChange(b.dataset.v);
    });
  }
  const segSet = (id, v) => $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === v)));

  const THEMES = ['auto', 'light', 'dark'], THEME_LABEL = { auto: tr('表示：自動'), light: tr('表示：ライト'), dark: tr('表示：ダーク') };
  function applyTheme(t) {
    if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t;
    $('#themeBtn').textContent = THEME_LABEL[t];
    redrawCharts();
  }
  const THEME_KEY = 'qc-workbench-theme', OLD_THEME_KEY = 'cpk-calc-theme';
  const readTheme = () => {
    try {
      let t = localStorage.getItem(THEME_KEY);
      if (t == null) { t = localStorage.getItem(OLD_THEME_KEY); if (THEMES.includes(t)) localStorage.setItem(THEME_KEY, t); }
      return THEMES.includes(t) ? t : 'auto';
    } catch (e) { return 'auto'; }
  };
  let theme = readTheme();
  $('#themeBtn').addEventListener('click', () => {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % 3];
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { }
    applyTheme(theme);
  });
  window.addEventListener('storage', e => { if (e.key === THEME_KEY || e.key === null) { theme = readTheme(); applyTheme(theme); } });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (theme === 'auto') redrawCharts(); });

  $$('nav.tabs button').forEach(b => b.addEventListener('click', () => {
    $$('nav.tabs button').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    $$('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== b.dataset.tab; });
    $('#dataSec').hidden = b.dataset.tab === 'explain';
    window.scrollTo({ top: 0 });
  }));

  async function loadFile(name, buf) {
    try {
      st.wb = /\.(csv|tsv|txt)$/i.test(name) ? X.readCsv(decodeText(buf)) : await X.readXlsx(buf);
    } catch (e) {
      toast(tr('読み込めませんでした：{0}', e.message)); console.error(e); return;
    }
    st.fileName = name; st.sheet = Math.max(0, st.wb.sheets.findIndex(s => s.cells.length));
    guessFirstCol();
    $('#fileName').textContent = name;
    $('#fileBar').hidden = false;
    $('#sheetField').hidden = st.wb.sheets.length < 2;
    $('#sheetSel').innerHTML = st.wb.sheets.map((s, i) => `<option value="${i}"${i === st.sheet ? ' selected' : ''}>${esc(s.name)}</option>`).join('');
    $('#readOpts').hidden = false;
    rebuild();
  }
  function guessFirstCol() {
    const cells = st.wb.sheets[st.sheet].cells;
    if (!cells.length) return;
    const r0 = Math.min(...cells.map(c => c[0])), c0 = Math.min(...cells.map(c => c[1]));
    const top = cells.find(c => c[0] === r0 && c[1] === c0);
    const col = cells.filter(c => c[1] === c0 && c[0] > r0).sort((a, b) => a[0] - b[0]).map(c => c[2]);
    const nums = col.map(toNum);
    const serial = nums.length > 1 && nums.every((v, i) => v != null && v === nums[0] + i && Number.isInteger(v));
    const isData = !!top && typeof top[2] === 'string' && top[2].trim() !== '' && nums.length > 0 && nums.every(v => v != null) && !serial;
    st.firstColData = isData; $('#firstColData').checked = isData;
  }
  function decodeText(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('shift_jis').decode(buf); }
  }
  $('#fileIn').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    await loadFile(f.name, await f.arrayBuffer()); e.target.value = '';
  });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', async e => {
    const f = e.dataTransfer.files[0]; if (f) await loadFile(f.name, await f.arrayBuffer());
  });
  $('#sampleBtn').addEventListener('click', async () => {
    try {
      const r = await fetch(new URL('samples/sample.xlsx', BASE)); if (!r.ok) throw new Error(r.status);
      await loadFile(tr('サンプル測定結果.xlsx'), await r.arrayBuffer());
    } catch (e) { toast(tr('サンプルデータを読み込めませんでした')); }
  });
  async function loadText(text, name) {
    if (!text || !text.trim()) { toast(tr('貼り付けるデータがありません')); return; }
    st.wb = X.readCsv(text);
    if (!st.wb.sheets[0].cells.length) { toast(tr('貼り付けたデータを読み込めませんでした')); return; }
    st.fileName = name; st.sheet = 0;
    guessFirstCol();
    $('#fileName').textContent = name; $('#fileBar').hidden = false; $('#sheetField').hidden = true; $('#readOpts').hidden = false;
    rebuild();
    toast(tr('貼り付けたデータを読み込みました'));
  }
  document.addEventListener('paste', e => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if ($('#dataSec').hidden || st.src === 'grid') return;
    const text = e.clipboardData && e.clipboardData.getData('text/plain');
    if (!text) return;
    e.preventDefault();
    loadText(text, tr('貼り付けたデータ'));
  });
  $('#pasteBtn').addEventListener('click', async () => {
    try { await loadText(await navigator.clipboard.readText(), tr('貼り付けたデータ')); }
    catch (e) { toast(tr('クリップボードを読めませんでした。Ctrl+V（⌘+V）で貼り付けてください')); }
  });
  $('#sheetSel').addEventListener('change', e => { st.sheet = +e.target.value; rebuild(); });
  $('#firstRowData').addEventListener('change', e => { st.firstRowData = e.target.checked; rebuild(); });
  $('#firstColData').addEventListener('change', e => { st.firstColData = e.target.checked; rebuild(); });
  segInit('#dirSeg', v => { st.dir = v; rebuild(); });

  function buildTable() {
    const cells = st.wb.sheets[st.sheet].cells;
    if (!cells.length) return null;
    let r0 = Infinity, r1 = -1, c0 = Infinity, c1 = -1;
    const map = new Map();
    for (const [r, c, v] of cells) { map.set(r * 16384 + c, v); r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
    const get = (r, c) => map.has(r * 16384 + c) ? map.get(r * 16384 + c) : null;
    const hr = !st.firstRowData, hc = !st.firstColData;
    const rows = [], cols = [];
    for (let r = r0 + (hr ? 1 : 0); r <= r1; r++) rows.push(r);
    for (let c = c0 + (hc ? 1 : 0); c <= c1; c++) cols.push(c);
    const name = v => v == null ? '' : typeof v === 'number' ? String(v) : String(v).trim();
    const uniq = labels => { const seen = {}; return labels.map(l => { seen[l] = (seen[l] || 0) + 1; return seen[l] > 1 ? `${l} (${seen[l]})` : l; }); };
    let colLabels = uniq(cols.map(c => (hr && name(get(r0, c))) || X.colName(c)));
    let rowLabels = uniq(rows.map(r => (hc && name(get(r, c0))) || String(r + 1)));
    const kind = l => { const k = String(l).replace(/[\s　()（）]/g, '').toUpperCase(); return SPEC_USL.includes(k) ? 'usl' : SPEC_LSL.includes(k) ? 'lsl' : null; };
    const sheetSpec = {}, specNames = [];
    if (st.dir === '列方向') {
      const keep = [];
      rows.forEach((r, i) => {
        const k = kind(rowLabels[i]);
        if (!k) { keep.push(i); return; }
        specNames.push(rowLabels[i]);
        cols.forEach((c, j) => { const v = toNum(get(r, c)); if (v != null) (sheetSpec[colLabels[j]] = sheetSpec[colLabels[j]] || {})[k] = v; });
      });
      if (specNames.length) { rowLabels = keep.map(i => rowLabels[i]); rows.splice(0, rows.length, ...keep.map(i => rows[i])); }
    } else {
      const keep = [];
      cols.forEach((c, j) => {
        const k = kind(colLabels[j]);
        if (!k) { keep.push(j); return; }
        specNames.push(colLabels[j]);
        rows.forEach((r, i) => { const v = toNum(get(r, c)); if (v != null) (sheetSpec[rowLabels[i]] = sheetSpec[rowLabels[i]] || {})[k] = v; });
      });
      if (specNames.length) { colLabels = keep.map(j => colLabels[j]); cols.splice(0, cols.length, ...keep.map(j => cols[j])); }
    }
    return { rows, cols, colLabels, rowLabels, get, sheetSpec, specNames };
  }
  const SPEC_USL = ['USL', '上限', '上限値', '規格上限', '規格上限値', '上限規格', '上限規格値', '上側規格', '上側規格限界', 'UPPER', 'UPPERLIMIT']; // i18n-ignore（読み込むファイルの見出し）
  const SPEC_LSL = ['LSL', '下限', '下限値', '規格下限', '規格下限値', '下限規格', '下限規格値', '下側規格', '下側規格限界', 'LOWER', 'LOWERLIMIT']; // i18n-ignore
  const labels = () => !st.table ? [] : st.dir === '列方向' ? st.table.colLabels : st.table.rowLabels;
  function seriesRaw(label) {
    const T = st.table;
    if (st.dir === '列方向') { const c = T.cols[T.colLabels.indexOf(label)]; return T.rows.map(r => T.get(r, c)); }
    const r = T.rows[T.rowLabels.indexOf(label)]; return T.cols.map(c => T.get(r, c));
  }
  const series = label => seriesRaw(label).map(toNum);

  function rebuild() {
    st.table = buildTable();
    const T = st.table;
    if (!T) { $('#preview').innerHTML = ''; $('#previewNote').textContent = tr('このシートにはデータがありません。'); return; }
    const shown = T.rows.slice(0, 5);
    let h = '<table><thead><tr><th class="l"></th>' + T.colLabels.map(l => `<th>${esc(l)}</th>`).join('') + '</tr></thead><tbody>';
    shown.forEach((r, i) => {
      h += `<tr><td class="lab">${esc(T.rowLabels[i])}</td>` + T.cols.map(c => { const v = T.get(r, c); return `<td class="num">${v == null ? '' : esc(typeof v === 'number' ? num(v) : v)}</td>`; }).join('') + '</tr>';
    });
    $('#preview').innerHTML = h + '</tbody></table>';
    $('#previewNote').textContent = tr('{0}行 × {1}列（先頭5行を表示）', T.rows.length, T.cols.length) +
      (T.specNames.length ? tr('。{0}を規格値として読み込み、データからは除きました', T.specNames.map(n => tr('「{0}」', n)).join('')) : '');
    for (const [l, v] of Object.entries(T.sheetSpec)) {
      const cur = st.spec[l];
      if (!cur || (!String(cur.usl).trim() && !String(cur.lsl).trim())) st.spec[l] = { usl: v.usl != null ? String(v.usl) : '', lsl: v.lsl != null ? String(v.lsl) : '', draw: '', nominal: null };
    }
    const L = labels();
    st.targets = st.targets.filter(t => L.includes(t));
    renderTargets();
    $('#capSetup').hidden = $('#capOpts').hidden = false;
    $('#testSetup').hidden = false;
    const prevA = $('#tA').value, prevB = $('#tB').value;
    $('#tA').innerHTML = $('#tB').innerHTML = L.map(l => `<option>${esc(l)}</option>`).join('');
    if (L.includes(prevA)) $('#tA').value = prevA;
    if (L.includes(prevB) && prevB !== $('#tA').value) $('#tB').value = prevB; else if (L.length > 1) $('#tB').selectedIndex = $('#tA').selectedIndex === 1 ? 0 : 1;
    if (!L.includes(st.groupBy)) st.groupBy = '';
    $('#groupBy').innerHTML = `<option value="">${esc(tr('連続するn個ずつ'))}</option>` + L.map(l => `<option value="${esc(l)}"${l === st.groupBy ? ' selected' : ''}>${esc(tr(st.dir === '列方向' ? '列「{0}」の値で分ける' : '行「{0}」の値で分ける', l))}</option>`).join('');
    syncGroupUi();
    renderAttrSetup();
  }

  function renderTargets() {
    const L = labels();
    $('#targetChips').innerHTML = L.map(l => `<label><input type="checkbox" value="${esc(l)}"${st.targets.includes(l) ? ' checked' : ''}>${esc(l)}</label>`).join('');
    renderSpec();
  }
  $('#targetChips').addEventListener('change', () => {
    const on = new Set($$('#targetChips input:checked').map(i => i.value));
    st.targets = labels().filter(l => on.has(l));
    renderSpec();
  });
  $('#selAll').addEventListener('click', () => { st.targets = [...labels()]; renderTargets(); });
  $('#selNone').addEventListener('click', () => { st.targets = []; renderTargets(); });
  const specOf0 = t => st.spec[t] || (st.spec[t] = { usl: '', lsl: '', draw: '', nominal: null });
  function renderSpec() {
    $('#specWrap').hidden = !st.targets.length;
    const act = document.activeElement, keep = act && act.closest && act.closest('#specBody') ? [act.dataset.t, act.dataset.k, act.selectionStart] : null;
    $('#specBody').innerHTML = st.targets.map((t, i) => {
      const s = specOf0(t);
      const dis = st.sameSpec && i > 0 ? ' disabled' : '';
      const v = st.sameSpec && i > 0 ? specOf0(st.targets[0]) : s;
      const n = series(t).filter(x => x != null).length;
      const pr = v.draw && String(v.draw).trim() ? SP.parseTolerance(v.draw) : null;
      return `<tr><td class="l">${esc(t)}</td>` +
        `<td class="draw l"><input type="text" data-t="${esc(t)}" data-k="draw" value="${esc(v.draw || '')}" placeholder="${esc(tr('例：10 +0.1/-0.05'))}" class="${pr && pr.error ? 'bad' : ''}"${dis} aria-label="${esc(tr('{0}の図面の表記', t))}">` +
        `<span class="msg">${pr && pr.error ? esc(pr.error) : ''}</span></td>` +
        `<td><input class="num" type="text" inputmode="decimal" data-t="${esc(t)}" data-k="usl" value="${esc(v.usl)}"${dis}></td>` +
        `<td><input class="num" type="text" inputmode="decimal" data-t="${esc(t)}" data-k="lsl" value="${esc(v.lsl)}"${dis}></td><td class="num">${n}</td></tr>`;
    }).join('');
    if (keep) { const el = $(`#specBody input[data-t="${CSS.escape(keep[0])}"][data-k="${keep[1]}"]`); if (el) { el.focus(); try { el.setSelectionRange(keep[2], keep[2]); } catch (e) { } } }
  }
  $('#specBody').addEventListener('input', e => {
    const i = e.target; if (!i.dataset.t) return;
    const sp = specOf0(i.dataset.t), k = i.dataset.k;
    const row = i.closest('tr');
    if (k === 'draw') {
      sp.draw = i.value;
      const pr = i.value.trim() ? SP.parseTolerance(i.value) : null;
      const msg = row.querySelector('.msg');
      i.classList.toggle('bad', !!(pr && pr.error)); msg.textContent = pr && pr.error ? pr.error : '';
      if (pr && !pr.error) {
        sp.usl = pr.usl != null ? String(pr.usl) : ''; sp.lsl = pr.lsl != null ? String(pr.lsl) : ''; sp.nominal = pr.nominal;
        row.querySelector('[data-k="usl"]').value = sp.usl; row.querySelector('[data-k="lsl"]').value = sp.lsl;
      } else if (!pr) sp.nominal = null;
    } else {
      sp[k] = i.value;
      if (sp.draw) { sp.draw = ''; sp.nominal = null; const d = row.querySelector('[data-k="draw"]'); d.value = ''; d.classList.remove('bad'); row.querySelector('.msg').textContent = ''; }
    }
    if (st.sameSpec && i.dataset.t === st.targets[0]) $$('#specBody tr').slice(1).forEach(tr => {
      tr.querySelector('[data-k="draw"]').value = sp.draw || ''; tr.querySelector('[data-k="usl"]').value = sp.usl; tr.querySelector('[data-k="lsl"]').value = sp.lsl;
    });
    saveGridSoon();
    liveSoon();
  });
  $('#sameSpec').addEventListener('change', e => { st.sameSpec = e.target.checked; renderSpec(); });

  $('#subgroup').addEventListener('change', e => { st.subgroup = +e.target.value; });
  function syncGroupUi() { $('#subgroup').disabled = !!st.groupBy; }
  $('#groupBy').addEventListener('change', e => { st.groupBy = e.target.value; syncGroupUi(); });
  $('#runRules').addEventListener('change', e => { st.rules = e.target.checked; });
  $('#judgeBasis').addEventListener('change', e => { st.judge.basis = e.target.value; });
  for (const [id, k] of [['#thEx', 'ex'], ['#thGd', 'gd'], ['#thWa', 'wa']]) $(id).addEventListener('input', e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) st.judge[k] = v; });
  segInit('#stdSeg', v => { st.std = v; });
  $$('[data-show]').forEach(c => c.addEventListener('change', () => { st.show[c.dataset.show] = c.checked; }));

  function addChart(container, name, render) {
    const div = document.createElement('div');
    div.className = 'chart';
    div.innerHTML = render() + `<button class="btn small save" type="button">${esc(tr('PNGで保存'))}</button>`;
    div.querySelector('.save').addEventListener('click', () => C.svgToPng(div.querySelector('svg'), `${stamp()}_${safeName(name)}.png`));
    container.appendChild(div);
    charts.push({ div, render });
  }
  function redrawCharts() {
    for (const c of charts) { if (!c.div.isConnected) continue; c.div.querySelector('svg').outerHTML = c.render(); }
  }
  function specLines(usl, lsl, mu) {
    const L = [];
    if (mu != null) L.push({ type: 'vline', x: mu, color: 'var(--s2)', text: tr('平均{0}', sig(mu)) });
    if (usl != null) L.push({ type: 'vline', x: usl, color: 'var(--ng)', width: 2, text: `USL ${num(usl)}` });
    if (lsl != null) L.push({ type: 'vline', x: lsl, color: 'var(--ng)', width: 2, text: `LSL ${num(lsl)}` });
    return L;
  }
  function histChart(x, usl, lsl, cap, label, nominal = null) {
    const n = x.length, k = Math.max(5, Math.ceil(Math.log2(n) + 1)), mu = cap.mean;
    let lo = Math.min(...x), hi = Math.max(...x);
    if (lo === hi) { lo -= 0.5; hi += 0.5; }
    const w = (hi - lo) / k, cnt = new Array(k).fill(0);
    for (const v of x) cnt[Math.min(k - 1, Math.floor((v - lo) / w))]++;
    const bars = cnt.map((h, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, h }));
    const curve = sg => {
      const a = Math.min(lo, mu - 4 * sg, usl ?? Infinity, lsl ?? Infinity), b = Math.max(hi, mu + 4 * sg, usl ?? -Infinity, lsl ?? -Infinity);
      const pts = []; for (let i = 0; i <= 240; i++) { const v = a + (b - a) * i / 240; pts.push([v, n * w * S.normPdf(v, mu, sg)]); }
      return pts;
    };
    const layers = [{ type: 'bars', data: bars, color: 'var(--s1)', label: tr('度数') }];
    layers.push({ type: 'line', data: curve(cap.sigmaOverall), color: 'var(--ink2)', width: 2, label: tr('全体（Pp/Ppk）') });
    if (cap.sigmaWithin) layers.push({ type: 'line', data: curve(cap.sigmaWithin), color: 'var(--s3)', width: 2, dash: '6 4', label: tr('群内（Cp/Cpk）') });
    const nom = nominal != null ? [{ type: 'vline', x: nominal, color: 'var(--muted)', dash: '3 3', text: tr('基準値{0}', num(nominal)) }] : [];
    return C.plot({ title: tr('工程能力図（{0}）', label), xLabel: tr('値'), yLabel: tr('度数'), yZero: true, layers: [...layers, ...nom, ...specLines(usl, lsl, mu)] });
  }
  function qqChart(x, label) {
    const n = x.length, ys = [...x].sort((a, b) => a - b), m = new Array(n);
    m[n - 1] = 0.5 ** (1 / n); m[0] = 1 - m[n - 1];
    for (let i = 1; i < n - 1; i++) m[i] = (i + 1 - 0.3175) / (n + 0.365);
    const xs = m.map(S.normPpf);
    const f = S.correlation(xs, ys);
    const ends = [Math.min(...xs), Math.max(...xs)];
    return C.plot({ title: tr('QQプロット（{0}）', label), xLabel: tr('理論分位点（標準正規分布）'), yLabel: tr('測定値（小さい順）'),
      layers: [{ type: 'points', data: xs.map((v, i) => [v, ys[i]]), color: 'var(--s1)', label: tr('測定値') },
        { type: 'line', data: ends.map(v => [v, f.intercept + f.slope * v]), color: 'var(--ng)', label: tr('直線R²={0}', f.r2.toFixed(4)) }] });
  }
  function densityChart(mu, s, usl, lsl, label) {
    const pts = []; for (let i = 0; i <= 200; i++) { const v = mu - 4 * s + 8 * s * i / 200; pts.push([v, S.normPdf(v, mu, s)]); }
    return C.plot({ title: tr('確率密度分布（{0}）', label), xLabel: tr('値'), yLabel: tr('確率密度'), yZero: true, legend: false,
      layers: [{ type: 'area', data: pts, color: 'var(--s1)' },
        { type: 'vline', x: mu - 3 * s, color: 'var(--muted)', dash: '5 4', text: `−3σ ${sig(mu - 3 * s)}` },
        { type: 'vline', x: mu + 3 * s, color: 'var(--muted)', dash: '5 4', text: `+3σ ${sig(mu + 3 * s)}` },
        ...specLines(usl, lsl, mu)] });
  }
  function ctrlChart(title, xLabel, yLabel, c, hits = [], varyBy = tr('サブグループのサイズ')) {
    const start = c.start || 1;
    const data = c.points.map((v, i) => [start + i, v]);
    const color = c.points.map(() => 'var(--s1)');
    for (const h of hits) for (const i of h.ends) if (color[i] !== 'var(--ng)') color[i] = h.rule === 1 ? 'var(--ng)' : 'var(--warn)';
    const flat = a => a.every(v => Math.abs(v - a[0]) < 1e-12 * Math.max(1, Math.abs(a[0])));
    const line = (arr, col, name) => flat(arr) ? { type: 'hline', y: arr[0], color: col, dash: '6 4', text: `${name} ${sig(arr[0])}` }
      : { type: 'line', data: arr.flatMap((v, i) => [[start + i - 0.5, v], [start + i + 0.5, v]]), color: col, dash: '6 4', width: 1.5 };
    const vary = !flat(c.ucl);
    return C.plot({ title: title + (vary ? tr('　※管理限界は{0}で変化', varyBy) : ''), xLabel, yLabel, legend: false,
      layers: [{ type: 'line', data, color: 'var(--s1)', width: 1.5 },
        { type: 'points', data, colors: color, r: 3.4 },
        line(c.cl, 'var(--ok)', 'CL'), line(c.ucl, 'var(--ng)', 'UCL'), line(c.lcl, 'var(--ng)', 'LCL')] });
  }

  const level = (v, J = (st.capResult && st.capResult.judge) || st.judge) => v == null ? null : v >= J.ex ? ['ex', tr('◎ 非常に良好')] : v >= J.gd ? ['gd', tr('○ 良好')] : v >= J.wa ? ['wa', tr('△ 要注意')] : ['ng', tr('✕ 不良')];
  function needN(r, J) {
    const c = r.cap;
    if (c.Ppk == null) return '―';
    if (r.reqN == null) return `${esc(tr('届きません'))}<br><small>${esc(tr('Ppk {0}が{1}以下のため、データを増やしても下限は{1}以上になりません', fmt(c.Ppk), J.gd))}</small>`;
    return `${esc(tr('{0}個', r.reqN.toLocaleString(LOC)))}<br><small>${esc(tr('{0}。95%下限 ≥ {1}に必要な数', r.reqN <= c.n ? tr('足りています（今{0}個）', c.n) : tr('あと{0}個（今{1}個）', (r.reqN - c.n).toLocaleString(LOC), c.n), J.gd))}</small>`;
  }
  const BASIS = { Cpk: 'Cpk', Ppk: 'Ppk', PpkLow: tr('Ppk 95%下限') };
  function judgeValue(c, basis) {
    if (basis === 'Cpk') return c.Cpk != null ? [c.Cpk, 'Cpk'] : [c.Ppk, 'Ppk'];
    if (basis === 'Ppk') return [c.Ppk, 'Ppk'];
    return [c.PpkCI[0], BASIS.PpkLow];
  }
  const lvCell = v => { const L = level(v); return L ? `<span class="lv ${L[0]}">${fmt(v)}</span>` : '―'; };

  $('#runCap').addEventListener('click', () => runCap({ scroll: true }));
  function runCap({ scroll = false, quiet = false } = {}) {
    if (!st.targets.length) { if (!quiet) toast(tr('解析対象を選んでください')); return; }
    const J = st.judge;
    if (!(J.ex > J.gd && J.gd > J.wa)) { if (!quiet) toast(tr('判定の基準値は ◎ ＞ ○ ＞ △ の順に大きくしてください')); return; }
    const log = [], rows = [];
    const m = st.subgroup, ddof = st.std === '母集団標準偏差' ? 0 : 1, gb = st.groupBy;
    const keys = gb ? seriesRaw(gb).map(v => v == null ? '' : String(v).trim()) : null;
    const specOf = (t, i) => st.sameSpec ? st.spec[st.targets[0]] : st.spec[t];
    st.targets.forEach((t, i) => {
      if (t === gb) { log.push(['warn', `${t}: ${tr('サブグループの分け方に使っているため解析しません')}`]); return; }
      const raw = series(t);
      let x = raw.filter(v => v != null), groups = null, groupKeys = null;
      if (gb) {
        const map = new Map(); let noKey = 0;
        raw.forEach((v, j) => { if (v == null) return; if (!keys[j]) { noKey++; return; } if (!map.has(keys[j])) map.set(keys[j], []); map.get(keys[j]).push(v); });
        if (noKey) log.push(['warn', `${t}: ${tr('「{0}」が空欄のデータ{1}件は解析から除外しました', gb, noKey)}`]);
        groupKeys = [...map.keys()]; groups = [...map.values()]; x = groups.flat();
      }
      if (x.length < raw.length) log.push(['info', `${t}: ${tr('空欄・数値でない{0}件を除外しました（{1} → {2}）', raw.length - x.length, raw.length, x.length)}`]);
      if (x.length < 2) { log.push(['err', `${t}: ${tr('有効なデータが{0}件のため解析できません', x.length)}`]); return; }
      const sp = specOf(t, i), us = String(sp.usl).trim(), ls = String(sp.lsl).trim();
      if (!us && !ls) { log.push(['warn', `${t}: ${tr('規格値（上限・下限）が両方空欄のため解析しません')}`]); return; }
      const usl = us ? toNum(us) : null, lsl = ls ? toNum(ls) : null;
      if ((us && usl == null) || (ls && lsl == null)) { log.push(['err', `${t}: ${tr('規格値が数値ではありません')}`]); return; }
      if (usl != null && lsl != null && usl <= lsl) { log.push(['err', `${t}: ${tr('規格上限値（{0}）が下限値（{1}）以下です', usl, lsl)}`]); return; }
      const cap = S.capability(x, usl, lsl, m, ddof, 0.05, groups);
      if (!(cap.sigmaOverall > 0)) { log.push(['err', `${t}: ${tr('標準偏差が0のため工程能力指数を計算できません')}`]); return; }
      for (const note of cap.notes) log.push(['warn', `${t}: ${note}`]);
      const sw = x.length >= 3 && x.length <= 5000 ? S.shapiro(x) : null;
      if (sw && sw.p < 0.05) log.push(['warn', `${t}: ${tr('Shapiro-Wilk検定でp = {0} < 0.05。正規分布でない可能性があり、工程能力指数の解釈に注意が必要です', fmtP(sw.p))}`]);
      if (cap.observed.total) log.push(['warn', `${t}: ${tr('規格外れが{0}個あります（{1}）', cap.observed.total, ppmPct(cap.observed.ppm))}`]);
      const cc = S.controlCharts(x, m, groups);
      const hits = { main: [], range: [], s: [] };
      if (cc && st.rules) {
        hits.main = S.runRules(cc.main);
        hits.range = S.runRules(cc.range.sigma ? cc.range : { ...cc.range, sigma: cc.range.points.map(() => 1) }, [1]);
        if (cc.s) hits.s = S.runRules({ ...cc.s, sigma: cc.s.points.map(() => 1) }, [1]);
        const name = { main: cc.type === 'I-MR' ? tr('I管理図') : tr('X̄ 管理図'), range: cc.type === 'I-MR' ? tr('MR管理図') : tr('R管理図'), s: tr('s管理図') };
        const ptName = (chart, idx) => {
          const no = (cc[chart].start || 1) + idx;
          return groupKeys && cc.groupIndex ? tr('「{0}」', groupKeys[cc.groupIndex[idx]]) : `${no}`;
        };
        for (const ch of ['main', 'range', 's']) for (const h of hits[ch])
          log.push(['warn', `${t}: ${tr('{0}ルール{1}（{2}）: 点{3}', name[ch], h.rule, tr(h.text), h.to > h.from ? tr('{0}〜{1}', ptName(ch, h.from), ptName(ch, h.to)) : ptName(ch, h.from))}`]);
      }
      if (cc && cc.k != null && groups && cc.k < groups.length) log.push(['info', `${t}: ${tr('サイズが2〜10でないサブグループ{0}組は管理図に描いていません', groups.length - cc.k)}`]);
      const reqN = cap.Ppk != null ? S.requiredN(cap.Ppk, J.gd, 0.05) : null;
      rows.push({ t, x, usl, lsl, nominal: specOf(t, i).nominal ?? null, reqN, cap, sw, cc, hits, groupKeys, max: Math.max(...x), min: Math.min(...x), skew: S.skewness(x), kurt: S.kurtosis(x),
        type: usl != null && lsl != null ? tr('両側') : usl != null ? tr('上側のみ') : tr('下側のみ') });
    });
    st.capResult = { rows, log, m, ddof, gb, judge: { ...J }, rules: st.rules };
    renderCap(scroll);
  }

  function renderCap(scroll = true) {
    const { rows, log, m, gb, judge } = st.capResult;
    $('#capResult').hidden = false;
    $('#judgeNote').textContent = tr(judge.basis === 'Cpk' ? '判定は{0}で行います（Cpkを計算できないときはPpk）。推定不良率は正規分布を仮定した値です。' : '判定は{0}で行います。推定不良率は正規分布を仮定した値です。', BASIS[judge.basis]);
    const th = v => v.toFixed(2);
    $('#legend').innerHTML = `<span class="lv ex">${esc(tr('◎ {0}以上', th(judge.ex)))}</span><span class="lv gd">${esc(tr('○ {0}以上', th(judge.gd)))}</span><span class="lv wa">${esc(tr('△ {0}以上', th(judge.wa)))}</span><span class="lv ng">${esc(tr('✕ {0}未満', th(judge.wa)))}</span>`;
    $('#printHead').innerHTML = `<h1>${esc(tr('工程能力解析'))}</h1>${esc(tr('ファイル：{0}　シート：{1}　作成：{2}', st.fileName, st.wb.sheets[st.sheet].name, new Date().toLocaleString(LOC)))}<br>` +
      esc(tr('サブグループ：{0}　全体の標準偏差：{1}　判定：{2}（◎ {3}／○ {4}／△ {5}）', gb ? tr('「{0}」の値で分ける', gb) : tr('連続する{0}個ずつ', m), st.capResult.ddof ? tr('標本（n−1）') : tr('母集団（n）'), BASIS[judge.basis], th(judge.ex), th(judge.gd), th(judge.wa)));
    $('#capLog').innerHTML = log.map(([k, s]) => `<li class="${k}">${esc(s)}</li>`).join('');
    if (!rows.length) { $('#summary').innerHTML = ''; $('#capDetail').innerHTML = ''; if (scroll) $('#capResult').scrollIntoView({ behavior: 'smooth' }); return; }
    $('#summary').innerHTML = `<table><thead><tr><th class="l">${tr('解析対象')}</th><th>n</th><th>${tr('平均')}</th><th>${tr('σ(群内)')}</th><th>${tr('σ(全体)')}</th><th>Cp</th><th>Cpk</th><th>Pp</th><th>Ppk</th><th>${tr('Ppk 95%信頼区間')}</th><th>${tr('推定不良率')}<br><small>${tr('群内 ／ 全体')}</small></th><th>${tr('規格外れ')}<br><small>${tr('実測')}</small></th><th>${tr('管理図')}<br><small>${tr('異常')}</small></th><th>${esc(tr('判定（{0}）', BASIS[judge.basis]))}</th></tr></thead><tbody>` +
      rows.map(r => {
        const c = r.cap, [j, used] = judgeValue(c, judge.basis), L = level(j);
        const nHits = r.hits.main.length + r.hits.range.length + r.hits.s.length;
        const hitsCell = !st.capResult.rules ? '―' : nHits ? `<span class="lv wa">${tr('{0}件', nHits)}</span>` : tr('なし');
        return `<tr><td class="l">${esc(r.t)}</td><td class="num">${c.n}</td><td class="num">${sig(c.mean)}</td><td class="num">${sig(c.sigmaWithin, 4)}</td><td class="num">${sig(c.sigmaOverall, 4)}</td>` +
          `<td class="num">${fmt(c.Cp)}</td><td class="num">${lvCell(c.Cpk)}</td><td class="num">${fmt(c.Pp)}</td><td class="num">${lvCell(c.Ppk)}</td>` +
          `<td class="num">${c.PpkCI[0] != null ? tr('{0} ～ {1}', fmt(c.PpkCI[0]), fmt(c.PpkCI[1])) : '―'}</td>` +
          `<td class="num">${tr('{0} ／ {1} ppm', fmtPpm(c.ppmWithin && c.ppmWithin.total), fmtPpm(c.ppmOverall && c.ppmOverall.total))}<br><small>${tr('{0} ／ {1} %', fmtPct(c.ppmWithin && c.ppmWithin.total), fmtPct(c.ppmOverall && c.ppmOverall.total))}</small></td><td class="num">${tr('{0}個', c.observed.total)}</td>` +
          `<td class="num">${hitsCell}</td>` +
          `<td>${L ? `<span class="lv ${L[0]}">${L[1]}${used !== BASIS[judge.basis] ? esc(tr('（{0}）', used)) : ''}</span>` : '―'}</td></tr>`;
      }).join('') + '</tbody></table>';
    const det = $('#capDetail'); det.innerHTML = '';
    charts.splice(0, charts.length, ...charts.filter(c => c.div.isConnected));
    for (const r of rows) {
      const c = r.cap, sec = document.createElement('div');
      sec.className = 'target';
      const kv = [
        [tr('規格'), `${r.type}<br><small>${tr('USL {0} ／ LSL {1}', num(r.usl), num(r.lsl))}</small>`],
        ['n', c.n], [tr('最大／最小'), `${num(r.max)}<br><small>${num(r.min)}</small>`], [tr('平均'), sig(c.mean)],
        [tr('σ(群内)'), `${sig(c.sigmaWithin, 4)}<br><small>${esc(c.sigmaWithinMethod || tr('計算できません'))}</small>`], [tr('σ(全体)'), sig(c.sigmaOverall, 4)],
        ['Cp', fmt(c.Cp)], ['Cpk', `${lvCell(c.Cpk)}<br><small>${tr('CPU {0} ／ CPL {1}', fmt(c.Cpu), fmt(c.Cpl))}</small>`],
        ['Pp', `${fmt(c.Pp)}<br><small>95%: ${c.PpCI[0] != null ? tr('{0}～{1}', fmt(c.PpCI[0]), fmt(c.PpCI[1])) : '―'}</small>`],
        ['Ppk', `${lvCell(c.Ppk)}<br><small>95%: ${c.PpkCI[0] != null ? tr('{0}～{1}', fmt(c.PpkCI[0]), fmt(c.PpkCI[1])) : '―'}</small>`],
        [tr('歪度／尖度'), `${fmt(r.skew)}<br><small>${fmt(r.kurt)}</small>`], ['Shapiro-Wilk p', r.sw ? fmtP(r.sw.p) : '―'],
        [tr('必要データ数の目安'), needN(r, judge)],
        ...[[tr('推定不良率（群内）'), c.ppmWithin], [tr('推定不良率（全体）'), c.ppmOverall]].map(([k, p]) => [k, p ? `${fmtPpm(p.total)} ppm<br><small>${fmtPct(p.total)} %<br>${esc(tr('上{0} ／ 下{1} ppm', fmtPpm(p.upper), fmtPpm(p.lower)))}<br>${esc(tr('上{0} ／ 下{1} %', fmtPct(p.upper), fmtPct(p.lower)))}</small>` : '―']),
        [tr('規格外れ（実測）'), `${tr('{0}個', c.observed.total)}<br><small>${esc(tr('上{0} ／ 下{1}', c.observed.upper ?? '―', c.observed.lower ?? '―'))}<br>${ppmPct(c.observed.ppm)}</small>`],
        [tr('サブグループ'), gb ? `${tr('{0}組', c.subgroups)}<br><small>${esc(tr('「{0}」で分ける', gb))}</small>` : m === 1 ? tr('個別値') : `${tr('{0}組', c.subgroups)}<br><small>${tr('{0}個ずつ', m)}</small>`],
      ];
      const hitList = st.capResult.rules ? log.filter(([k, s]) => k === 'warn' && s.startsWith(`${r.t}: `) && /管理図 ルール/.test(s)).map(([, s]) => s.slice(r.t.length + 2)) : [];
      sec.innerHTML = `<h3>${esc(r.t)}</h3><dl class="kv">${kv.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('')}</dl>` +
        (hitList.length ? `<ul class="rulehits">${hitList.map(s => `<li>! ${esc(s)}</li>`).join('')}</ul>` : '') + '<div class="charts"></div>';
      det.appendChild(sec);
      const g = sec.querySelector('.charts'), sh = st.show;
      if (sh.hist) addChart(g, `capability_${r.t}`, () => histChart(r.x, r.usl, r.lsl, c, r.t, r.nominal));
      if (sh.qq) addChart(g, `qq_${r.t}`, () => qqChart(r.x, r.t));
      if (sh.density) addChart(g, `density_${r.t}`, () => densityChart(c.mean, c.sigmaOverall, r.usl, r.lsl, r.t));
      const cc = r.cc, H = r.hits;
      if (!cc) continue;
      if (cc.type === 'I-MR') {
        if (sh.xbar) addChart(g, `i_${r.t}`, () => ctrlChart(tr('I管理図（{0}）', r.t), tr('データ点'), tr('値'), cc.main, H.main));
        if (sh.r) addChart(g, `mr_${r.t}`, () => ctrlChart(tr('MR管理図（{0}）', r.t), tr('データ点（2番目以降）'), tr('移動範囲'), cc.range, H.range));
      } else {
        if (sh.xbar) addChart(g, `xbar_${r.t}`, () => ctrlChart(tr('X̄ 管理図（{0}）', r.t), tr('サブグループ番号'), tr('サブグループ平均'), cc.main, H.main));
        if (sh.r) addChart(g, `r_${r.t}`, () => ctrlChart(tr('R管理図（{0}）', r.t), tr('サブグループ番号'), tr('範囲'), cc.range, H.range));
        if (sh.s) addChart(g, `s_${r.t}`, () => ctrlChart(tr('s管理図（{0}）', r.t), tr('サブグループ番号'), tr('標準偏差'), cc.s, H.s));
      }
    }
    if (scroll) $('#capResult').scrollIntoView({ behavior: 'smooth' });
  }

  $('#dlCap').addEventListener('click', () => {
    const R = st.capResult; if (!R || !R.rows.length) { toast(tr('保存する結果がありません')); return; }
    const head = ['解析対象', 'サンプル数', '規格種別', '上限規格', '下限規格', '最大値', '最小値', '平均値', 'σ(群内)', 'σ(群内)の推定方法', '標準偏差(全体)',
      'Cp', 'Cpk', 'CPU', 'CPL', 'Pp', 'Pp_lower (95%)', 'Pp_upper (95%)', 'Ppk', 'Ppk_lower (95%, Bissell)', 'Ppk_upper (95%, Bissell)',
      '推定不良率 群内 上側 (ppm)', '推定不良率 群内 下側 (ppm)', '推定不良率 群内 合計 (ppm)', '推定不良率 群内 合計 (%)', '推定不良率 全体 上側 (ppm)', '推定不良率 全体 下側 (ppm)', '推定不良率 全体 合計 (ppm)', '推定不良率 全体 合計 (%)',
      '規格外れ 上側 (個)', '規格外れ 下側 (個)', '規格外れ (ppm)', '規格外れ (%)', 'サブグループ数', '管理図の異常 (件)', '判定に使った値', '判定', '必要データ数 (Ppk 95%下限 ≥ ○の基準)', '図面の表記', '基準値', '尖度', '歪度', 'Shapiro-Wilk p値'].map(h => tr(h));
    const toPct = v => v == null || !Number.isFinite(v) ? null : v / 1e4;
    const rows = R.rows.map(r => {
      const c = r.cap, pw = c.ppmWithin || {}, po = c.ppmOverall || {}, [j, used] = judgeValue(c, R.judge.basis), L = level(j, R.judge);
      return [r.t, c.n, r.type, r.usl, r.lsl, r.max, r.min, c.mean, c.sigmaWithin, c.sigmaWithinMethod, c.sigmaOverall,
        c.Cp, c.Cpk, c.Cpu, c.Cpl, c.Pp, c.PpCI[0], c.PpCI[1], c.Ppk, c.PpkCI[0], c.PpkCI[1],
        pw.upper, pw.lower, pw.total, toPct(pw.total), po.upper, po.lower, po.total, toPct(po.total), c.observed.upper, c.observed.lower, c.observed.ppm, toPct(c.observed.ppm),
        c.subgroups, R.rules ? r.hits.main.length + r.hits.range.length + r.hits.s.length : null, used, L ? L[1] : null, r.reqN,
        ((st.sameSpec ? st.spec[st.targets[0]] : st.spec[r.t]) || {}).draw || null, r.nominal, r.kurt, r.skew, r.sw ? r.sw.p : null];
    });
    const cond = [[tr('項目'), tr('値')], [tr('ファイル'), st.fileName], [tr('シート'), st.wb.sheets[st.sheet].name], [tr('計算対象の方向'), tr(st.dir)],
      [tr('サブグループ'), R.gb ? tr('「{0}」の値で分ける', R.gb) : tr('連続する{0}個ずつ', R.m)],
      [tr('全体の標準偏差'), R.ddof ? tr('標本標準偏差（n−1）') : tr('母集団標準偏差（n）')], [tr('判定に使う値'), BASIS[R.judge.basis]],
      [tr('判定基準'), tr('◎ {0}以上 ／ ○ {1}以上 ／ △ {2}以上', R.judge.ex, R.judge.gd, R.judge.wa)], [tr('管理図の異常判定ルール'), R.rules ? tr('JIS Z 9020-2の8ルール（R・MR・sは管理限界外のみ）') : tr('使わない')],
      [tr('作成'), new Date().toLocaleString(LOC)]];
    download(X.writeXlsx([{ name: tr('工程能力'), rows: [head, ...rows] }, { name: tr('ログ'), rows: [[tr('区分'), tr('内容')], ...R.log.map(([k, s]) => [{ info: tr('情報'), warn: tr('注意'), err: tr('エラー') }[k], s])] }, { name: tr('条件'), rows: cond }]),
      `${stamp()}_results.xlsx`, XLSX_TYPE);
  });

  $('#exportSettings').addEventListener('click', () => {
    const s = {
      schema_version: '1.0', exported_at: new Date().toISOString(), subgroup_size: st.subgroup, std_method: st.std,
      include_first_row: st.firstRowData, include_first_column: st.firstColData, calc_direction: st.dir,
      show_hist: st.show.hist, show_qq: st.show.qq, show_density: st.show.density, show_xbar: st.show.xbar, show_r: st.show.r, show_s: st.show.s,
      same_spec: st.sameSpec, selected_targets: st.targets,
      group_by: st.groupBy, run_rules: st.rules, judge_basis: st.judge.basis, judge_thresholds: [st.judge.ex, st.judge.gd, st.judge.wa],
      spec_table: st.targets.map((t, i) => { const sp = st.sameSpec ? st.spec[st.targets[0]] : st.spec[t]; return [t, String(sp.usl), String(sp.lsl), String(sp.draw || '')]; }),
    };
    download(JSON.stringify(s, null, 2), `${stamp()}_settings.json`, 'application/json');
  });
  $('#importSettings').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let s;
    try { s = JSON.parse(await f.text()); if (!s || typeof s !== 'object') throw new Error(); } catch (err) { toast(tr('設定ファイルを読み込めませんでした')); return; }
    if (s.subgroup_size >= 1 && s.subgroup_size <= 10) { st.subgroup = +s.subgroup_size; $('#subgroup').value = st.subgroup; }
    if (s.std_method) { st.std = s.std_method; segSet('#stdSeg', st.std); }
    for (const k of ['hist', 'qq', 'density', 'xbar', 'r', 's']) if (typeof s['show_' + k] === 'boolean') { st.show[k] = s['show_' + k]; $(`[data-show="${k}"]`).checked = st.show[k]; }
    st.firstRowData = !!s.include_first_row; st.firstColData = !!s.include_first_column; $('#firstRowData').checked = st.firstRowData; $('#firstColData').checked = st.firstColData;
    if (s.calc_direction) { st.dir = s.calc_direction; segSet('#dirSeg', st.dir); }
    st.sameSpec = !!s.same_spec; $('#sameSpec').checked = st.sameSpec;
    for (const row of s.spec_table || []) if (Array.isArray(row) && row.length >= 3) {
      const draw = String(row[3] ?? ''), pr = draw.trim() ? SP.parseTolerance(draw) : null;
      st.spec[String(row[0])] = { usl: String(row[1] ?? ''), lsl: String(row[2] ?? ''), draw, nominal: pr && !pr.error ? pr.nominal : null };
    }
    st.targets = (s.selected_targets || []).map(String);
    if (typeof s.group_by === 'string') st.groupBy = s.group_by;
    if (typeof s.run_rules === 'boolean') { st.rules = s.run_rules; $('#runRules').checked = st.rules; }
    if (BASIS[s.judge_basis]) { st.judge.basis = s.judge_basis; $('#judgeBasis').value = s.judge_basis; }
    if (Array.isArray(s.judge_thresholds) && s.judge_thresholds.length === 3 && s.judge_thresholds.every(Number.isFinite)) {
      [st.judge.ex, st.judge.gd, st.judge.wa] = s.judge_thresholds; $('#thEx').value = st.judge.ex; $('#thGd').value = st.judge.gd; $('#thWa').value = st.judge.wa;
    }
    if (st.wb) rebuild();
    const missing = (s.selected_targets || []).filter(t => !st.targets.includes(String(t)));
    toast(missing.length ? tr('設定を読み込みました（今のデータにない解析対象{0}件は外しました）', missing.length) : tr('設定を読み込みました'));
  });

  $('#runTest').addEventListener('click', () => {
    const a = $('#tA').value, b = $('#tB').value;
    if (!a || !b) { toast(tr('検定する対象を選んでください')); return; }
    if (a === b) { toast(tr('異なる2つの対象を選んでください')); return; }
    const ra = series(a), rb = series(b), log = [];
    const doF = $('#doF').checked, doT = $('#doT').checked, kind = $('#tKind').value, doOv = $('#doOverlay').checked, doCorr = $('#doCorr').checked;
    const alphaF = +$('#alphaF').value, alphaT = +$('#alphaT').value;
    if (!(alphaF > 0 && alphaF < 1) || !(alphaT > 0 && alphaT < 1)) { toast(tr('有意水準は0と1の間で入力してください')); return; }
    const pairs = []; for (let i = 0; i < Math.max(ra.length, rb.length); i++) if (ra[i] != null && rb[i] != null) pairs.push([ra[i], rb[i]]);
    const paired = doT && kind === 'paired';
    let x, y;
    if (paired) {
      x = pairs.map(p => p[0]); y = pairs.map(p => p[1]);
      log.push(['info', tr('対応ありのt検定のため、両方に値がある{0}組で計算します（F検定も同じ組で計算します）', pairs.length)]);
      if (pairs.length < 2) { toast(tr('対応ありのt検定に使える組が2組未満です')); return; }
    } else { x = ra.filter(v => v != null); y = rb.filter(v => v != null); }
    if (x.length < 2 || y.length < 2) { toast(tr('どちらかの対象のデータが2件未満です')); return; }
    const R = { a, b, kind, alphaF, alphaT, n1: x.length, n2: y.length, m1: S.mean(x), m2: S.mean(y), v1: S.variance(x), v2: S.variance(y), x, y, log };
    if (doF) {
      const f = S.fTest(x, y);
      if (!f) log.push(['warn', tr('分散が0のためF検定を行いません')]); else R.f = f;
    }
    if (doT) {
      const t = S.tTest(x, y, kind);
      if (!Number.isFinite(t.t)) log.push(['warn', tr('標準偏差が0のためt検定を行いません')]); else R.t = t;
    }
    if (doCorr) {
      if (pairs.length < 3) log.push(['warn', tr('両方に値がある組が3組未満のため、相関を計算しません')]);
      else { R.corr = S.correlation(pairs.map(p => p[0]), pairs.map(p => p[1])); R.corr.n = pairs.length; R.pairs = pairs; }
      if (!paired && (pairs.length < x.length || pairs.length < y.length)) log.push(['info', tr('相関は両方に値がある{0}組で計算しました', pairs.length)]);
    }
    R.overlay = doOv;
    st.testResult = R;
    renderTest();
  });

  const kindName = { paired: tr('対応あり'), pooled: tr('独立・分散が等しい'), welch: tr('独立・分散が異なる（Welch）') };
  function renderTest() {
    const R = st.testResult;
    $('#testResult').hidden = false;
    const card = (title, rows, verdict) => `<div class="res"><h3>${title}</h3>${verdict || ''}<dl class="kv">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('')}</dl></div>`;
    const vd = (p, a) => `<div class="verdict ${p < a ? 'sig' : 'nsig'}">${p < a ? tr('有意差あり') : tr('有意差なし')}<span class="hint">${tr('（有意水準{0}）', a)}</span></div>`;
    let h = card(tr('データ'), [[tr('n（{0}）', esc(R.a)), R.n1], [tr('n（{0}）', esc(R.b)), R.n2], [tr('平均1'), sig(R.m1)], [tr('平均2'), sig(R.m2)], [tr('分散1'), sig(R.v1, 4)], [tr('分散2'), sig(R.v2, 4)]]);
    if (R.f) h += card(tr('F検定（分散の比較）'), [[tr('F値'), fmt(R.f.F, 4)], [tr('自由度'), `(${R.f.dfn}, ${R.f.dfd})`], [tr('p値（両側）'), fmtP(R.f.p)]], vd(R.f.p, R.alphaF));
    if (R.t) h += card(tr('t検定（{0}）', kindName[R.kind]), [[tr('t値'), fmt(R.t.t, 4)], [tr('自由度'), R.kind === 'welch' ? fmt(R.t.df, 2) : R.t.df], [tr('p値（両側）'), fmtP(R.t.p)], [tr('平均の差（1−2）'), sig(R.m1 - R.m2)]], vd(R.t.p, R.alphaT));
    if (R.corr) h += card(tr('相関'), [[tr('相関係数r'), fmt(R.corr.r, 4)], [tr('決定係数R²'), fmt(R.corr.r2, 4)], [tr('回帰式'), `y = ${sig(R.corr.slope, 4)}x ${R.corr.intercept < 0 ? '−' : '+'} ${sig(Math.abs(R.corr.intercept), 4)}`], [tr('組数'), R.corr.n]]);
    $('#testCards').innerHTML = h;
    $('#testLog').innerHTML = R.log.map(([k, s]) => `<li class="${k}">${esc(s)}</li>`).join('');
    const g = $('#testCharts'); g.innerHTML = '';
    charts.splice(0, charts.length, ...charts.filter(c => c.div.isConnected));
    if (R.overlay) addChart(g, 'density_overlay', () => {
      const s1 = Math.sqrt(R.v1), s2 = Math.sqrt(R.v2);
      const lo = Math.min(...R.x, ...R.y), hi = Math.max(...R.x, ...R.y), pad = (hi - lo) * 0.1 || 1;
      const xs = []; for (let i = 0; i <= 200; i++) xs.push(lo - pad + (hi - lo + 2 * pad) * i / 200);
      return C.plot({ title: tr('正規分布の重ね描き'), xLabel: tr('値'), yLabel: tr('確率密度'), yZero: true,
        layers: [{ type: 'line', data: xs.map(v => [v, S.normPdf(v, R.m1, s1)]), color: 'var(--s1)', label: tr('{0}（μ={1}, σ={2}）', R.a, sig(R.m1, 4), sig(s1, 3)) },
          { type: 'line', data: xs.map(v => [v, S.normPdf(v, R.m2, s2)]), color: 'var(--s2)', label: tr('{0}（μ={1}, σ={2}）', R.b, sig(R.m2, 4), sig(s2, 3)) }] });
    });
    if (R.corr) addChart(g, 'scatter', () => {
      const xs = R.pairs.map(p => p[0]), ends = [Math.min(...xs), Math.max(...xs)];
      return C.plot({ title: tr('散布図（r = {0}, R² = {1}）', fmt(R.corr.r), fmt(R.corr.r2)), xLabel: R.a, yLabel: R.b,
        layers: [{ type: 'points', data: R.pairs, color: 'var(--s1)', label: tr('データ') },
          { type: 'line', data: ends.map(v => [v, R.corr.intercept + R.corr.slope * v]), color: 'var(--ng)', label: tr('回帰直線') }] });
    });
    if (R.t) addChart(g, 't_distribution', () => {
      const df = R.t.df, lo = Math.min(S.tPpf(0.001, df), R.t.t * 1.1), hi = Math.max(S.tPpf(0.999, df), R.t.t * 1.1);
      const pts = []; for (let i = 0; i <= 300; i++) { const v = lo + (hi - lo) * i / 300; pts.push([v, S.tPdf(v, df)]); }
      const crit = S.tPpf(1 - R.alphaT / 2, df);
      return C.plot({ title: tr('t分布（自由度{0}）', R.kind === 'welch' ? fmt(df, 2) : df), xLabel: tr('t値'), yLabel: tr('確率密度'), yZero: true, legend: false,
        layers: [{ type: 'area', data: pts, color: 'var(--s4)' },
          { type: 'vline', x: -crit, color: 'var(--muted)', dash: '5 4', text: tr('棄却限界 −{0}', fmt(crit)) }, { type: 'vline', x: crit, color: 'var(--muted)', dash: '5 4', text: tr('棄却限界{0}', fmt(crit)) },
          { type: 'vline', x: R.t.t, color: 'var(--ng)', width: 2, text: tr('t = {0}（p = {1}）', fmt(R.t.t), fmtP(R.t.p)) }] });
    });
    if (R.f) addChart(g, 'f_distribution', () => {
      const { F, dfn, dfd } = R.f, hi = Math.max(S.fPpf(0.999, dfn, dfd), F * 1.1);
      const pts = []; for (let i = 1; i <= 300; i++) { const v = hi * i / 300; pts.push([v, S.fPdf(v, dfn, dfd)]); }
      const crit = S.fPpf(1 - R.alphaF / 2, dfn, dfd);
      return C.plot({ title: tr('F分布（自由度{0}, {1}）', dfn, dfd), xLabel: tr('F値'), yLabel: tr('確率密度'), yZero: true, legend: false, x: [0, hi],
        layers: [{ type: 'area', data: pts, color: 'var(--s2)' },
          { type: 'vline', x: crit, color: 'var(--muted)', dash: '5 4', text: tr('棄却限界{0}', fmt(crit)) },
          { type: 'vline', x: F, color: 'var(--ng)', width: 2, text: tr('F = {0}（p = {1}）', fmt(F), fmtP(R.f.p)) }] });
    });
    $('#testResult').scrollIntoView({ behavior: 'smooth' });
  }
  $('#dlTest').addEventListener('click', () => {
    const R = st.testResult; if (!R) return;
    const row = { '検定対象1': R.a, '検定対象2': R.b, 'サンプル数1': R.n1, 'サンプル数2': R.n2, '平均1': R.m1, '平均2': R.m2, '分散1': R.v1, '分散2': R.v2 };
    if (R.f) Object.assign(row, { 'F値': R.f.F, '自由度 (F検定)': `(${R.f.dfn}, ${R.f.dfd})`, 'P値 (F検定)': R.f.p, '判定 (F検定)': R.f.p < R.alphaF ? tr('有意差あり') : tr('有意差なし') });
    if (R.t) Object.assign(row, { 't検定の種類': kindName[R.kind], 't値': R.t.t, '自由度 (t検定)': R.t.df, 'P値 (t検定)': R.t.p, '判定 (t検定)': R.t.p < R.alphaT ? tr('有意差あり') : tr('有意差なし') });
    if (R.corr) Object.assign(row, { '相関係数': R.corr.r, '決定係数': R.corr.r2, '回帰 傾き': R.corr.slope, '回帰 切片': R.corr.intercept });
    download(X.writeXlsx([{ name: tr('検定結果'), rows: [Object.keys(row).map(k => tr(k)), Object.values(row)] }]), `${stamp()}_stat_test_results.xlsx`, XLSX_TYPE);
  });

  const ATTR = {
    p: { name: tr('p管理図（不良率）'), d: tr('不良数'), n: tr('検査数'), y: tr('不良率'), hint: tr('群ごとの不良率 = 不良数 ÷ 検査数 を打点します。検査数が群ごとに違ってもよく、管理限界は群ごとの検査数で変わります。') },
    np: { name: tr('np管理図（不良数）'), d: tr('不良数'), n: tr('検査数'), y: tr('不良数'), hint: tr('不良数をそのまま打点します。検査数がすべての群で同じときに使います（違うときはp管理図）。') },
    u: { name: tr('u管理図（単位あたりの欠点数）'), d: tr('欠点数'), n: tr('単位数'), y: tr('単位あたりの欠点数'), hint: tr('単位あたりの欠点数 = 欠点数 ÷ 単位数（面積・長さ・台数など）を打点します。単位数が群ごとに違ってもよく、管理限界は単位数で変わります。') },
    c: { name: tr('c管理図（欠点数）'), d: tr('欠点数'), n: '', y: tr('欠点数'), hint: tr('欠点数をそのまま打点します。調べる大きさ（面積・台数など）がすべての群で同じときに使います（違うときはu管理図）。') },
  };
  st.attr = { kind: 'p', d: '', n: '', nConst: '', rules: true };
  function renderAttrSetup() {
    const L = labels(), A = st.attr, has = !!st.table && L.length > 0;
    $('#attrNoData').hidden = has; $('#attrForm').hidden = !has;
    if (!has) return;
    const guess = re => L.find(l => re.test(l)) || '';
    if (!L.includes(A.d)) A.d = guess(/不良|欠点|NG|不合格|defect/i) || L[0];
    if (A.n && !L.includes(A.n)) A.n = '';
    if (!A.n && A.nConst === '') A.n = guess(/検査|サンプル|数量|個数|単位|^n$|size/i);
    if (A.n === A.d) A.n = '';
    $('#attrD').innerHTML = L.map(l => `<option${l === A.d ? ' selected' : ''}>${esc(l)}</option>`).join('');
    $('#attrN').innerHTML = `<option value="">${esc(tr('一定の値を入れる'))}</option>` + L.map(l => `<option value="${esc(l)}"${l === A.n ? ' selected' : ''}>${esc(l)}</option>`).join('');
    syncAttrUi();
  }
  function syncAttrUi() {
    const A = st.attr, K = ATTR[A.kind];
    segSet('#attrKind', A.kind);
    $('#attrDLbl').textContent = cap1(tr(st.dir === '列方向' ? '{0}の列' : '{0}の行', K.d));
    $('#attrNLbl').textContent = cap1(K.n); $('#attrNConstLbl').textContent = cap1(tr('{0}（一定）', K.n));
    $('#attrNField').hidden = A.kind === 'c';
    $('#attrNConstField').hidden = A.kind === 'c' || !!A.n;
    $('#attrNConst').value = A.nConst;
    $('#attrKindHint').innerHTML = `<strong>${esc(K.name)}</strong>${esc(tr('：{0}', K.hint))}`;
  }
  segInit('#attrKind', v => { st.attr.kind = v; syncAttrUi(); });
  $('#attrD').addEventListener('change', e => { st.attr.d = e.target.value; });
  $('#attrN').addEventListener('change', e => { st.attr.n = e.target.value; syncAttrUi(); });
  $('#attrNConst').addEventListener('input', e => { st.attr.nConst = e.target.value; });
  $('#attrRules').addEventListener('change', e => { st.attr.rules = e.target.checked; });

  const attrFmt = (kind, v) => v == null || !Number.isFinite(v) ? '―' : kind === 'p' ? `${sig(v * 100, 4)} %` : sig(v, 4);
  const range = (kind, a) => { const lo = Math.min(...a), hi = Math.max(...a); return Math.abs(hi - lo) < 1e-12 * Math.max(1, Math.abs(hi)) ? attrFmt(kind, lo) : tr('{0} 〜 {1}', attrFmt(kind, lo), attrFmt(kind, hi)); };

  $('#runAttr').addEventListener('click', () => {
    const A = st.attr, K = ATTR[A.kind], log = [];
    const err = msg => { $('#attrResult').hidden = false; $('#attrKv').innerHTML = ''; $('#attrHits').innerHTML = ''; $('#attrCharts').innerHTML = ''; $('#attrLog').innerHTML = `<li class="err">${esc(msg)}</li>`; st.attrResult = null; };
    if (!st.table) return err(tr('データを読み込んでください。'));
    const dRaw = series(A.d);
    let nRaw;
    if (A.kind === 'c') nRaw = dRaw.map(() => 1);
    else if (A.n) nRaw = series(A.n);
    else {
      const c = toNum(A.nConst);
      if (!(c > 0)) return err(tr('{0}の列を選ぶか、一定の{0}を入れてください。', low1(K.n)));
      nRaw = dRaw.map(() => c);
    }
    const d = [], n = [], rowNo = [];
    let skipped = 0;
    for (let i = 0; i < dRaw.length; i++) {
      if (dRaw[i] == null && nRaw[i] == null) continue;
      if (dRaw[i] == null || nRaw[i] == null) { skipped++; continue; }
      d.push(dRaw[i]); n.push(nRaw[i]); rowNo.push(i);
    }
    if (skipped) log.push(['warn', cap1(tr('{0}か{1}が空欄の{2}群を除きました。', low1(K.d), low1(K.n || tr('値')), skipped))]);
    if (d.length < 2) return err(tr('群が2つ以上必要です。'));
    let names = st.dir === '列方向' ? st.table.rowLabels : st.table.colLabels;
    if (names.every(v => /^\d+$/.test(String(v)))) {
      const txt = labels().find(l => { const raw = seriesRaw(l); return raw.some(v => v != null) && raw.every(v => v == null || toNum(v) == null); });
      if (txt) names = seriesRaw(txt).map(v => v == null ? '' : String(v));
      else names = names.map(() => '');
    }
    const name = i => names[rowNo[i]] || grpName(i);
    for (let i = 0; i < d.length; i++) {
      if (!(Number.isInteger(d[i]) && d[i] >= 0)) return err(tr('{0}の{1}「{2}」は0以上の整数ではありません。', name(i), low1(K.d), num(d[i])));
      if (A.kind !== 'c' && !(n[i] > 0)) return err(tr('{0}の{1}「{2}」は正の値ではありません。', name(i), low1(K.n), num(n[i])));
      if ((A.kind === 'p' || A.kind === 'np') && !Number.isInteger(n[i])) return err(tr('{0}の検査数「{1}」は整数ではありません。', name(i), num(n[i])));
      if ((A.kind === 'p' || A.kind === 'np') && d[i] > n[i]) return err(tr('{0}の不良数が検査数より多くなっています。', name(i)));
    }
    if (A.kind === 'np' && n.some(v => v !== n[0])) return err(tr('検査数が群ごとに違うのでnp管理図は使えません。p管理図を選んでください。'));
    const c = S.attrChart(A.kind, d, A.kind === 'c' ? null : n);
    if (!c) return err(A.kind === 'p' && d.every((v, i) => v === n[i]) ? tr('すべて不良なので管理図を描けません。') : cap1(tr('{0}がすべて0なので管理図を描けません（中心線が0になり、管理限界が決まりません）。', K.d)));
    if (A.kind === 'p' || A.kind === 'np') {
      const pb = A.kind === 'p' ? c.center : c.pbar, mn = Math.min(...n);
      if (mn * pb < 5) log.push(['warn', tr('検査数 × 平均の不良率（最小{0}）が5未満です。不良数の分布が左右非対称になるので、正規近似の管理限界と異常判定ルールは目安として見てください。', sig(mn * pb, 3))]);
    } else if (A.kind === 'c' ? c.center < 5 : Math.min(...n) * c.center < 5) {
      log.push(['warn', tr('欠点数の平均が5未満です。欠点数の分布が左右非対称になるので、正規近似の管理限界と異常判定ルールは目安として見てください。')]);
    }
    if (c.lcl.some(v => v === 0)) log.push(['info', tr(A.kind === 'c' || A.kind === 'u' ? '下側管理限界が0になる群があります。その群では、欠点の減少（改善）を管理限界外として検出できません。' : '下側管理限界が0になる群があります。その群では、不良の減少（改善）を管理限界外として検出できません。')]);
    const hits = A.rules ? S.runRules(c) : S.runRules(c, [1]);
    st.attrResult = { kind: A.kind, c, d, n, names: d.map((_, i) => name(i)), hits, rules: A.rules, dLabel: A.d, nLabel: A.kind === 'c' ? '' : (A.n || tr('一定{0}', num(n[0]))), log };
    renderAttr();
  });
  function renderAttr() {
    const R = st.attrResult, c = R.c, K = ATTR[R.kind];
    $('#attrResult').hidden = false;
    const out = c.points.filter((v, i) => v > c.ucl[i] + 1e-12 || v < c.lcl[i] - 1e-12).length;
    const kv = [[tr('管理図'), K.name], [tr('群の数'), c.points.length]];
    if (R.kind !== 'c') kv.push([cap1(tr('{0}の合計', low1(K.n))), num(c.sumN)]);
    kv.push([cap1(tr('{0}の合計', low1(K.d))), num(c.sumD)], [tr('中心線CL'), attrFmt(R.kind, c.center)], ['UCL', range(R.kind, c.ucl)], ['LCL', range(R.kind, c.lcl)], [tr('管理限界外の群'), out]);
    if (R.kind === 'np') kv.push([tr('平均の不良率'), `${sig(c.pbar * 100, 4)} %`]);
    $('#attrKv').innerHTML = kv.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('');
    const nm = i => R.names[i] && R.names[i] !== grpName(i) ? tr('{0}（{1}）', i + 1, R.names[i]) : String(i + 1);
    $('#attrHits').innerHTML = R.hits.map(h => `<li>! ${esc(tr('ルール{0}：{1}　群{2}', h.rule, tr(h.text), h.from === h.to ? nm(h.from) : tr('{0}〜{1}', nm(h.from), nm(h.to))))}</li>`).join('');
    const log = R.log.slice();
    if (!R.hits.length) log.push(['info', R.rules ? tr('異常判定ルールに当てはまる点はありません。') : tr('管理限界の外に出た点はありません。')]);
    if (R.kind === 'p' || R.kind === 'u') log.push(['info', tr('管理限界は群ごとの{0}で変わります（{0}が少ない群ほど広い）。', low1(K.n))]);
    $('#attrLog').innerHTML = log.map(([k, s]) => `<li class="${k}">${esc(s)}</li>`).join('');
    const g = $('#attrCharts'); g.innerHTML = '';
    charts.splice(0, charts.length, ...charts.filter(x => x.div.isConnected));
    addChart(g, `${R.kind}_chart`, () => {
      const scale = R.kind === 'p' ? 100 : 1;
      const cs = { ...c, points: c.points.map(v => v * scale), cl: c.cl.map(v => v * scale), ucl: c.ucl.map(v => v * scale), lcl: c.lcl.map(v => v * scale) };
      return ctrlChart(K.name, tr('群の番号'), R.kind === 'p' ? tr('不良率 [%]') : cap1(K.y), cs, R.hits, tr('群ごとの{0}', low1(K.n)));
    });
    $('#attrResult').scrollIntoView({ behavior: 'smooth' });
  }
  $('#printAttr').addEventListener('click', () => window.print());
  $('#dlAttr').addEventListener('click', () => {
    const R = st.attrResult; if (!R) return;
    const K = ATTR[R.kind], c = R.c;
    const judge = i => {
      const r = R.hits.filter(h => h.ends.includes(i)).map(h => tr('ルール{0}', h.rule));
      return r.join(tr('・'));
    };
    const head = [tr('群の番号'), tr('群の名前'), cap1(K.d), ...(R.kind === 'c' ? [] : [cap1(K.n)]), cap1(K.y), tr('中心線'), 'UCL', 'LCL', tr('異常判定')];
    const rows = c.points.map((v, i) => [i + 1, R.names[i] ?? '', R.d[i], ...(R.kind === 'c' ? [] : [R.n[i]]), v, c.cl[i], c.ucl[i], c.lcl[i], judge(i)]);
    const cond = [[tr('項目'), tr('値')], [tr('管理図'), K.name], [cap1(tr('{0}の列', K.d)), R.dLabel], ...(R.kind === 'c' ? [] : [[cap1(K.n), R.nLabel]]), [tr('異常判定ルール'), R.rules ? tr('JIS Z 9020-2の8ルール') : tr('管理限界外のみ')]];
    download(X.writeXlsx([{ name: tr('管理図'), rows: [head, ...rows] }, { name: tr('条件'), rows: cond }]), `${stamp()}_${R.kind}_chart.xlsx`, XLSX_TYPE);
  });

  st.prop = [{ name: '', n: '', x: '' }, { name: '', n: '', x: '' }];
  const delBtn = i => `<button class="btn small" type="button" data-del="${i}" aria-label="${esc(tr('群{0}を削除', i + 1))}">${esc(tr('削除'))}</button>`;
  function renderPropRows() {
    $('#propBody').innerHTML = st.prop.map((r, i) =>
      `<tr><td class="l"><input type="text" data-i="${i}" data-k="name" value="${esc(r.name)}" placeholder="${esc(grpName(i))}" aria-label="${esc(tr('群{0}の名前', i + 1))}"></td>` +
      `<td><input class="num" type="text" inputmode="numeric" data-i="${i}" data-k="n" value="${esc(r.n)}" aria-label="${esc(tr('群{0}の検査数', i + 1))}"></td>` +
      `<td><input class="num" type="text" inputmode="numeric" data-i="${i}" data-k="x" value="${esc(r.x)}" aria-label="${esc(tr('群{0}の不良数', i + 1))}"></td>` +
      `<td>${st.prop.length > 2 ? delBtn(i) : ''}</td></tr>`).join('');
  }
  renderPropRows();
  $('#propBody').addEventListener('input', e => { const t = e.target; if (t.dataset.i == null) return; st.prop[+t.dataset.i][t.dataset.k] = t.value; t.classList.remove('bad'); });
  $('#propBody').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (!b) return; st.prop.splice(+b.dataset.del, 1); renderPropRows(); });
  $('#propBody').addEventListener('paste', e => {
    const t = e.target; if (t.dataset.i == null) return;
    const txt = (e.clipboardData || window.clipboardData).getData('text');
    if (!/[\t\n]/.test(txt.trim())) return;
    e.preventDefault(); e.stopPropagation();
    const lines = txt.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '').map(l => l.split('\t'));
    const keys = ['name', 'n', 'x'], c0 = keys.indexOf(t.dataset.k);
    let r0 = +t.dataset.i;
    if (lines.length > 1 && c0 === 0 && lines[0].length >= 2 && toNum(lines[0][1]) == null) lines.shift();
    lines.forEach((cells, j) => {
      const r = r0 + j;
      while (st.prop.length <= r) st.prop.push({ name: '', n: '', x: '' });
      cells.forEach((v, k) => { if (c0 + k < 3) st.prop[r][keys[c0 + k]] = v.trim(); });
    });
    renderPropRows();
  }, true);
  $('#propAdd').addEventListener('click', () => { st.prop.push({ name: '', n: '', x: '' }); renderPropRows(); });
  $('#propExample').addEventListener('click', () => {
    st.prop = [{ name: tr('変更前'), n: '300', x: '12' }, { name: tr('変更後'), n: '310', x: '4' }];
    renderPropRows();
  });
  $('#runProp').addEventListener('click', () => {
    const alpha = +$('#propAlpha').value, log = [];
    const err = msg => { $('#propResult').hidden = false; $('#propTable').innerHTML = ''; $('#propCards').innerHTML = ''; $('#propCharts').innerHTML = ''; $('#propLog').innerHTML = `<li class="err">${esc(msg)}</li>`; st.propResult = null; };
    const groups = [];
    let bad = null;
    st.prop.forEach((r, i) => {
      if (String(r.n).trim() === '' && String(r.x).trim() === '') return;
      const n = toNum(r.n), x = toNum(r.x);
      const mark = k => { const el = $(`#propBody input[data-i="${i}"][data-k="${k}"]`); if (el) el.classList.add('bad'); };
      if (!(Number.isInteger(n) && n > 0)) { mark('n'); bad = bad || tr('群{0}の検査数は1以上の整数で入れてください。', i + 1); return; }
      if (!(Number.isInteger(x) && x >= 0 && x <= n)) { mark('x'); bad = bad || tr('群{0}の不良数は0以上・検査数以下の整数で入れてください。', i + 1); return; }
      groups.push({ name: String(r.name).trim() || grpName(i), n, x });
    });
    if (bad) return err(bad);
    if (groups.length < 2) return err(tr('2つ以上の群に検査数と不良数を入れてください。'));
    groups.forEach(g => { g.p = g.x / g.n; g.ci = S.propCI(g.x, g.n, alpha); });
    const R = { groups, alpha, log };
    if (groups.length === 2) {
      const [a, b] = groups;
      R.two = S.twoProp(a.x, a.n, b.x, b.n, alpha);
      if (a.x + b.x === 0) return err(tr('どちらの群も不良が0個なので比較できません。'));
      if (a.x + b.x === a.n + b.n) return err(tr('どちらの群もすべて不良なので比較できません。'));
      R.useFisher = R.two.minExpected < 5;
      log.push(R.useFisher ? ['warn', tr('期待度数の最小が{0}で5未満なので、正規近似のz検定は使わず、Fisherの正確検定で判定しました。', sig(R.two.minExpected, 3))]
        : ['info', tr('期待度数の最小は{0}で5以上なので、z検定で判定しました（Fisherの正確検定も参考に表示）。', sig(R.two.minExpected, 3))]);
    } else {
      R.chi = S.propChi2(groups.map(g => g.x), groups.map(g => g.n));
      if (!R.chi) return err(tr('すべての群で不良が0個（またはすべて不良）なので比較できません。'));
      if (R.chi.smallCells) log.push(['warn', tr('期待度数が5未満の欄が{0} / {1}あります（最小{2}）。χ² 検定の近似が悪くなるので、群をまとめるか、検査数を増やしてください。', R.chi.smallCells, R.chi.cells, sig(R.chi.minExpected, 3))]);
    }
    st.propResult = R;
    renderProp();
  });
  const pct = (v, d = 4) => v == null || !Number.isFinite(v) ? '―' : `${sig(v * 100, d)} %`;
  function renderProp() {
    const R = st.propResult, cl = Math.round((1 - R.alpha) * 100);
    $('#propResult').hidden = false;
    $('#propTable').innerHTML = `<table><thead><tr><th class="l">${tr('群')}</th><th>${tr('検査数')}</th><th>${tr('不良数')}</th><th>${tr('不良率')}</th><th>${tr('{0}%信頼区間（下限）', cl)}</th><th>${tr('{0}%信頼区間（上限）', cl)}</th></tr></thead><tbody>` +
      R.groups.map(g => `<tr><td class="l">${esc(g.name)}</td><td class="num">${g.n}</td><td class="num">${g.x}</td><td class="num">${pct(g.p)}</td><td class="num">${pct(g.ci[0])}</td><td class="num">${pct(g.ci[1])}</td></tr>`).join('') + '</tbody></table>';
    const card = (title, rows, verdict) => `<div class="res"><h3>${title}</h3>${verdict || ''}<dl class="kv">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('')}</dl></div>`;
    const vd = (p, a, used = true) => used ? `<div class="verdict ${p < a ? 'sig' : 'nsig'}">${p < a ? tr('差がある') : tr('差があるとは言えない')}<span class="hint">${tr('（有意水準{0}）', a)}</span></div>` : `<div class="hint">${tr('参考（判定には使っていません）')}</div>`;
    let h = '';
    if (R.two) {
      const T = R.two, [a, b] = R.groups;
      h += card(tr('不良率の差'), [[tr('差（{0} − {1}）', esc(a.name), esc(b.name)), pct(T.diff)], [tr('{0}%信頼区間', cl), tr('{0} 〜 {1}', pct(T.diffCI[0]), pct(T.diffCI[1]))], [tr('併合した不良率'), pct(T.pooled)]]);
      h += card(tr('z検定（正規近似）'), [[tr('z値'), fmt(T.z, 4)], [tr('p値（両側）'), fmtP(T.pZ)]], vd(T.pZ, R.alpha, !R.useFisher));
      h += card(tr('Fisherの正確検定'), [[tr('p値（両側）'), fmtP(T.pFisher)]], vd(T.pFisher, R.alpha, R.useFisher));
    } else {
      const T = R.chi;
      h += card(tr('χ² 検定（{0}群の一様性）', R.groups.length), [[tr('χ² 値'), fmt(T.chi2, 4)], [tr('自由度'), T.df], [tr('p値'), fmtP(T.p)], [tr('全体の不良率'), pct(T.pooled)]], vd(T.p, R.alpha));
    }
    $('#propCards').innerHTML = h;
    const log = R.log.slice();
    log.push(['info', R.two ? tr('各群の信頼区間はClopper-Pearson法（正確法）、差の信頼区間はNewcombeの方法（Wilson区間の組み合わせ）です。') : tr('各群の信頼区間はClopper-Pearson法（正確法）です。')]);
    if (!R.two) log.push(['info', tr('3群以上のχ² 検定は「どこかの群に差がある」かを見るものです。どの群とどの群に差があるかは、2群ずつ比べてください（何度も比べると、偶然の差を差と判定しやすくなる点に注意）。')]);
    $('#propLog').innerHTML = log.map(([k, s]) => `<li class="${k}">${esc(s)}</li>`).join('');
    const g = $('#propCharts'); g.innerHTML = '';
    charts.splice(0, charts.length, ...charts.filter(x => x.div.isConnected));
    addChart(g, 'proportions', () => {
      const layers = R.groups.map((q, i) => ({ type: 'line', data: [[i + 1, q.ci[0] * 100], [i + 1, q.ci[1] * 100]], color: 'var(--s1)', width: 3 }));
      layers.push({ type: 'points', data: R.groups.map((q, i) => [i + 1, q.p * 100]), color: 'var(--ng)', r: 4.5, label: tr('不良率') });
      const pooled = R.two ? R.two.pooled : R.chi.pooled;
      layers.push({ type: 'hline', y: pooled * 100, color: 'var(--muted)', dash: '5 4', text: tr('全体{0}', pct(pooled, 3)) });
      layers.push({ type: 'line', data: [], color: 'var(--s1)', width: 3, label: tr('{0}%信頼区間', cl) });
      const k = R.groups.length;
      const xl = R.groups.map((q, i) => `${i + 1}: ${q.name}`).join(tr('　'));
      return C.plot({ title: tr('群ごとの不良率'), xLabel: xl.length <= 60 ? xl : tr('群の番号（名前は上の表のとおり）'), yLabel: tr('不良率 [%]'), yZero: true, x: [0.5, k + 0.5], xTicks: R.groups.map((q, i) => i + 1), layers });
    });
    $('#propResult').scrollIntoView({ behavior: 'smooth' });
  }
  $('#printProp').addEventListener('click', () => window.print());
  $('#dlProp').addEventListener('click', () => {
    const R = st.propResult; if (!R) return;
    const cl = Math.round((1 - R.alpha) * 100);
    const g = [[tr('群'), tr('検査数'), tr('不良数'), tr('不良率'), tr('{0}%信頼区間 下限', cl), tr('{0}%信頼区間 上限', cl)], ...R.groups.map(q => [q.name, q.n, q.x, q.p, q.ci[0], q.ci[1]])];
    const t = [[tr('項目'), tr('値')]];
    if (R.two) {
      const T = R.two;
      t.push([tr('不良率の差'), T.diff], [tr('差の{0}%信頼区間 下限', cl), T.diffCI[0]], [tr('差の{0}%信頼区間 上限', cl), T.diffCI[1]], [tr('z値'), T.z], [tr('P値 (z検定)'), T.pZ], [tr('P値 (Fisherの正確検定)'), T.pFisher],
        [tr('判定に使った検定'), R.useFisher ? tr('Fisherの正確検定') : tr('z検定')], [tr('判定'), (R.useFisher ? T.pFisher : T.pZ) < R.alpha ? tr('差がある') : tr('差があるとは言えない')]);
    } else {
      const T = R.chi;
      t.push([tr('χ²値'), T.chi2], [tr('自由度'), T.df], [tr('P値 (χ²検定)'), T.p], [tr('判定'), T.p < R.alpha ? tr('差がある') : tr('差があるとは言えない')]);
    }
    t.push([tr('有意水準'), R.alpha]);
    download(X.writeXlsx([{ name: tr('群ごと'), rows: g }, { name: tr('検定'), rows: t }]), `${stamp()}_proportion_test.xlsx`, XLSX_TYPE);
  });

  let themeBeforePrint = null;
  window.addEventListener('beforeprint', () => {
    themeBeforePrint = document.documentElement.getAttribute('data-theme');
    document.documentElement.dataset.theme = 'light'; redrawCharts();
  });
  window.addEventListener('afterprint', () => {
    if (themeBeforePrint == null) document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = themeBeforePrint;
    redrawCharts();
  });
  $('#printCap').addEventListener('click', () => window.print());
  $('#printTest').addEventListener('click', () => window.print());

  const GRID_KEY = 'cpk-calc-grid-v1', SRC_KEY = 'cpk-calc-src';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };
  st.src = 'file';
  let fileState = null;
  const knownCols = new Set();
  const grid = G.create($('#gridWrap'), {
    onChange: () => { gridChangedSoon(); },
    onRename: (oldName, newName) => {
      if (!oldName || oldName === newName) return;
      if (st.spec[oldName] && !st.spec[newName]) { st.spec[newName] = st.spec[oldName]; delete st.spec[oldName]; }
      st.targets = st.targets.map(t => t === oldName ? newName : t);
      if (st.groupBy === oldName) st.groupBy = newName;
      if (knownCols.has(oldName)) { knownCols.delete(oldName); knownCols.add(newName); }
    },
  });
  function gridToWb() {
    st.wb = { sheets: [{ name: tr('直接入力'), cells: grid.toCells() }] };
    st.fileName = tr('画面で入力したデータ'); st.sheet = 0;
    st.firstRowData = false; st.firstColData = true; st.dir = '列方向';
  }
  function autoTargets() {
    grid.model.cols.forEach((col, c) => {
      const name = String(col.name).trim(); if (!name || col.type !== 'num' || knownCols.has(name)) return;
      const n = grid.model.rows.filter(r => G.toNum(r[c]) != null).length;
      if (n >= 2) { knownCols.add(name); if (!st.targets.includes(name)) st.targets.push(name); }
    });
  }
  let gridTimer = null, saveTimer = null, liveTimer = null;
  function gridChangedSoon() {
    clearTimeout(gridTimer);
    gridTimer = setTimeout(() => { if (st.src !== 'grid') return; gridToWb(); autoTargets(); rebuild(); saveGridSoon(); liveSoon(); }, 250);
  }
  function saveGridSoon() {
    if (st.src !== 'grid') return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const labels = grid.model.cols.map(c => String(c.name).trim());
      const spec = {}; for (const l of labels) if (st.spec[l]) spec[l] = st.spec[l];
      const ok = store.set(GRID_KEY, { model: grid.model, spec, targets: st.targets, known: [...knownCols], sameSpec: st.sameSpec, savedAt: new Date().toISOString() });
      $('#gSaved').textContent = ok ? tr('自動保存しました（{0}）', new Date().toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit', second: '2-digit' })) : tr('このブラウザでは保存できません（プライベートモードなど）');
    }, 400);
  }
  function liveSoon() {
    if (st.src !== 'grid' || !$('#liveUpdate').checked || !st.capResult) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => runCap({ quiet: true }), 600);
  }
  function setSource(src, { silent = false } = {}) {
    if (src === st.src) return;
    if (src === 'grid') {
      fileState = { wb: st.wb, fileName: st.fileName, sheet: st.sheet, firstRowData: st.firstRowData, firstColData: st.firstColData, dir: st.dir, targets: st.targets };
      st.src = 'grid';
      const saved = store.get(GRID_KEY);
      if (saved && saved.model && !grid.hasData()) {
        grid.set(saved.model);
        Object.assign(st.spec, saved.spec || {});
        st.targets = saved.targets || [];
        (saved.known || []).forEach(k => knownCols.add(k));
        st.sameSpec = !!saved.sameSpec; $('#sameSpec').checked = st.sameSpec;
        if (!silent && grid.hasData()) toast(tr('前回入力したデータを読み込みました'));
      } else { grid.render(); st.targets = []; }
      gridToWb(); autoTargets();
    } else {
      st.src = 'file';
      if (fileState) Object.assign(st, fileState); else { st.wb = null; st.targets = []; }
      $('#firstRowData').checked = st.firstRowData; $('#firstColData').checked = st.firstColData; segSet('#dirSeg', st.dir);
    }
    segSet('#srcSeg', src);
    $('#srcFile').hidden = src !== 'file'; $('#srcGrid').hidden = src !== 'grid';
    store.set(SRC_KEY, src);
    st.capResult = null; $('#capResult').hidden = true;
    if (st.wb) rebuild(); else { $('#capSetup').hidden = $('#capOpts').hidden = $('#testSetup').hidden = true; }
  }
  segInit('#srcSeg', v => setSource(v));
  $('#gAddCol').addEventListener('click', () => grid.addCol());
  $('#gAddRows').addEventListener('click', () => grid.addRows(10));
  $('#gClear').addEventListener('click', () => {
    if (grid.hasData() && !confirm(tr('入力した値と項目名をすべて消去します。よろしいですか？（元に戻せません）'))) return;
    grid.model.cols.forEach(c => { delete st.spec[String(c.name).trim()]; });
    st.targets = []; knownCols.clear(); st.capResult = null; $('#capResult').hidden = true;
    grid.clear();
  });
  $('#gSave').addEventListener('click', () => {
    if (!grid.hasData()) { toast(tr('保存するデータがありません')); return; }
    download(X.writeXlsx([{ name: tr('測定値'), rows: grid.toRows() }]), `${stamp()}_${safeName(tr('測定値'))}.xlsx`, XLSX_TYPE);
  });

  function renderPlanner() {
    const c = parseFloat($('#pnC').value), t = parseFloat($('#pnT').value), a = parseFloat($('#pnA').value);
    const out = $('#pnOut');
    if (!(c > 0) || !(t > 0)) { out.innerHTML = `<span class="hint">${tr('見込みのPpkと示したい値を入れてください')}</span>`; return; }
    const n = S.requiredN(c, t, a);
    let h = n == null
      ? `<div><span class="big">${tr('届きません')}</span>${esc(tr('　見込みのPpk（{0}）が示したい値（{1}）以下のため、データを増やしても下限は{1}以上になりません。', c, t))}</div>`
      : `<div>${tr('必要なデータ数：')}<span class="big">${n.toLocaleString(LOC)}</span>${tr(' 個　')}<span class="hint">${esc(tr('（Ppkが{0}のとき、{1}%信頼区間の下限が{2}以上になる最小の数）', c, Math.round((1 - a) * 100), t))}</span></div>`;
    let cs = [1.4, 1.5, 1.67, 1.8, 2.0, 2.33, 2.5, 3.0].filter(v => v > t + 1e-9).slice(0, 6);
    if (cs.length < 3) cs = [1.1, 1.2, 1.33, 1.5].map(k => +(t * k).toFixed(2));
    h += `<table><thead><tr><th class="l">${tr('見込みのPpk')}</th>` + cs.map(v => `<th>${v.toFixed(2)}</th>`).join('') + `</tr></thead><tbody><tr><td class="l">${tr('必要なデータ数')}</td>` +
      cs.map(v => `<td class="num">${(S.requiredN(v, t, a) ?? '―').toLocaleString(LOC)}</td>`).join('') + '</tr></tbody></table>';
    out.innerHTML = h;
  }
  ['#pnC', '#pnT', '#pnA'].forEach(id => $(id).addEventListener('input', renderPlanner));
  renderPlanner();

  applyTheme(theme);
  if (store.get(SRC_KEY) === 'grid') setSource('grid', { silent: false });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(new URL('sw.js', BASE)).catch(() => {});
})();
