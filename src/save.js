// Guardado en este navegador (localStorage)
import { G } from './state.js';
import { SAVE_KEY } from './data.js';

export function save() {
  if (!G.P) return;
  if (G.guest) { // invitado en la sala de otro: solo se guarda su personaje, dentro de su propia partida
    try {
      const old = loadChar(G.P.name) || {};
      saveChar({ ...G.P, ...(G.soloPos || {}) }, old.seed, old.biome);
    } catch (e) { }
    return;
  }
  G.camps[G.biome] = G.camp; G.bosses[G.biome] = G.defeated;
  saveChar(G.P, G.seed, G.biome);
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: 1, seed: G.seed, P: G.P, biome: G.biome, camps: G.camps, bosses: G.bosses, rails: G.rails,
      time: G.time, day: G.day, weather: G.weather, stats: G.stats, lore: G.lore, camMode: G.camMode, look: G.look,
    }));
  } catch (e) { /* almacenamiento no disponible */ }
}
// Cada personaje se guarda aparte, por su nombre, con todo lo que lleva: sirve igual en la partida propia y en la de un compañero.
// (seed y biome dicen en qué mapa estaba, para devolverlo a su sitio solo si se vuelve a ese mapa.)
const pjKey = n => SAVE_KEY + '-pj-' + String(n || '').trim().toLowerCase();
export function saveChar(P, seed, biome) { try { localStorage.setItem(pjKey(P.name), JSON.stringify({ P, seed, biome })); } catch (e) { } }
export function loadChar(name) { try { const c = JSON.parse(localStorage.getItem(pjKey(name)) || 'null'); return c && c.P ? c : null; } catch (e) { return null; } }
export function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!s || s.v !== 1) return null;
    // partidas de antes de los territorios: todo era la Jungla
    if (!s.biome) { s.biome = 'jungla'; s.camps = { jungla: s.camp || null }; s.bosses = { jungla: !!s.defeated }; s.rails = {}; }
    return s;
  } catch (e) { return null; }
}
export function loadLook() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY + '-look') || 'null'); } catch (e) { return null; }
}
export function saveLook(look) { try { localStorage.setItem(SAVE_KEY + '-look', JSON.stringify(look)); } catch (e) { } }
