(function (root) {
  'use strict';
  // 画面の文は I18N.t（js/i18n.js）で英語にする。Node のテストでは日本語のまま
  const tr = (root.I18N && root.I18N.t) || ((s, ...a) => s.replace(/\{(\d+)\}/g, (m, i) => (a[i] === undefined ? m : String(a[i]))));

  function normalize(s) {
    return String(s)
      .replace(/[０-９．＋－，（）／]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
      .replace(/[−–—‐ー―]/g, '-').replace(/[～〜~]/g, '~').replace(/[≦≤]/g, '<=').replace(/[≧≥]/g, '>=')
      .replace(/[±]/g, '±').replace(/㎜|mm/gi, '').replace(/　/g, ' ').trim();
  }
  const decimals = s => { const m = String(s).match(/\.(\d+)/); return m ? m[1].length : 0; };
  const round = (v, d) => +v.toFixed(Math.min(12, d));
  const NUM = '[+-]?(?:\\d+\\.?\\d*|\\.\\d+)';

  function parseTolerance(text) {
    let s = normalize(text);
    if (!s) return { error: tr('空欄です') };
    s = s.replace(/^(?:[φΦøØ⌀]|SR|SΦ|Sφ|R|□|C|M(?=\d))\s*/i, '');

    let m;
    if ((m = s.match(new RegExp(`^(?:<=?|MAX\\.?|最大)\\s*(${NUM})$`, 'i'))) || (m = s.match(new RegExp(`^(${NUM})\\s*(?:以下|MAX\\.?|未満)$`, 'i')))) // i18n-ignore（図面の表記の読み取り）
      return { usl: +m[1], lsl: null, nominal: null };
    if ((m = s.match(new RegExp(`^(?:>=?|MIN\\.?|最小)\\s*(${NUM})$`, 'i'))) || (m = s.match(new RegExp(`^(${NUM})\\s*(?:以上|MIN\\.?|超)$`, 'i')))) // i18n-ignore
      return { usl: null, lsl: +m[1], nominal: null };

    if ((m = s.match(new RegExp(`^(${NUM})\\s*~\\s*(${NUM})$`)))) {
      const a = +m[1], b = +m[2];
      if (a === b) return { error: tr('上限と下限が同じです') };
      return { usl: Math.max(a, b), lsl: Math.min(a, b), nominal: null };
    }

    if ((m = s.match(new RegExp(`^(${NUM})\\s*±\\s*(${NUM})$`)))) {
      const n = +m[1], t = Math.abs(+m[2]), d = Math.max(decimals(m[1]), decimals(m[2]));
      if (t === 0) return { error: tr('公差が0です') };
      return { usl: round(n + t, d), lsl: round(n - t, d), nominal: n };
    }

    m = s.match(new RegExp(`^(${NUM})\\s*\\(?\\s*(${NUM})\\s*[/,]?\\s*(${NUM})\\s*\\)?$`));
    if (m) {
      const n = +m[1], a = +m[2], b = +m[3];
      const signed = x => /^[+-]/.test(x) || +x === 0;
      if (!signed(m[2]) || !signed(m[3])) return { error: tr('寸法許容差には + か − を付けてください（例：10 +0.1 -0.05）') };
      if (a === b) return { error: tr('上と下の寸法許容差が同じです') };
      const d = Math.max(decimals(m[1]), decimals(m[2]), decimals(m[3]));
      return { usl: round(n + Math.max(a, b), d), lsl: round(n + Math.min(a, b), d), nominal: n };
    }
    return { error: tr('読めない書き方です（例：10±0.1、10 +0.1/-0.05、9.9～10.1、≦0.05）') };
  }

  const api = { parseTolerance, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CpkSpec = api;
})(typeof window !== 'undefined' ? window : globalThis);
