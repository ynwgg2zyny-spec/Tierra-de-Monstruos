// Jugador: movimiento, cámara 1ª/3ª persona, esquiva, ataques, acciones y habilidades
import * as THREE from 'three';
import { G, NET, isNight } from './state.js';
import { input, took, keyLook } from './input.js';
import { CLASSES, WEAPONS, STATION_POS, WORLD, ARMORS, WEAPON_LVL, RES, TROPHIES, GUNS } from './data.js';
import { biome, COINS, coinName } from './biomes.js';
import { buildHumanoid, setWeapon, setArmor, animHumanoid, flash } from './models.js';
import { makeBlob } from './toon.js';
import { heightAt, floorAt, SWIM_DEPTH, placeBlob, collide, nearby, hitObject, isWater, waterDepth, merchant, objKindName, sheriff, rosa, notePos } from './world.js';
import { enemies, damageEnemy, spawnArrow, spawnBullet, spawnTnt, shotFx, burst, floatText, shockwaveFx, playerDied, finishDeath, dust } from './combat.js';
import { alertNoise } from './creatures.js';
import { toast, openStation, openCamp, openBag, openSheriff, openNote, openRosa, sendTelegram } from './ui.js';
import { drink, eatBest, drinkAny } from './survival.js';
import { clamp, angDiff, rnd } from './noise.js';

export const cam = { yaw: 0, pitch: 0.42, dist: 7, fpPitch: 0 };
const C = () => CLASSES[G.P.cls];
let torch = null;

export function newPlayer(look, pos) {
  const cl = CLASSES[look.cls];
  return {
    x: pos.x, z: pos.z, y: 0, yaw: 0, name: look.name, cls: look.cls, skin: look.skin, outfit: look.outfit,
    hp: cl.hp, maxHp: cl.hp, stamina: 100, hunger: 85, thirst: 80, temp: 50, wet: 0,
    inv: { madera: 0, piedra: 0, liana: 0, fibra: 0, hierba: 0, obsidiana: 0, fruta: 3, carne: 0, asada: 1, piel: 0, venda: 1, antidoto: 0, botiquin: 0, flechas: look.cls === 'cazador' ? 20 : 0, colmillo: 0, ...NEW_INV, balas: 6 },
    classWpn: true, western: true, mag: { revolver: 6 }, cur: { jade: 5, oro: 0, hielo: 0, perla: 0, gema: 0 }, weapons: ['punos', cl.weapon, 'revolver'], weapon: cl.weapon, tools: look.cls === 'explorador' ? { hacha: true } : {}, items: {}, water: 0,
    status: { veneno: 0, sangrado: 0 },
    wlvl: {}, armors: [], armor: null, ammo: 'flechas',
  };
}
const NEW_INV = { botella: 0, botellaAgua: 0, botellaVeneno: 0, flechasFuego: 0, flechasVeneno: 0, vendaMomia: 0, pielYeti: 0, escama: 0, ala: 0, balas: 0, cartuchos: 0, polvora: 0, azufre: 0, dinamita: 0 };
// Monedas: cada territorio usa la suya (jade, oro, hielo, perlas, gemas)
export const coinKey = () => biome().coin;
export const money = (k = coinKey()) => (G.P.cur && G.P.cur[k]) || 0;
export function addMoney(n, k = coinKey()) { G.P.cur[k] = Math.max(0, (G.P.cur[k] || 0) + n); }
export const coinLabel = (k = coinKey()) => coinName(k);
export const AMMO = ['flechas', 'flechasFuego', 'flechasVeneno'];
export const weaponLvl = id => (G.P.wlvl && G.P.wlvl[id]) || 1;
export const weaponDmg = id => WEAPONS[id].dmg * (id === 'punos' ? 1 : WEAPON_LVL[weaponLvl(id)]);
const armorSt = () => (G.P.armor ? ARMORS[G.P.armor].st : 1); // energía extra al rodar y saltar con armadura

// Parte "viva" (no se guarda): modelo, timers de combate...
export const R = { model: null, iframes: 0, roll: 0, rollX: 0, rollZ: 0, atk: null, charge: 0, cd: 0, lock: null, walk: 0, stDelay: 0,
  harvCd: 0, skillCd: 0, sprintT: 0, doubleT: 0, powerHit: false, hurtT: 0, ctx: null, moveX: 0, moveZ: 0, speed: 0,
  air: false, vy: 0, plunge: false, reloadT: 0, reloadDur: 1, reloadGun: null, aimT: 0, autoReload: 0,
  comboN: 0, comboT: 0, tnt: null, swim: false, dirF: 1, dirS: 0, dead: 0, down: 0, revN: 0, revId: -1, revAt: 0, gest: null, dustT: 0, atkHeld: false, pressShot: false, blob: null };
const DUST = { jungla: '#b7a585', desierto: '#e3cc94', montanas: '#eef2f5', lagos: '#a89a78', cuevas: '#6a6478' };
const dustCol = () => DUST[biome().terrain] || DUST.jungla;
function gesture(k, dur) { if (!R.atk && R.roll <= 0 && !R.air) R.gest = { k, t: 0, dur }; }

export function spawnPlayerModel() {
  const P = G.P;
  if (R.model) G.scene.remove(R.model.group);
  // partidas antiguas: dar el arma propia de la clase
  const cw = CLASSES[P.cls].weapon;
  if (cw && !P.classWpn) {
    P.classWpn = true; if (!P.weapons.includes(cw)) P.weapons.push(cw);
    if (P.weapon === 'punos') P.weapon = cw;
    if (cw === 'hacha') P.tools.hacha = true;
    if (cw === 'arco') P.inv.flechas = Math.max(P.inv.flechas, 20);
  }
  // partidas antiguas: objetos nuevos (botellas, flechas especiales, mejoras, armaduras)
  for (const k in NEW_INV) if (typeof P.inv[k] !== 'number') P.inv[k] = 0;
  if (!P.cur) { P.cur = { jade: P.jade || 0, oro: 0, hielo: 0, perla: 0, gema: 0 }; delete P.jade; }
  for (const k in COINS) if (typeof P.cur[k] !== 'number') P.cur[k] = 0;
  if (!P.wlvl) P.wlvl = {}; if (!P.armors) P.armors = []; if (P.armor === undefined) P.armor = null; if (!P.ammo) P.ammo = 'flechas';
  // partidas de antes del Oeste: la Compañía te entrega un revólver y seis balas
  if (!P.western) { P.western = true; if (!P.weapons.includes('revolver')) P.weapons.push('revolver'); P.mag = { revolver: 6 }; P.inv.balas += 6; }
  if (!P.mag) P.mag = {};
  if (!G.lore.tele.length) setTimeout(() => sendTelegram('inicio'), 3500);
  R.model = buildHumanoid({ skin: P.skin, outfit: P.outfit, hat: CLASSES[P.cls].hat, headwear: 'cowboy', felt: CLASSES[P.cls].felt, vest: '#5a3a26', bandana: 'neck', holster: true });
  G.scene.add(R.model.group); setWeapon(R.model, P.weapon, weaponLvl(P.weapon)); setArmor(R.model, P.armor);
  if (!torch) { torch = new THREE.PointLight(0xffa040, 0, 16, 1.6); G.scene.add(torch); }
  Object.assign(R, { iframes: 0, roll: 0, atk: null, charge: 0, cd: 0, lock: null, skillCd: 0, sprintT: 0, doubleT: 0, powerHit: false, air: false, vy: 0, plunge: false, reloadT: 0, aimT: 0, autoReload: 0, comboN: 0, comboT: 0, tnt: null, swim: false, dead: 0, gest: null });
  if (!R.blob) { R.blob = makeBlob(0.5); G.scene.add(R.blob); }
  cam.yaw = Math.PI; // mira hacia +z al empezar
}

function camVectors() {
  return { fx: -Math.sin(cam.yaw), fz: -Math.cos(cam.yaw), rx: Math.cos(cam.yaw), rz: -Math.sin(cam.yaw) };
}

export function updatePlayer(dt) {
  const P = G.P, m = R.model, cl = C();
  if (R.dead > 0) { // derrotado: cae al suelo y, un momento después, despierta en el campamento
    const d0 = R.dead; R.dead -= dt; R.iframes = 1; P.hp = 0; R.hurtT = 0;
    if (R.down > 0) { // caído, esperando a que un compañero lo reanime
      R.down -= dt;
      if (took('giveup') || !NET.players().some(p => p.alive)) R.down = 0; else if (R.down > 0) R.dead = Math.max(R.dead, 0.8);
      input.taps.clear();
    }
    if (d0 >= 0.75 && R.dead < 0.75) { const f = document.getElementById('fade'); if (f) { f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); } } // la pantalla se oscurece antes de despertar
    input.lookX = input.lookY = 0; R.air = false; R.roll = 0; R.gest = null;
    P.y = Math.max(floorAt(P.x, P.z), P.y - 12 * dt);
    m.group.position.set(P.x, P.y, P.z); m.group.visible = G.camMode === 'third';
    m.hurt = 0; m.swim = false; m.reload = -1; m.gest = null; m.deadK = Math.max(0.01, (1.6 - R.dead) / 0.6);
    animHumanoid(m, R.walk, 0, -1, false, 0); flash(m, 0);
    placeBlob(R.blob, P.x, P.z, 0, G.camMode === 'third'); updateCamera(dt);
    if (R.dead <= 0) { R.dead = 0; m.deadK = 0; input.taps.clear(); finishDeath(); }
    return;
  }
  if (R.gest) { R.gest.t += dt; if (R.gest.t >= R.gest.dur || R.atk || R.roll > 0 || R.air) R.gest = null; }
  keyLook(dt);
  // cámara (arrastre)
  cam.yaw -= input.lookX * 0.0065;
  if (G.camMode === 'first') cam.fpPitch = clamp(cam.fpPitch - input.lookY * 0.005, -1.2, 1.2);
  else cam.pitch = clamp(cam.pitch + input.lookY * 0.004, -0.15, 1.25);
  input.lookX = input.lookY = 0;

  // timers
  R.iframes -= dt; R.cd -= dt; R.harvCd -= dt; R.skillCd -= dt; R.sprintT -= dt; R.doubleT -= dt; R.hurtT -= dt; R.stDelay -= dt; R.comboT -= dt;
  const swimDeep = waterDepth(P.x, P.z) > 1.1 && !R.air;
  if (swimDeep && biome().hazard === 'agua' && !P.items.flotador) {
    // Lagos: nadar en aguas profundas agota la energía; sin energía te ahogas
    P.stamina = Math.max(0, P.stamina - 7 * dt); R.stDelay = 0.3;
    if (P.stamina <= 0) { P.hp -= 8 * dt; R.drownT = (R.drownT || 0) - dt; if (R.drownT <= 0) { R.drownT = 3; floatText(P, '¡Te ahogas!', 'bad'); toast('¡Te estás ahogando! Sal del agua profunda o fabrica un flotador.', 'bad'); } if (P.hp <= 0) { playerDied(); return; } }
  } else if (R.stDelay <= 0) P.stamina = Math.min(100, P.stamina + 24 * dt * (P.temp < 25 ? 0.5 : 1));

  // fijar objetivo
  if (took('lock')) {
    if (R.lock) R.lock = null;
    else {
      let best = null, bd = 20; const { fx, fz } = camVectors();
      for (const e of enemies()) { const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); const front = (dx * fx + dz * fz) / (d || 1); const score = d - front * 6; if (d < 20 && score < bd) { bd = score; best = e; } }
      R.lock = best; if (!best) toast('No hay enemigos cerca para fijar.');
    }
  }
  if (R.lock && (R.lock.dead || R.lock.remove || (R.lock === G.boss && !G.boss.active) || Math.hypot(R.lock.x - P.x, R.lock.z - P.z) > 26)) R.lock = null;
  if (R.lock && G.camMode === 'third') {
    const want = Math.atan2(P.x - R.lock.x, P.z - R.lock.z);
    cam.yaw += angDiff(cam.yaw, want) * Math.min(1, dt * 5);
  }

  // movimiento
  const { fx, fz, rx, rz } = camVectors();
  let mx = rx * input.mx + fx * -input.mz, mz = rz * input.mx + fz * -input.mz;
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const deep = waterDepth(P.x, P.z);
  let spd = 5.4 * cl.spd * (R.sprintT > 0 ? 1.7 : 1) * (deep > 0.4 ? 0.55 : 1) * (input.atk ? 0.55 : 1) * (R.atk ? 0.35 : 1);
  if (R.roll > 0) {
    R.roll -= dt; P.x += R.rollX * 12 * dt; P.z += R.rollZ * 12 * dt;
  } else { P.x += mx * spd * dt; P.z += mz * spd * dt; }
  collide(P, 0.4);
  // salto y gravedad
  const ground = floorAt(P.x, P.z); // en aguas profundas flota
  R.swim = deep > SWIM_DEPTH + 0.05 && !R.air;
  if (took('jump') && !R.air && R.roll <= 0 && deep < 0.7) {
    const cost = Math.round(8 * armorSt());
    if (P.stamina >= cost) { P.stamina -= cost; R.stDelay = 0.5; R.air = true; R.vy = 7.6; R.atk = null; R.charge = 0; }
    else floatText(P, 'Sin energía', 'bad');
  }
  if (R.air) {
    R.vy -= (R.plunge ? 60 : 22) * dt; P.y += R.vy * dt;
    if (P.y <= ground) { P.y = ground; R.air = false; R.vy = 0; if (deep < 0.1) dust(P.x, P.y, P.z, 4, dustCol(), 0.8); if (R.plunge) landPlunge(); }
  } else P.y = ground;
  R.speed = R.roll > 0 ? 1 : Math.min(1, ml);
  // polvo de los pies al correr y al rodar
  if (!R.air && deep < 0.1 && (R.roll > 0 || ml > 0.75)) { R.dustT -= dt; if (R.dustT <= 0) { R.dustT = R.roll > 0 ? 0.07 : 0.24; dust(P.x - Math.sin(P.yaw) * 0.25, P.y, P.z - Math.cos(P.yaw) * 0.25, 1, dustCol(), R.roll > 0 ? 0.7 : 0.5); } }
  // dirección del paso respecto a donde mira (para andar de lado o hacia atrás al fijar un enemigo)
  if (ml > 0.05 && R.roll <= 0) { const ma = Math.atan2(mx, mz) - P.yaw; R.dirF = Math.cos(ma); R.dirS = Math.sin(ma); } else { R.dirF = 1; R.dirS = 0; }
  if (ml > 0.05) R.walk += dt * spd * 1.6 * Math.max(0.5, Math.min(1, ml));

  // orientación
  if (G.camMode === 'first') P.yaw = Math.atan2(fx, fz);
  else if (R.lock) P.yaw = Math.atan2(R.lock.x - P.x, R.lock.z - P.z);
  else if (ml > 0.1 && !R.atk) P.yaw += angDiff(P.yaw, Math.atan2(mx, mz)) * Math.min(1, dt * 14);

  // esquiva
  if (took('dodge') && R.roll <= 0 && !R.air) {
    const cost = Math.round((P.cls === 'explorador' ? 10 : 16) * armorSt());
    if (P.stamina >= cost) {
      P.stamina -= cost; R.stDelay = 0.7; R.roll = 0.42; R.iframes = 0.34; R.atk = null; R.charge = 0;
      if (ml > 0.1) { R.rollX = mx / ml; R.rollZ = mz / ml; } else { R.rollX = -Math.sin(P.yaw); R.rollZ = -Math.cos(P.yaw); }
      P.yaw = Math.atan2(R.rollX, R.rollZ);
    } else floatText(P, 'Sin energía', 'bad');
  }

  // ataque: mantener = cargar, soltar = golpear
  const wNow = WEAPONS[P.weapon];
  if (input.atk && R.roll <= 0 && !R.air && !wNow.gun && !wNow.throw) R.charge += dt; // las armas de fuego no se cargan
  // las armas de fuego disparan al pulsar, sin esperar a soltar el botón
  if (wNow.gun && input.atk && !R.atkHeld) { startAttack(); R.pressShot = true; }
  R.atkHeld = input.atk;
  if (took('atkUp')) { if (!wNow.gun || !R.pressShot) startAttack(); R.pressShot = false; R.charge = 0; }
  if (R.atk) updateAttack(dt);

  // acción (recoger, beber, abrir)
  R.ctx = context();
  if ((took('act') || input.act) && R.harvCd <= 0) doAction();
  if (took('skill')) useSkill();
  if (took('weapon')) cycleWeapon();
  if (took('cam')) { G.camMode = G.camMode === 'third' ? 'first' : 'third'; toast(G.camMode === 'first' ? 'Vista en 1ª persona' : 'Vista en 3ª persona'); }
  if (took('bag')) openBag();
  if (took('eat')) { const h0 = P.hunger, t0 = P.thirst; eatBest(); if (P.hunger > h0) gesture('eat', 0.85); else if (P.thirst > t0) gesture('drink', 0.9); }
  if (took('drink')) { const t0 = P.thirst; drinkAny(); if (P.thirst > t0) gesture('drink', 0.9); }
  if (took('ammo')) { if (WEAPONS[P.weapon].gun) startReload(true); else cycleAmmo(); }
  updateGuns(dt);

  // modelo
  m.group.position.set(P.x, P.y, P.z); m.group.rotation.y = P.yaw;
  m.group.visible = G.camMode === 'third';
  const isGun = WEAPONS[P.weapon].gun;
  const atkP = R.plunge ? 0.38 : R.atk ? R.atk.t / R.atk.dur : isGun ? (R.aimT > 0 ? 0.99 : -1) : (input.atk && R.charge > 0.1 ? 0.35 : -1);
  m.gest = R.gest ? R.gest.k : null; m.gestP = R.gest ? R.gest.t / R.gest.dur : -1;
  placeBlob(R.blob, P.x, P.z, P.y - heightAt(P.x, P.z), G.camMode === 'third' && !R.swim);
  if (!R.air && R.blob.visible) { R.blob.position.y = Math.max(P.y, WORLD.WATER_Y) + 0.06; R.blob.scale.setScalar(R.blob.userData.r); } // sobre el andén o un puente, la sombra va a los pies
  m.hurt = R.hurtT; m.swim = R.swim; m.dirF = R.dirF; m.dirS = R.dirS; if (R.atk) m.atkVar = R.atk.v || 0;
  m.reload = R.reloadT > 0 ? 1 - R.reloadT / R.reloadDur : -1;
  if (m.holsterGun) m.holsterGun.visible = P.weapons.includes('revolver') && P.weapon !== 'revolver';
  animHumanoid(m, R.walk, R.air ? 0 : R.speed, atkP, R.plunge || (R.atk ? R.atk.heavy : R.charge > 0.45), R.roll > 0 ? 1 - R.roll / 0.42 : 0, R.air ? 1 : 0);
  flash(m, R.hurtT > 0 ? R.hurtT * 3 : (R.charge > 0.45 ? 0.25 + Math.sin(performance.now() / 60) * 0.15 : 0), R.charge > 0.45 && R.hurtT <= 0 ? 0xffc040 : 0xff3b2a);
  // antorcha
  const dark = !!biome().dark, tOn = P.items.antorcha && (isNight() || G.weather.rain > 0.5 || dark);
  const tk = performance.now() / 1000, tf = Math.sin(tk * 11) * 0.3 + Math.sin(tk * 23.7) * 0.18 + Math.sin(tk * 5.1) * 0.15; // llama que tiembla
  torch.intensity = tOn ? (dark ? 3.2 : 2.2) + tf : 0; torch.distance = (dark ? 22 : 16) + tf * 1.5; torch.color.setHSL(0.07 + tf * 0.012, 1, 0.62);
  torch.position.set(P.x + Math.sin(P.yaw) * 0.4, P.y + 2, P.z + Math.cos(P.yaw) * 0.4);
  updateCamera(dt);
}

function updateCamera(dt) {
  const P = G.P, c = G.camera;
  const sh = G.shake > 0 ? G.shake : 0, ox = (Math.random() - 0.5) * sh, oy = (Math.random() - 0.5) * sh;
  if (G.camMode === 'first') {
    const { fx, fz } = camVectors(), cp = Math.cos(cam.fpPitch);
    c.position.set(P.x + ox * 0.3, P.y + 1.62 + oy * 0.3, P.z);
    c.lookAt(P.x + fx * cp, P.y + 1.62 + Math.sin(cam.fpPitch), P.z + fz * cp);
  } else {
    const want = G.boss && G.boss.active && !G.boss.dead ? 11.5 : 7;
    cam.dist += (want - cam.dist) * Math.min(1, dt * 2);
    const cp = Math.cos(cam.pitch), d = cam.dist;
    let x = P.x + Math.sin(cam.yaw) * cp * d, z = P.z + Math.cos(cam.yaw) * cp * d, y = P.y + 1.4 + Math.sin(cam.pitch) * d;
    y = Math.max(y, heightAt(x, z) + 0.6, WORLD.WATER_Y + 0.4);
    c.position.set(x + ox, y + oy, z);
    c.lookAt(P.x, P.y + 1.4 + (cam.dist - 7) * 0.25, P.z);
  }
}

/* ---------------- Combate del jugador ---------------- */
function startAttack() {
  const P = G.P, w = WEAPONS[P.weapon];
  if (R.cd > 0 || R.roll > 0 || R.atk || R.plunge) return;
  if (R.reloadT > 0) { floatText(P, 'Recargando…', 'bad'); return; }
  // ataque en salto: caes golpeando el suelo (no con el arco)
  if (R.air && !w.ranged) {
    if (P.stamina < 12) { floatText(P, 'Sin energía', 'bad'); return; }
    P.stamina -= 12; R.stDelay = 0.6; R.plunge = true; R.vy = Math.min(R.vy, 2);
    const tgt = R.lock || aimTarget(5); if (tgt) P.yaw = Math.atan2(tgt.x - P.x, tgt.z - P.z);
    return;
  }
  if (w.gun) return fireGun(w);
  if (w.throw) return throwTnt(w);
  const heavy = R.charge > 0.45 && P.stamina >= 18;
  const cost = heavy ? 18 : 6;
  if (P.stamina < cost) { floatText(P, 'Sin energía', 'bad'); return; }
  P.stamina -= cost; R.stDelay = 0.6;
  // auto-apuntado suave hacia el enemigo más cercano en frente
  const tgt = R.lock || aimTarget(w.ranged ? 26 : w.reach + 3);
  if (tgt && G.camMode === 'third') P.yaw = Math.atan2(tgt.x - P.x, tgt.z - P.z);
  if (w.ranged) {
    if (!(P.inv[P.ammo] > 0)) { // sin esa munición: usar otra que quede
      const other = AMMO.find(k => P.inv[k] > 0);
      if (!other) { toast('No te quedan flechas. Fabrícalas en la Mochila.', 'bad'); return; }
      P.ammo = other; toast(`Cambias a ${RES[other].toLowerCase()}.`);
    }
    const ammo = P.ammo; P.inv[ammo]--;
    const pw = clamp(0.6 + R.charge, 0.6, 1.6);
    let dx = Math.sin(P.yaw), dz = Math.cos(P.yaw), dy = 0.03;
    if (G.camMode === 'first') { const cp = Math.cos(cam.fpPitch); dx *= cp; dz *= cp; dy = Math.sin(cam.fpPitch) + 0.04; }
    else if (tgt) { const d = Math.hypot(tgt.x - P.x, tgt.z - P.z); dy = ((tgt.y || 0) + 1 - (P.y + 1.5)) / Math.max(d, 1) + d * 0.004; }
    spawnArrow({ x: P.x + dx * 0.6, y: P.y + 1.5, z: P.z + dz * 0.6 }, { x: dx, y: dy, z: dz }, weaponDmg('arco') * C().dmg * pw * consumePower() * (ammo === 'flechasFuego' ? 1.2 : 1), 34 * pw, ammo === 'flechasFuego' ? 'fire' : ammo === 'flechasVeneno' ? 'poison' : null);
    R.atk = { t: 0, dur: 0.3, heavy: false, hit: true }; R.cd = w.cd; return;
  }
  // golpes encadenados: cada golpe rápido seguido cambia de movimiento (tajo, revés, tajo alto)
  R.comboN = !heavy && R.comboT > 0 ? (R.comboN + 1) % 3 : 0; R.comboT = heavy ? 0 : 0.95;
  R.atk = { t: 0, dur: heavy ? 0.5 : 0.3, heavy, hit: false, v: R.comboN };
  R.cd = w.cd + (heavy ? 0.15 : 0);
}
/* ---------------- Armas de fuego ---------------- */
const gunMul = () => (G.P.cls === 'cazador' ? 1.15 : 1);
function aimAt(range) {
  const P = G.P, tgt = R.lock || aimTarget(range);
  if (tgt && G.camMode === 'third') P.yaw = Math.atan2(tgt.x - P.x, tgt.z - P.z);
  let dx = Math.sin(P.yaw), dz = Math.cos(P.yaw), dy = 0;
  if (G.camMode === 'first') { const cp = Math.cos(cam.fpPitch); dx *= cp; dz *= cp; dy = Math.sin(cam.fpPitch); }
  else if (tgt) { const d = Math.hypot(tgt.x - P.x, tgt.z - P.z); dy = ((tgt.y || 0) + Math.min(1.2, (tgt.h || 1.4) * 0.6) - (P.y + 1.45)) / Math.max(d, 1); }
  return { dx, dy, dz, tgt };
}
function fireGun(w) {
  const P = G.P, id = P.weapon;
  if (!(P.mag[id] > 0)) { startReload(true); return; }
  P.mag[id]--;
  R.atk = { t: 0, dur: 0.3, heavy: false, hit: true }; R.aimT = 1.1;
  R.cd = w.cd * (P.cls === 'superviviente' ? 0.85 : 1);
  const { dx, dy, dz } = aimAt(w.reach), muzzle = { x: P.x + dx * 0.9 + Math.cos(P.yaw) * 0.1, y: P.y + 1.42, z: P.z + dz * 0.9 - Math.sin(P.yaw) * 0.1 };
  // la pólvora mojada puede fallar (lluvia, nadar)
  const wetChance = P.wet > 8 ? 0.08 + P.wet / 30 * 0.32 : 0;
  if (Math.random() < wetChance) { floatText({ x: P.x, y: P.y + 2.2, z: P.z }, '¡Pólvora mojada!', 'bad'); burst(muzzle, '#bdb6aa', 3); R.cd = 0.5; return; }
  const spread = w.spread * (P.cls === 'cazador' ? 0.5 : 1), n = w.pellets || 1;
  for (let i = 0; i < n; i++) {
    const a = rnd(-spread, spread), ca = Math.cos(a), sa = Math.sin(a);
    const ddx = dx * ca + dz * sa, ddz = -dx * sa + dz * ca, ddy = dy + rnd(-spread, spread) * 0.5;
    spawnBullet(muzzle, { x: ddx, y: ddy, z: ddz }, weaponDmg(id) * C().dmg * gunMul() * (i === 0 ? consumePower() : 1), w.reach, { kb: id === 'escopeta' });
  }
  shotFx(muzzle, { x: dx, y: dy, z: dz }, id === 'revolver' ? 1 : 1.6);
  G.shake = Math.max(G.shake, id === 'revolver' ? 0.1 : 0.22);
  alertNoise(P.x, P.z, w.noise);
  if (P.mag[id] === 0 && P.inv[w.ammo] > 0) R.autoReload = 0.35;
}
export function startReload(manual = false) {
  const P = G.P, id = P.weapon, w = WEAPONS[id];
  if (!w.gun || R.reloadT > 0) return;
  if ((P.mag[id] || 0) >= w.cap) { if (manual) floatText({ x: P.x, y: P.y + 2.2, z: P.z }, 'Arma cargada', ''); return; }
  if (!(P.inv[w.ammo] > 0)) { toast(`No te quedan ${RES[w.ammo].toLowerCase()}. Cómpralas en la estación o fabrícalas con pólvora.`, 'bad'); return; }
  R.reloadDur = R.reloadT = w.reload * (P.cls === 'explorador' ? 0.6 : 1); R.reloadGun = id;
}
function updateGuns(dt) {
  const P = G.P;
  R.aimT -= dt;
  if (R.tnt && (R.tnt.t -= dt) <= 0) { const t = R.tnt; R.tnt = null; spawnTnt({ x: P.x + Math.sin(P.yaw) * 0.5, y: P.y + 1.9, z: P.z + Math.cos(P.yaw) * 0.5 }, t.tx, t.tz, t.dmg); }
  if (R.autoReload > 0) { R.autoReload -= dt; if (R.autoReload <= 0) startReload(); }
  if (R.reloadT > 0) {
    if (R.reloadGun !== P.weapon) R.reloadT = 0; // cambiar de arma cancela la recarga
    else {
      R.reloadT -= dt;
      if (R.reloadT <= 0) {
        const w = WEAPONS[P.weapon], n = Math.min(w.cap - (P.mag[P.weapon] || 0), P.inv[w.ammo]);
        P.mag[P.weapon] = (P.mag[P.weapon] || 0) + n; P.inv[w.ammo] -= n; R.reloadT = 0;
      }
    }
  }
  // la dinamita aparece entre tus armas cuando tienes alguna
  const hasT = P.weapons.includes('dinamita');
  if (P.inv.dinamita > 0 && !hasT) P.weapons.push('dinamita');
  if (P.inv.dinamita <= 0 && hasT && !R.atk) { P.weapons = P.weapons.filter(w => w !== 'dinamita'); if (P.weapon === 'dinamita') equip(P.weapons[P.weapons.length - 1]); }
}
function throwTnt(w) {
  const P = G.P;
  if (!(P.inv.dinamita > 0)) { toast('No te queda dinamita.', 'bad'); return; }
  const tgt = R.lock || aimTarget(w.reach);
  if (tgt) P.yaw = Math.atan2(tgt.x - P.x, tgt.z - P.z);
  const d = tgt ? Math.min(w.reach, Math.hypot(tgt.x - P.x, tgt.z - P.z)) : 9;
  const tx = P.x + Math.sin(P.yaw) * d, tz = P.z + Math.cos(P.yaw) * d;
  P.inv.dinamita--;
  R.atk = { t: 0, dur: 0.45, heavy: false, hit: true }; R.cd = w.cd;
  R.tnt = { t: 0.2, tx, tz, dmg: w.dmg * C().dmg }; // sale de la mano en mitad del gesto de lanzar
}
// Aterrizaje del ataque en salto: golpe en área alrededor
function landPlunge() {
  const P = G.P, w = WEAPONS[P.weapon];
  R.plunge = false; R.atk = { t: 0.18, dur: 0.45, heavy: true, hit: true }; R.cd = 0.5;
  const rad = 2.4 + w.reach * 0.25, dmg = weaponDmg(P.weapon) * C().dmg * 1.8 * consumePower();
  let any = false;
  for (const e of enemies()) {
    const d = Math.hypot(e.x - P.x, e.z - P.z) - e.r;
    if (d < rad) { damageEnemy(e, dmg * rnd(0.9, 1.1), P, { heavy: true, bleed: w.bleed }); any = true; }
  }
  shockwaveFx(P.x, P.z, rad); burst({ x: P.x, y: P.y + 0.3, z: P.z }, '#8a7a5a', 10);
  G.shake = Math.max(G.shake, 0.45); if (any) G.hitstop = 0.1;
}
function consumePower() { if (R.powerHit) { R.powerHit = false; return 3; } return 1; }
function aimTarget(range) {
  const P = G.P; let best = null, bd = range;
  for (const e of enemies()) {
    const d = Math.hypot(e.x - P.x, e.z - P.z) - e.r;
    if (d < bd && Math.abs(angDiff(P.yaw, Math.atan2(e.x - P.x, e.z - P.z))) < 1.2) { bd = d; best = e; }
  }
  return best;
}
function updateAttack(dt) {
  const P = G.P, a = R.atk, w = WEAPONS[P.weapon];
  a.t += dt;
  if (!a.hit && a.t >= a.dur * 0.42) {
    a.hit = true; let any = false;
    const arc = a.heavy ? 1.2 : 0.85, reach = w.reach * (a.heavy ? 1.15 : 1);
    const mult = C().dmg * (a.heavy ? 2.2 : 1) * consumePower();
    for (const e of enemies()) {
      const d = Math.hypot(e.x - P.x, e.z - P.z) - e.r;
      if (d > reach) continue;
      if (Math.abs(angDiff(P.yaw, Math.atan2(e.x - P.x, e.z - P.z))) > arc && d > 0.4) continue;
      damageEnemy(e, weaponDmg(P.weapon) * mult * rnd(0.9, 1.1), P, { heavy: a.heavy, bleed: w.bleed }); any = true;
    }
    if (any) { G.hitstop = a.heavy ? 0.09 : 0.045; G.shake = Math.max(G.shake, a.heavy ? 0.35 : 0.15); }
  }
  if (a.t >= a.dur) R.atk = null;
}

/* ---------------- Acciones ---------------- */
const VERB = { arbol: 'Talar', gigante: 'Talar', banano: 'Coger fruta', helecho: 'Cortar', roca: 'Picar', obsidiana: 'Picar', venenosa: 'Arrancar',
  palmera: 'Talar', cactus: 'Coger tuna', matorral: 'Cortar', pino: 'Talar', bayas: 'Coger bayas', hierbaAlta: 'Cortar', sauce: 'Talar', juncos: 'Cortar',
  setaGigante: 'Talar', hongo: 'Coger setas', musgo: 'Cortar', cristal: 'Picar', estalagmita: 'Picar' };
const TREES = ['arbol', 'gigante', 'palmera', 'pino', 'sauce', 'setaGigante'], PLANTS = ['helecho', 'matorral', 'hierbaAlta', 'juncos', 'musgo'];
function context() {
  const P = G.P;
  for (const p of NET.players()) if (p.down && Math.hypot(P.x - p.x, P.z - p.z) < 2.4) return { type: 'revive', p, label: 'Reanimar' };
  const dSh = sheriff ? Math.hypot(P.x - sheriff.group.position.x, P.z - sheriff.group.position.z) : 99;
  const dMe = merchant ? Math.hypot(P.x - merchant.group.position.x, P.z - merchant.group.position.z) : 99;
  if (dSh < 3 && dSh < dMe) return { type: 'sheriff', label: 'Sheriff' };
  if (dMe < 4.2) return { type: 'station', label: 'Mercado' };
  if (rosa && Math.hypot(P.x - rosa.group.position.x, P.z - rosa.group.position.z) < 3.2) return { type: 'rosa', label: 'Hablar' };
  if (notePos && Math.hypot(P.x - notePos.x, P.z - notePos.z) < 2.4) return { type: 'note', label: 'Leer nota' };
  if (G.camp && Math.hypot(P.x - G.camp.x, P.z - G.camp.z) < 3.2) return { type: 'camp', label: 'Campa­mento' };
  let best = null, bd = 99;
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  for (const o of nearby(P.x, P.z, 4)) {
    if (!o.alive || o.empty || o.kind === 'solid') continue;
    const d = Math.hypot(o.x - P.x, o.z - P.z) - o.r;
    const facing = ((o.x - P.x) * fx + (o.z - P.z) * fz) / (Math.hypot(o.x - P.x, o.z - P.z) || 1);
    const sc = d - facing * 0.6;
    if (d < 1.5 && sc < bd) { bd = sc; best = o; }
  }
  if (best) return { type: 'obj', o: best, label: VERB[best.kind] };
  if (isWater(P.x + fx * 1.4, P.z + fz * 1.4) || waterDepth(P.x, P.z) > 0.1) return { type: 'water', label: 'Beber' };
  return { type: null, label: '—' };
}
function doAction() {
  const c = R.ctx, P = G.P; if (!c || !c.type) return;
  if (c.type === 'revive') { // mantener Acción unos 2 segundos junto al compañero
    const now = performance.now(); if (R.revId !== c.p.id || now - R.revAt > 2500) R.revN = 0;
    R.revId = c.p.id; R.revAt = now; R.revN++; R.harvCd = 0.5; P.yaw = Math.atan2(c.p.x - P.x, c.p.z - P.z); gesture('kneel', 1.1);
    if (R.revN < 5) { floatText({ x: c.p.x, y: c.p.y + 1, z: c.p.z }, `Reanimando ${R.revN * 20}%`, 'good'); return; }
    R.revN = 0; input.act = false; R.harvCd = 1.2; toast(`Has reanimado a ${c.p.name}.`, 'good');
    const m = { t: 'revive', to: c.p.id, by: P.name }; if (NET.host) NET.sendTo(c.p.id, m); else NET.send(m);
    return;
  }
  if (c.type === 'station') { input.act = false; G.stats.visited = true; openStation(); return; }
  if (c.type === 'camp') { input.act = false; openCamp(); return; }
  if (c.type === 'sheriff') { input.act = false; G.stats.visited = true; openSheriff(); return; }
  if (c.type === 'rosa') { input.act = false; openRosa(); return; }
  if (c.type === 'note') { input.act = false; openNote(); return; }
  if (c.type === 'water') {
    input.act = false; { const t0 = P.thirst, w0 = P.water; drink(); if (P.thirst > t0 || P.water > w0) gesture('kneel', 1.1); } R.harvCd = 0.6;
    if (P.inv.botella > 0) { const n = P.inv.botella; P.inv.botella = 0; P.inv.botellaAgua += n; toast(`Llenas ${n} botella${n > 1 ? 's' : ''} de agua.`, 'good'); }
    return;
  }
  R.harvCd = 0.38; P.yaw = Math.atan2(c.o.x - P.x, c.o.z - P.z);
  R.atk = { t: 0, dur: 0.3, heavy: false, hit: true };
  const res = hitObject(c.o, P.tools);
  burst({ x: c.o.x, y: P.y + 1, z: c.o.z }, c.o.kind === 'roca' || c.o.kind === 'estalagmita' ? '#9a958c' : c.o.kind === 'obsidiana' ? '#5a3f80' : c.o.kind === 'cristal' ? '#7ad8ff' : '#6b4a2e', 5);
  if (!res) return;
  if (res.blocked) { toast(`Necesitas un pico para extraer ${c.o.kind === 'cristal' ? 'cristal' : 'obsidiana'}.`, 'bad'); input.act = false; return; }
  if (res.partial) return;
  const cl = C(), dbl = R.doubleT > 0 ? 2 : 1;
  let n = 1 + cl.yield;
  if ((res.give === 'madera' && P.tools.hacha) || ((res.give === 'piedra' || res.give === 'obsidiana') && P.tools.pico)) n *= 2;
  if (res.kind === 'gigante') n += 3;
  if (res.give === 'fruta') n += 1;
  if (res.give === 'fibra') n += Math.random() < 0.5 ? 1 : 0;
  n *= dbl;
  const got = [[res.give, n]];
  if (TREES.includes(res.kind) && Math.random() < 0.4) got.push(['liana', 1 * dbl]);
  if (PLANTS.includes(res.kind) && Math.random() < 0.35) got.push(['hierba', 1 * dbl]);
  if (res.kind === 'cactus') { P.thirst = Math.min(100, P.thirst + 8); }
  if (res.give === 'piedra' && G.biome !== 'jungla' && Math.random() < 0.35) got.push(['azufre', 1]);
  if (res.kind === 'venenosa') got[0][1] = 2 * dbl;
  for (const [k, v] of got) { P.inv[k] += v; G.stats.gathered += v; }
  floatText({ x: c.o.x, y: P.y + 1.5, z: c.o.z }, got.map(([k, v]) => `+${v} ${k}`).join('  '), 'good');
  if (res.poison && P.inv.botella > 0) { P.inv.botella--; P.inv.botellaVeneno++; toast('Recoges la savia venenosa en una botella sin tocarla.', 'good'); }
  else if (res.poison && !(P.cls === 'superviviente' && Math.random() < 0.5)) { P.status.veneno = Math.max(P.status.veneno, 12); toast('¡Te has envenenado con la planta! Usa un antídoto.', 'bad'); }
}

function useSkill() {
  const P = G.P;
  if (R.skillCd > 0) { floatText(P, `Habilidad en ${Math.ceil(R.skillCd)} s`, 'bad'); return; }
  R.skillCd = 25;
  if (P.cls === 'cazador') { R.powerHit = true; toast('Golpe certero preparado: triple daño.', 'good'); }
  if (P.cls === 'explorador') { R.sprintT = 4; toast('¡Esprint!', 'good'); }
  if (P.cls === 'ingeniero') { R.doubleT = 12; toast('Doble cosecha durante 12 s.', 'good'); }
  if (P.cls === 'superviviente') { P.hp = Math.min(P.maxHp, P.hp + 40); P.status.veneno = P.status.sangrado = 0; toast('Segundo aliento: +40 de vida.', 'good'); }
}
export function cycleWeapon() {
  const P = G.P, i = P.weapons.indexOf(P.weapon);
  P.weapon = P.weapons[(i + 1) % P.weapons.length]; setWeapon(R.model, P.weapon, weaponLvl(P.weapon));
  const lv = weaponLvl(P.weapon) > 1 ? ` nv ${weaponLvl(P.weapon)}` : '';
  const W = WEAPONS[P.weapon];
  toast(`Arma: ${W.n}${lv}${P.weapon === 'arco' ? ` (${P.inv[P.ammo]} ${RES[P.ammo].toLowerCase()})` : W.gun ? ` (${P.mag[P.weapon] || 0}/${W.cap} · ${P.inv[W.ammo]} ${RES[W.ammo].toLowerCase()})` : W.throw ? ` (${P.inv.dinamita})` : ''}`);
}
export function equip(id) { G.P.weapon = id; setWeapon(R.model, id, weaponLvl(id)); }
export function refreshWeapon() { setWeapon(R.model, G.P.weapon, weaponLvl(G.P.weapon)); }
export function equipArmor(id) { G.P.armor = id; setArmor(R.model, id); }
export function cycleAmmo() {
  const P = G.P, have = AMMO.filter(k => P.inv[k] > 0);
  if (!have.length) { toast('No tienes flechas.', 'bad'); return; }
  const i = have.indexOf(P.ammo); P.ammo = have[(i + 1) % have.length];
  toast(`Munición: ${RES[P.ammo]} (${P.inv[P.ammo]})`);
}

export function playerHurtFx() { R.hurtT = 0.3; }

NET.h.revive = m => {
  if (NET.host && m.to !== 0) { NET.sendTo(m.to, m); return; } // de un invitado a otro: pasa por el anfitrión
  if (!(R.down > 0)) return; const P = G.P;
  R.down = R.dead = 0; R.iframes = 2; R.model.deadK = 0; input.taps.clear(); P.hp = P.maxHp * 0.4; P.stamina = 60;
  P.status.veneno = P.status.sangrado = 0; P.hunger = Math.max(P.hunger, 15); P.thirst = Math.max(P.thirst, 15); P.temp = clamp(P.temp, 25, 74);
  toast(`${m.by} te ha reanimado.`, 'good', 4);
};
export function respawn() {
  const P = G.P, at = G.camp || { x: STATION_POS.x + 2, z: STATION_POS.z - 3 };
  const lost = Math.floor(money() * 0.3);
  P.x = at.x + 1.5; P.z = at.z + 1.5; P.hp = P.maxHp * 0.6; P.hunger = Math.max(P.hunger, 50); P.thirst = Math.max(P.thirst, 50);
  P.temp = 50; P.status.veneno = P.status.sangrado = 0; addMoney(-lost); P.stamina = 100;
  R.lock = null; R.atk = null; R.roll = 0; R.air = false; R.vy = 0; R.plunge = false; R.reloadT = 0; R.dead = R.down = 0; R.gest = null; R.iframes = 1.5; R.tnt = null; R.charge = 0; R.comboT = 0; P.y = floorAt(P.x, P.z);
  toast(`Has caído… Despiertas en ${G.camp ? 'tu campamento' : 'la estación'}${lost ? ` y has perdido ${lost} de ${coinLabel()}` : ''}.`, 'bad', 5);
}
