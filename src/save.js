// Guardado en este navegador (localStorage)
import { G } from './state.js';
import { SAVE_KEY } from './data.js';

export function save() {
  if (!G.P) return;
  G.camps[G.biome] = G.camp; G.bosses[G.biome] = G.defeated;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: 1, seed: G.seed, P: G.P, biome: G.biome, camps: G.camps, bosses: G.bosses, rails: G.rails,
      time: G.time, day: G.day, weather: G.weather, stats: G.stats, lore: G.lore, camMode: G.camMode, look: G.look,
    }));
  } catch (e) { /* almacenamiento no disponible */ }
}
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
