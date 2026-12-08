/* tiza calculator: a line-by-line calculator. Plain JavaScript, no build step.
   Sections: settings, engine, sheets (rows and storage), keyboard and layout (iOS), learning,
   symbol bar, header and tabs, options, Mac app bridge, start. Texts are in texts.js. */
(function () {
'use strict';

var LS_BOOK = 'tiza.sheets.v1';
var LS_LEARN = 'tiza.usage.v1';
var LS_SET = 'tiza.settings.v1';
var store = {
  get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
  set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
};

/* ================= Settings and texts (English / Spanish) ================= */

var set = (function () {
  var s = null;
  try { s = JSON.parse(store.get(LS_SET) || 'null'); } catch (e) { s = null; }
  if (!s || typeof s !== 'object') {
    var es = /^es\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '');
    s = { lang: es ? 'es' : 'en' };
  }
  var z = +s.size;
  var pr = +s.prec;
  return { lang: s.lang === 'es' ? 'es' : 'en', size: z >= 0 && z <= 6 ? Math.round(z) : 2, prec: pr >= 3 && pr <= 15 ? Math.round(pr) : 8 };
})();
function saveSettings() { store.set(LS_SET, JSON.stringify(set)); }
var SIZES = [0.8, 0.9, 1, 1.12, 1.25, 1.4, 1.6];
function applySize() { document.documentElement.style.setProperty('--s', SIZES[set.size]); }
applySize();

var L = window.TIZA_TEXTS;
function t(k) { return L[set.lang][k]; }
function tf(k, x) { return t(k).replace('%', x); }

var $app = document.getElementById('app');
var $scroller = document.getElementById('scroller');
var $rows = document.getElementById('rows');
var $diag = document.getElementById('diag');
var $bar = document.getElementById('bar');
var $tabs = document.getElementById('tabs');

if (typeof math === 'undefined') {
  $rows.innerHTML = '<p class="fatal"></p>';
  $rows.firstChild.textContent = t('noMath');
  return;
}
function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

/* ================= Engine (numbers only, no units) ================= */

var RE_NUM = /^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/;
var RE_ID = /^[\p{L}_][\p{L}\p{N}_]*/u;
var RE_FUNCDEF = /^\s*([\p{L}_][\p{L}\p{N}_]*)\s*\(([^()=]*)\)\s*=(?!=)/u;
var RE_ASSIGN = /^\s*([\p{L}_][\p{L}\p{N}_]*)\s*=(?!=)/u;
/* Physical constants: CODATA 2022 (physics.nist.gov/constants). e is Euler's number; the elementary charge is qe. */
var BASE = { c: 299792458, h: 6.62607015e-34, hbar: 1.054571817e-34, 'ħ': 1.054571817e-34, qe: 1.602176634e-19,
  kB: 1.380649e-23, NA: 6.02214076e23, me: 9.1093837139e-31, mp: 1.67262192595e-27,
  'ε0': 8.8541878188e-12, eps0: 8.8541878188e-12, 'μ0': 1.25663706127e-6, mu0: 1.25663706127e-6,
  a0: 5.29177210544e-11, 'αf': 7.2973525643e-3, alpha_f: 7.2973525643e-3, Gg: 6.67430e-11,
  eV: 1.602176634e-19, deg: Math.PI / 180,
  e: Math.E, 'π': Math.PI, pi: Math.PI };
/* Names shown in the constants table of the help (descriptions in texts.js, same order) */
var CONST_TABLE = ['c', 'h', 'ħ hbar', 'qe', 'eV', 'e', 'π pi', 'i', 'deg', 'kB', 'NA', 'me mp', 'ε0 μ0', 'a0', 'αf', 'Gg'];
function constTable() {
  var d = t('ctab');
  return '<p class="ctitle">' + t('constTitle') + '</p><div class="ctab">' + CONST_TABLE.map(function (n, k) {
    return '<div><span class="cn"><code>' + n.split(' ').join('</code> <code>') + '</code></span><span>' + d[k] + '</span></div>';
  }).join('') + '</div><p class="cnote">' + t('constAlso') + '</p>';
}
var WORDS = { Infinity: 1, NaN: 1, 'true': 1, 'false': 1, i: 1, mod: 1, and: 1, or: 1, xor: 1, not: 1 };
var BLOCKED = { unit: 1, createUnit: 1, splitUnit: 1, to: 1, 'in': 1, 'import': 1, config: 1, evaluate: 1, parse: 1, compile: 1, parser: 1, chain: 1, help: 1, typed: 1 };

function tokenize(s) {
  var out = [], i = 0, r, m;
  while (i < s.length) {
    r = s.slice(i);
    if ((m = RE_NUM.exec(r))) out.push({ t: 'num', v: m[0] });
    else if ((m = RE_ID.exec(r))) out.push({ t: 'id', v: m[0] });
    else if ((m = /^\s+/.exec(r))) out.push({ t: 'sp', v: m[0] });
    else { m = [r.charAt(0)]; out.push({ t: 'op', v: m[0] }); }
    i += m[0].length;
  }
  return out;
}
function isMathFunc(name) { return !own(BLOCKED, name) && typeof math[name] === 'function'; }
/* Names that cannot be redefined: the constants and the functions listed in the help.
   Other math.js functions (gamma, beta, zeta, sum, range...) can be used as variable or function names. */
function isReserved(name) { return own(BASE, name) || name === 'ans' || name === 'i' || own(L.en.funcs, name); }

function baseScope() {
  var s = new Map(), k;
  for (k in BASE) s.set(k, BASE[k]);
  return s;
}
function stripComment(src) { var k = src.indexOf('#'); return k < 0 ? src : src.slice(0, k); }

/* Decimal point always; "," and ";" both separate arguments */
function normArgs(s) { return s.replace(/;/g, ','); }

/* ---- Backslash names for characters: \lambda → λ, \hbar → ħ ---- */
var GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ',
  iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'ϕ',
  chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω' };
var TEX_SYMBOLS = { hbar: 'ħ' };
/* A backslash name typed in full (\lambda, \hbar) becomes its character; nothing else is converted */
function texChars(s) {
  if (s.indexOf('\\') < 0) return s;
  return s.replace(/\\([A-Za-z]+)/g, function (m, n) {
    if (own(GREEK, n)) return GREEK[n];
    if (own(TEX_SYMBOLS, n)) return TEX_SYMBOLS[n];
    return m;
  });
}

/* Converts the friendly notation (;, √, ², ×…) to math.js syntax */
function prep(src, scope) {
  var s = normArgs(texChars(src)
    .replace(/[×·⋅∙]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-')
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁻¹/g, '^-1'));
  var funcDef = RE_FUNCDEF.test(s);
  var tk = tokenize(s), out = '', i, j, tt, firstId = true;
  function nextIdx(k) { k++; while (k < tk.length && tk[k].t === 'sp') k++; return k; }
  function isVar(id) { return scope.has(id) && typeof scope.get(id) !== 'function'; }
  for (i = 0; i < tk.length; i++) {
    tt = tk[i];
    if (tt.t === 'op' && tt.v === '√') {
      j = nextIdx(i);
      if (j < tk.length && tk[j].t === 'num') { out += 'sqrt(' + tk[j].v + ')'; i = j; }
      else if (j < tk.length && tk[j].t === 'id') {
        var n = nextIdx(j);
        if (n < tk.length && tk[n].v === '(' && !isVar(tk[j].v)) out += 'sqrt';
        else { out += 'sqrt(' + tk[j].v + ')'; firstId = false; i = j; }
      } else out += 'sqrt';
    } else if (tt.t === 'id') {
      var skip = funcDef && firstId, nx = nextIdx(i);
      firstId = false;
      out += tt.v;
      if (!skip && nx < tk.length && tk[nx].v === '(' && isVar(tt.v)) out += '*';   /* a (b+c) is a product */
    } else out += tt.v;
  }
  return out;
}

function CalcError(text, name) { this.text = text; this.name = name; }   /* name: the unknown name, if that is the error */

/* No units: every name must be a variable, a constant or a function */
function checkNames(prepared, scope, params) {
  var tk = tokenize(prepared), i, v;
  for (i = 0; i < tk.length; i++) {
    if (tk[i].t !== 'id') continue;
    v = tk[i].v;
    if (scope.has(v) || params.indexOf(v) >= 0 || own(WORDS, v) || isMathFunc(v)) continue;
    throw new CalcError(tf('unknown', v), v);
  }
}

function errorText(e) {
  if (e instanceof CalcError) return e.text;
  var msg = String((e && e.message) || e), m;
  if ((m = /Undefined symbol (.+)/.exec(msg))) return tf('unknown', m[1]);
  if ((m = /Undefined function (.+)/.exec(msg))) return tf('unknownF', m[1]);
  if ((m = /'(.+?)' is not a function/.exec(msg))) return tf('notF', m[1]);
  if (/Too (few|many) arguments/.test(msg)) return t('nargs');
  if (/Unexpected end of expression/.test(msg)) return t('endMissing');
  if (/Parenthesis \) expected/.test(msg)) return t('paren');
  if (/Value expected/.test(msg)) return t('valueExp');
  if (e && e.name === 'SyntaxError') return t('syntax');
  return t('cannot');
}

function prettyNum(n) {
  return n.replace(/e\+?(-?)(\d+)/, 'e$1$2').replace('Infinity', '∞');
}

/* Text of a value with the given significant digits (the setting by default) */
function fmtNum(x, prec) { return prettyNum(math.format(x, { precision: prec, lowerExp: -4, upperExp: 9 })); }
function formatValue(v, prec) {
  prec = prec || set.prec;
  if (typeof v === 'function') return { kind: 'func', text: t('func') };
  if (v === undefined || v === null) return { kind: 'empty', text: '' };
  if (v && v.isUnit) return { kind: 'error', text: t('cannot') };
  if (typeof v === 'number') {
    if (isNaN(v)) return { kind: 'error', text: t('cannot') };
    return { kind: 'value', text: fmtNum(v, prec) };
  }
  if (v && v.isComplex) {
    var re = v.re, im = v.im, mag = Math.max(Math.abs(re), Math.abs(im));
    if (Math.abs(im) < 1e-12 * mag) im = 0;
    if (Math.abs(re) < 1e-12 * mag) re = 0;
    if (im === 0) return formatValue(re, prec);
    var ims = Math.abs(im) === 1 ? '' : fmtNum(Math.abs(im), prec) + ' ';
    if (re === 0) return { kind: 'value', text: (im < 0 ? '-' : '') + ims + 'i' };
    return { kind: 'value', text: fmtNum(re, prec) + (im < 0 ? ' - ' : ' + ') + ims + 'i' };
  }
  if (typeof v === 'boolean') return { kind: 'value', text: v ? t('yes') : t('no') };
  var g;
  try { g = math.format(v, { precision: prec, lowerExp: -4, upperExp: 9 }); } catch (e) { g = String(v); }
  return { kind: 'value', text: g.replace(/e\+/g, 'e') };
}


/* Evaluates all lines in order with a shared scope */
function evaluateSheet(lines) {
  var scope = baseScope(), res = [], vars = [], funcs = [], i, raw, body, r, v, m, p, params, target, kind;
  for (i = 0; i < lines.length; i++) {
    raw = lines[i];
    if (!raw.trim()) { res.push({ kind: 'empty', text: '' }); continue; }
    if (raw.trim().charAt(0) === '#') { res.push({ kind: 'comment', text: '' }); continue; }
    body = stripComment(raw);
    try {
      p = prep(body, scope);
      params = []; target = null; kind = '';
      if ((m = RE_FUNCDEF.exec(p))) { target = m[1]; kind = 'f'; params = m[2].split(',').map(function (x) { return x.trim(); }); }
      else if ((m = RE_ASSIGN.exec(p))) { target = m[1]; kind = 'v'; }
      if (target && isReserved(target)) throw new CalcError(tf(isMathFunc(target) ? 'isFunc' : 'isConst', target));
      checkNames(kind ? p.slice(m[0].length) : p, scope, params);
      v = math.evaluate(p, scope);
      r = formatValue(v);
      if (r.kind === 'value') { scope.set('ans', v); r.full = formatValue(v, 15).text; }   /* full precision, inserted when the result is tapped */
      if (kind === 'f' && funcs.indexOf(target) < 0) funcs.push(target);
      if (kind === 'v') { if (vars.indexOf(target) >= 0) vars.splice(vars.indexOf(target), 1); vars.push(target); }
    } catch (e) {
      r = { kind: 'error', text: errorText(e) };
      m = e instanceof CalcError ? e.name : (/Undefined symbol (.+)/.exec(String((e && e.message) || e)) || [])[1];
      if (m) r.unknown = m;
    }
    res.push(r);
  }
  return { results: res, scope: scope, vars: vars, funcs: funcs };
}

/* ================= Sheets ================= */

var book = { cur: 0, sheets: [] };

function parseBook(raw) {
  var b = null;
  if (!raw) return null;
  try { b = JSON.parse(raw); } catch (e) { return null; }
  if (!b || !Array.isArray(b.sheets) || !b.sheets.length) return null;
  var sh = b.sheets.filter(function (s) { return s && Array.isArray(s.lines); })
    .map(function (s) { return { name: String(s.name || t('sheet')), lines: s.lines.map(String) }; });
  if (!sh.length) return null;
  return { cur: Math.min(Math.max(0, b.cur | 0), sh.length - 1), sheets: sh };
}
function loadBook() {
  var b = parseBook(store.get(LS_BOOK));
  if (b) { book = b; return; }
  book = { cur: 0, sheets: [{ name: t('sheet') + ' 1', lines: t('example').slice() }] };
}
var lastJs = '';
function persist() {
  var js = JSON.stringify(book);
  if (js === lastJs) return;
  lastJs = js;
  store.set(LS_BOOK, js);
}

function rowEls() { return Array.prototype.slice.call($rows.children); }
function inputOf(row) { return row.firstChild; }
function resOf(row) { return row.lastChild; }
function lastRow() { return $rows.lastElementChild; }
function isExpr(el) { return !!(el && el.classList && el.classList.contains('expr')); }
function activeRow() { var a = document.activeElement; return isExpr(a) ? a.parentNode : null; }

var rowSeq = 0;
function makeRow(text) {
  var row = document.createElement('div');
  row.className = 'row';
  var inp = document.createElement('textarea');
  inp.rows = 1;
  inp.className = 'expr';
  inp.id = 'expr-' + (++rowSeq);
  inp.value = text || '';
  inp.setAttribute('autocomplete', 'off');
  inp.setAttribute('autocorrect', 'off');
  inp.setAttribute('autocapitalize', 'off');
  inp.setAttribute('spellcheck', 'false');
  inp.setAttribute('inputmode', 'text');
  inp.setAttribute('enterkeyhint', 'next');
  inp.setAttribute('aria-label', t('expr'));
  var out = document.createElement('output');
  out.className = 'res';
  out.setAttribute('for', inp.id);
  var hl = document.createElement('div');
  hl.className = 'expr-hl';
  hl.setAttribute('aria-hidden', 'true');
  row.appendChild(inp);
  row.appendChild(hl);
  row.appendChild(out);
  return row;
}

/* The expression takes as many rows as it needs */
function autosize(inp) {
  inp.style.height = 'auto';
  var h = inp.scrollHeight;
  if (h > 0) inp.style.height = h + 'px';
  syncHl(inp);
}
/* Grey inline comment: only for lines with an expression followed by # */
function escHtml(x) { return x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function syncHl(inp) {
  var row = inp.parentNode, hl = inp.nextSibling, v = inp.value, k = v.indexOf('#');
  var on = k > 0 && v.slice(0, k).trim() !== '';
  row.classList.toggle('has-hl', on);
  if (!on) { if (hl.textContent) hl.textContent = ''; return; }
  var html = escHtml(v.slice(0, k)) + '<span class="cm">' + escHtml(v.slice(k)) + '</span>';
  if (hl._html !== html) { hl.innerHTML = html; hl._html = html; }
  hl.style.left = inp.offsetLeft + 'px';
  hl.style.top = inp.offsetTop + 'px';
  hl.style.width = inp.offsetWidth + 'px';
  hl.style.height = inp.offsetHeight + 'px';
}
function autosizeAll() { rowEls().forEach(function (r) { autosize(inputOf(r)); }); }

function getLines() { return rowEls().map(function (r) { return inputOf(r).value; }); }
function trimmedLines() {
  var lines = getLines();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines;
}

var S = { scope: new Map(), vars: [], funcs: [] };
/* The name being typed at the end of the line is not marked unknown yet: "la" on the way to "lambda".
   The error shows when the line is left or something is typed after the name. */
function stillTyping(inp, r) {
  if (!r.unknown || inp !== document.activeElement) return false;
  var pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
  if (inp.value.slice(pos).trim()) return false;
  var m = /[\p{L}_][\p{L}\d_]*$/u.exec(inp.value.slice(0, pos));
  return !!m && m[0] === r.unknown;
}
function recompute() {
  var rows = rowEls();
  var ev = evaluateSheet(rows.map(function (r) { return inputOf(r).value; }));
  S = ev;
  rows.forEach(function (row, i) {
    var r = ev.results[i], out = resOf(row);
    if (stillTyping(inputOf(row), r)) r = { kind: 'empty', text: '' };
    if (out.textContent !== r.text) out.textContent = r.text;
    out._full = r.full || r.text;
    row.classList.toggle('is-comment', r.kind === 'comment');
    row.classList.toggle('is-error', r.kind === 'error');
    row.classList.toggle('is-func', r.kind === 'func');
    row.classList.toggle('is-value', r.kind === 'value');
  });
  autosizeAll();
}

var saveTimer = null;
function saveNow() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  book.sheets[book.cur].lines = trimmedLines();
  persist();
}
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 600);
}

function showSheet() {
  var lines = book.sheets[book.cur].lines.slice();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  lines.push('');
  var frag = document.createDocumentFragment();
  lines.forEach(function (x) { frag.appendChild(makeRow(x)); });
  $rows.textContent = '';
  $rows.appendChild(frag);
  recompute();
}

function focusRow(row, atEnd) {
  var inp = inputOf(row);
  inp.focus({ preventScroll: true });
  if (atEnd !== false) {
    var n = inp.value.length;
    try { inp.setSelectionRange(n, n); } catch (e) {}
  }
}

/* Keeps a single empty line at the end without ever destroying the line with the cursor */
function normalizeTail() {
  var act = activeRow(), last, prev, changed = false;
  while ($rows.children.length > 1) {
    last = lastRow(); prev = last.previousElementSibling;
    if (inputOf(last).value.trim() || inputOf(prev).value.trim()) break;
    $rows.removeChild(last === act ? prev : last);
    changed = true;
  }
  last = lastRow();
  if (!last || (inputOf(last).value.trim() && last !== act)) { $rows.appendChild(makeRow('')); changed = true; }
  if (changed) { recompute(); scheduleSave(); }
}

function onEnter(row) {
  var next = row.nextElementSibling;
  if (next) { focusRow(next); return; }
  if (!inputOf(row).value.trim()) return;
  next = makeRow('');
  $rows.appendChild(next);
  focusRow(next);
  recompute();
  scheduleSave();
}
function onBackspaceEmpty(row) {
  var prev = row.previousElementSibling;
  if (!prev) return;
  focusRow(prev);
  $rows.removeChild(row);
  recompute();
  scheduleSave();
}

$rows.addEventListener('keydown', function (ev) {
  if (!isExpr(ev.target)) return;
  var row = ev.target.parentNode;
  if (ev.key === 'Enter') {
    ev.preventDefault();
    if (ev.isComposing) return;
    lineDone(ev.target);
    onEnter(row);
    afterFocusChange();
  } else if (ev.key === 'Backspace' && ev.target.value === '') {
    ev.preventDefault();
    onBackspaceEmpty(row);
    afterFocusChange();
  }
});
$rows.addEventListener('input', function (ev) {
  if (!isExpr(ev.target)) return;
  if (/[\r\n]/.test(ev.target.value)) ev.target.value = ev.target.value.replace(/[\r\n]+/g, ' ');
  recompute();
  scheduleSave();
  keepVisible();
  renderBar();
});

/* Pasting several lines creates several rows */
$rows.addEventListener('paste', function (ev) {
  if (!isExpr(ev.target)) return;
  var text = '';
  try { text = (ev.clipboardData || window.clipboardData).getData('text') || ''; } catch (e) { return; }
  if (!/[\r\n]/.test(text)) return;
  ev.preventDefault();
  var lines = text.split(/\r\n|\r|\n/);
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (!lines.length) return;
  var inp = ev.target, row = inp.parentNode;
  var a = inp.selectionStart == null ? inp.value.length : inp.selectionStart, b = inp.selectionEnd == null ? a : inp.selectionEnd;
  var tail = inp.value.slice(b);
  inp.value = inp.value.slice(0, a) + lines[0];
  var ref = row.nextSibling, last = row, i, nr;
  for (i = 1; i < lines.length; i++) { nr = makeRow(lines[i]); $rows.insertBefore(nr, ref); last = nr; }
  inputOf(last).value += tail;
  focusRow(last);
  recompute();
  scheduleSave();
  afterFocusChange();
});

/* ================= Keyboard, height and scroll (iOS) ================= */

var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
var H0 = window.innerHeight;      /* height without keyboard */
var kbH = null;                   /* keyboard height; fixed once */
var kbLocked = false;
var kbSource = '-';

function measureKeyboard() {
  var vv = window.visualViewport;
  var red = vv ? Math.round(H0 - vv.height) : 0;
  if (red >= 80) { kbSource = 'real'; return red; }
  if (!coarse) { kbSource = 'no touch'; return 0; }
  var portrait = window.innerHeight >= window.innerWidth;
  kbSource = 'estimated';
  return Math.round(portrait ? Math.max(window.screen.height, window.screen.width) * 0.357 : window.innerHeight * 0.55);
}

function applyLayout() {
  var row = activeRow();
  if (row) {
    if (kbH === null) kbH = measureKeyboard();
    else if (!kbLocked) {
      var vv = window.visualViewport, red = vv ? Math.round(H0 - vv.height) : 0;
      if (red >= 80) { kbH = red; kbSource = 'real'; }
    }
    var hs = Math.min(window.innerHeight, H0 - kbH) + 'px';
    if ($app.style.height !== hs) $app.style.height = hs;
  } else if ($app.style.height) {
    $app.style.height = '';
  }
  if ($bar.hidden !== !row) $bar.hidden = !row;
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
  if (document.documentElement.scrollTop) document.documentElement.scrollTop = 0;
  if (document.body.scrollTop) document.body.scrollTop = 0;
  showDiag();
}

function keepVisible() {
  var row = activeRow();
  if (!row) return;
  var sr = $scroller.getBoundingClientRect(), rr = row.getBoundingClientRect(), m = 6;
  if (rr.bottom > sr.bottom - m) $scroller.scrollTop += rr.bottom - sr.bottom + m;
  else if (rr.top < sr.top + m) $scroller.scrollTop -= sr.top + m - rr.top;
}

var focusTimers = [];
function afterFocusChange() {
  focusTimers.forEach(clearTimeout);
  focusTimers = [0, 120, 350, 700].map(function (ms) {
    return setTimeout(function () { applyLayout(); keepVisible(); }, ms);
  });
  focusTimers.push(setTimeout(function () { if (kbH !== null && activeRow()) kbLocked = true; }, 1000));
  applyLayout();
  keepVisible();
}

var lastInput = null;
document.addEventListener('focusin', function (ev) {
  if (!isExpr(ev.target)) return;
  lastInput = ev.target;
  if (ev.target._orig === undefined) ev.target._orig = ev.target.value;
  afterFocusChange();
  renderBar();
});
document.addEventListener('focusout', function (ev) {
  if (!isExpr(ev.target)) return;
  lineDone(ev.target);
  setTimeout(recompute, 0);                                 /* shows an unknown name hidden while typing */
  setTimeout(function () {
    if (!ev.target.isConnected && !$rows.children.length) return;
    normalizeTail();
    if (!activeRow()) { applyLayout(); saveNow(); }
  }, 60);
});

/* Heartbeat: keeps height, bar and window in place (also if the focused field disappears) */
setInterval(applyLayout, 250);

window.addEventListener('scroll', function () {
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
}, { passive: true });

function onRotate() {
  setTimeout(function () {
    H0 = Math.max(window.innerHeight, window.visualViewport ? window.visualViewport.height : 0);
    kbH = null; kbLocked = false;
    autosizeAll(); applyLayout(); keepVisible();
  }, 350);
}
window.addEventListener('orientationchange', onRotate);
var lastW = window.innerWidth;
window.addEventListener('resize', function () {
  if (window.innerWidth !== lastW) { lastW = window.innerWidth; onRotate(); }
  else if (!activeRow()) H0 = window.innerHeight;
});

/* Gestures: stop iOS from dragging the window over the keyboard */
var tStart = null;
document.addEventListener('touchstart', function (ev) {
  var tc = ev.touches[0];
  tStart = { x: tc.clientX, y: tc.clientY, t: Date.now(), inScroller: $scroller.contains(ev.target), inBar: $bar.contains(ev.target), moved: false, multi: ev.touches.length > 1 };
}, { passive: true });

document.addEventListener('touchmove', function (ev) {
  if (!tStart || !ev.cancelable) return;
  var tc = ev.touches[0], dx = tc.clientX - tStart.x, dy = tc.clientY - tStart.y;
  if (Math.abs(dx) > 8 || Math.abs(dy) > 8) tStart.moved = true;
  if (tStart.inBar && Math.abs(dx) > Math.abs(dy)) return;   /* swipe the bar */
  if (!tStart.inScroller) { ev.preventDefault(); return; }
  if (Math.abs(dx) > Math.abs(dy)) return;                   /* horizontal: long text or tabs */
  var atTop = $scroller.scrollTop <= 0;
  var atEnd = $scroller.scrollTop + $scroller.clientHeight >= $scroller.scrollHeight - 1;
  if ((atTop && dy > 0) || (atEnd && dy < 0)) ev.preventDefault();
}, { passive: false });

function closest(el, sel) { return el && el.closest ? el.closest(sel) : null; }
function tapTarget(target) {
  if (!target || !target.closest) return null;
  if (target.closest('input, textarea, button, a, summary, .bar, #diag, .help, .tabs')) return null;
  return target.closest('.row') || lastRow();
}

document.addEventListener('touchend', function (ev) {
  var st = tStart; tStart = null;
  if (!st || st.moved || st.multi) return;
  if (closest(ev.target, '#title')) { titleTap(); return; }
  var res = closest(ev.target, '.row.is-value .res');
  if (res) {
    if (ev.cancelable) ev.preventDefault();
    if (Date.now() - st.t >= 450) copyResult(res); else insertValue(res._full || res.textContent);
    return;
  }
  var row = tapTarget(ev.target);
  if (!row) return;
  if (ev.cancelable) ev.preventDefault();                    /* avoid the synthetic click that would remove focus */
  focusRow(row);
  afterFocusChange();
}, { passive: false });

document.addEventListener('click', function (ev) {           /* mouse (desktop) */
  if (closest(ev.target, '#title')) { if (!coarse) titleTap(); return; }
  var res = closest(ev.target, '.row.is-value .res');
  if (res) { insertValue(res._full || res.textContent); return; }
  var row = tapTarget(ev.target);
  if (row) { focusRow(row); afterFocusChange(); }
});

/* Diagnostics strip: three quick taps on the title */
var diagOn = false, titleTaps = 0, titleTimer = null;
function titleTap() {
  titleTaps++;
  clearTimeout(titleTimer);
  titleTimer = setTimeout(function () { titleTaps = 0; }, 600);
  if (titleTaps >= 3) { titleTaps = 0; diagOn = !diagOn; $diag.classList.toggle('on', diagOn); showDiag(); }
}
var T0 = Date.now(), dlog = [], seen = {};
function watch(name, val) {
  if (seen[name] === val) return;
  dlog.push(((Date.now() - T0) / 1000).toFixed(1) + 's ' + name + ' ' + seen[name] + '>' + val);
  if (dlog.length > 6) dlog.shift();
  seen[name] = val;
}
function showDiag() {
  if (!diagOn) return;
  var vv = window.visualViewport;
  watch('inner', window.innerHeight); watch('H0', H0); watch('kb', kbH);
  watch('vvH', vv ? Math.round(vv.height / 10) * 10 : -1);
  watch('vvTop', vv ? Math.round(vv.offsetTop / 10) * 10 : -1);
  watch('scrY', Math.round(window.scrollY / 10) * 10);
  watch('docH', document.documentElement.clientHeight);
  var ar = $app.getBoundingClientRect();
  $diag.textContent =
    'inner ' + window.innerHeight + ' H0 ' + H0 + ' vv ' + (vv ? Math.round(vv.height) + '@' + Math.round(vv.offsetTop) : 'n/a') +
    ' screen ' + window.screen.width + 'x' + window.screen.height + '\n' +
    'kb ' + kbH + ' (' + kbSource + (kbLocked ? ', locked' : '') + ') app ' + ($app.style.height || 'auto') + '/' + $app.offsetHeight +
    ' scrollY ' + Math.round(window.scrollY) + ' st ' + Math.round($scroller.scrollTop) + '/' + ($scroller.scrollHeight - $scroller.clientHeight) +
    ' bar ' + ($bar.hidden ? 'no' : $bar.offsetHeight + '@' + Math.round($bar.getBoundingClientRect().top)) +
    ' focus ' + (activeRow() ? rowEls().indexOf(activeRow()) + 1 : '-') + ' appTop ' + Math.round(ar.top) +
    '\n' + dlog.join(' | ');
}

/* ================= Learning ================= */

var SEED = { 'num|e-9': 3, 'num|e-15': 3, 'num|e-6': 2, 'num|e-3': 2, 'num|e-12': 1, 'num|e12': 1, 'num|e9': 1,
  'fn|sin': 2, 'fn|cos': 2, 'fn|sqrt': 2, 'fn|exp': 2, 'fn|log': 1, 'fn|abs': 1, 'fn|max': 1, 'fn|min': 1 };
var counts = {};
(function () {
  try { var o = JSON.parse(store.get(LS_LEARN) || '{}'); if (o && typeof o === 'object' && !Array.isArray(o)) counts = o; } catch (e) { counts = {}; }
})();
function score(ctx, s) { var k = ctx + '|' + s; return (counts[k] || 0) + (SEED[k] || 0); }
var learnTimer = null;
function saveLearnNow() {
  if (learnTimer) { clearTimeout(learnTimer); learnTimer = null; }
  store.set(LS_LEARN, JSON.stringify(counts));
}
function learn(key) {
  counts[key] = (counts[key] || 0) + 1;
  var total = 0, k;
  for (k in counts) total += counts[k];
  if (total > 3000) {
    for (k in counts) { counts[k] = Math.floor(counts[k] / 2); if (!counts[k]) delete counts[k]; }
  }
  if (learnTimer) clearTimeout(learnTimer);
  learnTimer = setTimeout(saveLearnNow, 600);
}
/* When a line is finished: written powers of ten and functions used */
function learnLine(text) {
  var body = stripComment(text);
  if (!body.trim()) return;
  var tk = tokenize(normArgs(texChars(body))).filter(function (x) { return x.t !== 'sp'; }), i, m;
  for (i = 0; i < tk.length; i++) {
    if (tk[i].t === 'num' && (m = /e([+-]?\d+)$/i.exec(tk[i].v))) learn('num|e' + m[1].replace('+', ''));
    else if (tk[i].t === 'id' && tk[i + 1] && tk[i + 1].v === '(' && isFuncName(tk[i].v)) learn('fn|' + tk[i].v);
  }
}
function lineDone(inp) {
  if (!inp || inp.value === inp._orig) return;
  inp._orig = inp.value;
  learnLine(inp.value);
}

/* ================= Bar above the keyboard: prediction ================= */

var FIXED = ['π', '^', '²', '√', '(', ')', ',', '=', 'λ', 'ω', 'τ', 'Δ', 'μ', 'i', '*', '/', '#', 'ans'];
var OPS = ['+', '-', '/', '^'];
var EXPS = ['e-9', 'e-15', 'e-6', 'e-3', 'e-12', 'e12', 'e9', 'e6', 'e3', 'e-18'];
var FUNC_NAMES = Object.keys(L.en.funcs);
function cmds() { return [{ label: t('insLine'), kind: 'cmd', cmd: 'ins' }, { label: t('up'), kind: 'cmd', cmd: 'up' }, { label: t('down'), kind: 'cmd', cmd: 'down' }]; }

function uniq(list) { var sn = {}; return list.filter(function (x) { if (sn[x]) return false; sn[x] = 1; return true; }); }
function isFuncName(name) {
  if (S.scope.has(name)) return typeof S.scope.get(name) === 'function';
  return own(L.en.funcs, name) || isMathFunc(name);
}

var RE_WORD = /\\?[\p{L}_][\p{L}\d_]*$|\\$/u;
var TEX_FIRST = ['lambda', 'omega', 'tau', 'Delta', 'mu', 'pi', 'phi', 'theta', 'sigma', 'alpha', 'hbar'];

function analyze(pre) {
  var a = { comment: pre.indexOf('#') >= 0, word: '', before: pre, ctx: 'op', afterEq: false, inCall: false, raw: pre };
  if (a.comment) return a;
  var m = RE_WORD.exec(pre);
  if (m) { a.word = m[0]; a.before = pre.slice(0, m.index); }
  if (a.word.charAt(0) === '\\') { a.tex = true; a.texWord = a.word.slice(1); a.wordLen = a.word.length; a.word = ''; }
  var b = a.before.replace(/\s+$/, '');
  var norm = normArgs(texChars(b)).replace(/[²³]/g, ')');
  var tk = tokenize(norm).filter(function (x) { return x.t !== 'sp'; });
  var last = tk[tk.length - 1], depth = [], i;
  for (i = 0; i < tk.length; i++) {
    if (tk[i].v === '(') depth.push(i > 0 && tk[i - 1].t === 'id' && isFuncName(tk[i - 1].v));
    else if (tk[i].v === ')') depth.pop();
  }
  a.inCall = depth.length > 0 && depth[depth.length - 1];
  if (!last) a.ctx = 'empty';
  else if (last.t === 'num') { a.ctx = 'num'; a.numExp = /e/i.test(last.v); a.glued = /\d$/.test(a.before); }
  else if (last.t === 'id') { a.ctx = 'id'; a.id = last.v; a.idSole = tk.length === 1; }
  else if (last.v === ')' || last.v === ']') a.ctx = 'close';
  else { a.ctx = 'op'; a.afterEq = last.v === '='; }
  if (a.word) { a.idSole = !last; a.ctx = 'id'; a.id = a.word; }
  return a;
}

function sym(s) { return { label: s, kind: 'sym', text: s }; }
function recentVars(n) { return S.vars.slice().reverse().slice(0, n); }
function varItem(name) { return { label: name, kind: 'var', text: name }; }

function ctxKey(a) {
  if (a.ctx === 'id') return isFuncName(a.id) ? 'idf' : S.scope.has(a.id) ? 'idd' : a.idSole ? 'idn' : 'idu';
  if (a.ctx === 'op') return a.afterEq ? 'opeq' : 'op';
  return a.ctx;
}
function predictStatic(a) {
  var out = [], vars;
  switch (a.ctx) {
    case 'empty':
      vars = recentVars(3);
      out = (vars.length ? vars : ['λ', 'f', 'E', 'P', 'τ']).map(varItem).concat(['ans', '(', '√', 'π', '#'].map(sym));
      break;
    case 'num':
      if (!a.numExp && a.glued) {
        var ex = uniq(Object.keys(SEED).concat(Object.keys(counts)).filter(function (k) { return k.indexOf('num|e') === 0; })
          .map(function (k) { return k.slice(4); }).concat(EXPS))
          .map(function (x, i) { return { x: x, i: i, s: score('num', x) }; })
          .sort(function (p, q) { return q.s - p.s || p.i - q.i; }).slice(0, 5);
        out = ex.map(function (o) { return { label: o.x, kind: 'exp', text: o.x, key: o.x }; });
      }
      out = out.concat(OPS.map(sym));
      if (a.inCall) out.push(sym(','));
      break;
    case 'close':
      out = OPS.concat(['²', ')']).map(sym);
      break;
    case 'id':
      if (isFuncName(a.id)) out = [sym('(')];
      else if (!S.scope.has(a.id) && a.idSole) out = ['='].concat(OPS).map(sym);
      else if (S.scope.has(a.id) && !isReserved(a.id)) out = OPS.concat(['²', ')', '=']).map(sym);
      else out = OPS.concat(['²', ')']).map(sym);
      break;
    default:
      out = [sym('(')].concat(recentVars(3).map(varItem)).concat(['π', '√', 'ans', '-'].map(sym));
      if (a.afterEq) out = out.concat(['c', 'h', 'hbar'].map(varItem));
  }
  return out;
}
function predictSymbols(a) {
  var out = predictStatic(a), ck = ctxKey(a), have = {};
  out.forEach(function (it) { have[it.label] = 1; });
  FIXED.forEach(function (f) { if (!have[f] && (counts[ck + '|' + f] || 0) >= 3) out.push(sym(f)); });   /* symbols you often use here */
  return out.map(function (it, i) { return { it: it, i: i, s: score(ck, it.key || it.label) }; })
    .sort(function (x, y) { return y.s - x.s || x.i - y.i; }).map(function (o) { return o.it; });
}

/* After a backslash: Greek letters and symbols whose name starts with what was typed */
function texCompletions(a) {
  var w = a.texWord, out = [], sn = {};
  function add(name) {
    var ch = own(TEX_SYMBOLS, name) ? TEX_SYMBOLS[name] : GREEK[name];
    if (!ch || sn[name] || name.indexOf(w) !== 0) return;
    sn[name] = 1;
    out.push({ label: ch, desc: name, kind: 'var', text: ch, tex: true, key: name, replace: a.wordLen });
  }
  TEX_FIRST.forEach(add);
  if (w) { Object.keys(TEX_SYMBOLS).forEach(add); Object.keys(GREEK).forEach(add); }
  out = out.map(function (o, i) { return { o: o, i: i, e: o.key === w ? 1 : 0, s: score('fn', o.key) }; })
    .sort(function (x, y) { return y.e - x.e || y.s - x.s || x.i - y.i; }).map(function (x) { return x.o; });
  return out.slice(0, w ? 8 : 12);
}

function shortValue(name) {
  try { var r = formatValue(S.scope.get(name)); return r.kind === 'value' && r.text.length <= 14 ? r.text : ''; } catch (e) { return ''; }
}

function completions(a) {
  var w = a.word, out = [];
  if (a.tex) return texCompletions(a);
  if (!w) return out;
  var names = {}, pool = [], fdesc = t('funcs'), cdesc = t('consts');
  function add(name, d, kind) { if (!names[name]) { names[name] = { label: name, desc: d, kind: kind, text: name, key: name }; pool.push(name); } }
  S.vars.forEach(function (v) { add(v, shortValue(v), 'var'); });
  S.funcs.forEach(function (f) { add(f, t('func'), 'func'); });
  FUNC_NAMES.forEach(function (f) { add(f, fdesc[f], 'func'); });
  Object.keys(cdesc).forEach(function (c) { add(c, cdesc[c], 'var'); });
  var wl = w.toLowerCase();
  var exact = pool.filter(function (n) { return n !== w && n.indexOf(w) === 0; });
  var loose = pool.filter(function (n) { return n !== w && n.indexOf(w) !== 0 && n.toLowerCase().indexOf(wl) === 0; });
  var byUse = function (x, y) { return score('fn', y) - score('fn', x) || x.length - y.length; };
  out = exact.sort(byUse).concat(loose.sort(byUse)).map(function (n) { var o = names[n]; o.replace = w.length; return o; });
  if (w.length >= 2) {
    Object.keys(GREEK).forEach(function (g) {
      if (g.indexOf(w) === 0 || (g.toLowerCase().indexOf(wl) === 0 && g.charAt(0) === g.charAt(0).toLowerCase()))
        out.push({ label: GREEK[g], desc: g, kind: 'var', text: GREEK[g], key: g, replace: w.length });
    });
  }
  return out.slice(0, w.length >= 2 ? 6 : 3);
}

function buildItems(pre) {
  var a = analyze(pre), items = [], sn = {};
  function push(list, pred) {
    list.forEach(function (it) {
      if (sn[it.label]) return;
      sn[it.label] = 1; it.pred = pred; items.push(it);
    });
  }
  if (!a.comment) {
    var comp = completions(a), pred = a.tex ? [] : predictSymbols(a);
    var known = a.word && (isFuncName(a.word) || S.scope.has(a.word));
    if (!known && (a.tex || a.word.length >= 2)) { push(comp, true); push(pred, true); }
    else { push(pred, true); push(comp, true); }
  }
  push(FIXED.map(sym), false);
  cmds().forEach(function (c) { items.push({ label: c.label, kind: 'cmd', cmd: c.cmd, pred: false }); });
  return { items: items, a: a, ck: a.comment ? 'comment' : ctxKey(a) };
}

/* ---- insertion ---- */
function endsWithValue(s) { return /[\p{L}\p{N}_)\]²³]$/u.test(s.replace(/\s+$/, '')); }
function targetInput() {
  if (isExpr(document.activeElement)) return document.activeElement;
  if (lastInput && lastInput.isConnected) return lastInput;
  return lastRow() ? inputOf(lastRow()) : null;
}
function insertAt(inp, makeText, replaceLen, suffix) {
  if (document.activeElement !== inp) inp.focus({ preventScroll: true });
  var a = inp.selectionStart, b = inp.selectionEnd, v = inp.value;
  if (a == null) { a = b = v.length; }
  if (replaceLen) a = Math.max(0, a - replaceLen);
  var txt = makeText(v.slice(0, a), v.slice(b));
  inp.value = v.slice(0, a) + txt + (suffix || '') + v.slice(b);
  var p = a + txt.length;
  try { inp.setSelectionRange(p, p); } catch (e) {}
  recompute();
  scheduleSave();
  barKey = '';
  renderBar();
  afterFocusChange();
}

function insertItem(it) {
  if (it.kind === 'cmd') { runCmd(it.cmd); return; }
  var inp = targetInput();
  if (!inp) return;
  learn(barCtx + '|' + (it.key || it.label));
  if (it.kind === 'func' || it.tex || it.replace) learn('fn|' + (it.key || it.label));
  insertAt(inp, function (pre, post) {
    var txt = it.text, lead = '', trail = '';
    var spaceBefore = pre === '' || /\s$/.test(pre);
    if (it.kind === 'func') txt += '(';
    else if (it.kind === 'sym') {
      if (txt === '=') { lead = spaceBefore ? '' : ' '; trail = ' '; }
      else if ('+-/'.indexOf(txt) >= 0 && endsWithValue(pre)) { lead = spaceBefore ? '' : ' '; trail = ' '; }
      else if (txt === ',' ) trail = ' ';
      else if (txt === '#' && pre !== '' && !spaceBefore) lead = ' ';
    }
    if (trail && post.charAt(0) === ' ') trail = '';
    return lead + txt + trail;
  }, it.replace);
}

/* Tap on a result: insert it in the active line */
function valueText(x) {
  x = x.replace('∞', 'Infinity').replace(/ ?i$/, 'i');
  return / [+-] /.test(x) ? '(' + x + ')' : x;
}
function insertValue(text) {
  var inp = targetInput();
  if (!inp || !text) return;
  insertAt(inp, function (pre) { return (endsWithValue(pre) && !/\s$/.test(pre) ? ' ' : '') + valueText(text); });
}
function flash(el) { el.classList.add('flash'); setTimeout(function () { el.classList.remove('flash'); }, 350); }
/* Copy: first execCommand (synchronous, inside the gesture), then the Clipboard API */
function copyViaSelection(text) {
  var prev = document.activeElement, ok = false, ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.appendChild(ta);
  try {
    ta.focus({ preventScroll: true });
    ta.select();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
  } catch (e) { ok = false; }
  document.body.removeChild(ta);
  try { if (prev && prev !== document.body && prev.focus) prev.focus({ preventScroll: true }); } catch (e2) {}
  return ok;
}
function copyText(text, done) {
  if (copyViaSelection(text)) { done(true); return; }
  try {
    navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
  } catch (e) { done(false); }
}
function copyResult(res) { copyText(res.textContent, function (ok) { if (ok) flash(res); }); }

/* Line commands: the focused field is never moved or destroyed */
function runCmd(cmd) {
  var row = activeRow() || (lastInput && lastInput.isConnected ? lastInput.parentNode : null);
  if (!row) return;
  if (cmd === 'ins') {
    var nr = makeRow('');
    $rows.insertBefore(nr, row);
    focusRow(nr);
  } else if (cmd === 'up') {
    var prev = row.previousElementSibling;
    if (!prev) return;
    $rows.insertBefore(prev, row.nextSibling);
  } else if (cmd === 'down') {
    var next = row.nextElementSibling;
    if (!next) return;
    $rows.insertBefore(next, row);
  }
  recompute();
  scheduleSave();
  afterFocusChange();
}

/* ---- bar ---- */
var barItems = [], barKey = '', barCtx = 'empty';
function renderBar() {
  var inp = isExpr(document.activeElement) ? document.activeElement : null;
  if (!inp) return;
  var pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
  var built = buildItems(inp.value.slice(0, pos));
  var key = built.items.map(function (it) { return (it.pred ? '!' : '') + it.label + '|' + (it.desc || '') + '|' + (it.replace || 0); }).join('\u0001');
  barItems = built.items;
  barCtx = built.ck;
  if (key === barKey) return;
  barKey = key;
  var frag = document.createDocumentFragment();
  barItems.forEach(function (it, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'key' + (it.pred ? ' pred' : '') + (it.kind === 'cmd' ? ' cmd' : '');
    b.setAttribute('data-i', i);
    b.tabIndex = -1;
    b.appendChild(document.createTextNode(it.label));
    if (it.desc) { var d = document.createElement('small'); d.textContent = it.desc; b.appendChild(d); }
    frag.appendChild(b);
  });
  $bar.textContent = '';
  $bar.appendChild(frag);
  $bar.scrollLeft = 0;
}
function keepFocus(el) {                                    /* buttons must not take focus from the field */
  ['pointerdown', 'mousedown'].forEach(function (type) {
    el.addEventListener(type, function (ev) { ev.preventDefault(); });
  });
}
keepFocus($bar);
$bar.addEventListener('click', function (ev) {
  var b = closest(ev.target, '.key');
  if (!b) return;
  ev.preventDefault();
  var it = barItems[+b.getAttribute('data-i')];
  if (it) insertItem(it);
});
document.addEventListener('selectionchange', function () { renderBar(); });
$rows.addEventListener('keyup', function () { renderBar(); });

/* ================= Header: Clear with Undo, Quit (Mac app), sheets ================= */

function twoTap(btn, action) {
  var armed = false, timer = null;
  function reset() { armed = false; clearTimeout(timer); btn.textContent = t(btn.getAttribute('data-t')); btn.classList.remove('armed'); }
  keepFocus(btn);
  btn.addEventListener('click', function (ev) {
    ev.preventDefault();
    if (!armed) { armed = true; btn.textContent = t('sure'); btn.classList.add('armed'); timer = setTimeout(reset, 3000); }
    else { reset(); action(); }
  });
}


/* Clear button: idle -> "Sure?" (3 s) -> cleared, and "Undo" for 6 s.
   Deleting a sheet also offers "Undo" here. clearSet('undo', fn) keeps fn to undo. */
var $clear = document.getElementById('btn-clear');
var clearIcon = $clear.innerHTML, clearState = 'idle', clearTimer = null, undoFn = null;
function clearSet(state, fn) {
  clearState = state;
  clearTimeout(clearTimer);
  undoFn = state === 'undo' ? fn : null;
  if (state === 'idle') $clear.innerHTML = clearIcon; else $clear.textContent = state === 'armed' ? t('sure') : t('undo');
  $clear.classList.toggle('pill', state !== 'idle');
  $clear.classList.toggle('armed', state === 'armed');
  if (state === 'armed') clearTimer = setTimeout(function () { clearSet('idle'); }, 3000);
  if (state === 'undo') clearTimer = setTimeout(function () { clearSet('idle'); }, 6000);
}
function setRows(lines) {                                   /* rewrites the sheet keeping the focused field */
  var keep = activeRow() || lastRow();
  rowEls().forEach(function (r) { if (r !== keep) $rows.removeChild(r); });
  inputOf(keep).value = '';
  inputOf(keep)._orig = '';
  lines.forEach(function (x) { $rows.insertBefore(makeRow(x), keep); });
  recompute();
  saveNow();
  barKey = '';
  renderBar();
  applyLayout();
}
keepFocus($clear);
$clear.addEventListener('click', function (ev) {
  ev.preventDefault();
  if (clearState === 'idle') clearSet('armed');
  else if (clearState === 'armed') {
    var lines = trimmedLines();
    setRows([]);
    $scroller.scrollTop = 0;
    if (lines.length) clearSet('undo', function () { setRows(lines); keepVisible(); });
    else clearSet('idle');
  } else if (clearState === 'undo') {
    var fn = undoFn;
    clearSet('idle');
    if (fn) fn();
  }
});

/* "Example", "Example 2"… or "Sheet 3", "Sheet 4"…: the first name not in use */
function freeName(base, n) {
  var names = book.sheets.map(function (s) { return s.name; }), name = n ? base + ' ' + n : base;
  while (names.indexOf(name) >= 0) name = base + ' ' + (n = (n || 1) + 1);
  return name;
}
function addSheet(name, lines) {
  saveNow();
  book.sheets.push({ name: name, lines: lines });
  switchSheet(book.sheets.length - 1);
}
document.getElementById('btn-example').addEventListener('click', function () {
  document.getElementById('help').hidden = true;
  document.getElementById('help-toggle').setAttribute('aria-expanded', 'false');
  addSheet(freeName(t('exampleName')), t('example').slice());
});

/* Copy sheet: the lines as text (expressions and comments, not the results), to paste in another sheet or device.
   execCommand works inside the Mac app too, where navigator.clipboard may not. */
document.getElementById('btn-copy').addEventListener('click', function () {
  var btn = this, text = trimmedLines().join('\n'), ok = false;
  var ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
  try { ok = document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  if (!ok && navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
  if (!btn._icon) btn._icon = btn.innerHTML;
  clearTimeout(btn._t);
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  btn.classList.add('done');
  btn._t = setTimeout(function () { btn.innerHTML = btn._icon; btn.classList.remove('done'); }, 1500);
});

twoTap(document.getElementById('btn-forget'), function () {
  counts = {};
  saveLearnNow();
  barKey = '';
  renderBar();
});

function renderTabs(editing) {
  $tabs.textContent = '';
  book.sheets.forEach(function (sh, i) {
    if (editing && i === book.cur) {
      var inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'chip-edit'; inp.id = 'sheet-name'; inp.value = sh.name; inp.maxLength = 24;
      inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocorrect', 'off'); inp.setAttribute('spellcheck', 'false');
      inp.setAttribute('enterkeyhint', 'done'); inp.setAttribute('aria-label', t('sheetName'));
      var commit = function () {
        if (inp._done) return; inp._done = true;
        var name = inp.value.trim();
        if (name) { sh.name = name; persist(); }
        renderTabs(false);
      };
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } });
      inp.addEventListener('blur', commit);
      $tabs.appendChild(inp);
      setTimeout(function () { inp.focus(); inp.select(); }, 0);
      return;
    }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'chip' + (i === book.cur ? ' on' : '');
    b.setAttribute('data-i', i);
    var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = sh.name; b.appendChild(nm);
    if (book.sheets.length > 1) {
      var x = document.createElement('span');
      x.className = 'x'; x.textContent = '×'; x.setAttribute('role', 'button');
      x.setAttribute('aria-label', t('delSheet') + ' ' + sh.name);
      b.appendChild(x);
    }
    $tabs.appendChild(b);
  });
  var add = document.createElement('button');
  add.type = 'button'; add.className = 'chip'; add.textContent = t('addSheet'); add.setAttribute('data-add', '1');
  $tabs.appendChild(add);
}
/* Before the rows are rebuilt: no field keeps the focus and the bar forgets it */
function leaveRows() {
  if (isExpr(document.activeElement)) document.activeElement.blur();
  lastInput = null;
}
function switchSheet(i) {
  saveNow();
  clearSet('idle');
  leaveRows();
  book.cur = i;
  showSheet();
  persist();
  renderTabs(false);
  $scroller.scrollTop = 0;
  applyLayout();
}
/* Drag a tab to reorder: with the mouse, just drag; on touch, press and hold, then drag */
var drag = null, dragSuppressClick = false;
function dragStart() {
  drag.on = true;
  drag.el.classList.add('dragging');
  if (drag.touch) drag.el.classList.add('lifted');
  drag.others = Array.prototype.filter.call($tabs.querySelectorAll('.chip[data-i]'), function (c) { return c !== drag.el; })
    .map(function (c) { var r = c.getBoundingClientRect(); return r.left + r.width / 2; });
}
$tabs.addEventListener('pointerdown', function (ev) {
  var b = closest(ev.target, '.chip');
  if (!b || !b.hasAttribute('data-i') || closest(ev.target, '.x') || book.sheets.length < 2) return;
  if (ev.pointerType === 'mouse' && ev.button !== 0) return;
  drag = { el: b, from: +b.getAttribute('data-i'), x0: ev.clientX, x: ev.clientX, id: ev.pointerId, touch: ev.pointerType !== 'mouse', on: false };
  if (drag.touch) drag.hold = setTimeout(function () { if (drag) dragStart(); }, 350);
});
$tabs.addEventListener('pointermove', function (ev) {
  if (!drag || ev.pointerId !== drag.id) return;
  drag.x = ev.clientX;
  var dx = ev.clientX - drag.x0;
  if (!drag.on) {
    if (drag.touch) { if (Math.abs(dx) > 8) { clearTimeout(drag.hold); drag = null; } return; }   /* moved before the hold: it is a scroll */
    if (Math.abs(dx) < 5) return;
    dragStart();
    try { drag.el.setPointerCapture(ev.pointerId); } catch (e) {}
  }
  drag.el.style.transform = 'translateX(' + dx + 'px)' + (drag.touch ? ' scale(1.06)' : '');
});
/* While dragging on touch, stop the tab bar from scrolling */
$tabs.addEventListener('touchmove', function (ev) { if (drag && drag.on) ev.preventDefault(); }, { passive: false });
function dragEnd(ev, cancel) {
  if (!drag || (ev && ev.pointerId !== drag.id)) return;
  clearTimeout(drag.hold);
  var d = drag; drag = null;
  if (!d.on) return;
  dragSuppressClick = true;
  setTimeout(function () { dragSuppressClick = false; }, 0);
  var to = cancel ? d.from : d.others.filter(function (cx) { return cx < d.x; }).length;
  if (to === d.from) { renderTabs(false); return; }
  saveNow();
  var curSheet = book.sheets[book.cur];
  var moved = book.sheets.splice(d.from, 1)[0];
  book.sheets.splice(to, 0, moved);
  book.cur = book.sheets.indexOf(curSheet);
  persist();
  renderTabs(false);
}
$tabs.addEventListener('pointerup', function (ev) { dragEnd(ev, false); });
$tabs.addEventListener('pointercancel', function (ev) { dragEnd(ev, true); });
$tabs.addEventListener('contextmenu', function (ev) { if (drag) ev.preventDefault(); });

$tabs.addEventListener('click', function (ev) {
  if (dragSuppressClick) { dragSuppressClick = false; return; }
  var b = closest(ev.target, '.chip');
  if (!b) return;
  var k = +b.getAttribute('data-i');
  /* × on a tab: first tap asks, second tap (within 3 s) deletes that sheet */
  if (b.hasAttribute('data-i') && (closest(ev.target, '.x') || b._armed)) {
    if (book.sheets.length < 2) return;
    if (!b._armed) {
      b._armed = true; b.classList.add('armed');
      b.querySelector('.nm').textContent = t('delQ');
      b._t = setTimeout(function () { renderTabs(false); }, 3000);
      return;
    }
    clearTimeout(b._t);
    deleteSheet(k);
    return;
  }
  if (b.getAttribute('data-add')) { addSheet(freeName(t('sheet'), book.sheets.length + 1), []); return; }
  if (k === book.cur) renderTabs(true);
  else switchSheet(k);
});
/* Deletes sheet k; "Undo" on the Clear button puts it back for 6 s */
function deleteSheet(k) {
  saveNow();
  var wasCur = k === book.cur, gone = book.sheets.splice(k, 1)[0];
  if (k < book.cur || (wasCur && book.cur > 0)) book.cur--;
  if (wasCur) { leaveRows(); showSheet(); }
  persist();
  renderTabs(false);
  applyLayout();
  clearSet('undo', function () {
    saveNow();
    var open = book.sheets[book.cur];
    book.sheets.splice(k, 0, gone);
    if (wasCur) { switchSheet(k); return; }
    book.cur = book.sheets.indexOf(open);
    persist();
    renderTabs(false);
  });
}


/* ================= Options: language, text size, significant digits ================= */

function applyTexts() {
  document.documentElement.lang = set.lang;
  tellMac('lang:' + set.lang);
  Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) {
    if (el.classList.contains('armed')) return;
    el.textContent = t(el.getAttribute('data-t'));
  });
  if (clearState !== 'idle') clearSet(clearState, undoFn);
  document.getElementById('prec-val').textContent = set.prec;
  document.getElementById('help-text').innerHTML = t('help') + constTable();
  Array.prototype.forEach.call(document.querySelectorAll('[data-t-title]'), function (el) { el.title = t(el.getAttribute('data-t-title')); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-t-label]'), function (el) { el.title = t(el.getAttribute('data-t-label')); el.setAttribute('aria-label', el.title); });
  $tabs.setAttribute('aria-label', t('sheets'));
  $bar.setAttribute('aria-label', t('symbols'));
  rowEls().forEach(function (r) { inputOf(r).setAttribute('aria-label', t('expr')); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-lang]'), function (b) { b.classList.toggle('on', b.getAttribute('data-lang') === set.lang); });
}
document.getElementById('quick').addEventListener('click', function (ev) {
  var zb = closest(ev.target, '[data-size]');
  if (zb) { changeSize(+zb.getAttribute('data-size')); return; }
  var pb = closest(ev.target, '[data-prec]');
  if (pb) changePrec(+pb.getAttribute('data-prec'));
});
document.getElementById('help-toggle').addEventListener('click', function () {
  var h = document.getElementById('help');
  h.hidden = !h.hidden;
  this.setAttribute('aria-expanded', h.hidden ? 'false' : 'true');
});
document.getElementById('help').addEventListener('click', function (ev) {
  var b = closest(ev.target, '[data-lang]');
  if (!b) return;
  var old = set.lang;
  set.lang = b.getAttribute('data-lang');
  if (old !== set.lang) {                                   /* an untouched example sheet follows the language */
    saveNow();
    var oldEx = JSON.stringify(L[old].example);
    book.sheets.forEach(function (sh) { if (JSON.stringify(sh.lines) === oldEx) sh.lines = t('example').slice(); });
    if (/^(Sheet|Hoja) 1$/.test(book.sheets[0].name) && book.sheets.length === 1) book.sheets[0].name = t('sheet') + ' 1';
    persist();
    leaveRows();
    showSheet();
  }
  saveSettings();
  applyTexts();
  recompute();
  renderTabs(false);
  barKey = '';
  renderBar();
});

/* About: the ⓘ button. The Mac app shows its own About panel; the web version, a dialog. */
var $about = document.getElementById('about');
document.getElementById('btn-info').addEventListener('click', function () {
  if (macApp) { tellMac('about'); return; }
  if ($about.showModal) $about.showModal(); else $about.setAttribute('open', '');
});
document.getElementById('about-close').addEventListener('click', function () {
  if ($about.close) $about.close(); else $about.removeAttribute('open');
});
$about.addEventListener('click', function (ev) { if (ev.target === $about && $about.close) $about.close(); });   /* click outside the box */

/* Text size: buttons in the options, and ⌘+ / ⌘− / ⌘0 in the Mac app (window.tizaTextSize) */
function changeSize(d) {
  set.size = d === 0 ? 2 : Math.max(0, Math.min(SIZES.length - 1, set.size + d));
  saveSettings();
  applySize();
  autosizeAll();
  keepVisible();
}
window.tizaTextSize = changeSize;

/* Significant digits shown in the results (3 to 15) */
function changePrec(d) {
  set.prec = Math.max(3, Math.min(15, set.prec + d));
  saveSettings();
  document.getElementById('prec-val').textContent = set.prec;
  recompute();
}

/* ================= Mac app bridge =================
   The app sets window.tizaMac and listens on the "tiza" handler for: "quit", "hide", "about", "login:on", "login:off", "lang:en", "lang:es".
   It calls window.tizaSetLogin(on) with the state of Open at login (macOS 13 or later) and window.tizaTextSize(d) for ⌘+ ⌘− ⌘0. */
var macApp = window.tizaMac && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.tiza;
function tellMac(msg) { if (macApp) macApp.postMessage(msg); }
if (macApp) {
  var $quit = document.getElementById('btn-quit'), $login = document.getElementById('chk-login');
  $quit.hidden = false;
  $quit.addEventListener('click', function () { saveNow(); saveLearnNow(); tellMac('quit'); });
  window.tizaSetLogin = function (on) {
    document.getElementById('login-opt').hidden = false;
    $login.checked = !!on;
  };
  $login.addEventListener('change', function () { tellMac($login.checked ? 'login:on' : 'login:off'); });
  /* Esc hides the calculator, unless something in the page has used it */
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !ev.defaultPrevented) { saveNow(); saveLearnNow(); tellMac('hide'); }
  });
}

/* ================= Start ================= */

document.addEventListener('visibilitychange', function () { if (document.hidden) { saveNow(); saveLearnNow(); } });
window.addEventListener('pagehide', function () { saveNow(); saveLearnNow(); });

loadBook();
lastJs = JSON.stringify(book);
applyTexts();
showSheet();
renderTabs(false);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(autosizeAll);

/* Offline support when served over http(s) (GitHub Pages); not used inside the Mac app */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  /* A new version has just been installed: reload once to show it (not on the very first visit) */
  var hadWorker = !!navigator.serviceWorker.controller, reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadWorker || reloaded) return;
    reloaded = true; saveNow(); saveLearnNow(); location.reload();
  });
}

/* For the automated tests */
window.__calc = { evaluateSheet: evaluateSheet, prep: prep, getLines: getLines, buildItems: buildItems,
  settings: function () { return set; }, counts: function () { return counts; }, book: function () { return book; } };
})();
