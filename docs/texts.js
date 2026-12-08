/* tiza calculator: interface texts (English and Spanish) and the example sheet.
   Loaded before app.js, which reads window.TIZA_TEXTS. "%" in a message is replaced by a name. */
(function () {
'use strict';

/* Example sheet: [expression, English comment, Spanish comment]. A line with no expression is a heading. */
var EXAMPLE = [
  ['', 'Welcome to tiza calculator. Edit or delete anything.', 'Bienvenido a tiza calculator. Edita o borra lo que quieras.'],
  ['', 'Basics', 'Lo básico'],
  ['2 + 3 * 4'],
  ['(2 + 3) * 4'],
  ['2^10'],
  ['√2'],
  ['ans^2   ', 'ans is the previous result', 'ans es el resultado anterior'],
  ['', 'Variables and SI constants', 'Variables y constantes SI'],
  ['λ = 800e-9   ', 'wavelength (m)', 'longitud de onda (m)'],
  ['f = c / λ    ', 'frequency (Hz)', 'frecuencia (Hz)'],
  ['E = h f / eV  ', 'photon energy (eV)', 'energía del fotón (eV)'],
  ['ω = 2 π f'],
  ['T = 1 / f    ', 'optical period (s)', 'periodo óptico (s)'],
  ['kB * 300 / eV   ', 'kT at 300 K (eV)', 'kT a 300 K (eV)'],
  ['', 'Functions', 'Funciones'],
  ['sin(30 deg)'],
  ['atan2(1, 1) / deg   ', 'in degrees', 'en grados'],
  ['log10(1e-3)'],
  ['max(1.5, 2.7, 0.3)'],
  ['g(x) = x² + 1'],
  ['g(3)'],
  ['gauss(x, σ) = exp(-x^2 / (2 σ^2))'],
  ['gauss(1, 2)'],
  ['', 'Complex numbers', 'Números complejos'],
  ['z = 3 + 4i'],
  ['abs(z)'],
  ['conj(z)'],
  ['2 exp(i π/4)'],
  ['', 'A laser pulse', 'Un pulso láser'],
  ['Ep = 1.5e-3   ', 'energy (J)', 'energía (J)'],
  ['τ = 30e-15    ', 'duration (s)', 'duración (s)'],
  ['P = Ep / τ    ', 'peak power (W)', 'potencia de pico (W)']
];
function example(k) {
  return EXAMPLE.map(function (r) { return r.length > 1 ? r[0] + '# ' + r[k] : r[0]; });
}

window.TIZA_TEXTS = {
  en: {
    clear: 'Clear', sure: 'Sure?', undo: 'Undo', quit: 'Quit',
    helpTitle: 'Help and options', language: 'Language', textSize: 'Text size', digits: 'Significant digits', digitsShort: 'digits',
    exampleBtn: 'Open example sheet', exampleNote: 'Adds a new sheet with examples; your sheets are not touched.', exampleName: 'Example',
    copySheet: 'Copy sheet as text', clearSheet: 'Clear sheet',
    forget: 'Reset suggestions', forgetNote: 'The symbol bar learns what you type most often; this resets it.',
    login: 'Open at login', info: 'About tiza calculator', version: 'Version', license: 'MIT License', close: 'Close',
    sheet: 'Sheet', addSheet: '+ sheet', sheets: 'Sheets', sheetName: 'Sheet name', delSheet: 'Delete sheet', delQ: 'Delete?',
    expr: 'Expression', symbols: 'Symbols', insLine: '+ line', up: '↑ up', down: '↓ down',
    func: 'function', yes: 'true', no: 'false',
    noMath: 'The calculation engine (math.js) could not be loaded. Reload the page.',
    unknown: 'Unknown “%”', unknownF: 'Unknown function “%”', notF: '“%” is not a function',
    nargs: 'Wrong number of arguments', endMissing: 'Something is missing at the end',
    paren: 'A parenthesis is not closed', valueExp: 'A value is missing', syntax: 'I cannot parse this',
    cannot: 'Cannot compute', isFunc: '“%” is a function: use another name', isConst: '“%” is a constant: use another name',
    example: example(1),
    help:
      '<p>One expression per line, no units: everything is a number (use SI). Variables: <code>λ = 800e-9</code>. Functions: <code>g(x) = x^2 + 1</code>. ' +
      'A space means product: <code>h f</code>. Comments start with <code>#</code>. Decimal point, with <code>,</code> or <code>;</code> between arguments: <code>max(1.5, 2)</code>.</p>' +
      '<p><code>ans</code> is the previous result. Constants (table below) and built-in functions cannot be redefined.</p>' +
      '<p>Greek letters and symbols: type <code>\\</code> and pick (<code>\\la</code> gives λ, <code>\\hbar</code> gives ħ).</p>' +
      '<p>Tap a result to insert it in the active line (with full precision); press and hold to copy it. The buttons at the top copy the sheet as text, clear it and show information. Copying puts the whole sheet on the clipboard; pasting several lines creates several rows, so you can move a sheet to another device. ' +
      'At the end of the bar: insert a line above, and move the active line up or down. Tap the active sheet to rename it; × deletes a sheet (tap twice; Undo on the Clear button brings it back). Drag a sheet to reorder (on touch screens, press and hold first).</p>' +
      '<p>Everything stays on this device (browser storage). On iPhone, use Share › Add to Home Screen to install it as an app that works offline.</p>',
    constTitle: 'Constants (SI, CODATA 2022)',
    constAlso: 'Also <code>eps0</code>, <code>mu0</code> and <code>alpha_f</code>.',
    /* Constants table, in the order of CONST_TABLE in app.js */
    ctab: ['speed of light', 'Planck', 'h/2π', 'elementary charge', 'electronvolt (J)', 'Euler', 'pi', 'imaginary unit', 'degree (π/180)', 'Boltzmann', 'Avogadro',
      'electron, proton mass', 'permittivity, permeability', 'Bohr radius', 'fine structure', 'gravitation'],
    /* Short descriptions shown in the bar */
    funcs: { sin: 'sine', cos: 'cosine', tan: 'tangent', sqrt: 'root', exp: 'exponential', log: 'ln', log10: 'log₁₀', log2: 'log₂',
      abs: 'abs. value', max: 'maximum', min: 'minimum', asin: 'arcsine', acos: 'arccosine', atan: 'arctangent', atan2: 'atan(y, x)',
      sinh: 'hyp. sine', cosh: 'hyp. cosine', tanh: 'hyp. tangent', cbrt: 'cube root', round: 'round', floor: 'floor', ceil: 'ceiling', sign: 'sign', mod: 'remainder',
      re: 'real part', im: 'imag. part', arg: 'phase', conj: 'conjugate' },
    consts: { c: 'speed of light', h: 'Planck', hbar: 'ħ', 'ħ': 'h/2π', qe: 'charge', e: 'Euler', kB: 'Boltzmann', NA: 'Avogadro', me: 'electron mass', mp: 'proton mass',
      'ε0': 'permittivity', eps0: 'ε0', 'μ0': 'permeability', mu0: 'μ0', a0: 'Bohr radius', 'αf': 'fine structure', alpha_f: 'αf', Gg: 'gravitation',
      eV: 'electronvolt', deg: 'degree', i: 'imaginary', ans: 'previous' }
  },
  es: {
    clear: 'Borrar', sure: '¿Seguro?', undo: 'Deshacer', quit: 'Salir',
    helpTitle: 'Ayuda y opciones', language: 'Idioma', textSize: 'Tamaño del texto', digits: 'Cifras significativas', digitsShort: 'cifras',
    exampleBtn: 'Abrir hoja de ejemplo', exampleNote: 'Añade una hoja nueva con ejemplos; tus hojas no se tocan.', exampleName: 'Ejemplo',
    copySheet: 'Copiar la hoja como texto', clearSheet: 'Borrar la hoja',
    forget: 'Reiniciar sugerencias', forgetNote: 'La barra de símbolos aprende lo que más escribes; esto la reinicia.',
    login: 'Abrir al iniciar sesión', info: 'Acerca de tiza calculator', version: 'Versión', license: 'Licencia MIT', close: 'Cerrar',
    sheet: 'Hoja', addSheet: '+ hoja', sheets: 'Hojas', sheetName: 'Nombre de la hoja', delSheet: 'Eliminar hoja', delQ: '¿Eliminar?',
    expr: 'Expresión', symbols: 'Símbolos', insLine: '+ línea', up: '↑ subir', down: '↓ bajar',
    func: 'función', yes: 'cierto', no: 'falso',
    noMath: 'No se ha podido cargar el motor de cálculo (math.js). Vuelve a cargar la página.',
    unknown: 'No conozco «%»', unknownF: 'No conozco la función «%»', notF: '«%» no es una función',
    nargs: 'Número de argumentos incorrecto', endMissing: 'Falta algo al final',
    paren: 'Falta cerrar un paréntesis', valueExp: 'Falta un valor', syntax: 'No entiendo la expresión',
    cannot: 'No se puede calcular', isFunc: '«%» es una función: usa otro nombre', isConst: '«%» es una constante: usa otro nombre',
    example: example(2),
    help:
      '<p>Una expresión por línea, sin unidades: todo son números (usa el SI). Variables: <code>λ = 800e-9</code>. Funciones: <code>g(x) = x^2 + 1</code>. ' +
      'Producto con un espacio: <code>h f</code>. Comentarios con <code>#</code>. Punto decimal y <code>,</code> o <code>;</code> entre argumentos: <code>max(1.5, 2)</code>.</p>' +
      '<p><code>ans</code> es el resultado anterior. No se pueden redefinir las constantes (tabla de abajo) ni las funciones.</p>' +
      '<p>Letras griegas y símbolos: escribe <code>\\</code> y elige (<code>\\la</code> da λ, <code>\\hbar</code> da ħ).</p>' +
      '<p>Toca un resultado para insertarlo en la línea activa (con precisión completa); mantenlo pulsado para copiarlo. Los botones de arriba copian la hoja como texto, la borran y muestran información. Al copiar, la hoja entera va al portapapeles; al pegar varias líneas se crean varias filas, así puedes pasar una hoja a otro dispositivo. ' +
      'Al final de la barra: insertar una línea encima y subir o bajar la línea activa. Toca la hoja activa para cambiarle el nombre; × elimina una hoja (hay que pulsar dos veces; Deshacer, en el botón Borrar, la recupera). Arrastra una hoja para cambiarla de sitio (en pantallas táctiles, mantenla pulsada antes).</p>' +
      '<p>Todo se guarda en este dispositivo (almacenamiento del navegador). En el iPhone, usa Compartir › Añadir a pantalla de inicio para instalarla como app que funciona sin conexión.</p>',
    constTitle: 'Constantes (SI, CODATA 2022)',
    constAlso: 'También <code>eps0</code>, <code>mu0</code> y <code>alpha_f</code>.',
    ctab: ['velocidad de la luz', 'Planck', 'h/2π', 'carga elemental', 'electronvoltio (J)', 'Euler', 'pi', 'unidad imaginaria', 'grado (π/180)', 'Boltzmann', 'Avogadro',
      'masa electrón, protón', 'permitividad, permeabilidad', 'radio de Bohr', 'estructura fina', 'gravitación'],
    funcs: { sin: 'seno', cos: 'coseno', tan: 'tangente', sqrt: 'raíz', exp: 'exponencial', log: 'ln', log10: 'log₁₀', log2: 'log₂',
      abs: 'valor abs.', max: 'máximo', min: 'mínimo', asin: 'arcoseno', acos: 'arcocoseno', atan: 'arcotangente', atan2: 'arcotg(y; x)',
      sinh: 'seno hip.', cosh: 'coseno hip.', tanh: 'tg hip.', cbrt: 'raíz cúbica', round: 'redondeo', floor: 'suelo', ceil: 'techo', sign: 'signo', mod: 'resto',
      re: 'parte real', im: 'parte imag.', arg: 'fase', conj: 'conjugado' },
    consts: { c: 'vel. luz', h: 'Planck', hbar: 'ħ', 'ħ': 'h/2π', qe: 'carga', e: 'Euler', kB: 'Boltzmann', NA: 'Avogadro', me: 'masa electrón', mp: 'masa protón',
      'ε0': 'permitividad', eps0: 'ε0', 'μ0': 'permeabilidad', mu0: 'μ0', a0: 'radio de Bohr', 'αf': 'estructura fina', alpha_f: 'αf', Gg: 'gravitación',
      eV: 'electronvoltio', deg: 'grado', i: 'imaginaria', ans: 'anterior' }
  }
};
})();
