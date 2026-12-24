// Mundo de cada territorio: terreno, agua, vegetación recolectable, estación (con tren) y arena del jefe
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, hash, mulberry32, lerp, smooth, clamp } from './noise.js';
import { WORLD, STATION_POS, ARENA_POS } from './data.js';
import { BIOMES, BIOME_ORDER, COINS } from './biomes.js';
import { G, NET } from './state.js';
import { mat, buildHumanoid, animHumanoid } from './models.js';
import { WANTED } from './lore.js';
import { toonMat, addOutline, instancedOutline, OUTLINE, makeBlob, windMat } from './toon.js';
import { makeWater } from './fx.js';

const STEP = 2, N = WORLD.SIZE / STEP; // 130 celdas
let seed = 1, heights = null, B = BIOMES.jungla, oases = [];
export const ARENA_POND = 7.5; // radio del estanque del Monstruo del Lago
export const objects = [];
const grid = new Map(), CELL = 8;
const kinds = {};
export let minimapCanvas = null, merchant = null, sheriff = null, rosa = null, notePos = null;
let boardTex = null, boardCanvas = null;

export const riverX = z => 14 * Math.sin(z * 0.019 + seed % 7) + 7 * Math.sin(z * 0.051 + 1.3);
const ZONES = [
  { ...STATION_POS, r: 15, h: 1.6 },
  { ...ARENA_POS, r: 22, h: 1.0 },
];

// Muros de roca de las cuevas: valor > 0.58 = pared que no se puede atravesar
// (siempre queda un pasillo libre entre la estación y la arena del jefe)
function segDist(x, z) {
  const ax = STATION_POS.x, az = STATION_POS.z, bx = ARENA_POS.x - ax, bz = ARENA_POS.z - az;
  const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
  return Math.hypot(x - ax - bx * t, z - az - bz * t);
}
const wallN = (x, z) => fbm(x * 0.018, z * 0.018, seed + 21) - (1 - smooth(4, 10, segDist(x, z))) * 0.35;
export const isWall = (x, z) => B.terrain === 'cuevas' && wallN(x, z) > 0.585 &&
  !ZONES.some(zn => Math.hypot(x - zn.x, z - zn.z) < zn.r + 10);
function baseH(x, z) {
  const T = B.terrain;
  if (T === 'desierto') {
    const dune = Math.pow(Math.abs(Math.sin(x * 0.045 + z * 0.018 + fbm(x * 0.01, z * 0.01, seed + 5) * 7)), 2.2);
    return (fbm(x * 0.008, z * 0.008, seed) - 0.5) * 12 + dune * 2.6 + 2.2;
  }
  if (T === 'montanas') {
    const ridge = 1 - Math.abs(fbm(x * 0.02, z * 0.02, seed + 8) * 2 - 1);
    return (fbm(x * 0.009, z * 0.009, seed) - 0.5) * 34 + ridge * 7 + 3 + (fbm(x * 0.05, z * 0.05, seed + 3) - 0.5) * 3;
  }
  if (T === 'lagos') return (fbm(x * 0.012, z * 0.012, seed) - 0.5) * 15 + (fbm(x * 0.05, z * 0.05, seed + 3) - 0.5) * 2 - 0.1;
  if (T === 'cuevas') return (fbm(x * 0.03, z * 0.03, seed) - 0.5) * 3 + 1.2 + smooth(0.54, 0.64, wallN(x, z)) * 15;
  return (fbm(x * 0.011, z * 0.011, seed) - 0.5) * 16 + (fbm(x * 0.045, z * 0.045, seed + 3) - 0.5) * 3.5 + 2.4;
}
function rawH(x, z) {
  let h = baseH(x, z);
  if (B.river) { const rd = Math.abs(x - riverX(z)), w = B.terrain === 'cuevas' ? 0.55 : 1; h = lerp(-2.3, h, smooth(2.5 * w, 10 * w, rd)); }
  for (const o of oases) { const d = Math.hypot(x - o.x, z - o.z); h = lerp(-2.0, h, smooth(o.r * 0.6, o.r + 5, d)); }
  for (const zn of ZONES) { const d = Math.hypot(x - zn.x, z - zn.z); h = lerp(zn.h, h, smooth(zn.r, zn.r + 12, d)); }
  if (B.boss === 'lago') { const d = Math.hypot(x - ARENA_POS.x, z - ARENA_POS.z); h = lerp(-1.75, h, smooth(ARENA_POND - 1, ARENA_POND + 1.5, d)); }
  const e = Math.max(Math.abs(x), Math.abs(z));
  if (e > 104) h += Math.pow(e - 104, 1.5) * 0.7;
  return h;
}

export function heightAt(x, z) {
  const gx = clamp((x + WORLD.HALF) / STEP, 0, N - 0.001), gz = clamp((z + WORLD.HALF) / STEP, 0, N - 0.001);
  const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, R = N + 1;
  const a = heights[iz * R + ix], b = heights[iz * R + ix + 1], c = heights[(iz + 1) * R + ix], d = heights[(iz + 1) * R + ix + 1];
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
}
export const isWater = (x, z) => heightAt(x, z) < WORLD.WATER_Y - 0.05;
export const waterDepth = (x, z) => Math.max(0, WORLD.WATER_Y - heightAt(x, z));
// Suelo para el jugador: en aguas profundas flota (nada) en vez de andar por el fondo
export const SWIM_DEPTH = 1.25;
export const floorAt = (x, z) => Math.max(heightAt(x, z), WORLD.WATER_Y - SWIM_DEPTH);

/* ---------------- Rejilla espacial ---------------- */
const key = (cx, cz) => cx * 1000 + cz;
function addToGrid(o) { const k = key(Math.floor(o.x / CELL), Math.floor(o.z / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); }
export function nearby(x, z, rad) {
  const out = [], c0 = Math.floor((x - rad) / CELL), c1 = Math.floor((x + rad) / CELL), r0 = Math.floor((z - rad) / CELL), r1 = Math.floor((z + rad) / CELL);
  for (let cx = c0; cx <= c1; cx++) for (let cz = r0; cz <= r1; cz++) { const l = grid.get(key(cx, cz)); if (l) for (const o of l) out.push(o); }
  return out;
}
// Empuja un círculo fuera de obstáculos sólidos
export function collide(pos, r) {
  for (const o of nearby(pos.x, pos.z, r + 2)) {
    if (!o.alive || !o.r) continue;
    const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), m = r + o.r;
    if (d < m && d > 1e-4) { pos.x = o.x + dx / d * m; pos.z = o.z + dz / d * m; }
  }
  // paredes de las cuevas: empujar hacia fuera del muro
  for (let i = 0; i < 4 && isWall(pos.x, pos.z); i++) {
    const e = 0.6, gx = wallN(pos.x + e, pos.z) - wallN(pos.x - e, pos.z), gz = wallN(pos.x, pos.z + e) - wallN(pos.x, pos.z - e), gl = Math.hypot(gx, gz) || 1;
    pos.x -= gx / gl * 0.35; pos.z -= gz / gl * 0.35;
  }
  const L = WORLD.LIMIT; pos.x = clamp(pos.x, -L, L); pos.z = clamp(pos.z, -L, L);
}

/* ---------------- Tipos de vegetación ---------------- */
function g(geo, f) { f(geo); return geo; }
function defineKinds() {
  for (const k in kinds) delete kinds[k];
  const leaf = mat('#ffffff'), bark = mat('#6b4a2e'), bark2 = mat('#8a7a64'), white = mat('#ffffff');
  const merge = list => mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x));
  const ring = (n, f) => merge(Array.from({ length: n }, (_, i) => f(i)));
  // dense: solo en zonas de bosque · shore: junto al agua · noOutline: sin contorno (plantas pequeñas)
  kinds.arbol = { r: 0.55, hp: 4, give: 'madera', dense: true, parts: [
    [g(new THREE.CylinderGeometry(0.32, 0.55, 6, 6), x => x.translate(0, 3, 0)), bark],
    [g(new THREE.IcosahedronGeometry(2.6, 0), x => { x.scale(1, 0.55, 1); x.translate(0, 6.4, 0); }), leaf, 'leaf'],
    [g(new THREE.IcosahedronGeometry(1.8, 0), x => { x.scale(1, 0.6, 1); x.translate(1, 7.5, 0.4); }), leaf, 'leaf2']] };
  kinds.gigante = { r: 1.0, hp: 7, give: 'madera', dense: true, bonus: 3, parts: [
    [g(new THREE.CylinderGeometry(0.55, 1.1, 11, 7), x => x.translate(0, 5.5, 0)), bark2],
    [merge([g(new THREE.CylinderGeometry(0.15, 0.15, 3, 4), x => { x.rotateZ(1.1); x.translate(1.2, 8, 0); }), g(new THREE.CylinderGeometry(0.15, 0.15, 3, 4), x => { x.rotateZ(-1.1); x.translate(-1.2, 9, 0); })]), bark2],
    [g(new THREE.IcosahedronGeometry(4.2, 0), x => { x.scale(1, 0.32, 1); x.translate(0, 11.3, 0); }), leaf, 'leaf']] };
  kinds.banano = { r: 0, hp: 1, give: 'fruta', regrow: 70, keep: true, parts: [
    [g(new THREE.CylinderGeometry(0.12, 0.2, 1.7, 5), x => x.translate(0, 0.85, 0)), mat('#5f8a3a')],
    [ring(5, i => g(new THREE.BoxGeometry(0.35, 0.05, 1.6), x => { x.translate(0, 0, 0.8); x.rotateX(-0.45); x.rotateY(i * 1.26); x.translate(0, 1.7, 0); })), mat('#4fa83f')],
    [g(new THREE.IcosahedronGeometry(0.28, 0), x => { x.scale(1, 1.4, 1); x.translate(0.18, 1.3, 0.1); }), mat('#f1cf3a'), 'fruit']] };
  const fern = () => ring(6, i => g(new THREE.ConeGeometry(0.18, 1.3, 3), x => { x.rotateX(1.0); x.translate(0, 0.35, 0.45); x.rotateY(i * 1.05); }));
  kinds.helecho = { r: 0, hp: 1, give: 'fibra', regrow: 80, noOutline: true, parts: [[fern(), leaf, 'fern']] };
  kinds.roca = { r: 0.9, hp: 3, give: 'piedra', parts: [
    [g(new THREE.DodecahedronGeometry(1, 0), x => { x.scale(1, 0.7, 1); x.translate(0, 0.3, 0); }), white, 'rock']] };
  const crystal = () => merge([g(new THREE.OctahedronGeometry(0.6, 0), x => { x.scale(1, 1.8, 1); x.translate(0, 0.8, 0); }), g(new THREE.OctahedronGeometry(0.45, 0), x => { x.scale(1, 1.6, 1); x.rotateZ(0.4); x.translate(0.5, 0.6, 0.2); })]);
  kinds.obsidiana = { r: 0.7, hp: 4, give: 'obsidiana', needs: 'pico', clump: true, parts: [
    [crystal(), mat('#2c2338', { emissive: 0x3a1f5c, emissiveIntensity: 0.35 })]] };
  kinds.venenosa = { r: 0, hp: 1, give: 'hierba', poison: true, regrow: 90, noOutline: true, parts: [
    [ring(7, i => g(new THREE.ConeGeometry(0.09, 0.9, 4), x => { x.rotateX(0.35); x.translate(0, 0.45, 0.12); x.rotateY(i * 0.9); })), mat('#9b3fd1', { emissive: 0x5a1a80, emissiveIntensity: 0.3 })],
    [g(new THREE.IcosahedronGeometry(0.16, 0), x => x.translate(0, 0.95, 0)), mat('#ff5fd0', { emissive: 0xff2fb0, emissiveIntensity: 0.6 })]] };
  // Desierto
  const palmTrunk = new THREE.CylinderGeometry(0.2, 0.34, 6, 6); palmTrunk.translate(0, 3, 0);
  { const p = palmTrunk.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 6; p.setX(i, p.getX(i) + y * y * 1.3); } }
  kinds.palmera = { r: 0.45, hp: 4, give: 'madera', nearWater: true, parts: [
    [palmTrunk, mat('#a07a4a')],
    [ring(7, i => g(new THREE.BoxGeometry(0.55, 0.06, 3.0), x => { x.translate(0, 0, 1.5); x.rotateX(0.38); x.rotateY(i * 0.9); x.translate(1.3, 6.05, 0); })), leaf, 'palm'],
    [ring(3, i => g(new THREE.IcosahedronGeometry(0.2, 0), x => x.translate(1.3 + Math.cos(i * 2.1) * 0.3, 5.75, Math.sin(i * 2.1) * 0.3))), mat('#7a5a2a')]] };
  kinds.cactus = { r: 0.4, hp: 2, give: 'fruta', regrow: 90, keep: true, parts: [
    [merge([g(new THREE.CylinderGeometry(0.32, 0.36, 3, 7), x => x.translate(0, 1.5, 0)),
      g(new THREE.CylinderGeometry(0.18, 0.18, 0.9, 6), x => { x.rotateZ(Math.PI / 2); x.translate(0.6, 1.3, 0); }), g(new THREE.CylinderGeometry(0.18, 0.18, 1.1, 6), x => x.translate(1.0, 1.8, 0)),
      g(new THREE.CylinderGeometry(0.16, 0.16, 0.7, 6), x => { x.rotateZ(Math.PI / 2); x.translate(-0.5, 1.9, 0); }), g(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 6), x => x.translate(-0.85, 2.25, 0))]), mat('#4f8a3a')],
    [ring(3, i => g(new THREE.IcosahedronGeometry(0.16, 0), x => x.translate([0, 1.0, -0.85][i], [3.05, 2.4, 2.7][i], 0))), mat('#e85a8a'), 'fruit']] };
  kinds.matorral = { r: 0, hp: 1, give: 'fibra', regrow: 80, noOutline: true, parts: [[fern(), leaf, 'dry']] };
  // Montañas
  kinds.pino = { r: 0.5, hp: 4, give: 'madera', dense: true, parts: [
    [g(new THREE.CylinderGeometry(0.2, 0.35, 2.4, 6), x => x.translate(0, 1.2, 0)), bark],
    [merge([g(new THREE.ConeGeometry(2.0, 3.0, 7), x => x.translate(0, 3.2, 0)), g(new THREE.ConeGeometry(1.5, 2.6, 7), x => x.translate(0, 4.8, 0)), g(new THREE.ConeGeometry(0.95, 2.0, 7), x => x.translate(0, 6.2, 0))]), leaf, 'pine']] };
  kinds.bayas = { r: 0, hp: 1, give: 'fruta', regrow: 70, keep: true, parts: [
    [g(new THREE.IcosahedronGeometry(0.8, 0), x => { x.scale(1, 0.7, 1); x.translate(0, 0.55, 0); }), leaf, 'bush'],
    [ring(6, i => g(new THREE.IcosahedronGeometry(0.11, 0), x => x.translate(Math.cos(i * 1.1) * 0.62, 0.55 + (i % 3) * 0.18, Math.sin(i * 1.1) * 0.62))), mat('#d8304a'), 'fruit']] };
  kinds.hierbaAlta = { r: 0, hp: 1, give: 'fibra', regrow: 80, noOutline: true, parts: [
    [ring(7, i => g(new THREE.ConeGeometry(0.07, 1.1, 3), x => { x.rotateX(0.25); x.translate(0, 0.5, 0.15); x.rotateY(i * 0.9); })), leaf, 'grass']] };
  // Lagos
  kinds.sauce = { r: 0.6, hp: 5, give: 'madera', parts: [
    [g(new THREE.CylinderGeometry(0.35, 0.6, 4.2, 6), x => x.translate(0, 2.1, 0)), bark],
    [g(new THREE.IcosahedronGeometry(2.8, 0), x => { x.scale(1, 0.75, 1); x.translate(0, 5.0, 0); }), leaf, 'willow'],
    [g(new THREE.CylinderGeometry(2.4, 3.1, 2.6, 8, 1, true), x => x.translate(0, 3.4, 0)), leaf, 'willow2']] };
  kinds.juncos = { r: 0, hp: 1, give: 'fibra', regrow: 70, noOutline: true, shore: true, parts: [
    [ring(7, i => g(new THREE.ConeGeometry(0.05, 1.9, 3), x => { x.rotateX(0.12); x.translate(0, 0.9, 0.18); x.rotateY(i * 0.9); })), leaf, 'reed'],
    [ring(3, i => g(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 5), x => x.translate(Math.cos(i * 2.1) * 0.25, 1.75, Math.sin(i * 2.1) * 0.25))), mat('#6a4022')]] };
  // Cuevas
  kinds.setaGigante = { r: 0.55, hp: 4, give: 'madera', parts: [
    [g(new THREE.CylinderGeometry(0.3, 0.5, 4, 7), x => x.translate(0, 2, 0)), mat('#d8d0c0')],
    [g(new THREE.SphereGeometry(2.2, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), x => { x.scale(1, 0.6, 1); x.translate(0, 3.9, 0); }), mat('#ffffff', { emissive: 0x5a2a90, emissiveIntensity: 0.55 }), 'cap']] };
  kinds.hongo = { r: 0, hp: 1, give: 'fruta', regrow: 80, keep: true, parts: [
    [g(new THREE.DodecahedronGeometry(0.35, 0), x => { x.scale(1, 0.5, 1); x.translate(0, 0.08, 0); }), mat('#4a4058')],
    [ring(3, i => g(new THREE.SphereGeometry(0.22, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), x => x.translate(Math.cos(i * 2.1) * 0.25, 0.3 + i * 0.07, Math.sin(i * 2.1) * 0.25))), mat('#7affd8', { emissive: 0x2affb0, emissiveIntensity: 0.9 }), 'fruit']] };
  kinds.musgo = { r: 0, hp: 1, give: 'fibra', regrow: 80, noOutline: true, parts: [[fern(), leaf, 'moss']] };
  kinds.cristal = { r: 0.7, hp: 4, give: 'obsidiana', needs: 'pico', clump: true, parts: [
    [crystal(), mat('#7ad8ff', { emissive: 0x2a9ad0, emissiveIntensity: 0.9 })]] };
  kinds.estalagmita = { r: 0.6, hp: 3, give: 'piedra', parts: [
    [merge([g(new THREE.ConeGeometry(0.6, 2.8, 6), x => x.translate(0, 1.4, 0)), g(new THREE.ConeGeometry(0.35, 1.6, 6), x => x.translate(0.6, 0.8, 0.2))]), white, 'rock']] };
}
export const isTree = o => kinds[o.kind] && kinds[o.kind].give === 'madera';

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export function setObjVisible(o, vis) {
  const k = kinds[o.kind];
  tmpM.compose(tmpP.set(o.x, o.y, o.z), tmpQ.setFromAxisAngle(Y, o.rot), tmpS.setScalar(o.s));
  k.meshes.forEach((m, pi) => {
    const tag = k.parts[pi][2];
    const show = vis === true || (vis === 'empty' && tag !== 'fruit');
    m.setMatrixAt(o.idx, show ? tmpM : ZERO); m.instanceMatrix.needsUpdate = true;
  });
}

// Color de cada ejemplar según la etiqueta de la pieza y el territorio
function tagColor(tag, col, r, h) {
  const T = B.terrain;
  if (tag === 'leaf') col.setHSL((T === 'lagos' ? 0.22 : 0.26) + r() * 0.08, 0.62 + r() * 0.2, 0.3 + r() * 0.1);
  else if (tag === 'leaf2') col.setHSL(0.22 + r() * 0.08, 0.7, 0.38 + r() * 0.08);
  else if (tag === 'fern') col.setHSL(0.29 + r() * 0.06, 0.68, 0.34 + r() * 0.1);
  else if (tag === 'rock') {
    if (T === 'desierto') col.setHSL(0.08 + r() * 0.02, 0.35, 0.55 + r() * 0.1);
    else if (T === 'cuevas') col.setHSL(0.75, 0.1, 0.25 + r() * 0.1);
    else if (T === 'montanas' && h > 9) col.setHSL(0.58, 0.08, 0.7 + r() * 0.12);
    else col.setHSL(0.1, 0.05 + r() * 0.08, 0.42 + r() * 0.12);
  }
  else if (tag === 'palm') col.setHSL(0.24 + r() * 0.06, 0.55, 0.36 + r() * 0.08);
  else if (tag === 'dry') col.setHSL(0.11 + r() * 0.04, 0.45, 0.45 + r() * 0.1);
  else if (tag === 'pine') { if (h > 9) col.setHSL(0.45, 0.15, 0.7 + r() * 0.1); else col.setHSL(0.38 + r() * 0.04, 0.45, 0.2 + r() * 0.08); }
  else if (tag === 'bush') col.setHSL(0.32 + r() * 0.05, 0.5, 0.26 + r() * 0.08);
  else if (tag === 'grass') col.setHSL(0.2 + r() * 0.06, 0.4, 0.45 + r() * 0.1);
  else if (tag === 'willow' || tag === 'willow2') col.setHSL(0.2 + r() * 0.05, 0.55, (tag === 'willow' ? 0.38 : 0.32) + r() * 0.06);
  else if (tag === 'reed') col.setHSL(0.22 + r() * 0.05, 0.5, 0.36 + r() * 0.08);
  else if (tag === 'cap') col.setHSL(0.72 + r() * 0.14, 0.5, 0.45 + r() * 0.1);
  else if (tag === 'moss') col.setHSL(0.45 + r() * 0.06, 0.5, 0.28 + r() * 0.08);
  else return false;
  return true;
}

// Cuánto mece el viento cada planta (0 = nada). Las que no aparecen aquí son árboles: 1.
const FLEX = { roca: 0, obsidiana: 0, cristal: 0, estalagmita: 0, cactus: 0, setaGigante: 0, hongo: 0, gigante: 0.4, helecho: 5, hierbaAlta: 6, juncos: 5, musgo: 2, matorral: 3, bayas: 3, venenosa: 3, banano: 1.6, palmera: 1.3, sauce: 1.4 };
function placeVegetation(scene) {
  const r = mulberry32(seed * 7 + 3);
  const col = new THREE.Color();
  for (const [name, k] of Object.entries(kinds)) {
    k.n = B.veg[name] || 0;
    if (!k.n) { k.meshes = []; continue; }
    const flex = FLEX[name] ?? 1;
    k.meshes = k.parts.map(([geo, m]) => {
      const im = new THREE.InstancedMesh(geo, flex ? windMat(m, flex) : m, k.n); im.castShadow = !k.noOutline; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
      if (!k.noOutline) { im.userData.outline = instancedOutline(im, name === 'gigante' ? OUTLINE.fine * 1.4 : OUTLINE.fine, flex); scene.add(im.userData.outline); }
      return im;
    });
    let placed = 0, tries = 0;
    while (placed < k.n && tries < k.n * 25) {
      tries++;
      const x = (r() - 0.5) * 222, z = (r() - 0.5) * 222, h = heightAt(x, z);
      if (h < WORLD.WATER_Y + 0.25) continue;
      if (isWall(x, z) || (B.terrain === 'cuevas' && h > 4)) continue;
      if (ZONES.some(zn => Math.hypot(x - zn.x, z - zn.z) < zn.r + (k.noOutline ? 0 : 3))) continue;
      if (k.shore && h > WORLD.WATER_Y + 1.3) continue;
      if (k.nearWater && !oases.some(o => Math.hypot(x - o.x, z - o.z) < o.r + 16) && r() > 0.2) continue;
      const dens = fbm(x * 0.03, z * 0.03, seed + 50);
      if (k.dense && dens < 0.38) continue;
      if (k.clump && hash(Math.floor(x / 30), Math.floor(z / 30), seed) < 0.55) continue;
      const s = k.parts[0][2] === 'rock' ? 0.6 + r() * 0.9 : k.noOutline ? 0.7 + r() * 0.7 : 0.8 + r() * 0.45;
      const o = { kind: name, x, z, y: h - 0.05, s, rot: r() * 6.28, r: k.r * s, hp: k.hp, maxHp: k.hp, alive: true, idx: placed, regrow: 0, empty: false };
      objects.push(o); addToGrid(o); setObjVisible(o, true);
      k.parts.forEach(([, , tag], pi) => { if (tag && tagColor(tag, col, r, h)) k.meshes[pi].setColorAt(placed, col); });
      placed++;
    }
    k.count = placed; k.meshes.forEach(m => { m.count = placed; if (m.userData.outline) m.userData.outline.count = placed; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }
}

/* ---------------- Terreno y agua ---------------- */
let waterTex = null;
// Agua de dibujo animado: azul turquesa con ondas blancas
function cartoonWaterTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), r = mulberry32(99), T = B.terrain;
  const [c1, c2] = T === 'cuevas' ? ['#1a3a5a', '#24507a'] : T === 'montanas' ? ['#4fb6d8', '#7ccbe6'] : T === 'lagos' ? ['#1f8fa0', '#2aa6b2'] : ['#1fa3b8', '#2bb7c9'];
  g.fillStyle = c1; g.fillRect(0, 0, S, S);
  g.fillStyle = c2;
  for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(r() * S, r() * S, 30 + r() * 30, 12 + r() * 10, 0, 0, 6.28); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x = r() * S, y = r() * S, w = 14 + r() * 16;
    for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
      g.beginPath(); g.arc(x + ox, y + oy, w / 2, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.beginPath(); g.arc(x + ox + w * 0.9, y + oy + 1, w / 3, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
  return t;
}
// Color del suelo según el territorio
function groundColor(c, cx, cy, cz, slope, n) {
  const T = B.terrain;
  const arena = Math.hypot(cx - ARENA_POS.x, cz - ARENA_POS.z) < 19 + n * 4, station = Math.hypot(cx - STATION_POS.x, cz - STATION_POS.z) < 11 + n * 4;
  if (T === 'cuevas') {
    if (cy < WORLD.WATER_Y + 0.4) return c.set('#3a3448');
    if (cy > 3.5 || slope > 2.2) return c.setHSL(0.74, 0.08, 0.16 + n * 0.08);
    if (arena) return c.setHSL(0.78, 0.25, 0.24 + n * 0.08);
    if (station) return c.set('#6a5040');
    return c.setHSL(0.72 + n * 0.06, 0.14, 0.2 + n * 0.08);
  }
  if (cy < WORLD.WATER_Y + 0.4) return c.set(T === 'montanas' ? '#b9b2a2' : T === 'lagos' ? '#a89a6a' : '#e8d39a');
  if (arena) return T === 'desierto' ? c.setHSL(0.08, 0.4, 0.5 + n * 0.08) : T === 'montanas' ? c.setHSL(0.55, 0.3, 0.82 + n * 0.08) : T === 'lagos' ? c.setHSL(0.2, 0.35, 0.3 + n * 0.08) : c.setHSL(0.1, 0.12, 0.38 + n * 0.1);
  if (station) return c.set(T === 'montanas' ? '#9a8a74' : '#c79a5e');
  if (T === 'desierto') { if (slope > 2.6) return c.setHSL(0.07, 0.45, 0.45 + n * 0.1); return c.setHSL(0.1 + n * 0.02, 0.55, 0.56 + n * 0.08); }
  if (T === 'montanas') {
    if (cy > 10 + n * 4) return c.setHSL(0.58, 0.15, 0.88 + n * 0.08);
    if (slope > 2.0) return c.setHSL(0.6, 0.06, 0.42 + n * 0.12);
    return c.setHSL(0.27 + n * 0.05, 0.35, 0.3 + n * 0.1);
  }
  if (T === 'lagos') { if (slope > 2.2) return c.setHSL(0.09, 0.1, 0.36 + n * 0.1); return c.setHSL(0.22 + n * 0.08, 0.5, 0.32 + n * 0.1); }
  if (slope > 2.2 || cy > 9) return c.setHSL(0.08, 0.06, 0.36 + n * 0.1);
  return c.setHSL(0.24 + n * 0.07, 0.62, 0.3 + n * 0.1);
}
function buildTerrain(scene) {
  const R = N + 1; heights = new Float32Array(R * R);
  for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) heights[j * R + i] = rawH(-WORLD.HALF + i * STEP, -WORLD.HALF + j * STEP);
  const geo = new THREE.PlaneGeometry(WORLD.SIZE, WORLD.SIZE, N, N); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let v = 0; v < pos.count; v++) pos.setY(v, heightAt(pos.getX(v), pos.getZ(v)));
  geo.computeVertexNormals(); // normales suaves: bandas de luz limpias
  const ng = geo.toNonIndexed(), p = ng.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let t = 0; t < p.count; t += 3) {
    const cx = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3, cz = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3;
    const cy = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3, slope = Math.abs(p.getY(t) - p.getY(t + 1)) + Math.abs(p.getY(t) - p.getY(t + 2));
    const n = fbm(cx * 0.08, cz * 0.08, seed + 9);
    groundColor(c, cx, cy, cz, slope, n);
    for (let k = 0; k < 3; k++) { cols[(t + k) * 3] = c.r; cols[(t + k) * 3 + 1] = c.g; cols[(t + k) * 3 + 2] = c.b; }
  }
  ng.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const terrain = new THREE.Mesh(ng, toonMat(undefined, { vertexColors: true, flatShading: false }));
  terrain.receiveShadow = true; scene.add(terrain);
  waterTex = cartoonWaterTexture();
  waterTex.repeat.set(1, 1); waterTex.magFilter = THREE.LinearFilter;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.SIZE, WORLD.SIZE, 1, 1).rotateX(-Math.PI / 2), makeWater(waterTex, heights, R, WORLD.SIZE, WORLD.WATER_Y));
  water.position.y = WORLD.WATER_Y; scene.add(water);
  // minimapa
  minimapCanvas = document.createElement('canvas'); minimapCanvas.width = minimapCanvas.height = R;
  const mg = minimapCanvas.getContext('2d'), im = mg.createImageData(R, R);
  for (let k = 0; k < R * R; k++) {
    const h = heights[k], T = B.terrain; let rgb;
    if (h < WORLD.WATER_Y) rgb = T === 'cuevas' ? [30, 60, 100] : [47, 125, 134];
    else if (T === 'desierto') rgb = [196 + h * 2, 160 + h * 2, 100];
    else if (T === 'montanas') rgb = h > 10 ? [220, 228, 236] : [70 + h * 4, 100 + h * 4, 70 + h * 3];
    else if (T === 'cuevas') rgb = h > 3.5 ? [24, 20, 30] : [80, 70, 96];
    else rgb = h > 9 ? [110, 104, 96] : [52 + h * 3, 104 + h * 3, 48];
    im.data[k * 4] = rgb[0]; im.data[k * 4 + 1] = rgb[1]; im.data[k * 4 + 2] = rgb[2]; im.data[k * 4 + 3] = 255;
  }
  mg.putImageData(im, 0, 0);
}

/* ---------------- Estación y ruinas ---------------- */
function solid(x, z, r) { const o = { kind: 'solid', x, z, r, alive: true }; addToGrid(o); }
function buildStation(scene) {
  const g = new THREE.Group(), { x, z } = STATION_POS, y = heightAt(x, z); g.position.set(x, y, z);
  const st = B.station, coinC = COINS[B.coin].c;
  const wood = mat(st.wood), dark = mat('#5a3a22'), roof = mat(st.roof), metal = mat('#7d868c'), sign = mat(coinC, { emissive: new THREE.Color(coinC).multiplyScalar(0.4), emissiveIntensity: 0.6 });
  const add = (geo, m, px, py, pz, ry = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(px, py, pz); me.rotation.y = ry; me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  add(new THREE.BoxGeometry(14, 0.5, 6), wood, 0, 0.25, 0);
  for (const [px, pz] of [[-6, -2.5], [6, -2.5], [-6, 2.5], [6, 2.5]]) add(new THREE.BoxGeometry(0.4, 4, 0.4), dark, px, 2.2, pz);
  add(new THREE.ConeGeometry(9, 2.4, 4), roof, 0, 5.2, 0, Math.PI / 4).scale.set(1, 1, 0.5);
  add(new THREE.BoxGeometry(3.4, 1.1, 1), dark, 2, 1.05, 1.6);              // mostrador
  add(new THREE.BoxGeometry(2.4, 1.2, 0.15), sign, -3, 3.4, 2.6);           // cartel con el color de la moneda
  // vías hacia el borde (las conexiones con otros territorios)
  for (let i = 0; i < 40; i++) add(new THREE.BoxGeometry(0.4, 0.15, 2.6), dark, 8 - i * 1.1, 0.08, -4.5);
  for (const o of [-0.6, 0.6]) add(new THREE.BoxGeometry(44, 0.15, 0.12), metal, -13.5, 0.2, -4.5 + o);
  // tren aparcado si este territorio ya está conectado
  const i = BIOME_ORDER.indexOf(G.biome), prev = BIOME_ORDER[i - 1];
  if ((G.rails && G.rails[G.biome]) || (prev && G.rails && G.rails[prev])) buildTrain(g, -9, -4.5);
  addOutline(g, OUTLINE.fine); scene.add(g);
  solid(x + 2, z + 1.6, 1.2); solid(x + 0.5, z + 1.6, 1.2); solid(x + 3.5, z + 1.6, 1.2);
  // tablón de SE BUSCA y cartel de la Compañía
  boardCanvas = document.createElement('canvas'); boardCanvas.width = 512; boardCanvas.height = 320;
  boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace; refreshBoard();
  const bg = new THREE.Group(); bg.position.set(x - 5.2, y + 0.5, z + 2.75); g.add(bg);
  for (const px of [-1.25, 1.25]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.16), dark); p.position.set(px, 1.4, 0); p.castShadow = true; bg.add(p); }
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.65, 0.08), [wood, wood, wood, wood, new THREE.MeshBasicMaterial({ map: boardTex }), wood]);
  panel.position.set(0, 1.85, 0.02); bg.add(panel); bg.position.sub(g.position);
  const nameC = document.createElement('canvas'); nameC.width = 512; nameC.height = 96;
  const nc = nameC.getContext('2d'); nc.fillStyle = '#4a2e18'; nc.fillRect(0, 0, 512, 96); nc.strokeStyle = '#d9a441'; nc.lineWidth = 6; nc.strokeRect(6, 6, 500, 84);
  nc.fillStyle = '#f2dfb0'; nc.font = 'bold 44px Georgia, serif'; nc.textAlign = 'center'; nc.textBaseline = 'middle'; nc.fillText('HIERRO Y VAPOR', 256, 50);
  const nTex = new THREE.CanvasTexture(nameC); nTex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.BoxGeometry(4.2, 0.8, 0.12), [dark, dark, dark, dark, new THREE.MeshBasicMaterial({ map: nTex }), dark], 2.6, 4.1, 2.75);
  solid(x - 5.2, z + 2.75, 0.6);
  // Barnabás "Barney" Cobre: bombín, bigote y chaleco de mercader
  merchant = buildHumanoid({ skin: '#c68a5e', outfit: '#d8cfb8', hat: '#8a2a2a', hair: '#8a8580', headwear: 'bowler', felt: '#3a2a1e', vest: '#3f6a4a', mustache: true });
  merchant.group.position.set(x + 2, y + 0.5, z + 0.6);
  scene.add(merchant.group);
  // el sheriff, junto al tablón
  sheriff = buildHumanoid({ skin: '#b98060', outfit: '#c9b48a', hat: '#2a2420', hair: '#3a2a1e', headwear: 'cowboy', felt: '#2e2620', vest: '#2f2a26', mustache: true, badge: true, holster: true });
  sheriff.group.position.set(x - 3.4, y + 0.5, z + 1.9);
  scene.add(sheriff.group); solid(x - 3.4, z + 1.9, 0.4);
}
// Carteles de SE BUSCA (se redibujan cuando cae un guardián)
export function refreshBoard() {
  if (!boardCanvas) return;
  const c = boardCanvas.getContext('2d'), W = WANTED[B.terrain] || WANTED.jungla, paid = G.bosses && G.bosses[G.biome] || G.defeated;
  c.fillStyle = '#6a4424'; c.fillRect(0, 0, 512, 320);
  const poster = (px, rot, title, alias, reward, stamp, draw) => {
    c.save(); c.translate(px + 115, 160); c.rotate(rot);
    c.fillStyle = '#e8d6a8'; c.fillRect(-105, -145, 210, 290); c.strokeStyle = '#8a6a3a'; c.lineWidth = 3; c.strokeRect(-98, -138, 196, 276);
    c.fillStyle = '#3a2410'; c.textAlign = 'center'; c.font = 'bold 38px Georgia, serif'; c.fillText(title, 0, -100);
    c.fillStyle = '#c9b48a'; c.fillRect(-70, -80, 140, 105); draw(c);
    c.fillStyle = '#3a2410'; c.font = 'italic bold 19px Georgia, serif'; c.fillText(alias, 0, 52);
    c.font = 'bold 22px Georgia, serif'; c.fillText(reward, 0, 92);
    c.font = '13px Georgia, serif'; c.fillText('Sheriff de la estación', 0, 122);
    if (stamp) { c.rotate(-0.35); c.strokeStyle = c.fillStyle = '#b02020'; c.lineWidth = 5; c.strokeRect(-92, -26, 184, 50); c.font = 'bold 30px Georgia, serif'; c.fillText(stamp, 0, 10); }
    c.restore();
  };
  // silueta del guardián (bulto con ojos) y de la Viuda (sombrero)
  poster(20, -0.04, 'SE BUSCA', W.alias, `${W.reward} monedas`, paid ? 'CAPTURADO' : '', c => {
    c.fillStyle = '#4a3020'; c.beginPath(); c.ellipse(0, -10, 48, 42, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e04030'; c.fillRect(-20, -22, 10, 8); c.fillRect(10, -22, 10, 8);
  });
  poster(262, 0.05, 'SE BUSCA', '"La Viuda" Rosa Calavera', '500 monedas', '', c => {
    c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(0, -10, 24, 0, Math.PI * 2); c.fill();
    c.fillRect(-55, -38, 110, 8); c.fillRect(-26, -66, 52, 30);
    c.fillStyle = '#b02020'; c.fillRect(-24, -6, 48, 14);
  });
  boardTex.needsUpdate = true;
}
// Escondite de los Forajidos del Cañón Rojo (solo en el Desierto): tienda, hoguera apagada, cajas y Rosa
function buildHideout(scene) {
  rosa = null;
  if (B.terrain !== 'desierto') return;
  const hx = STATION_POS.x + 34, hz = STATION_POS.z - 44, y = heightAt(hx, hz);
  const g = new THREE.Group(); g.position.set(hx, y, hz);
  const canvas = mat('#c9a77a'), red = mat('#8a2a24'), wood = mat('#6a4424');
  const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3, 4), canvas); tent.position.set(-2.5, 1.5, -2); tent.rotation.y = Math.PI / 4; tent.castShadow = true; g.add(tent);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.04), red); flag.position.set(-2.1, 3.3, -2); g.add(flag);
  for (const [cx, cz] of [[2, -1.5], [2.7, -0.6], [2.3, -1.2]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), wood); b.position.set(cx, 0.4 + (cx > 2.5 ? 0 : 0), cz); b.rotation.y = cx; b.castShadow = true; g.add(b); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), mat('#7a6a5a')); st.position.set(Math.cos(a) * 0.7, 0.15, 1.5 + Math.sin(a) * 0.7); g.add(st); }
  addOutline(g, OUTLINE.fine); scene.add(g);
  solid(hx - 2.5, hz - 2, 2.2); solid(hx + 2.3, hz - 1.1, 1);
  rosa = buildHumanoid({ skin: '#d9a07a', outfit: '#7a2030', hat: '#b02020', hair: '#1a1210', headwear: 'cowboy', felt: '#1e1816', vest: '#2a2220', bandana: 'neck', holster: true, longHair: true });
  rosa.group.position.set(hx, y, hz + 0.5); scene.add(rosa.group);
}
// Nota del guardavías junto a las ruinas del guardián (un poste con un papel)
function buildNote(scene) {
  const nx = ARENA_POS.x - 25, nz = ARENA_POS.z + 15, y = heightAt(nx, nz);
  notePos = { x: nx, z: nz };
  const g = new THREE.Group(); g.position.set(nx, y, nz);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, 0.18), mat('#6a4424')); post.position.y = 0.75; post.castShadow = true; g.add(post);
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.03), mat('#f2e6c4', { emissive: 0x806a30, emissiveIntensity: 0.35 })); paper.position.set(0, 1.2, 0.11); g.add(paper);
  addOutline(g, OUTLINE.fine); scene.add(g); solid(nx, nz, 0.3);
}
// Coloca la sombra redonda en el suelo bajo un personaje (lift = altura a la que está; cuanto más alto, más pequeña)
export function placeBlob(b, x, z, lift = 0, show = true) {
  b.visible = show && G.quality !== 'high'; if (!b.visible) return;
  b.position.set(x, Math.max(heightAt(x, z), WORLD.WATER_Y) + 0.06, z); b.scale.setScalar(b.userData.r * Math.max(0.45, 1 - lift * 0.12));
}
// Los personajes miran al jugador cuando se acerca
function npcIdle(n, dt) {
  if (!n) return;
  if (!n.blob) { n.blob = makeBlob(0.5); n.blob.position.y = 0.04; n.group.add(n.blob); }
  n.blob.visible = G.quality !== 'high';
  const P = G.P, gp = n.group.position;
  if (P) {
    const d = Math.hypot(P.x - gp.x, P.z - gp.z);
    const want = d < 7 ? Math.atan2(P.x - gp.x, P.z - gp.z) : 0;
    let df = want - n.group.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df));
    n.group.rotation.y += df * Math.min(1, dt * 4);
  }
  animHumanoid(n, 0, 0, -1, false, 0);
}
// Dinamita: rompe rocas, cristales y estalagmitas en el radio; devuelve lo que sueltan
export function blastObjects(x, z, rad) {
  const out = [];
  for (const o of nearby(x, z, rad)) {
    if (!o.alive || o.kind === 'solid' || Math.hypot(o.x - x, o.z - z) > rad) continue;
    const k = kinds[o.kind]; if (!k || (k.give !== 'piedra' && k.give !== 'obsidiana')) continue;
    o.alive = false; o.regrow = 240; setObjVisible(o, false); out.push(k.give); tell(o, 0);
  }
  return out;
}
// Locomotora de vapor y un vagón, de caricatura
function buildTrain(g, px, pz) {
  const red = mat('#b5413a'), black = mat('#2a2a30'), brass = mat('#d9a441'), wood = mat('#8a5a33');
  const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(px + x, y, pz + z); me.rotation.x = rx; me.rotation.z = rz; me.castShadow = true; g.add(me); return me; };
  add(new THREE.BoxGeometry(6.2, 0.4, 1.9), black, 0, 0.75, 0);
  add(new THREE.CylinderGeometry(0.85, 0.85, 3.6, 10), red, 1.0, 1.75, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.88, 0.88, 0.2, 10), brass, 2.85, 1.75, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.25, 0.4, 1.1, 8), black, 2.2, 3.0, 0);
  add(new THREE.BoxGeometry(2.0, 2.2, 1.9), red, -1.9, 2.0, 0);
  add(new THREE.BoxGeometry(2.3, 0.25, 2.2), black, -1.9, 3.2, 0);
  for (const wx of [-2.2, -0.6, 1.0, 2.4]) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 10), black, wx, 0.5, s * 0.95, Math.PI / 2);
  add(new THREE.BoxGeometry(4.2, 1.3, 1.8), wood, -6.0, 1.4, 0);
  add(new THREE.BoxGeometry(4.4, 0.3, 2.0), black, -6.0, 0.7, 0);
  for (const wx of [-7.3, -4.7]) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 10), black, wx, 0.45, s * 0.9, Math.PI / 2);
}
// Arena del jefe, distinta en cada territorio
function buildRuins(scene) {
  const T = B.terrain, { x, z } = ARENA_POS, r = mulberry32(seed + 77);
  const glow = T === 'cuevas' ? { emissive: 0x7a30d0, emissiveIntensity: 0.5 } : T === 'montanas' ? { emissive: 0x3a7aa0, emissiveIntensity: 0.25 } : {};
  const stone = mat(B.ruins.stone, glow), cap = mat(B.ruins.cap), R = T === 'lagos' ? 17 : 20;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + 0.1, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, hgt = 2 + r() * 5;
    const geo = T === 'montanas' || T === 'cuevas' ? new THREE.ConeGeometry(1.1, hgt * 1.3, 5) : T === 'lagos' ? new THREE.CylinderGeometry(0.35, 0.45, hgt, 6) : new THREE.BoxGeometry(1.6, hgt, 1.6);
    const me = new THREE.Mesh(geo, stone); me.position.set(px, heightAt(px, pz) + hgt / 2 - 0.2, pz); me.rotation.y = a; me.rotation.z = (r() - 0.5) * 0.2;
    me.castShadow = me.receiveShadow = true; addOutline(me, OUTLINE.fine); scene.add(me);
    if (T === 'jungla' || T === 'desierto' || T === 'lagos') {
      const c = new THREE.Mesh(T === 'lagos' ? new THREE.ConeGeometry(0.6, 0.8, 6) : new THREE.BoxGeometry(1.8, 0.4, 1.8), cap);
      c.position.set(px, me.position.y + hgt / 2 + (T === 'lagos' ? 0.3 : 0), pz); addOutline(c, OUTLINE.fine); scene.add(c);
    }
    solid(px, pz, T === 'lagos' ? 0.5 : 1.1);
  }
  const deco = (geo, m, px, py, pz, ry = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(px, py, pz); me.rotation.y = ry; me.castShadow = true; addOutline(me, OUTLINE.fine); scene.add(me); return me; };
  if (T === 'jungla') deco(new THREE.DodecahedronGeometry(3, 0), stone, x, heightAt(x, z - 26) + 2, z - 27);
  if (T === 'desierto') { deco(new THREE.ConeGeometry(11, 10, 4), stone, x, heightAt(x, z - 30) + 4.5, z - 32, Math.PI / 4); deco(new THREE.BoxGeometry(2.2, 0.9, 4.2), cap, x, heightAt(x, z) + 0.45, z - 3); }
  if (T === 'montanas') for (let i = 0; i < 4; i++) deco(new THREE.OctahedronGeometry(2.2, 0), stone, x - 6 + i * 4, heightAt(x, z - 27) + 2.5 + (i % 2), z - 27, i).scale.set(0.7, 2, 0.7);
  if (T === 'cuevas') for (let i = 0; i < 5; i++) { const a = i * 1.3; deco(new THREE.OctahedronGeometry(1.4, 0), stone, x + Math.cos(a) * 10, heightAt(x, z) + 1.5, z + Math.sin(a) * 10, a).scale.set(0.6, 1.8, 0.6); }
}

export function buildWorld(scene, sd, biomeId = 'jungla') {
  B = BIOMES[biomeId] || BIOMES.jungla;
  seed = sd + BIOME_ORDER.indexOf(biomeId) * 1013; objects.length = 0; grid.clear();
  // oasis del desierto (charcas de agua)
  oases = [];
  if (B.oases) {
    const r = mulberry32(seed + 31);
    for (let k = 0; oases.length < B.oases && k < 400; k++) {
      const ox = (r() - 0.5) * 190, oz = (r() - 0.5) * 190;
      if (ZONES.some(zn => Math.hypot(ox - zn.x, oz - zn.z) < zn.r + 22) || oases.some(o => Math.hypot(ox - o.x, oz - o.z) < 45)) continue;
      oases.push({ x: ox, z: oz, r: 6 + r() * 3 });
    }
    // un oasis siempre cerca de la estación
    oases.push({ x: STATION_POS.x + 24, z: STATION_POS.z - 18, r: 6 });
  }
  buildTerrain(scene); defineKinds(); placeVegetation(scene); buildStation(scene); buildRuins(scene); buildHideout(scene); buildNote(scene);
}

// Recolectar: devuelve {give, n, poison} o null
export function hitObject(o, tools) {
  const k = kinds[o.kind];
  if (!o.alive || o.empty) return null;
  if (k.needs && !tools[k.needs]) return { blocked: k.needs };
  o.hp--;
  if (o.hp > 0) return { partial: true };
  if (k.keep) { o.empty = true; setObjVisible(o, 'empty'); }
  else { o.alive = false; setObjVisible(o, false); }
  o.regrow = k.regrow || (k.give === 'piedra' || k.give === 'obsidiana' ? 240 : 180); tell(o, k.keep ? 2 : 0);
  return { give: k.give, poison: !!k.poison, kind: o.kind };
}
export function destroyObject(o, regrow = 200) { if (o.alive && o.kind !== 'solid') { o.alive = false; o.regrow = regrow; setObjVisible(o, false); tell(o, 0, regrow); } }
// Partida en grupo: los árboles talados, rocas picadas y plantas recogidas son los mismos para todos.
// s: 0 = quitado, 1 = vuelve a crecer, 2 = sin fruto. El anfitrión lleva la cuenta de cuándo vuelve a crecer cada cosa.
function tell(o, s, r) { if (NET.on) NET.send({ t: 'obj', i: objects.indexOf(o), s, r }); }
function setObj(i, s, r) {
  const o = objects[i]; if (!o) return; const k = kinds[o.kind] || {};
  if (s === 1) { o.alive = true; o.empty = false; o.hp = o.maxHp; setObjVisible(o, true); return; }
  if (s === 2) { o.empty = true; setObjVisible(o, 'empty'); } else { o.alive = false; setObjVisible(o, false); }
  o.regrow = r || k.regrow || (k.give === 'piedra' || k.give === 'obsidiana' ? 240 : 180);
}
NET.h.obj = (m, from) => { setObj(m.i, m.s, m.r); if (NET.host) NET.send(m, from); };
NET.h.objs = m => { if (NET.guest) for (const [i, s] of m.l) setObj(i, s); };
NET.h.joinWorld = id => { const l = []; objects.forEach((o, i) => { if (!o.alive) l.push([i, 0]); else if (o.empty) l.push([i, 2]); }); NET.sendTo(id, { t: 'objs', l }); };
// Los personajes de la estación se animan en cada fotograma (el resto del mundo, cada medio segundo)
export function updateNpcs(dt) { npcIdle(merchant, dt); npcIdle(sheriff, dt); npcIdle(rosa, dt); }
export function updateWorld(dt) {
  for (const o of objects) {
    if (o.regrow > 0 && (!o.alive || o.empty) && !NET.guest) {
      o.regrow -= dt;
      if (o.regrow <= 0) { o.alive = true; o.empty = false; o.hp = o.maxHp; setObjVisible(o, true); tell(o, 1); }
    }
  }
}
export function objKindName(o) { return { arbol: 'Árbol', gigante: 'Ceiba gigante', banano: 'Banano', helecho: 'Helecho', roca: 'Roca', obsidiana: 'Obsidiana', venenosa: 'Planta venenosa', palmera: 'Palmera', cactus: 'Cactus', matorral: 'Matorral', pino: 'Pino', bayas: 'Arbusto de bayas', hierbaAlta: 'Hierba alta', sauce: 'Sauce', juncos: 'Juncos', setaGigante: 'Seta gigante', hongo: 'Hongos luminosos', musgo: 'Musgo', cristal: 'Cristal', estalagmita: 'Estalagmita' }[o.kind]; }
