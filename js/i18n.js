(function (root) {
  const lang = (typeof document !== 'undefined' && document.documentElement.lang) || 'ja';
  const dict = lang === 'en' ? (root.I18N_EN || {}) : {};
  const has = Object.prototype.hasOwnProperty;
  function t(s) {
    const args = Array.prototype.slice.call(arguments, 1);
    const text = has.call(dict, s) ? dict[s] : s;
    return text.replace(/\{(\d+)\}/g, (m, i) => (args[i] === undefined ? m : String(args[i])));
  }
  root.I18N = { lang, t };
})(typeof window !== 'undefined' ? window : globalThis);
