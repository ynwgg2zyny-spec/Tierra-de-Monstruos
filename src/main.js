// Arranque, menú y bucle principal
import * as THREE from 'three';
import { G } from './state.js';
import { CLASSES, SKINS, OUTFITS, STATION_POS, WEAPONS } from './data.js';
import { buildWorld, updateWorld, updateNpcs, heightAt, merchant } from './world.js';
import { initInput, took, resetInput } from './input.js';
import { newPlayer, spawnPlayerModel, updatePlayer, cam } from './player.js';
import { updateCombat, clearCombat } from './combat.js';
import { initCreatures, updateCreatures, clearCreatures } from './creatures.js';
import { initBoss, updateBoss } from './boss.js';
import { initSky, updateSurvival } from './survival.js';
import { rebuildCamp, updateCamp } from './crafting.js';
import { initUI, updateHud, toast, openPause, sheetOpen } from './ui.js';
import { save, loadSave, loadLook, saveLook } from './save.js';
import { BIOMES, biome } from './biomes.js';
import { FXU } from './toon.js';
import { renderScene } from './fx.js';

const $ = s => document.querySelector(s);
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 160);
Object.assign(G, { renderer, scene, camera });
try { G.quality = localStorage.getItem('tdm3d-quality') || (matchMedia('(pointer:coarse)').matches ? 'low' : 'high'); } catch (e) { G.quality = 'high'; }
// Líneas de cómic en toda la pantalla: activadas en ordenador, apagadas en tabletas y móviles (se cambian en Pausa)
try { const v = localStorage.getItem('tdm3d-ink'); G.ink = v ? v === '1' : !matchMedia('(pointer:coarse)').matches; } catch (e) { G.ink = false; }

function applyQuality() {
  renderer.shadowMap.enabled = G.quality === 'high'; renderer.shadowMap.type = THREE.PCFShadowMap; // sombras de borde nítido, a juego con el dibujo
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, G.quality === 'high' ? 2 : 1.25));
  scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
  resize();
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

/* ---------------- Mundo ---------------- */
let worldSeed = null, worldBiome = null;
// Construye el mapa del territorio actual (G.biome). Si ya había otro, recarga la página para liberar memoria.
function ensureWorld(seed) {
  if (worldSeed === seed && worldBiome === G.biome) return true;
  if (worldSeed !== null) { location.reload(); return false; }
  worldSeed = seed; worldBiome = G.biome; G.seed = seed;
  buildWorld(scene, seed, G.biome); initSky(scene); initCreatures(seed);
  return true;
}
// Viajar en tren: se guarda la partida en el destino y se recarga la página
function travelTo(id) {
  if (!BIOMES[id] || id === G.biome) return;
  save();
  G.camps[G.biome] = G.camp; G.bosses[G.biome] = G.defeated;
  G.biome = id; G.camp = G.camps[id] || null; G.defeated = !!G.bosses[id];
  G.P.x = STATION_POS.x + 2; G.P.z = STATION_POS.z + 6; G.P.y = 0;
  G.stats.arrived = id; save();
  try { sessionStorage.setItem('tdm3d-travel', BIOMES[id].art); } catch (e) { }
  location.reload();
}

function startNew() {
  const seed = (Math.random() * 1e9) | 0;
  if (worldSeed !== null && (worldSeed !== seed || G.biome !== 'jungla')) { try { sessionStorage.setItem('tdm3d-new', JSON.stringify(G.look)); } catch (e) { } location.reload(); return; }
  G.biome = 'jungla';
  ensureWorld(seed);
  G.P = newPlayer(G.look, { x: STATION_POS.x + 2, z: STATION_POS.z + 6 });
  Object.assign(G, { camp: null, camps: {}, bosses: {}, rails: {}, time: 0.3, day: 1, weather: { rain: 0, target: 0, t: 120 }, defeated: false, stats: { gathered: 0, visited: false, kills: 0 }, lore: { tele: [], notes: {}, bounty: {}, sheriff: false, talk: 0 }, camMode: 'third' });
  begin();
  toast(BIOMES.jungla.welcome, '', 6);
  setTimeout(() => toast('Mantén Acción junto a árboles y rocas para recoger recursos.', '', 6), 4000);
  save();
}
function startContinue(travelled = false) {
  const s = loadSave(); if (!s) return startNew();
  G.biome = s.biome;
  if (!ensureWorld(s.seed)) return;
  Object.assign(G, { P: s.P, camps: s.camps || {}, bosses: s.bosses || {}, rails: s.rails || {}, time: s.time, day: s.day, weather: s.weather, stats: s.stats, lore: Object.assign({ tele: [], notes: {}, bounty: {}, sheriff: false, talk: 0 }, s.lore || {}), camMode: s.camMode || 'third' });
  G.camp = G.camps[G.biome] || null; G.defeated = !!G.bosses[G.biome];
  begin();
  if (travelled) { toast(`Llegas en tren a ${biome().art}.`, 'good', 4); setTimeout(() => toast(biome().welcome, '', 7), 2500); }
  else toast(`Continúas en el día ${G.day} · ${biome().n}.`, 'good');
}
function begin() {
  clearCreatures(); clearCombat(); resetInput();
  spawnPlayerModel(); rebuildCamp(); initBoss();
  cam.yaw = 0; G.P.yaw = Math.PI; // de cara a la estación
  G.mode = 'play'; G.paused = false;
  $('#menu').hidden = true; $('#hud').hidden = false;
  $('#btnSkill').innerHTML = CLASSES[G.P.cls].skill.replace(' ', '<br>');
  applyQuality();
}
function quitToMenu() {
  G.mode = 'menu'; G.paused = true; $('#hud').hidden = true; $('#menu').hidden = false; refreshMenu();
}

/* ---------------- Menú ---------------- */
function refreshMenu() {
  const L = G.look;
  $('#nameIn').value = L.name;
  $('#classes').innerHTML = Object.entries(CLASSES).map(([k, c]) => `<button class="cls ${L.cls === k ? 'on' : ''}" data-cls="${k}"><b>${c.n}</b><span>${c.d}</span><em>${c.skill} · ${WEAPONS[c.weapon].n}</em></button>`).join('');
  $('#swSkin').innerHTML = SKINS.map(c => `<button style="--c:${c}" data-skin="${c}" class="${L.skin === c ? 'on' : ''}" aria-label="Piel"></button>`).join('');
  $('#swOutfit').innerHTML = OUTFITS.map(c => `<button style="--c:${c}" data-outfit="${c}" class="${L.outfit === c ? 'on' : ''}" aria-label="Ropa"></button>`).join('');
  $('#btnCont').hidden = !loadSave();
  drawPreview();
}
function drawPreview() {
  const cv = $('#prev'), g = cv.getContext('2d'), L = G.look, acc = CLASSES[L.cls].hat;
  g.clearRect(0, 0, 208, 208); g.save(); g.translate(104, 14); g.scale(1.05, 1.05);
  g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#15100c';
  const poly = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.stroke(); };
  const rect = (c, x, y, w, h, line = true) => { g.fillStyle = c; g.fillRect(x - w / 2, y, w, h); if (line) g.strokeRect(x - w / 2, y, w, h); };
  // pelo largo por detrás
    // piernas y botas
  poly('#3a3027', [[-26, 120], [-4, 120], [-6, 170], [-22, 170]]); poly('#3a3027', [[4, 120], [26, 120], [22, 170], [6, 170]]);
  rect('#2a211b', -14, 168, 22, 10); rect('#2a211b', 14, 168, 22, 10);
  // brazos
  poly(L.outfit, [[-34, 70], [-48, 76], [-50, 92], [-38, 92]]); poly(L.outfit, [[34, 70], [48, 76], [50, 92], [38, 92]]);
  poly(L.skin, [[-49, 92], [-39, 92], [-40, 124], [-50, 124]]); poly(L.skin, [[49, 92], [39, 92], [40, 124], [50, 124]]);
  rect(acc, -45, 114, 12, 6); rect(acc, 45, 114, 12, 6);
  // arma de la clase (en la mano derecha; el arco en la izquierda)
  const wpn = CLASSES[L.cls].weapon, wood = '#8a5a2b', grey = '#8d8d86';
  if (wpn === 'arco') {
    g.strokeStyle = '#15100c'; g.lineWidth = 6; g.beginPath(); g.arc(-58, 118, 34, -1.25, 1.25); g.stroke();
    g.strokeStyle = wood; g.lineWidth = 3.5; g.beginPath(); g.arc(-58, 118, 34, -1.25, 1.25); g.stroke();
    g.strokeStyle = '#e9e2d0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-47, 86); g.lineTo(-47, 150); g.stroke();
    g.strokeStyle = '#15100c'; g.lineWidth = 3;
  } else if (wpn === 'hacha') {
    poly(wood, [[43, 74], [49, 74], [49, 140], [43, 140]]);
    poly(grey, [[48, 74], [66, 66], [66, 92], [48, 86]]);
  } else if (wpn === 'pala') {
    poly(wood, [[43, 70], [48, 70], [48, 150], [43, 150]]);
    poly('#7d868c', [[36, 150], [55, 150], [55, 172], [45.5, 180], [36, 172]]);
    poly(wood, [[38, 64], [53, 64], [53, 70], [38, 70]]);
  } else if (wpn === 'lanza') {
    poly(wood, [[43, 40], [48, 40], [48, 160], [43, 160]]);
    poly(grey, [[40, 42], [45.5, 18], [51, 42]]);
  }
  // torso en V
  poly(L.outfit, [[-36, 68], [36, 68], [24, 116], [-24, 116]]);
  // chaleco abierto con botones
  poly('#5a3a26', [[-36, 68], [-8, 68], [-6, 112], [-24, 116]]); poly('#5a3a26', [[36, 68], [8, 68], [6, 112], [24, 116]]);
  g.fillStyle = '#d9b44a'; for (const y of [84, 96, 106]) { g.fillRect(-11, y, 3, 3); g.fillRect(8, y, 3, 3); }
  // pañuelo al cuello (color de la clase)
  poly(acc, [[-14, 64], [14, 64], [0, 84]]);
  // cinturón canana con balas y funda con el revólver
  rect('#4a3020', 0, 110, 54, 9); g.fillStyle = '#d9a441'; for (let i = -3; i <= 3; i++) g.fillRect(i * 6 - 1.5, 112, 3, 5);
  rect('#d9b44a', 0, 111, 8, 7);
  poly('#4a3020', [[-30, 116], [-20, 116], [-21, 140], [-29, 140]]); poly('#6a4524', [[-29, 108], [-21, 108], [-20, 118], [-30, 118]]);
  // cuello y cabeza
  rect(L.skin, 0, 56, 14, 14);
  poly(L.skin, [[-24, 18], [24, 18], [24, 42], [12, 58], [-12, 58], [-24, 42]]);
  g.lineWidth = 0;
  rect('#f7f3ea', -10, 34, 12, 8, false); rect('#f7f3ea', 10, 34, 12, 8, false);
  rect('#15100c', -9, 34, 6, 8, false); rect('#15100c', 9, 34, 6, 8, false);
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(-17, 28); g.lineTo(-4, 31); g.moveTo(17, 28); g.lineTo(4, 31); g.moveTo(-5, 50); g.lineTo(6, 49); g.stroke();
  g.strokeStyle = '#a24a3c'; g.lineWidth = 2; g.beginPath(); g.moveTo(-20, 40); g.lineTo(-12, 47); g.moveTo(-20, 47); g.lineTo(-13, 40); g.stroke();
  g.strokeStyle = '#15100c'; g.lineWidth = 3;
  // pelo por los lados y sombrero vaquero (color de la clase)
  poly('#1a1512', [[-24, 34], [-29, 22], [-26, 14], [-20, 16], [-20, 26]]); poly('#1a1512', [[24, 34], [29, 22], [26, 14], [20, 16], [20, 26]]);
  const felt = CLASSES[L.cls].felt || '#5a3a22';
  poly(felt, [[-50, 10], [-36, 16], [36, 16], [50, 10], [44, 20], [-44, 20]]);
  poly(felt, [[-22, 14], [-20, -12], [-8, -16], [0, -10], [8, -16], [20, -12], [22, 14]]);
  rect(acc, 0, 6, 44, 7);
  g.restore();
}
function initMenu() {
  const saved = loadLook(); if (saved) Object.assign(G.look, saved);
  $('#menu').addEventListener('click', e => {
    const c = e.target.closest('[data-cls]'), s = e.target.closest('[data-skin]'), o = e.target.closest('[data-outfit]');
    if (c) G.look.cls = c.dataset.cls; if (s) G.look.skin = s.dataset.skin; if (o) G.look.outfit = o.dataset.outfit;
    if (c || s || o) { saveLook(G.look); refreshMenu(); }
  });
  $('#nameIn').addEventListener('input', e => { G.look.name = e.target.value.trim() || 'Explorador'; saveLook(G.look); });
  $('#btnNew').addEventListener('click', () => { if (loadSave() && !confirm('¿Empezar una partida nueva? Se perderá la actual.')) return; startNew(); });
  $('#btnCont').addEventListener('click', () => startContinue());
  refreshMenu();
}

/* ---------------- Bucle ---------------- */
let last = performance.now(), saveT = 20, worldT = 0, menuA = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!G.paused || G.mode !== 'play') FXU.time.value += dt;
  if (G.mode === 'play') {
    if (took('menu') && !sheetOpen()) openPause();
    if (!G.paused) {
      let wdt = dt; if (G.hitstop > 0) { G.hitstop -= dt; wdt = dt * 0.08; }
      updatePlayer(wdt); updateCreatures(wdt); updateBoss(wdt); updateCombat(wdt); updateSurvival(wdt); updateCamp(wdt);
      worldT -= dt; if (worldT <= 0) { worldT = 0.5; updateWorld(0.5); }
      G.shake = Math.max(0, G.shake - dt * 2.2);
      saveT -= dt; if (saveT <= 0) { saveT = 20; save(); }
      updateHud(dt);
    }
  } else if (worldSeed !== null) {
    menuA += dt * 0.05; const x = STATION_POS.x + Math.cos(menuA) * 26, z = STATION_POS.z + Math.sin(menuA) * 26;
    camera.position.set(x, heightAt(x, z) + 9, z); camera.lookAt(STATION_POS.x, heightAt(STATION_POS.x, STATION_POS.z) + 2, STATION_POS.z);
  }
  if (worldSeed !== null) { if (!G.paused || G.mode !== 'play') updateNpcs(dt); renderScene(renderer, scene, camera); }
}

/* ---------------- Inicio ---------------- */
initInput(canvas); initMenu();
initUI({ onQuit: quitToMenu, onTravel: travelTo, onQuality: () => { G.quality = G.quality === 'high' ? 'low' : 'high'; try { localStorage.setItem('tdm3d-quality', G.quality); } catch (e) { } applyQuality(); } });
resize();
// mundo de fondo para el menú (o partida nueva tras recargar)
let pendingNew = null, travelling = null;
try { pendingNew = JSON.parse(sessionStorage.getItem('tdm3d-new') || 'null'); sessionStorage.removeItem('tdm3d-new'); travelling = sessionStorage.getItem('tdm3d-travel'); sessionStorage.removeItem('tdm3d-travel'); } catch (e) { }
const s0 = loadSave();
if (pendingNew) { Object.assign(G.look, pendingNew); startNew(); }
else if (travelling && s0) startContinue(true);
else { G.biome = s0 ? s0.biome : 'jungla'; ensureWorld(s0 ? s0.seed : 12345); applyQuality(); }
requestAnimationFrame(frame);
$('#loading').hidden = true;
window.__tdm = { G, R: (await import('./player.js')).R }; // ayuda de depuración
