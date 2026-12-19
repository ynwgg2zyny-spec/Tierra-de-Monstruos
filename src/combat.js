// Combate: daño, proyectiles, avisos en el suelo (telegrafiado), ondas, partículas y números flotantes
import * as THREE from 'three';
import { toonMat, addOutline, OUTLINE } from './toon.js';
import { G } from './state.js';
import { heightAt, isWall, blastObjects, floorAt } from './world.js';
import { alertNoise } from './creatures.js';
import { R, playerHurtFx, respawn } from './player.js';
import { ARMORS, RES } from './data.js';
import { rnd } from './noise.js';

const projs = [], teles = [], waves = [], parts = [], floats = [];
let partGeo = null; const partMats = new Map();

export function enemies() {
  const out = G.creatures.filter(c => !c.dead);
  if (G.boss && G.boss.active && !G.boss.dead) out.push(G.boss);
  return out;
}

export function damageEnemy(e, dmg, from, opts = {}) {
  if (e.dead) return;
  dmg = Math.round(dmg);
  e.hurt(dmg, from, opts);
  if (opts.burn) { e.burn = Math.max(e.burn || 0, opts.burn); floatText({ x: e.x, y: (e.y || 0) + (e.h || 1.4) + 0.6, z: e.z }, 'Quemado', 'crit'); }
  if (opts.poison) { e.poison = Math.max(e.poison || 0, opts.poison); floatText({ x: e.x, y: (e.y || 0) + (e.h || 1.4) + 0.6, z: e.z }, 'Envenenado', 'good'); }
  floatText({ x: e.x, y: (e.y || 0) + (e.h || 1.4), z: e.z }, String(dmg), opts.heavy ? 'crit' : 'dmg');
  burst({ x: e.x, y: (e.y || 0) + 1, z: e.z }, '#b0232a', opts.heavy ? 10 : 5);
  if (!opts.quiet) { // destello hacia la cámara, para que no quede tapado por el enemigo
    const c = G.camera.position, hy = (e.y || 0) + Math.min(1.6, (e.h || 1.4) * 0.6), dx = c.x - e.x, dz = c.z - e.z, dl = Math.hypot(dx, dz) || 1, o = (e.r || 0.5) + 0.2;
    hitFlash({ x: e.x + dx / dl * o, y: hy, z: e.z + dz / dl * o }, (opts.heavy ? 1.25 : 0.7) * Math.min(1.8, 0.8 + (e.r || 0.5) * 0.4), opts.heavy ? '#ffe9a0' : '#ffffff');
    if (opts.heavy) burst({ x: e.x, y: hy, z: e.z }, '#ffd870', 4);
  }
}

export function hurtPlayer(dmg, from, opts = {}) {
  const P = G.P;
  if (R.dead > 0) return false; // ya ha caído
  if (R.iframes > 0) { if (R.roll > 0 && !opts.silent) floatText({ x: P.x, y: P.y + 2, z: P.z }, '¡Esquivado!', 'good'); return false; }
  dmg *= P.cls === 'superviviente' ? 0.85 : 1;
  if (P.armor) dmg *= 1 - ARMORS[P.armor].def;
  P.hp -= dmg; R.iframes = 0.45; playerHurtFx();
  G.shake = Math.max(G.shake, Math.min(0.6, dmg / 30));
  floatText({ x: P.x, y: P.y + 2, z: P.z }, '-' + Math.round(dmg), 'bad');
  if (from && opts.kb !== 0) {
    const dx = P.x - from.x, dz = P.z - from.z, d = Math.hypot(dx, dz) || 1, kb = opts.kb ?? 1.2;
    P.x += dx / d * kb; P.z += dz / d * kb;
  }
  if (opts.bleed) { P.status.sangrado = Math.max(P.status.sangrado, 7); floatText({ x: P.x, y: P.y + 2.4, z: P.z }, 'Sangrado', 'bad'); }
  if (opts.poison) P.status.veneno = Math.max(P.status.veneno, opts.poison);
  if (P.hp <= 0) playerDied();
  return true;
}
// Al quedarse sin vida el protagonista cae al suelo; un momento después despierta en el campamento (finishDeath)
export function playerDied() {
  if (R.dead > 0) return;
  R.dead = 1.6; G.P.hp = 0; R.atk = null; R.lock = null; G.shake = Math.max(G.shake, 0.5);
}
export function finishDeath() {
  for (const c of G.creatures) if (Math.hypot(c.x - G.P.x, c.z - G.P.z) < 30) c.remove = true;
  if (G.boss) G.boss.reset();
  clearCombat(); respawn();
}

/* ---------------- Proyectiles ---------------- */
const arrowGeo = new THREE.BoxGeometry(0.05, 0.05, 0.8), arrowMat = toonMat('#e9e2d0');
const arrowMats = { fire: new THREE.MeshBasicMaterial({ color: 0xff8a2a }), poison: toonMat('#6ad04a', { emissive: 0x2f8a20, emissiveIntensity: 0.6 }) };
const tipGeo = new THREE.ConeGeometry(0.1, 0.28, 5).rotateX(Math.PI / 2);
const rockGeo = new THREE.DodecahedronGeometry(0.8, 0), rockMat = toonMat('#8e8676');
// fx: null (normal) | 'fire' (quema) | 'poison' (envenena)
export function spawnArrow(pos, dir, dmg, speed, fx = null) {
  const m = new THREE.Mesh(arrowGeo, fx ? arrowMats[fx] : arrowMat); G.scene.add(m);
  if (fx) { const tip = new THREE.Mesh(tipGeo, arrowMats[fx]); tip.position.z = 0.42; m.add(tip); }
  const l = Math.hypot(dir.x, dir.y, dir.z);
  projs.push({ kind: 'arrow', m, fx, x: pos.x, y: pos.y, z: pos.z, vx: dir.x / l * speed, vy: dir.y / l * speed, vz: dir.z / l * speed, dmg, life: 2.5, trail: 0 });
}
// Bala: muy rápida, sin caer. hostile = disparada por un forajido (daña al jugador; rodando se esquiva)
const bulletGeo = new THREE.BoxGeometry(0.05, 0.05, 1.1);
const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85 });
const hostileMat = new THREE.MeshBasicMaterial({ color: 0xff7040, transparent: true, opacity: 0.9 });
export function spawnBullet(pos, dir, dmg, range, opts = {}) {
  const m = new THREE.Mesh(bulletGeo, opts.hostile ? hostileMat : bulletMat); G.scene.add(m);
  const l = Math.hypot(dir.x, dir.y, dir.z), speed = opts.hostile ? 38 : 75;
  projs.push({ kind: 'bullet', m, hostile: !!opts.hostile, kb: !!opts.kb, x: pos.x, y: pos.y, z: pos.z, vx: dir.x / l * speed, vy: dir.y / l * speed, vz: dir.z / l * speed, dmg, life: range / speed });
}
// Fogonazo y humo en la boca del cañón
let flashLight = null;
export function muzzleFx(p, dir, size = 1) {
  burst({ x: p.x + dir.x * 0.3, y: p.y, z: p.z + dir.z * 0.3 }, '#ffd36a', Math.round(3 * size));
  smoke(p, Math.round(3 * size));
  hitFlash({ x: p.x + dir.x * 0.45, y: p.y + (dir.y || 0) * 0.45, z: p.z + dir.z * 0.45 }, 0.42 * size, '#ffe07a');
  if (!flashLight) { flashLight = new THREE.PointLight(0xffc060, 0, 9, 2); G.scene.add(flashLight); }
  flashLight.position.set(p.x, p.y, p.z); flashLight.intensity = 6 * size;
}
function smoke(p, n, spread = 0.3, col = '#d8d2c6', sz = 1) {
  if (!partGeo) partGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  let m = partMats.get('smoke' + col); if (!m) { m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7 }); partMats.set('smoke' + col, m); }
  for (let i = 0; i < n && parts.length < 180; i++) {
    const me = new THREE.Mesh(partGeo, m); me.position.set(p.x + rnd(-spread, spread), p.y + rnd(-spread, spread), p.z + rnd(-spread, spread)); me.scale.setScalar(rnd(1.5, 3) * sz); G.scene.add(me);
    parts.push({ me, vx: rnd(-0.6, 0.6), vy: rnd(0.6, 1.6), vz: rnd(-0.6, 0.6), t: rnd(0.6, 1.1), smoke: true });
  }
}
// Polvo que levantan los pies al correr, rodar y aterrizar
export function dust(x, y, z, n, col, sz = 0.6) { smoke({ x, y: y + 0.12, z }, n, 0.16, col, sz); }
// Dinamita: vuela en parábola, chisporrotea en el suelo (con aviso rojo) y explota
const tntGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.32, 6), tntMat = toonMat('#c4342a');
export function spawnTnt(from, tx, tz, dmg) {
  const m = new THREE.Mesh(tntGeo, tntMat); m.castShadow = true; G.scene.add(m);
  const T = 0.75, ty = heightAt(tx, tz) + 0.1, vy = (ty - from.y + 0.5 * 14 * T * T) / T;
  projs.push({ kind: 'tnt', m, x: from.x, y: from.y, z: from.z, vx: (tx - from.x) / T, vy, vz: (tz - from.z) / T, dmg, life: T, tx, tz, fuse: -1 });
}
export function explode(x, z, dmg, rad = 4.5) {
  const y = heightAt(x, z), P = G.P;
  burst({ x, y: y + 0.6, z }, '#ff9a30', 18); burst({ x, y: y + 0.6, z }, '#ffe08a', 10); smoke({ x, y: y + 1, z }, 14, 1.4, '#6a625a');
  shockwaveFx(x, z, rad); G.shake = Math.max(G.shake, 0.7); G.hitstop = 0.06;
  if (!flashLight) { flashLight = new THREE.PointLight(0xffc060, 0, 9, 2); G.scene.add(flashLight); }
  flashLight.position.set(x, y + 2, z); flashLight.distance = 18; flashLight.intensity = 14;
  for (const e of enemies()) {
    const d = Math.hypot(e.x - x, e.z - z) - e.r;
    if (d < rad) damageEnemy(e, dmg * (1 - Math.max(0, d) / rad * 0.5), { x, z }, { heavy: true, gun: true, burn: 2 });
  }
  const dp = Math.hypot(P.x - x, P.z - z);
  if (dp < rad) hurtPlayer(28 * (1 - dp / rad * 0.5), { x, z }, { kb: 3 });
  const got = blastObjects(x, z, rad * 0.8);
  if (got.length) {
    const sum = {}; for (const k of got) sum[k] = (sum[k] || 0) + 2;
    for (const k in sum) P.inv[k] += sum[k];
    floatText({ x, y: y + 2, z }, Object.entries(sum).map(([k, v]) => `+${v} ${k}`).join('  '), 'good');
  }
  alertNoise(x, z, 40);
}
// Onda solo visual (aterrizaje del ataque en salto)
export function shockwaveFx(x, z, r) {
  const m = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: 0xe8d6a8, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, heightAt(x, z) + 0.15, z); G.scene.add(m);
  waves.push({ m, x, z, r: 0.4, dmg: 0, speed: r * 5, maxR: r, hit: true, fx: true });
}
// Roca en parábola hacia un punto (lanzada por el jefe), con marca en el suelo
const rockMats = new Map();
export function spawnRock(from, tx, tz, dmg, T = 1.15, color = null) {
  let rm = rockMat; if (color) { rm = rockMats.get(color); if (!rm) { rm = toonMat(color); rockMats.set(color, rm); } }
  const m = new THREE.Mesh(rockGeo, rm); m.castShadow = true; addOutline(m, OUTLINE.thick); G.scene.add(m);
  const ty = heightAt(tx, tz);
  const vy = (ty - from.y + 0.5 * 14 * T * T) / T;
  const tele = telegraph({ x: tx, z: tz, r: 2.4, dur: T });
  projs.push({ kind: 'rock', color: color || '#8e8676', m, x: from.x, y: from.y, z: from.z, vx: (tx - from.x) / T, vy, vz: (tz - from.z) / T, dmg, life: T, tele, tx, tz });
}

/* ---------------- Telegrafiado ---------------- */
const teleMat = () => new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.25, depthWrite: false });
// circle: {x,z,r,dur}  line: {x,z,len,w,ang,dur}
export function telegraph(o) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(o.len ? new THREE.PlaneGeometry(o.w, o.len) : new THREE.CircleGeometry(o.r, 28), teleMat());
  const inner = new THREE.Mesh(outer.geometry, teleMat()); inner.material.opacity = 0.45;
  outer.rotation.x = inner.rotation.x = -Math.PI / 2;
  if (o.len) { outer.position.z = inner.position.z = o.len / 2; g.rotation.y = o.ang; }
  g.add(outer, inner); g.position.set(o.x, heightAt(o.x, o.z) + 0.12, o.z); G.scene.add(g);
  const t = { ...o, g, inner, t: 0 }; teles.push(t); return t;
}
export function removeTele(t) { if (!t) return; t.dead = true; G.scene.remove(t.g); }

// Onda expansiva: hay que esquivarla rodando a través
const waveGeo = new THREE.RingGeometry(0.86, 1, 40);
export function shockwave(x, z, dmg, speed = 9, maxR = 16) {
  const m = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, heightAt(x, z) + 0.2, z); G.scene.add(m);
  waves.push({ m, x, z, r: 0.5, dmg, speed, maxR, hit: false });
}

/* ---------------- Partículas ---------------- */
// Destello de cómic: una estrella de picos que salta un instante donde cae el golpe
let starGeo = null;
export function hitFlash(p, size = 0.8, color = '#ffffff') {
  if (!starGeo) { const s = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, r = i % 2 ? 0.36 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } starGeo = new THREE.ShapeGeometry(s); }
  const me = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  me.position.set(p.x, p.y, p.z); me.quaternion.copy(G.camera.quaternion); me.rotateZ(rnd(0, 6.28)); me.renderOrder = 6; me.scale.setScalar(size * 0.35); G.scene.add(me);
  parts.push({ me, star: size, t: 0.17, t0: 0.17, vx: 0, vy: 0, vz: 0 });
}
// Chispa que sube de una hoguera
export function ember(x, y, z) {
  if (parts.length > 170) return;
  if (!partGeo) partGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  let m = partMats.get('ember'); if (!m) { m = new THREE.MeshBasicMaterial({ color: 0xffb040 }); partMats.set('ember', m); }
  const me = new THREE.Mesh(partGeo, m); me.position.set(x + rnd(-0.2, 0.2), y, z + rnd(-0.2, 0.2)); me.scale.setScalar(rnd(0.3, 0.55)); G.scene.add(me);
  parts.push({ me, vx: rnd(-0.4, 0.4), vy: rnd(1.2, 2.2), vz: rnd(-0.4, 0.4), t: rnd(0.7, 1.4), ember: true });
}
export function burst(p, color, n = 6) {
  if (!partGeo) partGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  let m = partMats.get(color); if (!m) { m = new THREE.MeshBasicMaterial({ color }); partMats.set(color, m); }
  for (let i = 0; i < n && parts.length < 160; i++) {
    const me = new THREE.Mesh(partGeo, m); me.position.set(p.x, p.y, p.z); G.scene.add(me);
    parts.push({ me, vx: rnd(-3, 3), vy: rnd(1.5, 5), vz: rnd(-3, 3), t: rnd(0.4, 0.8) });
  }
}

/* ---------------- Números flotantes ---------------- */
export function floatText(p, text, cls = '') {
  const el = document.createElement('div'); el.className = 'ft ' + cls; el.textContent = text;
  document.getElementById('floats').appendChild(el);
  floats.push({ el, x: p.x, y: (p.y || 0) + 0.2, z: p.z, t: 0 });
  if (floats.length > 24) { const f = floats.shift(); f.el.remove(); }
}

const v3 = new THREE.Vector3();
export function updateCombat(dt) {
  const P = G.P;
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; if (!p) continue; // la lista se vacía si el jugador cae en mitad del bucle
    p.life -= dt;
    if (p.kind === 'tnt' && p.fuse >= 0) { // en el suelo, con la mecha encendida
      p.fuse -= dt; if (Math.random() < dt * 30) burst({ x: p.x, y: p.y + 0.2, z: p.z }, '#ffd36a', 1);
      if (p.fuse <= 0) { removeTele(p.tele); G.scene.remove(p.m); projs.splice(i, 1); explode(p.x, p.z, p.dmg); }
      continue;
    }
    const ox = p.x, oy = p.y, oz = p.z;
    p.vy -= (p.kind === 'arrow' ? 4 : p.kind === 'bullet' ? 0 : 14) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.m.position.set(p.x, p.y, p.z);
    let done = p.life <= 0;
    if (p.kind === 'bullet') {
      p.m.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      // comprobar todo el tramo recorrido en este fotograma (las balas son muy rápidas)
      const sx = p.x - ox, sz = p.z - oz, sl = sx * sx + sz * sz || 1;
      const hitT = (cx, cz, r) => { const t = Math.max(0, Math.min(1, ((cx - ox) * sx + (cz - oz) * sz) / sl)); return Math.hypot(ox + sx * t - cx, oz + sz * t - cz) < r ? t : -1; };
      if (p.hostile) {
        const t = hitT(P.x, P.z, 0.5), y = oy + (p.y - oy) * Math.max(0, t);
        if (t >= 0 && y > P.y && y < P.y + 2) { hurtPlayer(p.dmg, { x: ox, z: oz }, { kb: 0.6 }); done = true; }
      } else {
        // de todos los enemigos en la trayectoria, acierta al primero que encuentra la bala
        let best = null, bt = 2;
        for (const e of enemies()) {
          const t = hitT(e.x, e.z, e.r + 0.25); if (t < 0 || t >= bt) continue;
          const y = oy + (p.y - oy) * t, ey = e.y || 0;
          if (y > ey - 0.3 && y < ey + (e.h || 1.4) + 0.6) { best = e; bt = t; }
        }
        if (best) { damageEnemy(best, p.dmg, { x: ox, z: oz }, { gun: true, heavy: p.kb }); done = true; }
      }
      if (p.y < heightAt(p.x, p.z) || isWall(p.x, p.z)) { done = true; burst({ x: p.x, y: Math.max(p.y, heightAt(p.x, p.z) + 0.1), z: p.z }, '#b8ae9c', 2); }
    } else if (p.kind === 'tnt') {
      p.m.rotation.x += dt * 9;
      if (done) { p.x = p.tx; p.z = p.tz; p.y = heightAt(p.tx, p.tz) + 0.08; p.m.position.set(p.x, p.y, p.z); p.m.rotation.set(Math.PI / 2, 0, 0.4); p.fuse = 1.1; p.tele = telegraph({ x: p.x, z: p.z, r: 4.5, dur: 1.1 }); continue; }
    } else if (p.kind === 'arrow') {
      p.m.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      if (p.fx && (p.trail -= dt) <= 0) { p.trail = 0.05; burst({ x: p.x, y: p.y, z: p.z }, p.fx === 'fire' ? '#ffb03a' : '#7be05a', 1); }
      for (const e of enemies()) {
        const ey = (e.y || 0);
        if (Math.hypot(e.x - p.x, e.z - p.z) < e.r + 0.35 && p.y > ey - 0.2 && p.y < ey + (e.h || 1.4) + 0.5) {
          const opts = {};
          if (p.fx === 'fire') opts.burn = G.weather.rain > 0.5 ? 2.5 : 5;
          if (p.fx === 'poison') opts.poison = 8;
          damageEnemy(e, p.dmg, { x: p.x - p.vx, z: p.z - p.vz }, opts); done = true; break;
        }
      }
      if (p.y < heightAt(p.x, p.z)) done = true;
    } else {
      p.m.rotation.x += dt * 5; p.m.rotation.z += dt * 3;
      if (done) {
        removeTele(p.tele); burst({ x: p.tx, y: heightAt(p.tx, p.tz) + 0.5, z: p.tz }, p.color, 12); G.shake = Math.max(G.shake, 0.25);
        if (Math.hypot(P.x - p.tx, P.z - p.tz) < 2.4) hurtPlayer(p.dmg, { x: p.tx, z: p.tz }, { kb: 2 });
      }
    }
    if (done) { G.scene.remove(p.m); projs.splice(i, 1); }
  }
  for (let i = teles.length - 1; i >= 0; i--) {
    const t = teles[i]; if (!t) continue; if (t.dead) { teles.splice(i, 1); continue; }
    t.t += dt; const k = Math.min(1, t.t / t.dur);
    if (t.len) t.inner.scale.set(1, k, 1), t.inner.position.z = t.len * k / 2; else t.inner.scale.setScalar(Math.max(0.01, k));
    if (t.follow) { t.g.position.set(t.follow.x, heightAt(t.follow.x, t.follow.z) + 0.12, t.follow.z); }
    if (t.t >= t.dur) { removeTele(t); teles.splice(i, 1); t.onDone && t.onDone(); }
  }
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]; if (!w) continue; w.r += w.speed * dt; w.m.scale.setScalar(w.r); w.m.material.opacity = 0.85 * (1 - w.r / w.maxR);
    const d = Math.hypot(P.x - w.x, P.z - w.z), airborne = P.y - floorAt(P.x, P.z) > 0.45; // saltando se esquiva la onda
    if (!w.hit && !w.fx && !airborne && Math.abs(d - w.r) < 0.7) { if (hurtPlayer(w.dmg, w, { kb: 2.5, silent: false })) w.hit = true; }
    if (w.r >= w.maxR) { G.scene.remove(w.m); waves.splice(i, 1); }
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t -= dt;
    if (p.star) { // estrella de golpe: crece de golpe y se desvanece
      const k = 1 - Math.max(0, p.t) / p.t0; p.me.scale.setScalar(p.star * (0.35 + 0.75 * Math.sqrt(k))); p.me.material.opacity = k < 0.45 ? 1 : (1 - k) / 0.55;
      if (p.t <= 0) { G.scene.remove(p.me); p.me.material.dispose(); parts.splice(i, 1); }
      continue;
    }
    p.vy -= (p.smoke ? -0.5 : p.ember ? -0.4 : 14) * dt;
    if (p.smoke) p.me.scale.multiplyScalar(1 + dt * 0.8);
    p.me.position.x += p.vx * dt; p.me.position.y += p.vy * dt; p.me.position.z += p.vz * dt; p.me.rotation.x += dt * 8;
    if (p.t <= 0) { G.scene.remove(p.me); parts.splice(i, 1); }
  }
  if (flashLight && flashLight.intensity > 0) flashLight.intensity = Math.max(0, flashLight.intensity - dt * 60);
  const W = innerWidth, H = innerHeight;
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.t += dt;
    v3.set(f.x, f.y + 1 + f.t * 1.2, f.z).project(G.camera);
    if (f.t > 1.1 || v3.z > 1) { f.el.remove(); floats.splice(i, 1); continue; }
    f.el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * W}px, ${(-v3.y * 0.5 + 0.5) * H}px) translate(-50%,-50%)`;
    f.el.style.opacity = f.t > 0.7 ? (1.1 - f.t) / 0.4 : 1;
  }
}
// Daño continuo de fuego y veneno en enemigos (devuelve el daño de este frame)
export function dotTick(e, dt) {
  let d = 0;
  if (e.burn > 0) { e.burn -= dt; d += 5 * dt; if (Math.random() < dt * 10) burst({ x: e.x + rnd(-0.4, 0.4), y: (e.y || 0) + 0.8, z: e.z + rnd(-0.4, 0.4) }, '#ff9a30', 1); }
  if (e.poison > 0) { e.poison -= dt; d += 3.5 * dt; if (Math.random() < dt * 5) burst({ x: e.x, y: (e.y || 0) + 1, z: e.z }, '#7be05a', 1); }
  return d;
}
export function clearCombat() {
  for (const p of projs) { G.scene.remove(p.m); removeTele(p.tele); } projs.length = 0;
  for (const t of teles) G.scene.remove(t.g); teles.length = 0;
  for (const w of waves) G.scene.remove(w.m); waves.length = 0;
}
