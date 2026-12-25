/* FlashMaster — Zoom Hélicon escuela de fotografía
   Autoría y desarrollo didáctico: Fernando Pantaleón.
   Todo el contenido se crea con nodos del DOM y textContent (sin innerHTML). */
'use strict';

/* =========================================================================
   0. UTILIDADES DE DOM SEGURAS
   ========================================================================= */
const byId = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function setIcon(svgNode, name) {
  const use = svgNode.querySelector('use') || svgNode.appendChild(svgEl('use'));
  use.setAttribute('href', `#i-${name}`);
}

/* Texto con **negritas** convertido a nodos, sin interpretar HTML */
function richText(str) {
  const frag = document.createDocumentFragment();
  String(str).split(/(\*\*[^*]+\*\*)/).forEach(part => {
    if (!part) return;
    if (part.startsWith('**') && part.endsWith('**')) frag.append(el('strong', {}, part.slice(2, -2)));
    else frag.append(document.createTextNode(part));
  });
  return frag;
}

/* Grupos de opciones accesibles: flechas, Inicio y Fin mueven y seleccionan */
function syncRoving(group, selector) {
  const items = [...group.querySelectorAll(selector)];
  const current = items.find(b => b.getAttribute('aria-checked') === 'true' && !b.disabled)
    || items.find(b => !b.disabled) || items[0];
  items.forEach(b => b.setAttribute('tabindex', b === current ? '0' : '-1'));
}

function enableRadioKeys(group, selector) {
  group.addEventListener('keydown', (e) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const items = [...group.querySelectorAll(selector)].filter(b => !b.disabled);
    let i = items.indexOf(document.activeElement);
    if (i < 0 || !items.length) return;
    e.preventDefault();
    if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = items.length - 1;
    else i = (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[i].click();
    const target = [...group.querySelectorAll(selector)].filter(b => !b.disabled)[i];
    if (target) target.focus();
  });
}

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollBehavior = () => (reduceMotion() ? 'auto' : 'smooth');

/* =========================================================================
   1. MOTOR DE SONIDO (WEB AUDIO API)
   ========================================================================= */
const sound = {
  ctx: null,
  muted: false,
  play(freq, type, dur, delay = 0) {
    if (this.muted) return;
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch (e) { /* sin audio disponible */ }
  },
  click() { this.play(520, 'sine', 0.04); },
  flashPop() {
    this.play(900, 'sine', 0.06, 0);
    this.play(1340, 'triangle', 0.08, 0.03);
  },
  ok() {
    this.play(523.25, 'triangle', 0.11, 0);
    this.play(659.25, 'triangle', 0.13, 0.08);
    this.play(783.99, 'triangle', 0.2, 0.16);
  },
  err() {
    this.play(210, 'sawtooth', 0.15, 0);
    this.play(170, 'sawtooth', 0.2, 0.13);
  }
};

/* =========================================================================
   2. DATOS DE EQUIVALENCIAS Y RETOS (contenido didáctico sin cambios)
   ========================================================================= */
const POWER_STEPS = ['1/1', '1/2', '1/4', '1/8', '1/16', '1/32', '1/64', '1/128', '1/256'];

    const APERTURE_THIRDS = [
      { label: 'f/1.4 (Paso entero)', val: 1.4, idx: 0, full: true },
      { label: 'f/1.6 (+1/3)', val: 1.6, idx: 1, full: false },
      { label: 'f/1.8 (+2/3)', val: 1.8, idx: 2, full: false },
      { label: 'f/2 (Paso entero)', val: 2, idx: 3, full: true },
      { label: 'f/2.2 (+1/3)', val: 2.2, idx: 4, full: false },
      { label: 'f/2.5 (+2/3)', val: 2.5, idx: 5, full: false },
      { label: 'f/2.8 (Paso entero)', val: 2.8, idx: 6, full: true },
      { label: 'f/3.2 (+1/3)', val: 3.2, idx: 7, full: false },
      { label: 'f/3.5 (+2/3)', val: 3.5, idx: 8, full: false },
      { label: 'f/4 (Paso entero)', val: 4, idx: 9, full: true },
      { label: 'f/4.5 (+1/3)', val: 4.5, idx: 10, full: false },
      { label: 'f/5.0 (+2/3)', val: 5.0, idx: 11, full: false },
      { label: 'f/5.6 (Paso entero)', val: 5.6, idx: 12, full: true },
      { label: 'f/6.3 (+1/3)', val: 6.3, idx: 13, full: false },
      { label: 'f/7.1 (+2/3)', val: 7.1, idx: 14, full: false },
      { label: 'f/8 (Paso entero)', val: 8, idx: 15, full: true },
      { label: 'f/9 (+1/3)', val: 9, idx: 16, full: false },
      { label: 'f/10 (+2/3)', val: 10, idx: 17, full: false },
      { label: 'f/11 (Paso entero)', val: 11, idx: 18, full: true },
      { label: 'f/13 (+1/3)', val: 13, idx: 19, full: false },
      { label: 'f/14 (+2/3)', val: 14, idx: 20, full: false },
      { label: 'f/16 (Paso entero)', val: 16, idx: 21, full: true },
      { label: 'f/18 (+1/3)', val: 18, idx: 22, full: false },
      { label: 'f/20 (+2/3)', val: 20, idx: 23, full: false },
      { label: 'f/22 (Paso entero)', val: 22, idx: 24, full: true }
    ];

    const ISO_THIRDS = [
      { label: 'ISO 100 (el del NG)', val: 100, idx: 0, full: true },
      { label: 'ISO 125 (+1/3)', val: 125, idx: 1, full: false },
      { label: 'ISO 160 (+2/3)', val: 160, idx: 2, full: false },
      { label: 'ISO 200 (+1 paso)', val: 200, idx: 3, full: true },
      { label: 'ISO 250 (+1 1/3)', val: 250, idx: 4, full: false },
      { label: 'ISO 320 (+1 2/3)', val: 320, idx: 5, full: false },
      { label: 'ISO 400 (+2 pasos)', val: 400, idx: 6, full: true },
      { label: 'ISO 500 (+2 1/3)', val: 500, idx: 7, full: false },
      { label: 'ISO 640 (+2 2/3)', val: 640, idx: 8, full: false },
      { label: 'ISO 800 (+3 pasos)', val: 800, idx: 9, full: true },
      { label: 'ISO 1000 (+3 1/3)', val: 1000, idx: 10, full: false },
      { label: 'ISO 1250 (+3 2/3)', val: 1250, idx: 11, full: false },
      { label: 'ISO 1600 (+4 pasos)', val: 1600, idx: 12, full: true },
      { label: 'ISO 2000 (+4 1/3)', val: 2000, idx: 13, full: false },
      { label: 'ISO 2500 (+4 2/3)', val: 2500, idx: 14, full: false },
      { label: 'ISO 3200 (+5 pasos)', val: 3200, idx: 15, full: true },
      { label: 'ISO 4000 (+5 1/3)', val: 4000, idx: 16, full: false },
      { label: 'ISO 5000 (+5 2/3)', val: 5000, idx: 17, full: false },
      { label: 'ISO 6400 (+6 pasos)', val: 6400, idx: 18, full: true },
      { label: 'ISO 8000 (+6 1/3)', val: 8000, idx: 19, full: false },
      { label: 'ISO 10000 (+6 2/3)', val: 10000, idx: 20, full: false },
      { label: 'ISO 12800 (+7 pasos)', val: 12800, idx: 21, full: true }
    ];

    /* t = posición en tercios de paso respecto a 1/125 s (positivo = más rápido) */
    const SHUTTER_OPTIONS = [
      { id: '1s', label: '1"', t: -21 },
      { id: '1_2', label: '1/2"', t: -18 },
      { id: '1_4', label: '1/4"', t: -15 },
      { id: '1_8', label: '1/8"', t: -12 },
      { id: '1_15', label: '1/15"', t: -9 },
      { id: '1_30', label: '1/30"', t: -6 },
      { id: '1_60', label: '1/60"', t: -3 },
      { id: '1_100', label: '1/100"', t: -1 },
      { id: '1_125', label: '1/125"', t: 0 },
      { id: '1_160', label: '1/160"', t: 1 },
      { id: '1_200', label: '1/200"', t: 2 },
      { id: '1_250', label: '1/250"', t: 3 },
      { id: '1_320', label: '1/320"', t: 4 },
      { id: '1_400', label: '1/400"', t: 5 },
      { id: '1_500', label: '1/500"', t: 6 },
      { id: '1_640', label: '1/640"', t: 7 },
      { id: '1_800', label: '1/800"', t: 8 },
      { id: '1_1000', label: '1/1000"', t: 9 },
      { id: '1_1250', label: '1/1250"', t: 10 },
      { id: '1_1600', label: '1/1600"', t: 11 },
      { id: '1_2000', label: '1/2000"', t: 12 },
      { id: '1_4000', label: '1/4000"', t: 15 },
      { id: '1_8000', label: '1/8000"', t: 18 }
    ];

    /* Velocidad máxima de sincronización de la cámara del alumno */
    const SYNC_OPTIONS = [
      { id: '1_160', label: '1/160 s', t: 1 },
      { id: '1_200', label: '1/200 s', t: 2 },
      { id: '1_250', label: '1/250 s', t: 3 }
    ];

    const THIRDS_TEXT = ['', '1/3', '2/3'];
    function stopsText(thirds) {
      const whole = Math.floor(thirds / 3);
      const rest = THIRDS_TEXT[thirds % 3];
      if (!whole) return `${rest} de paso`;
      return `${whole}${rest ? ' ' + rest : ''} paso${whole > 1 || rest ? 's' : ''}`;
    }

    function shutterHssThirds(s, syncT) { return Math.max(0, s.t - syncT); }

    function shutterTag(s, syncT) {
      const over = s.t - syncT;
      if (over > 0) return `Alta velocidad (HSS): +${stopsText(over)} sobre la sincro`;
      if (over === 0) return 'Velocidad máxima de sincro';
      if (s.t <= -12) return 'Sincro lenta: entra mucha luz ambiente';
      if (s.t <= -6) return 'Dentro de sincro: entra luz ambiente';
      return 'Dentro de sincro';
    }

    const FLASH_POWER_THIRDS = [
      '1/1', '1/2+0,7', '1/2+0,3',
      '1/2', '1/4+0,7', '1/4+0,3',
      '1/4', '1/8+0,7', '1/8+0,3',
      '1/8', '1/16+0,7', '1/16+0,3',
      '1/16', '1/32+0,7', '1/32+0,3',
      '1/32', '1/64+0,7', '1/64+0,3',
      '1/64', '1/128+0,7', '1/128+0,3',
      '1/128', '1/256+0,7', '1/256+0,3',
      '1/256'
    ];

    const PDF_TABLE_ROWS = [
      { inc: 'Paso entero', f: 'f/1.4', shutter: '1"', iso: '100', flash: '1/1', full: true },
      { inc: '+ 1/3 paso', f: 'f/1.6', shutter: '1/1.3"', iso: '125', flash: '1/2+0,7', full: false },
      { inc: '+ 2/3 paso', f: 'f/1.8', shutter: '1/1.6"', iso: '160', flash: '1/2+0,3', full: false },
      { inc: 'Paso entero', f: 'f/2', shutter: '1/2"', iso: '200', flash: '1/2', full: true },
      { inc: '+ 1/3 paso', f: 'f/2.2', shutter: '1/2.5"', iso: '250', flash: '1/4+0,7', full: false },
      { inc: '+ 2/3 paso', f: 'f/2.5', shutter: '1/3"', iso: '320', flash: '1/4+0,3', full: false },
      { inc: 'Paso entero', f: 'f/2.8', shutter: '1/4"', iso: '400', flash: '1/4', full: true },
      { inc: '+ 1/3 paso', f: 'f/3.2', shutter: '1/5"', iso: '500', flash: '1/8+0,7', full: false },
      { inc: '+ 2/3 paso', f: 'f/3.5', shutter: '1/6"', iso: '640', flash: '1/8+0,3', full: false },
      { inc: 'Paso entero', f: 'f/4', shutter: '1/8"', iso: '800', flash: '1/8', full: true },
      { inc: '+ 1/3 paso', f: 'f/4.5', shutter: '1/10"', iso: '1000', flash: '1/16+0,7', full: false },
      { inc: '+ 2/3 paso', f: 'f/5.0', shutter: '1/13"', iso: '1250', flash: '1/16+0,3', full: false },
      { inc: 'Paso entero', f: 'f/5.6', shutter: '1/15"', iso: '1600', flash: '1/16', full: true },
      { inc: '+ 1/3 paso', f: 'f/6.3', shutter: '1/20"', iso: '2000', flash: '1/32+0,7', full: false },
      { inc: '+ 2/3 paso', f: 'f/7.1', shutter: '1/25"', iso: '2500', flash: '1/32+0,3', full: false },
      { inc: 'Paso entero', f: 'f/8', shutter: '1/30"', iso: '3200', flash: '1/32', full: true },
      { inc: '+ 1/3 paso', f: 'f/9', shutter: '1/40"', iso: '4000', flash: '1/64+0,7', full: false },
      { inc: '+ 2/3 paso', f: 'f/10', shutter: '1/50"', iso: '5000', flash: '1/64+0,3', full: false },
      { inc: 'Paso entero', f: 'f/11', shutter: '1/60"', iso: '6400', flash: '1/64', full: true },
      { inc: '+ 1/3 paso', f: 'f/13', shutter: '1/80"', iso: '8000', flash: '1/128+0,7', full: false },
      { inc: '+ 2/3 paso', f: 'f/14', shutter: '1/100"', iso: '10000', flash: '1/128+0,3', full: false },
      { inc: 'Paso entero', f: 'f/16', shutter: '1/125"', iso: '12800', flash: '1/128', full: true },
      { inc: '+ 1/3 paso', f: 'f/18', shutter: '1/160"', iso: '16000', flash: '1/256+0,7', full: false },
      { inc: '+ 2/3 paso', f: 'f/20', shutter: '1/200"', iso: '20000', flash: '1/256+0,3', full: false },
      { inc: 'Paso entero', f: 'f/22', shutter: '1/250"', iso: '25600', flash: '1/256', full: true }
    ];

    const LIGHT_ROLES = [
      { id: 'main', name: 'Luz principal', defaultRatioThirds: 0, pos: { x: 70, y: 100 } },
      { id: 'secondary', name: 'Luz secundaria', defaultRatioThirds: -3, pos: { x: 275, y: 105 } },
      { id: 'fill', name: 'Luz de relleno', defaultRatioThirds: -6, pos: { x: 128, y: 118 } },
      { id: 'rim', name: 'Contraluz o perfil', defaultRatioThirds: 3, pos: { x: 255, y: 32 } }
    ];

    /* =========================================================================
       3. RETOS PRÁCTICOS PROGRESIVOS
       ========================================================================= */
    /* Cada reto: los valores esperados (expected*) no cambian.
       Paso 2 y paso 3 se expresan como ajuste del FLASH (negativo = bajar potencia). */
    const CHALLENGES = [
      {
        badge: 'FLASH DIRECTO',
        title: '1. Retrato directo en estudio (NG 32 a 2 m)',
        story: 'Tu flash tiene número guía 32 y está a 2 m de la modelo, disparando directo. La cámara está en f/5.6, ISO 200 y 1/125 s.',
        mode: 'direct',
        distText: '2 m',
        gn: 32,
        aperture: 'f/5.6',
        iso: '200',
        shutter: '1/125',
        modifierLoss: 0,
        setupAlert: 'Flash directo, sin modificadores. 1/125 s está por debajo de la sincronización máxima de tu cámara (1/200 s), así que la velocidad no cuenta.',
        expectedF: 'f/16',
        expectedFStops: '-3',
        expectedIsoStops: '-1',
        expectedPower: '1/16',
        hint: 'Divide el número guía entre la distancia: ese es el f/ que daría el flash a plena potencia. Después cuenta cuántos pasos enteros hay desde ese f/ hasta el f/ de la cámara, y cuántos pasos hay de ISO 100 a ISO 200.',
        explanation: [
          '**1. Base:** NG 32 ÷ 2 m = **f/16**.',
          '**2. Apertura:** de f/16 a f/5.6 abres 3 pasos (f/11, f/8, f/5.6): entra más luz, así que bajas el flash **3 pasos**.',
          '**3. ISO 200:** es 1 paso más sensible que ISO 100: bajas el flash **1 paso**.',
          '**Resultado:** 4 pasos menos desde 1/1 (1/2, 1/4, 1/8, 1/16) = **1/16**.'
        ]
      },
      {
        badge: 'FLASH DIRECTO',
        title: '2. Plano entero a 4 m (NG 32)',
        story: 'Te alejas a 4 m para sacar el plano entero, con el mismo flash de NG 32 disparando directo. La cámara está en f/4, ISO 100 y 1/160 s.',
        mode: 'direct',
        distText: '4 m',
        gn: 32,
        aperture: 'f/4',
        iso: '100',
        shutter: '1/160',
        modifierLoss: 0,
        setupAlert: 'Flash directo a 4 m. ISO 100 es el ISO al que se mide el número guía, así que el ISO no cambia nada.',
        expectedF: 'f/8',
        expectedFStops: '-2',
        expectedIsoStops: '0',
        expectedPower: '1/4',
        hint: 'Al doblar la distancia, el f/ base se reduce a la mitad del número. Calcula NG ÷ 4 m y cuenta los pasos hasta f/4.',
        explanation: [
          '**1. Base:** NG 32 ÷ 4 m = **f/8**.',
          '**2. Apertura:** de f/8 a f/4 abres 2 pasos (f/5.6, f/4): bajas el flash **2 pasos**.',
          '**3. ISO 100:** es el ISO de referencia del número guía: **0 pasos**.',
          '**Resultado:** 2 pasos menos desde 1/1 = **1/4**.'
        ]
      },
      {
        badge: 'FLASH REBOTADO',
        title: '3. Rebote en techo blanco (2 m + 2 m)',
        story: 'Rebotas el flash de NG 32 en un techo blanco: hay 2 m del flash al techo y 2 m del techo a la modelo, 4 m de recorrido. La cámara está en f/2.8, ISO 200 y 1/125 s.',
        mode: 'bounce',
        bounceLeg1: '2 m',
        bounceLeg2: '2 m',
        gn: 32,
        aperture: 'f/2.8',
        iso: '200',
        shutter: '1/125',
        modifierLoss: 0,
        setupAlert: 'Regla de clase para el rebote: suma el recorrido (2 m + 2 m = 4 m) y multiplícalo por 2 para compensar la luz que se queda en el techo. Distancia efectiva: 8 m.',
        expectedF: 'f/4',
        expectedFStops: '-1',
        expectedIsoStops: '-1',
        expectedPower: '1/4',
        hint: 'Primero calcula la distancia efectiva del rebote (recorrido total × 2). Con esa distancia, divide el número guía.',
        explanation: [
          '**1. Rebote (×2):** 4 m × 2 = 8 m. NG 32 ÷ 8 m = **f/4**.',
          '**2. Apertura:** de f/4 a f/2.8 abres 1 paso: bajas el flash **1 paso**.',
          '**3. ISO 200:** bajas el flash **1 paso**.',
          '**Resultado:** 2 pasos menos desde 1/1 = **1/4**.'
        ]
      },
      {
        badge: 'SOFTBOX −2 PASOS',
        title: '4. Retrato suave con ventana (softbox, −2 pasos)',
        story: 'Pones una ventana (softbox) que se come 2 pasos de luz. El flash de NG 32 está a 2 m de la modelo. La cámara está en f/4, ISO 400 y 1/100 s.',
        mode: 'direct',
        distText: '2 m',
        gn: 32,
        aperture: 'f/4',
        iso: '400',
        shutter: '1/100',
        modifierLoss: 2,
        setupAlert: 'La ventana resta 2 pasos de luz: para compensarlo, sube el flash 2 pasos al final del cálculo.',
        expectedF: 'f/16',
        expectedFStops: '-4',
        expectedIsoStops: '-2',
        expectedPower: '1/16',
        hint: 'Haz el cálculo como si no hubiera ventana (base, apertura e ISO) y, al final, sube el flash los pasos que se come la ventana.',
        explanation: [
          '**1. Base:** NG 32 ÷ 2 m = **f/16**.',
          '**2. Apertura e ISO:** de f/16 a f/4 abres 4 pasos y de ISO 100 a ISO 400 hay 2 pasos: bajas el flash 6 pasos.',
          '**3. Ventana:** se come 2 pasos, así que subes 2: −6 + 2 = −4 pasos.',
          '**Resultado:** 4 pasos menos desde 1/1 = **1/16**.'
        ]
      },
      {
        badge: 'GEL CTO',
        title: '5. Luz cálida con gel CTO (−1 paso)',
        story: 'Pones un gel naranja CTO en el flash. En clase contamos que resta 1 paso de luz. El flash de NG 32 dispara directo a 4 m. La cámara está en f/5.6, ISO 200 y 1/125 s.',
        mode: 'direct',
        distText: '4 m',
        gn: 32,
        aperture: 'f/5.6',
        iso: '200',
        shutter: '1/125',
        modifierLoss: 1,
        setupAlert: 'Un CTO completo resta en realidad unos 2/3 de paso; aquí lo redondeamos a 1 paso. Compénsalo subiendo el flash 1 paso.',
        expectedF: 'f/8',
        expectedFStops: '-1',
        expectedIsoStops: '-1',
        expectedPower: '1/2',
        hint: 'Calcula base, apertura e ISO como siempre. El gel se come luz: al final, súbele al flash ese paso.',
        explanation: [
          '**1. Base:** NG 32 ÷ 4 m = **f/8**.',
          '**2. Apertura e ISO:** de f/8 a f/5.6 abres 1 paso y el ISO 200 suma otro: bajas el flash 2 pasos.',
          '**3. Gel CTO:** se come 1 paso, así que subes 1: −2 + 1 = −1 paso.',
          '**Resultado:** 1 paso menos desde 1/1 = **1/2**.'
        ]
      },
      {
        badge: 'VELOCIDAD DE SINCRO',
        title: '6. Subir la velocidad a 1/200 s (límite de sincro)',
        story: 'Tu cámara sincroniza el flash hasta 1/200 s. Subes la velocidad justo a 1/200 s para oscurecer el fondo. El flash de NG 32 está a 2 m. La cámara está en f/8 e ISO 100.',
        mode: 'direct',
        distText: '2 m',
        gn: 32,
        aperture: 'f/8',
        iso: '100',
        shutter: '1/200',
        modifierLoss: 0,
        setupAlert: 'Hasta la velocidad de sincronización, la velocidad solo cambia la luz ambiente (el fondo), no la del flash.',
        expectedF: 'f/16',
        expectedFStops: '-2',
        expectedIsoStops: '0',
        expectedPower: '1/4',
        hint: 'Piensa si la velocidad afecta al destello cuando no pasas de la sincronización. Después calcula base y apertura.',
        explanation: [
          '**1. Base:** NG 32 ÷ 2 m = **f/16**.',
          '**2. Apertura:** de f/16 a f/8 abres 2 pasos: bajas el flash **2 pasos**.',
          '**3. Velocidad 1/200 s:** no pasa de la sincronización, así que no cambia el flash. Solo oscurece el fondo.',
          '**Resultado:** 2 pasos menos desde 1/1 = **1/4**.'
        ]
      },
      {
        badge: 'ALTA VELOCIDAD (HSS)',
        title: '7. Contraluz en exterior a 1/400 s (HSS)',
        story: 'En exterior necesitas 1/400 s, un paso más rápido que la sincronización de tu cámara (1/200 s). Activas la alta velocidad (HSS) en el flash de NG 32, que está a 2 m. La cámara está en f/5.6 e ISO 200.',
        mode: 'direct',
        distText: '2 m',
        gn: 32,
        aperture: 'f/5.6',
        iso: '200',
        shutter: '1/400',
        modifierLoss: 0,
        setupAlert: 'Regla de clase: cada paso de velocidad por encima de la sincronización obliga a subir el flash 1 paso. Ojo: en HSS el flash pierde además algo de potencia por el propio modo; haz una foto de prueba.',
        expectedF: 'f/16',
        expectedFStops: '-3',
        expectedIsoStops: '-1',
        expectedPower: '1/8',
        hint: 'Calcula base, apertura e ISO como en el reto 1. Luego cuenta cuántos pasos pasas de 1/200 s y súbele esos pasos al flash.',
        explanation: [
          '**1. Base, apertura e ISO:** de f/16 a f/5.6 son 3 pasos y el ISO 200 suma 1: bajas el flash 4 pasos.',
          '**2. Alta velocidad:** de 1/200 s a 1/400 s hay 1 paso: subes el flash 1 paso.',
          '**Resultado:** −4 + 1 = 3 pasos menos desde 1/1 = **1/8**.',
          'En la práctica, el modo HSS resta algo más de potencia según el modelo de flash: comprueba con una foto de prueba.'
        ]
      },
      {
        badge: 'DESAFÍO FINAL',
        title: '8. Flash NG 48 rebotado con cúpula (−1 paso)',
        story: 'Usas un flash de NG 48 rebotado en el techo: 1,5 m hasta el techo y 1,5 m hasta la modelo, 3 m de recorrido. Lleva una cúpula difusora que resta 1 paso. La cámara está en f/4, ISO 400 y 1/125 s.',
        mode: 'bounce',
        bounceLeg1: '1,5 m',
        bounceLeg2: '1,5 m',
        gn: 48,
        aperture: 'f/4',
        iso: '400',
        shutter: '1/125',
        modifierLoss: 1,
        setupAlert: 'Rebote: 3 m × 2 = 6 m de distancia efectiva. La cúpula resta 1 paso más, que compensarás al final.',
        expectedF: 'f/8',
        expectedFStops: '-2',
        expectedIsoStops: '-2',
        expectedPower: '1/8',
        hint: 'Junta todo lo aprendido: distancia efectiva del rebote, base con NG 48, pasos de apertura e ISO y, al final, compensa la cúpula.',
        explanation: [
          '**1. Rebote (×2):** 3 m × 2 = 6 m. NG 48 ÷ 6 m = **f/8**.',
          '**2. Apertura e ISO:** de f/8 a f/4 abres 2 pasos y de ISO 100 a ISO 400 hay 2 más: bajas el flash 4 pasos.',
          '**3. Cúpula:** se come 1 paso, así que subes 1: −4 + 1 = −3 pasos.',
          '**Resultado:** 3 pasos menos desde 1/1 = **1/8**.'
        ]
      }
    ];

    /* =========================================================================
   4. ESTADO Y UTILIDADES
   ========================================================================= */
const state = {
  idx: 0,
  points: 0,
  hits: 0,
  streak: 0,
  selectedPower: null,
  answered: false
};

function showToast(msg) {
  const t = byId('appToast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2800);
}

function announce(msg) {
  const live = byId('srLive');
  live.textContent = '';
  setTimeout(() => { live.textContent = msg; }, 40);
}

function triggerFlashVisual() {
  sound.flashPop();
  const overlay = byId('flashBurstOverlay');
  overlay.classList.remove('animate-flash-burst');
  void overlay.offsetWidth;
  overlay.classList.add('animate-flash-burst');
}

/* =========================================================================
   5. COMPARTIR Y ACTUALIZAR
   ========================================================================= */
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const temp = el('textarea', { class: 'fixed opacity-0', 'aria-hidden': 'true' });
  temp.value = text;
  document.body.append(temp);
  temp.select();
  const ok = document.execCommand('copy');
  temp.remove();
  if (!ok) throw new Error('copy failed');
}

async function shareMobileApp() {
  sound.click();
  const cleanUrl = window.location.origin + window.location.pathname;
  const shareData = {
    title: 'FlashMaster App — Escuela de Fotografía',
    text: 'Practica el cálculo de Número Guía, distancia, rebotes y potencia de flash con esta app interactiva de clase:',
    url: cleanUrl
  };

  if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
    try {
      await navigator.share(shareData);
      showToast('¡Enlace compartido!');
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }

  try {
    await copyText(`${shareData.text} ${shareData.url}`);
    showToast('Enlace copiado. ¡Pégalo en WhatsApp o correo!');
  } catch (e) {
    showToast('Guarda esta página en tu pantalla de inicio');
  }
}

async function actualizarApp() {
  sound.click();

  if (['about:', 'blob:', 'file:'].includes(window.location.protocol)) {
    showToast('Buscando y cargando última versión...');
    setTimeout(() => window.location.reload(), 350);
    return;
  }

  if (!navigator.onLine) {
    showToast('Sin conexión: sigues con la versión guardada');
    return;
  }

  showToast('Buscando y cargando última versión...');
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.update().catch(() => {})));
    }
  } catch (e) { /* seguimos con la recarga */ }

  setTimeout(() => {
    window.location.replace(window.location.origin + window.location.pathname + '?v=' + Date.now());
  }, 350);
}

/* =========================================================================
   6. RETOS
   ========================================================================= */
const POWER_BTN_IDLE = 'power-btn';
const POWER_BTN_ON = 'power-btn is-on';

/* Tema de color de cada pantalla (oscuro, claro o amarillo) */
const VIEW_THEME = { viewRetos: 'dark', viewCalculadora: 'light', viewTabla: 'dark', viewGuia: 'light', viewSummary: 'yellow' };
const THEME_COLOR = { dark: '#1F1E21', light: '#F5F3EE', yellow: '#FBB20D' };
function applyTheme(viewId) {
  const theme = VIEW_THEME[viewId] || 'dark';
  document.querySelector('.app-shell').dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
}

function renderChallenge() {
  const ch = CHALLENGES[state.idx];
  state.selectedPower = null;
  state.answered = false;

  byId('txtChallengeNum').textContent = `RETO ${state.idx + 1} / ${CHALLENGES.length}`;
  byId('txtChallengeBig').textContent = String(state.idx + 1).padStart(2, '0');
  byId('txtChallengeTotal').textContent = `/${String(CHALLENGES.length).padStart(2, '0')}`;
  byId('txtChallengeBadge').textContent = ch.badge;
  byId('progressBar').style.width = `${((state.idx + 1) / CHALLENGES.length) * 100}%`;
  byId('progressTrack').setAttribute('aria-valuenow', String(state.idx + 1));
  byId('progressTrack').setAttribute('aria-valuemax', String(CHALLENGES.length));

  const ceiling = byId('svgCeiling');
  const directRay = byId('svgDirectRay');
  const bounceRay = byId('svgBounceRay');
  const modGroup = byId('svgModifier');

  byId('sceneSvg').setAttribute('viewBox', ch.mode === 'bounce' ? '0 0 360 222' : '0 76 360 146');
  if (ch.mode === 'bounce') {
    byId('txtDiagramType').textContent = 'Rebote (distancia × 2)';
    ceiling.classList.remove('hidden');
    bounceRay.classList.remove('hidden');
    directRay.classList.add('hidden');
    byId('svgBounceLeg1').textContent = ch.bounceLeg1;
    byId('svgBounceLeg2').textContent = ch.bounceLeg2;
  } else {
    byId('txtDiagramType').textContent = 'Flash directo';
    ceiling.classList.add('hidden');
    bounceRay.classList.add('hidden');
    directRay.classList.remove('hidden');
    byId('svgDirectDistText').textContent = ch.distText;
  }

  if (ch.modifierLoss > 0) {
    modGroup.classList.remove('hidden');
    byId('svgModLabel').textContent = `-${ch.modifierLoss} PASO${ch.modifierLoss > 1 ? 'S' : ''}`;
  } else {
    modGroup.classList.add('hidden');
  }

  byId('boxSetupAlert').textContent = ch.setupAlert;
  byId('lcdGn').textContent = `NG ${ch.gn}`;
  byId('lcdAperture').textContent = ch.aperture;
  byId('lcdIso').textContent = ch.iso;
  byId('lcdShutter').textContent = ch.shutter;

  byId('txtScenarioTitle').textContent = ch.title;
  byId('txtScenarioStory').textContent = ch.story;

  ['selCalcAperture', 'selApertureStops', 'selIsoStops'].forEach(id => {
    byId(id).value = '';
    byId(id).disabled = false;
  });

  const grid = byId('powerSelectorGrid');
  grid.replaceChildren(...POWER_STEPS.map(p => {
    const btn = el('button', { type: 'button', role: 'radio', 'aria-checked': 'false', 'data-power': p, class: POWER_BTN_IDLE }, p);
    btn.addEventListener('click', () => {
      if (state.answered) return;
      sound.click();
      state.selectedPower = btn.dataset.power;
      grid.querySelectorAll('.power-btn').forEach(b => {
        const active = b.dataset.power === state.selectedPower;
        b.setAttribute('aria-checked', active ? 'true' : 'false');
        b.className = active ? POWER_BTN_ON : POWER_BTN_IDLE;
      });
      syncRoving(grid, '.power-btn');
    });
    return btn;
  }));
  syncRoving(grid, '.power-btn');

  byId('btnVerifyChallenge').classList.remove('hidden');
  const btnNext = byId('btnNextChallenge');
  btnNext.classList.add('hidden');
  btnNext.textContent = state.idx === CHALLENGES.length - 1 ? 'Ver el resultado final →' : 'Siguiente reto →';

  byId('hintBox').classList.add('hidden');
  byId('btnShowHint').setAttribute('aria-expanded', 'false');
  byId('feedbackBox').classList.add('hidden');
  byId('fbGiant').classList.add('hidden');
}

function stepChip(label, expected, given, ok) {
  return el('div', { class: `chip ${ok ? 'chip-ok' : 'chip-ko'}` },
    el('span', { class: 'block' }, `${label}: ${expected}`),
    el('small', {}, ok ? '✓ Bien' : `✗ Tú: ${given}`));
}

function stepsLabel(v) {
  const n = parseInt(v, 10);
  if (!n) return 'Sin cambio';
  return `${n < 0 ? 'Bajar' : 'Subir'} ${Math.abs(n)} paso${Math.abs(n) === 1 ? '' : 's'}`;
}

function verifyChallenge() {
  if (state.answered) return;

  const ch = CHALLENGES[state.idx];
  const valF = byId('selCalcAperture').value;
  const valFStops = byId('selApertureStops').value;
  const valIsoStops = byId('selIsoStops').value;
  const valPower = state.selectedPower;

  const fb = byId('feedbackBox');
  const fbIcon = byId('fbIcon');
  const fbHeading = byId('fbHeading');
  fb.classList.remove('hidden');

  if (!valF || !valFStops || !valIsoStops || !valPower) {
    sound.err();
    fb.className = 'result result--warn animate-slide-up';
    setIcon(fbIcon, 'alert');
    fbIcon.setAttribute('class', 'w-6 h-6 shrink-0');
    fbHeading.textContent = 'Completa los 4 pasos primero';
    byId('fbGiant').classList.add('hidden');
    byId('fbBreakdown').replaceChildren(el('p', {}, 'Elige el f/ base (paso 1), el ajuste por apertura (paso 2) y por ISO (paso 3), y toca la potencia final del flash (paso 4).'));
    fb.scrollIntoView({ behavior: scrollBehavior(), block: 'nearest' });
    announce('Completa los 4 pasos primero');
    return;
  }

  state.answered = true;
  triggerFlashVisual();

  ['selCalcAperture', 'selApertureStops', 'selIsoStops'].forEach(id => { byId(id).disabled = true; });

  const step1Ok = valF === ch.expectedF;
  const step2Ok = valFStops === ch.expectedFStops;
  const step3Ok = valIsoStops === ch.expectedIsoStops;
  const step4Ok = valPower === ch.expectedPower;
  const allOk = step1Ok && step2Ok && step3Ok && step4Ok;

  document.querySelectorAll('.power-btn').forEach(btn => {
    btn.disabled = true;
    const p = btn.dataset.power;
    if (p === ch.expectedPower) btn.className = 'power-btn is-correct';
    else if (p === valPower && !step4Ok) btn.className = 'power-btn is-wrong';
    else btn.className = 'power-btn is-dim';
  });

  if (allOk) {
    sound.ok();
    state.streak++;
    const bonus = state.streak >= 3 ? 25 : 0;
    state.points += 100 + bonus;
    state.hits++;

    fb.className = 'result result--ok animate-slide-up';
    setIcon(fbIcon, 'check');
    fbIcon.setAttribute('class', 'w-6 h-6 shrink-0');
    fbHeading.textContent = bonus ? `¡Exposición exacta! +${100 + bonus} pts (incluye +25 por racha)` : `¡Exposición exacta! +100 pts`;
  } else {
    sound.err();
    state.streak = 0;
    if (step4Ok) state.points += 40;

    fb.className = 'result result--miss animate-slide-up';
    setIcon(fbIcon, 'camera');
    fbIcon.setAttribute('class', 'w-6 h-6 shrink-0 text-brand-yellow');
    fbHeading.textContent = step4Ok
      ? 'Has acertado la potencia, pero revisa algún paso intermedio (+40 pts)'
      : `La potencia correcta era ${ch.expectedPower}`;
  }

  const giant = byId('fbGiant');
  giant.textContent = ch.expectedPower;
  giant.className = `giant text-center text-[132px] my-4 ${allOk ? 'giant-on-yellow' : ''}`;
  byId('btnNextChallenge').className = `cta mt-4 ${allOk ? 'cta-dark' : 'cta-yellow'}`;

  byId('fbBreakdown').replaceChildren(
    el('div', { class: 'grid grid-cols-2 gap-1.5 pb-1' },
      stepChip('1. Base', ch.expectedF, valF, step1Ok),
      stepChip('2. Por apertura', stepsLabel(ch.expectedFStops), stepsLabel(valFStops), step2Ok),
      stepChip('3. Por ISO', stepsLabel(ch.expectedIsoStops), stepsLabel(valIsoStops), step3Ok),
      stepChip('4. Potencia', ch.expectedPower, valPower, step4Ok)),
    ...ch.explanation.map(line => el('p', {}, richText(line)))
  );

  byId('txtPoints').textContent = String(state.points);
  byId('txtStreak').textContent = String(state.streak);

  byId('btnVerifyChallenge').classList.add('hidden');
  fb.scrollIntoView({ behavior: scrollBehavior(), block: 'nearest' });

  announce(allOk ? 'Exposición exacta' : `La potencia correcta era ${ch.expectedPower}`);
}

/* =========================================================================
   7. CALCULADORA MULTILUZ DE PLATÓ (HASTA 4 LUCES + TERCIOS)
   ========================================================================= */
const studioState = {
  apertureIdx: 12, // f/5.6
  isoIdx: 3,       // ISO 200
  shutterId: '1_125',
  syncId: '1_200',
  lights: [
    { uid: 1, roleIdx: 0, gn: 32, mode: 'direct', dist: 2.0, modLoss: 0, ratioThirds: 0 }
  ],
  nextUid: 2
};

function currentSync() {
  return SYNC_OPTIONS.find(o => o.id === studioState.syncId) || SYNC_OPTIONS[1];
}

const fmtMeters = (n) => `${n.toFixed(1).replace('.', ',')} m`;

function initStudioControls() {
  const selSync = byId('sbSync');
  selSync.replaceChildren(...SYNC_OPTIONS.map(o => el('option', { value: o.id }, o.label)));
  selSync.value = studioState.syncId;

  const selAp = byId('sbAperture');
  selAp.replaceChildren(...APERTURE_THIRDS.map(a => el('option', { value: a.idx }, a.label)));
  selAp.value = String(studioState.apertureIdx);

  const selIso = byId('sbIso');
  selIso.replaceChildren(...ISO_THIRDS.map(i => el('option', { value: i.idx }, i.label)));
  selIso.value = String(studioState.isoIdx);

  renderShutterScrollList();
  renderStudioLights();
  recalculateStudioScheme();
}

function renderShutterScrollList() {
  const container = byId('sbShutterScroll');
  const hadFocus = container.contains(document.activeElement);
  container.replaceChildren(...SHUTTER_OPTIONS.map(s => {
    const isSelected = s.id === studioState.shutterId;
    const btn = el('button', {
      type: 'button', role: 'radio', 'aria-checked': isSelected ? 'true' : 'false', 'data-shutter': s.id,
      class: 'shutter-row'
    },
    el('span', { class: 'cond text-lg' }, s.label),
    el('span', { class: 'tag' }, shutterTag(s, currentSync().t)));
    btn.addEventListener('click', () => {
      sound.click();
      studioState.shutterId = s.id;
      renderShutterScrollList();
      recalculateStudioScheme();
    });
    return btn;
  }));
  syncRoving(container, 'button[data-shutter]');
  if (hadFocus) {
    const sel = container.querySelector('[aria-checked="true"]');
    if (sel) sel.focus();
  }
}

function addStudioLight() {
  if (studioState.lights.length >= 4) {
    showToast('Máximo 4 unidades de flash en el esquema');
    return;
  }
  sound.click();
  const usedRoleIndices = studioState.lights.map(l => l.roleIdx);
  let nextRoleIdx = 0;
  for (let i = 0; i < LIGHT_ROLES.length; i++) {
    if (!usedRoleIndices.includes(i)) { nextRoleIdx = i; break; }
  }
  const role = LIGHT_ROLES[nextRoleIdx];
  studioState.lights.push({
    uid: studioState.nextUid++,
    roleIdx: nextRoleIdx,
    gn: 32,
    mode: 'direct',
    dist: 2.0,
    modLoss: 0,
    ratioThirds: role.defaultRatioThirds
  });
  renderStudioLights();
  recalculateStudioScheme();
  showToast(`${role.name}: añadida al esquema`);
}

function removeStudioLight(uid) {
  if (studioState.lights.length <= 1) return;
  sound.click();
  studioState.lights = studioState.lights.filter(l => l.uid !== uid);
  renderStudioLights();
  recalculateStudioScheme();
  byId('btnAddLight').focus();
}

function onLightFieldInput(e) {
  const ctrl = e.currentTarget;
  const uid = parseInt(ctrl.dataset.uid, 10);
  const field = ctrl.dataset.field;
  const light = studioState.lights.find(l => l.uid === uid);
  if (!light) return;

  if (field === 'mode') light.mode = ctrl.value === 'bounce' ? 'bounce' : 'direct';
  else if (field === 'dist') {
    light.dist = parseFloat(ctrl.value);
    ctrl.setAttribute('aria-valuetext', fmtMeters(light.dist).replace(' m', ' metros'));
  } else light[field] = parseInt(ctrl.value, 10);

  if (field === 'roleIdx') {
    renderStudioLights();
    const again = document.getElementById(`light${uid}_roleIdx`);
    if (again) again.focus();
  }
  recalculateStudioScheme();
}

function buildLightCard(light, index) {
  const card = byId('tplLight').content.firstElementChild.cloneNode(true);
  const isPrimary = index === 0;
  const name = `L${index + 1}`;
  card.dataset.lightUid = String(light.uid);
  card.classList.add(isPrimary ? 'border-neutral-950' : 'border-transparent');

  const badge = card.querySelector('[data-slot="badge"]');
  badge.textContent = name;
  const LIGHT_BADGE = [['bg-brand-yellow', 'text-neutral-950'], ['bg-neutral-950', 'text-white'], ['bg-brand-blueDark', 'text-white'], ['bg-stone-200', 'text-neutral-950']];
  badge.classList.add(...LIGHT_BADGE[index % 4]);

  card.querySelector('[data-field="roleIdx"]').append(...LIGHT_ROLES.map((r, i) => el('option', { value: i }, r.name)));
  card.querySelector('label[data-for="roleIdx"]').textContent = `Función de la luz ${name}`;

  card.querySelectorAll('[data-field]').forEach(ctrl => {
    const field = ctrl.dataset.field;
    ctrl.id = `light${light.uid}_${field}`;
    ctrl.dataset.uid = String(light.uid);
    const label = card.querySelector(`label[data-for="${field}"]`);
    if (label) label.htmlFor = ctrl.id;
    ctrl.value = String(light[field]);
    ctrl.addEventListener('input', onLightFieldInput);
  });
  const range = card.querySelector('[data-field="dist"]');
  range.setAttribute('aria-valuetext', fmtMeters(light.dist).replace(' m', ' metros'));

  card.querySelector('[data-slot="power"]').id = `lightPowerOut_${light.uid}`;
  card.querySelector('[data-slot="diag"]').id = `lightDiag_${light.uid}`;
  const distLbl = card.querySelector('[data-slot="distLbl"]');
  distLbl.id = `lightDistLbl_${light.uid}`;
  distLbl.textContent = fmtMeters(light.dist);

  const removeBtn = card.querySelector('[data-slot="remove"]');
  if (!isPrimary) {
    removeBtn.classList.remove('hidden');
    removeBtn.classList.add('flex');
    removeBtn.setAttribute('aria-label', `Eliminar luz ${name}`);
    removeBtn.addEventListener('click', () => removeStudioLight(light.uid));
  } else {
    removeBtn.remove();
  }
  return card;
}

function renderStudioLights() {
  const count = studioState.lights.length;
  byId('txtLightCounter').textContent = `${count}/4`;
  byId('sbActiveCountBadge').textContent = `${count} ${count === 1 ? 'LUZ ACTIVA' : 'LUCES ACTIVAS'}`;
  byId('btnAddLight').disabled = count >= 4;
  byId('lightsContainer').replaceChildren(...studioState.lights.map(buildLightCard));
}

function recalculateStudioScheme() {
  const camApObj = APERTURE_THIRDS[studioState.apertureIdx];
  const camIsoObj = ISO_THIRDS[studioState.isoIdx];
  const shutterObj = SHUTTER_OPTIONS.find(s => s.id === studioState.shutterId) || SHUTTER_OPTIONS[8];
  const syncT = currentSync().t;
  const hssThirds = shutterHssThirds(shutterObj, syncT);

  byId('sbHudAperture').textContent = `f/${camApObj.val}`;
  byId('sbHudIso').textContent = `ISO ${camIsoObj.val}`;
  byId('sbHudShutter').textContent = shutterObj.label;
  byId('sbShutterSyncTag').textContent = shutterTag(shutterObj, syncT);
  byId('sbHssNote').classList.toggle('hidden', hssThirds === 0);

  const svgNodes = [];
  const backNodes = [];

  studioState.lights.forEach((light, idx) => {
    const effDist = light.mode === 'bounce' ? light.dist * 2 : light.dist;
    const rawBaseF = light.gn / effDist;

    let closestAp = APERTURE_THIRDS[0];
    let minDiff = Math.abs(Math.log2(rawBaseF) - Math.log2(closestAp.val));
    APERTURE_THIRDS.forEach(a => {
      const diff = Math.abs(Math.log2(rawBaseF) - Math.log2(a.val));
      if (diff < minDiff) { minDiff = diff; closestAp = a; }
    });

    const apDiffThirds = camApObj.idx - closestAp.idx;
    const isoDiffThirds = -camIsoObj.idx;
    const extraThirds = (light.modLoss * 3) + hssThirds + light.ratioThirds;
    const totalThirdsFromFull = apDiffThirds + isoDiffThirds + extraThirds;

    const outBadge = byId(`lightPowerOut_${light.uid}`);
    const diagBox = byId(`lightDiag_${light.uid}`);
    const distLbl = byId(`lightDistLbl_${light.uid}`);
    if (distLbl) distLbl.textContent = fmtMeters(light.dist);

    let powerLabel;
    let status;
    const badgeBase = 'power-out';

    if (totalThirdsFromFull > 0) {
      powerLabel = '1/1+';
      status = el('span', { class: 'text-amber-900 font-bold text-right' }, `Falta luz: ${stopsText(totalThirdsFromFull)} más (acerca el flash, abre o sube ISO)`);
      if (outBadge) outBadge.className = `${badgeBase} is-over`;
    } else if (totalThirdsFromFull < -24) {
      powerLabel = '1/256-';
      status = el('span', { class: 'text-amber-900 font-bold text-right' }, 'Sobra luz (aleja el flash, cierra o baja ISO)');
      if (outBadge) outBadge.className = `${badgeBase} is-under`;
    } else {
      powerLabel = FLASH_POWER_THIRDS[Math.abs(totalThirdsFromFull)];
      status = el('span', { class: 'text-emerald-800 font-bold' }, 'En rango');
      if (outBadge) outBadge.className = badgeBase;
    }

    if (outBadge) {
      outBadge.textContent = powerLabel;
      outBadge.setAttribute('aria-label', `Potencia L${idx + 1}: ${powerLabel}`);
    }
    if (diagBox) {
      diagBox.replaceChildren(el('span', {}, `Base f/${closestAp.val} · Dist. efectiva ${fmtMeters(effDist)}`), status);
    }

    /* Maqueta con perspectiva: el plano cenital (360 × 150) se proyecta sobre el suelo del plató */
    const role = LIGHT_ROLES[light.roleIdx];
    const k = 0.62 + 0.38 * (role.pos.y / 150);
    const gx = 180 + (role.pos.x - 180) * k;
    const gy = 62 + role.pos.y * 1.05;
    const r = 15 * k;
    const cy = gy - 34 * k;
    const color = idx % 4;
    const lineColor = ['#B07400', '#1F1E21', '#0072AD', '#78716C'][color];
    const label = powerLabel;
    const pillW = label.length * 6.4 + 16;
    /* Etiqueta: encima de las luces del fondo y bajo el pie de las delanteras, sin tapar la cámara */
    const back = role.pos.y < 68;
    let px = gx;
    if (!back && Math.abs(gx - 180) < pillW / 2 + 22) px = gx < 180 ? 158 - pillW / 2 : 202 + pillW / 2;
    px = Math.min(Math.max(px, pillW / 2 + 2), 358 - pillW / 2);
    const py = back ? cy - r - 26 : gy + (px === gx ? 6 : 10);
    const g = svgEl('g');
    g.append(
      svgEl('line', { x1: gx, y1: cy, x2: 180, y2: 112, stroke: lineColor, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-dasharray': '1 8' }),
      svgEl('ellipse', { cx: gx, cy: gy, rx: r * 1.1, ry: r * 0.32, fill: '#000', opacity: 0.22 }),
      svgEl('line', { x1: gx, y1: gy, x2: gx, y2: cy, stroke: '#57534E', 'stroke-width': 2.5 }),
      svgEl('circle', { cx: gx, cy, r, fill: `url(#gL${color})` }),
      svgEl('text', { x: gx, y: cy + 4, 'text-anchor': 'middle', fill: color === 0 || color === 3 ? '#1F1E21' : '#FFFFFF', 'font-size': 11, 'font-family': 'Barlow Condensed', 'font-weight': 700 }, `L${idx + 1}`),
      svgEl('rect', { x: px - pillW / 2, y: py, width: pillW, height: 20, rx: 10, fill: idx === 0 ? '#FBB20D' : '#1F1E21' }),
      svgEl('text', { x: px, y: py + 14.5, 'text-anchor': 'middle', fill: idx === 0 ? '#1F1E21' : '#FFFFFF', 'font-size': 12, 'font-family': 'Barlow Condensed', 'font-weight': 700 }, label)
    );
    (role.pos.y < 68 ? backNodes : svgNodes).push(g);
  });

  byId('svgLightsBack').replaceChildren(...backNodes);
  byId('svgLightsLayer').replaceChildren(...svgNodes);
}

/* =========================================================================
   8. TABLA DE REFERENCIA Y NAVEGACIÓN
   ========================================================================= */
function renderTable(onlyFull = false) {
  const rows = onlyFull ? PDF_TABLE_ROWS.filter(r => r.full) : PDF_TABLE_ROWS;
  byId('referenceTableBody').replaceChildren(...rows.map(row =>
    el('tr', { class: row.full ? 'text-white font-bold' : 'text-stone-300' },
      el('td', { class: 'px-2 py-2.5 whitespace-nowrap border-b border-[var(--line)]' }, row.inc),
      el('td', { class: 'px-2 py-2.5 border-b border-[var(--line)]' }, row.f),
      el('td', { class: 'px-2 py-2.5 border-b border-[var(--line)]' }, row.shutter),
      el('td', { class: 'px-2 py-2.5 border-b border-[var(--line)]' }, row.iso),
      el('td', { class: `px-2 py-2.5 whitespace-nowrap border-b border-[var(--line)] ${row.full ? 'text-brand-yellow' : ''}` }, row.flash))
  ));
}

function switchTab(tabName) {
  sound.click();
  ['viewRetos', 'viewCalculadora', 'viewTabla', 'viewGuia', 'viewSummary'].forEach(id => byId(id).classList.add('hidden'));

  const targetMap = {
    retos: state.idx >= CHALLENGES.length ? 'viewSummary' : 'viewRetos',
    calculadora: 'viewCalculadora',
    tabla: 'viewTabla',
    guia: 'viewGuia'
  };
  byId(targetMap[tabName]).classList.remove('hidden');
  applyTheme(targetMap[tabName]);

  document.querySelectorAll('.nav-tab').forEach(btn => {
    const active = btn.dataset.nav === tabName;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  if (tabName === 'calculadora') recalculateStudioScheme();
  document.querySelector('main').scrollTo({ top: 0, behavior: scrollBehavior() });
}

function showSummary() {
  byId('viewRetos').classList.add('hidden');
  byId('viewSummary').classList.remove('hidden');
  applyTheme('viewSummary');
  byId('summaryPoints').textContent = `${state.points} pts`;
  byId('summaryHits').textContent = `${state.hits} / ${CHALLENGES.length}`;
  const total = CHALLENGES.length;
  let title, msg;
  if (state.hits === total) {
    title = '¡Entrenamiento completado!';
    msg = 'Dominas el cálculo de número guía, rebotes, modificadores, ISO y sincronización de flash.';
  } else if (state.hits >= Math.ceil(total / 2)) {
    title = '¡Buen trabajo!';
    msg = 'Vas por buen camino. Repite los retos y fíjate en los pasos marcados con ✗ para afinar el cálculo.';
  } else {
    title = 'Sigue practicando';
    msg = 'El flash se domina con práctica. Repite los retos y usa la pista: te indica por dónde empezar sin darte la solución.';
  }
  byId('ttlSummary').textContent = title;
  byId('summaryMsg').textContent = msg;
  byId('ttlSummary').setAttribute('tabindex', '-1');
  byId('ttlSummary').focus();
}

document.addEventListener('DOMContentLoaded', () => {
  renderChallenge();
  renderTable(false);
  initStudioControls();
  enableRadioKeys(byId('powerSelectorGrid'), '.power-btn');
  enableRadioKeys(byId('sbShutterScroll'), 'button[data-shutter]');

  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.nav));
  });

  byId('btnVerifyChallenge').addEventListener('click', verifyChallenge);

  byId('btnNextChallenge').addEventListener('click', () => {
    sound.click();
    if (state.idx < CHALLENGES.length - 1) {
      state.idx++;
      renderChallenge();
      document.querySelector('main').scrollTo({ top: 0, behavior: scrollBehavior() });
      byId('txtScenarioTitle').setAttribute('tabindex', '-1');
      byId('txtScenarioTitle').focus({ preventScroll: true });
    } else {
      state.idx++;
      showSummary();
      sound.ok();
    }
  });

  byId('btnShowHint').addEventListener('click', () => {
    sound.click();
    const hb = byId('hintBox');
    hb.textContent = CHALLENGES[state.idx].hint;
    hb.classList.remove('hidden');
    byId('btnShowHint').setAttribute('aria-expanded', 'true');
  });

  byId('btnRestartStudio').addEventListener('click', () => {
    sound.click();
    state.idx = 0;
    state.points = 0;
    state.hits = 0;
    state.streak = 0;
    byId('txtPoints').textContent = '0';
    byId('txtStreak').textContent = '0';
    switchTab('retos');
    renderChallenge();
  });

  byId('chkOnlyFullStops').addEventListener('change', (e) => {
    sound.click();
    renderTable(e.target.checked);
  });

  byId('sbSync').addEventListener('change', (e) => {
    studioState.syncId = e.target.value;
    renderShutterScrollList();
    recalculateStudioScheme();
  });

  byId('sbAperture').addEventListener('change', (e) => {
    studioState.apertureIdx = parseInt(e.target.value, 10);
    recalculateStudioScheme();
  });

  byId('sbIso').addEventListener('change', (e) => {
    studioState.isoIdx = parseInt(e.target.value, 10);
    recalculateStudioScheme();
  });

  byId('btnAddLight').addEventListener('click', addStudioLight);
  byId('btnShareApp').addEventListener('click', shareMobileApp);
  byId('btnUpdateApp').addEventListener('click', actualizarApp);

  byId('btnSound').addEventListener('click', () => {
    sound.muted = !sound.muted;
    const btn = byId('btnSound');
    btn.setAttribute('aria-pressed', sound.muted ? 'true' : 'false');
    btn.setAttribute('aria-label', sound.muted ? 'Activar sonido' : 'Silenciar sonido');
    setIcon(byId('iconSound'), sound.muted ? 'volume-x' : 'volume');
    byId('iconSound').classList.toggle('opacity-60', sound.muted);
  });

  /* Funcionamiento sin conexión */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});
