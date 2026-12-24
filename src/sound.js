// Sonido ambiental de cada territorio, generado por el propio juego (Web Audio, sin archivos).
// Cada zona tiene un FONDO continuo (viento, agua, insectos…) y SUCESOS sueltos al azar (pájaros, aullidos, gotas…), de día y de noche.
import { G, isNight } from './state.js';
import { biome } from './biomes.js';

const LEVELS = [['alto', 1], ['medio', 0.55], ['bajo', 0.25], ['apagado', 0]], STORE = 'tdm3d-sound';
let level = 1; try { const v = localStorage.getItem(STORE); if (v !== null && LEVELS[+v]) level = +v; } catch (e) { }
export const soundLevel = () => LEVELS[level][0];
export function nextSoundLevel() { level = (level + 1) % LEVELS.length; try { localStorage.setItem(STORE, level); } catch (e) { } tuneT = 0; }

const rnd = (a, b) => a + Math.random() * (b - a), irnd = (a, b) => Math.floor(rnd(a, b + 1));

/* ---------------- Piezas ---------------- */
const noises = new WeakMap();
function noiseBuf(ac) {
  let b = noises.get(ac);
  if (!b) { b = ac.createBuffer(1, ac.sampleRate * 5, ac.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noises.set(ac, b); }
  return b;
}
function filt(ac, type, f, q = 1) { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
// Tono que sigue una lista de frecuencias; at = subida del volumen
function tone(ac, out, t, dur, fs, g, { type = 'sine', at = 0.15, vib = 0, vr = 6, lp = 0 } = {}) {
  const o = ac.createOscillator(), a = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(fs[0], t); fs.slice(1).forEach((f, i) => o.frequency.linearRampToValueAtTime(f, t + dur * (i + 1) / (fs.length - 1)));
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + dur * at); a.gain.setValueAtTime(g, t + dur * 0.6); a.gain.linearRampToValueAtTime(0, t + dur);
  if (vib) { const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = vr; vg.gain.value = vib; v.connect(vg).connect(o.frequency); v.start(t); v.stop(t + dur); }
  if (lp) o.connect(filt(ac, 'lowpass', lp)).connect(a); else o.connect(a);
  a.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
// Ráfaga de ruido filtrado; am = vibración rápida del volumen (cascabel, croar)
function puff(ac, out, t, dur, type, f0, f1, q, g, { at = 0.1, am = 0 } = {}) {
  const s = ac.createBufferSource(), f = filt(ac, type, f0, q), a = ac.createGain(); s.buffer = noiseBuf(ac); s.loop = true;
  f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + dur);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + dur * at); a.gain.linearRampToValueAtTime(0, t + dur);
  let end = a;
  if (am) { const m = ac.createGain(), o = ac.createOscillator(), og = ac.createGain(); m.gain.value = 0.5; og.gain.value = 0.5; o.type = 'square'; o.frequency.value = am; o.connect(og).connect(m.gain); o.start(t); o.stop(t + dur); a.connect(m); end = m; }
  s.connect(f).connect(a); end.connect(out); s.start(t, rnd(0, 4)); s.stop(t + dur + 0.02);
}

/* ---------------- Sucesos ---------------- */
const S = {
  trino(ac, o, t) { const b = rnd(2300, 3400), n = irnd(3, 7); for (let i = 0; i < n; i++) tone(ac, o, t + i * rnd(0.1, 0.13), 0.08, [b, b * rnd(1.2, 1.5), b * 0.95], 0.09); },
  silbido(ac, o, t) { const b = rnd(1500, 2100); tone(ac, o, t, 0.32, [b, b * 1.05, b], 0.08); tone(ac, o, t + 0.4, 0.5, [b * 1.35, b * 1.3, b * 0.9], 0.08); },
  loro(ac, o, t) { for (let i = 0; i < irnd(2, 4); i++) tone(ac, o, t + i * 0.26, 0.18, [1100, 1700, 1000], 0.07, { type: 'sawtooth', vib: 160, vr: 48, lp: 3200 }); },
  monos(ac, o, t) { const n = irnd(5, 9); for (let i = 0; i < n; i++) tone(ac, o, t + i * 0.24 - i * i * 0.004, 0.17, [330 + i * 16, 520 + i * 22, 360 + i * 14], 0.05 + i * 0.006, { type: 'triangle' }); },
  grillo(ac, o, t) { const b = rnd(4100, 4700), n = irnd(4, 9); for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) tone(ac, o, t + k * 0.42 + i * 0.045, 0.034, [b, b], 0.035); },
  rana(ac, o, t) { const b = rnd(110, 210), n = irnd(1, 4); for (let i = 0; i < n; i++) tone(ac, o, t + i * 0.42, 0.26, [b, b * 1.25, b], 0.13, { type: 'sawtooth', vib: b * 0.4, vr: 32, lp: 1100 }); },
  buho(ac, o, t) { tone(ac, o, t, 0.3, [390, 400, 375], 0.12); tone(ac, o, t + 0.5, 0.2, [385, 395, 380], 0.09); tone(ac, o, t + 0.8, 0.65, [395, 405, 350], 0.12, { vib: 6 }); },
  halcon(ac, o, t) { tone(ac, o, t, 1.2, [2500, 2900, 2300, 1700], 0.13, { type: 'sawtooth', at: 0.08, vib: 60, vr: 24, lp: 3600 }); },
  aullido(ac, o, t) { const k = rnd(0.9, 1.15), d = rnd(2.4, 3.6); for (const [m, g] of [[1, 0.1], [2, 0.025]]) tone(ac, o, t, d, [300, 560, 600, 590, 560, 360].map(f => f * k * m), g, { type: 'triangle', at: 0.2, vib: 7, vr: 5 }); },
  coyote(ac, o, t) { for (let i = 0; i < 3; i++) tone(ac, o, t + i * 0.2, 0.13, [600, 950, 700], 0.06, { type: 'triangle' }); tone(ac, o, t + 0.7, 1.7, [650, 1050, 980, 1080, 620], 0.075, { type: 'triangle', vib: 22, vr: 8 }); },
  cascabel(ac, o, t) { puff(ac, o, t, rnd(0.9, 1.8), 'bandpass', 5600, 6400, 2.5, 0.22, { at: 0.3, am: 38 }); },
  racha(ac, o, t) { const f = rnd(350, 520); puff(ac, o, t, rnd(3, 5), 'bandpass', f, f * 1.9, 2.2, 0.9, { at: 0.45 }); },
  hielo(ac, o, t) { for (let i = 0; i < irnd(2, 5); i++) puff(ac, o, t + rnd(0, 0.5), 0.07, 'bandpass', rnd(1500, 3800), 900, 5, 0.9, { at: 0.04 }); tone(ac, o, t, 0.5, [900, 240], 0.04, { at: 0.02 }); },
  colimbo(ac, o, t) { tone(ac, o, t, 1.5, [520, 780, 800, 1060, 980, 700], 0.09, { type: 'triangle', at: 0.2, vib: 10, vr: 7 }); },
  pato(ac, o, t) { for (let i = 0; i < irnd(2, 5); i++) tone(ac, o, t + i * 0.23, 0.15, [420, 380, 300], 0.09 - i * 0.01, { type: 'sawtooth', vib: 45, vr: 60, lp: 1700 }); },
  chapoteo(ac, o, t) { puff(ac, o, t, 0.4, 'bandpass', 1500, 500, 1.2, 0.35, { at: 0.06 }); for (let i = 0; i < 4; i++) tone(ac, o, t + 0.12 + i * rnd(0.06, 0.12), 0.06, [rnd(500, 800), rnd(1000, 1500)], 0.05); },
  gota(ac, o, t) { for (let i = 0; i < irnd(1, 3); i++) { const b = rnd(750, 1250); tone(ac, o, t + i * rnd(0.35, 0.8), 0.07, [b, b * 1.9], 0.15, { at: 0.05 }); } },
  murcielagos(ac, o, t) { for (let i = 0; i < irnd(4, 9); i++) tone(ac, o, t + i * rnd(0.06, 0.1), 0.04, [rnd(6200, 7600), rnd(4200, 5200)], 0.04); puff(ac, o, t, 0.8, 'bandpass', 700, 500, 1.5, 0.12, { am: 13 }); },
  derrumbe(ac, o, t) { puff(ac, o, t, 2.6, 'lowpass', 260, 90, 1, 0.55, { at: 0.2 }); for (let i = 0; i < 6; i++) puff(ac, o, t + 0.4 + rnd(0, 1.8), 0.09, 'bandpass', rnd(600, 1500), 400, 3, 0.22, { at: 0.05 }); },
};

// fondo: [filtro, frecuencia, Q, volumen de día, volumen de noche, ritmo del vaivén (Hz), profundidad 0..1]; 'osc' = nota grave continua
// sucesos: [nombre, segundos entre uno y otro (mín, máx), cuándo: 'd' día, 'n' noche, '' siempre]
const ZONES = {
  jungla: { bed: [['lowpass', 520, 0.5, 0.10, 0.08, 0.11, 0.5], ['bandpass', 5200, 9, 0.10, 0.03, 0.19, 0.7], ['bandpass', 4300, 16, 0.02, 0.10, 0.31, 0.5]],
    ev: [['trino', 2.5, 7, 'd'], ['silbido', 6, 14, 'd'], ['loro', 12, 28, 'd'], ['monos', 18, 40, 'd'], ['grillo', 2, 5, 'n'], ['rana', 5, 12, 'n'], ['buho', 14, 30, 'n']], echo: 0.12 },
  desierto: { bed: [['bandpass', 330, 0.7, 0.28, 0.20, 0.07, 0.75], ['bandpass', 880, 9, 0.14, 0.12, 0.05, 0.9]],
    ev: [['racha', 7, 16, ''], ['halcon', 14, 32, 'd'], ['cascabel', 16, 36, ''], ['grillo', 5, 11, 'n'], ['coyote', 16, 34, 'n']], echo: 0.18 },
  montanas: { bed: [['bandpass', 480, 0.8, 0.30, 0.30, 0.09, 0.7], ['bandpass', 1250, 14, 0.20, 0.22, 0.06, 0.9]],
    ev: [['racha', 5, 12, ''], ['halcon', 12, 28, 'd'], ['hielo', 14, 32, ''], ['aullido', 15, 32, 'n'], ['aullido', 45, 80, 'd']], echo: 0.4 },
  lagos: { bed: [['lowpass', 620, 0.6, 0.20, 0.20, 0.32, 0.85], ['bandpass', 1500, 0.8, 0.05, 0.05, 0.23, 0.9], ['bandpass', 4500, 16, 0.01, 0.07, 0.27, 0.5]],
    ev: [['pato', 9, 20, 'd'], ['silbido', 9, 20, 'd'], ['chapoteo', 7, 18, ''], ['colimbo', 15, 34, ''], ['rana', 2.5, 6, 'n'], ['grillo', 4, 9, 'n']], echo: 0.25 },
  cuevas: { bed: [['osc', 98, 0, 0.05, 0.05, 0.06, 0.6], ['osc', 147.5, 0, 0.03, 0.03, 0.043, 0.8], ['bandpass', 240, 2.5, 0.26, 0.26, 0.05, 0.7]],
    ev: [['gota', 1.5, 5, ''], ['murcielagos', 11, 26, ''], ['derrumbe', 26, 60, '']], echo: 0.75 },
};

// Monta el sonido de una zona sobre una salida. Devuelve set(noche, lluvia) y play(nombre, momento)
export function makeZone(ac, out, terrain) {
  const Z = ZONES[terrain] || ZONES.jungla, beds = [], stops = [];
  const layer = (type, f, q, rate, depth) => {
    const g = ac.createGain(), m = ac.createGain(); g.gain.value = 0; let src;
    if (type === 'osc') { src = ac.createOscillator(); src.type = 'triangle'; src.frequency.value = f; src.connect(m); }
    else { src = ac.createBufferSource(); src.buffer = noiseBuf(ac); src.loop = true; src.connect(filt(ac, type, f, q)).connect(m); }
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = rate; m.gain.value = 1 - depth / 2; lg.gain.value = depth / 2; l.connect(lg).connect(m.gain); // vaivén
    m.connect(g).connect(out); src.start(0, 0); l.start(); stops.push(src, l); return g;
  };
  for (const [type, f, q, d, n, rate, depth] of Z.bed) beds.push([layer(type, f, q, rate, depth), d, n]);
  const rain = terrain === 'cuevas' ? null : layer('bandpass', terrain === 'montanas' || terrain === 'desierto' ? 700 : 2600, 0.4, 0.13, 0.2);
  // eco: suave al aire libre, largo en montañas y cuevas
  const bus = ac.createGain(), dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
  dl.delayTime.value = terrain === 'cuevas' ? 0.29 : 0.38; fb.gain.value = Z.echo * 0.7; wet.gain.value = Z.echo;
  bus.connect(out); bus.connect(dl); dl.connect(filt(ac, 'lowpass', 2400)).connect(fb).connect(dl); dl.connect(wet).connect(out);
  return {
    ev: Z.ev.map(e => ({ e, t: rnd(1, e[2]) })),
    set(night, r, now = ac.currentTime) {
      for (const [g, d, n] of beds) g.gain.setTargetAtTime((night ? n : d) * 1.8, now, 1.5);
      if (rain) rain.gain.setTargetAtTime(r * (terrain === 'montanas' ? 0.12 : 0.3), now, 1);
    },
    play(name, t = ac.currentTime + 0.03) {
      const far = ac.createGain(); far.gain.value = rnd(1.1, 2.6); // más cerca o más lejos
      if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = rnd(-0.85, 0.85); far.connect(p).connect(bus); } else far.connect(bus);
      S[name](ac, far, t);
    },
    stop() { for (const s of stops) try { s.stop(); } catch (e) { } },
  };
}

/* ---------------- En el juego ---------------- */
let ac = null, master = null, zone = null, zoneId = null, tuneT = 0;
// Los navegadores solo permiten sonido después de tocar la pantalla; tras bloquear el iPad también hay que reactivarlo
export function initSound() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const wake = () => {
    if (!ac) try { ac = new AC(); master = ac.createGain(); master.gain.value = 0; const c = ac.createDynamicsCompressor(); master.connect(c).connect(ac.destination); } catch (e) { return; }
    if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => { });
  };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => { }); });
}
export function updateSound(dt) {
  if (!ac || ac.state !== 'running') return;
  const play = G.mode === 'play', terrain = biome().terrain;
  if (play && zoneId !== terrain) { if (zone) zone.stop(); zone = makeZone(ac, master, terrain); zoneId = terrain; tuneT = 0; }
  if (!zone) return;
  const night = isNight(), on = play && LEVELS[level][1] > 0;
  if ((tuneT -= dt) <= 0) { tuneT = 0.5; master.gain.setTargetAtTime(play ? LEVELS[level][1] : 0, ac.currentTime, 0.4); zone.set(night, G.weather.rain); }
  if (!on) return;
  const quiet = 1 + G.weather.rain; // con lluvia los animales se oyen menos
  for (const v of zone.ev) {
    if (v.e[3] === (night ? 'd' : 'n')) continue;
    if ((v.t -= dt / quiet) <= 0) { v.t = rnd(v.e[1], v.e[2]); zone.play(v.e[0]); }
  }
}
export const soundInfo = () => ({ state: ac && ac.state, zoneId, gain: master && master.gain.value, zones: Object.keys(ZONES), events: Object.keys(S) });
