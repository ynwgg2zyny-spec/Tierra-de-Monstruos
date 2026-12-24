// Jefes de cada territorio (3 fases). Gorila (Jungla), Momia (Desierto), Yeti (Montañas),
// Monstruo del Lago (Lagos) y Murciélago gigante (Cuevas). Sus datos están en biomes.js (BOSSES).
import { G, NET } from './state.js';
import { ARENA_POS, RES } from './data.js';
import { BOSSES, biome, nextBiome, BIOMES } from './biomes.js';
import { buildGorilla, buildMummy, buildLakeMonster, buildBatBoss, flash } from './models.js';
import { heightAt, collide, nearby, destroyObject, isTree, ARENA_POND, placeBlob } from './world.js';
import { makeBlob } from './toon.js';
import { telegraph, removeTele, shockwave, spawnRock, burst, floatText, dotTick, pickTarget, hitTarget, hurtAll, shout, burstAll } from './combat.js';
import { summonMonkeys } from './creatures.js';
import { addMoney, coinLabel } from './player.js';
import { toast, bossIntro, sendTelegram } from './ui.js';
import { FINALE } from './lore.js';
import { save } from './save.js';
import { angDiff, rnd, lerp } from './noise.js';

function buildBossModel(id) {
  if (id === 'momia') return buildMummy();
  if (id === 'yeti') return buildGorilla({ fur: '#eef3f6', skin: '#7a8a9a', chest: '#cfd9e0', eye: '#4ac8ff', horns: true, mane: true });
  if (id === 'lago') return buildLakeMonster();
  if (id === 'murcielago') return buildBatBoss();
  return buildGorilla();
}

class Boss {
  constructor() {
    this.id = biome().boss; this.cfg = BOSSES[this.id];
    this.model = buildBossModel(this.id); this.model.group.scale.setScalar(this.cfg.scale); G.scene.add(this.model.group);
    this.r = this.cfg.r; this.h = this.cfg.h; this.maxHp = this.cfg.hp; this.name = this.cfg.n; this.nid = -1;
    this.blob = makeBlob(this.r * 1.35); this.blob.visible = false; G.scene.add(this.blob);
    this.reset();
    if (G.defeated) this.setDefeated();
  }
  reset() {
    removeTele(this.tele);
    Object.assign(this, { emerge: 0, x: ARENA_POS.x, z: ARENA_POS.z, yaw: 0, hp: this.maxHp, active: false, phase: 1, state: 'sleep', t: 0, cd: 1.5, summonCd: 6, walk: 0, flashT: 0, jumpY: 0, combo: 0, inv: false, burn: 0, poison: 0, hover: 0, angry: false });
    this.y = heightAt(this.x, this.z);
  }
  setDefeated() {
    flash(this.model, 0); this.dead = true; this.active = false; this.blob.visible = false;
    if (this.cfg.still) { this.model.group.visible = false; return; } // el Monstruo del Lago se hunde
    this.model.group.position.set(this.x, this.y - 0.6, this.z); this.model.group.rotation.z = Math.PI / 2;
  }

  hurt(dmg, from, opts) {
    if (this.inv) { floatText({ x: this.x, y: this.y + 6, z: this.z }, 'Inmune', 'bad'); return; }
    if (this.state === 'stun') dmg *= 1.5;
    // las balas enfurecen a los guardianes: se vuelven más rápidos
    if (opts && opts.gun && !this.angry) { this.angry = true; shout({ x: this.x, y: this.y + 7, z: this.z }, '¡ENFURECIDO!', 'bad'); toast('Las balas no asustan a un guardián… solo lo enfadan. Ahora es más rápido.', 'bad', 5); }
    this.hp -= dmg; this.flashT = 0.15;
    if (this.hp <= 0) return this.die();
    this.checkPhase();
  }
  checkPhase() {
    if (this.phase === 1 && this.hp < this.maxHp * 0.66) this.toPhase(2);
    else if (this.phase === 2 && this.hp < this.maxHp * 0.33) this.toPhase(3);
  }
  toPhase(n) {
    this.phase = n; this.go('roar', 1.8); this.inv = true; removeTele(this.tele); this.jumpY = 0; // si cambia de fase en pleno salto, que no se quede flotando
    this.phaseFx(n);
    if (n === 3 && this.cfg.destroysTrees) {
      for (const o of nearby(ARENA_POS.x, ARENA_POS.z, 36)) if (isTree(o) && Math.hypot(o.x - ARENA_POS.x, o.z - ARENA_POS.z) < 36) { destroyObject(o); burst({ x: o.x, y: o.y + 3, z: o.z }, '#3f7a34', 6); }
    }
  }
  phaseFx(n) { G.shake = 0.6; toast(n === 2 ? this.cfg.p2 : this.cfg.p3, 'bad', 5); }
  wakeFx() {
    const cfg = this.cfg;
    document.querySelector('#bossIntro small').textContent = cfg.title; document.querySelector('#bossIntro b').textContent = cfg.n;
    document.querySelector('#bossbar span').textContent = cfg.n;
    bossIntro(); toast(cfg.wake, 'bad', 5);
  }
  die() {
    this.dead = true; this.active = false; this.hp = 0; this.blob.visible = false; G.defeated = true; removeTele(this.tele); flash(this.model, 0);
    if (NET.host) { NET.send({ t: 'bs', s: this.snap() }); for (const c of G.creatures) if (c.summoned) c.remove = true; }
    else if (!NET.on) for (const c of G.creatures) if (c.summoned) c.remove = true;
    const P = G.P, tr = this.cfg.trophy; addMoney(60); P.inv[tr] = (P.inv[tr] || 0) + 1; P.inv.piel += 4; P.inv.carne += 6;
    burst({ x: this.x, y: this.y + 3, z: this.z }, '#4fbf7a', 40); G.shake = 0.8;
    toast(`¡Has derrotado a ${this.cfg.n === 'Momia gigante' ? 'la' : 'el'} ${this.cfg.n}! +60 de ${coinLabel()}, ${RES[tr].toLowerCase()}, pieles y carne.`, 'good', 7);
    const nx = nextBiome(G.biome);
    setTimeout(() => toast(nx ? `Ya puedes tender la vía hacia ${BIOMES[nx].art} desde el mercado de la estación (pestaña Vías).` : '¡Has vencido a los cinco guardianes! Eres el rey de la Tierra de Monstruos.', 'good', 7), 2500);
    G.lore.bounty[G.biome] = 'ready'; sendTelegram(G.biome);
    if (G.biome === 'cuevas') setTimeout(() => toast(FINALE, 'good', 14), 5500);
    this.deathT = 1.2; save();
  }
  snap() {
    const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;
    return [r1(this.x), r1(this.z), r2(this.yaw), this.state, r2(this.t), Math.round(this.hp), this.phase, this.active ? 1 : 0, this.inv ? 1 : 0, r2(this.jumpY || 0), r2(this.hover || 0),
      this.flashT > 0 ? 1 : 0, this.dead ? 1 : 0, this.moveN ? 1 : 0];
  }
  // Invitado: el jefe lo mueve el anfitrión; aquí se dibuja y se enseñan sus avisos
  puppet(dt) {
    const s = this.net, m = this.model;
    if (this.dead) { if (this.deathT > 0) this.fallAnim(dt); return; }
    if (!s) { this.pose('sleep', dt); return; }
    if (s[12]) return this.die();
    const k = 1 - Math.exp(-12 * dt);
    if (!this.active || Math.hypot(s[0] - this.x, s[1] - this.z) > 12) { this.x = s[0]; this.z = s[1]; }
    this.x += (s[0] - this.x) * k; this.z += (s[1] - this.z) * k; this.yaw += angDiff(this.yaw, s[2]) * k; this.y = heightAt(this.x, this.z);
    if (s[3] !== this.state) this.t = s[4]; else this.t -= dt;
    this.state = s[3]; this.hp = s[5]; this.inv = !!s[8]; this.jumpY = s[9]; this.hover = s[10]; this.flashT = s[11] ? 0.1 : this.flashT - dt;
    if (s[6] > this.phase && s[7]) this.phaseFx(s[6]); this.phase = s[6];
    if (s[7] && !this.active) this.wakeFx(); this.active = !!s[7];
    const move = s[13] ? this.cfg.spd : 0; if (move) this.walk += dt * move;
    this.tgt = pickTarget(this, true);
    this.pose(this.active ? this.state : 'sleep', dt, move);
    flash(m, this.flashT > 0 ? 0.9 : this.state === 'stun' ? 0.3 + Math.sin(performance.now() / 80) * 0.2 : this.phase === 3 ? 0.25 : 0, this.flashT > 0 ? 0xffffff : this.state === 'stun' ? 0x40a0ff : 0xff2a10);
  }
  fallAnim(dt) {
    const m = this.model, cfg = this.cfg;
    this.deathT -= dt;
    if (cfg.still) { m.group.position.y = this.y - 6 * (1 - this.deathT / 1.2); if (this.deathT <= 0) m.group.visible = false; }
    else { m.group.rotation.z = Math.min(Math.PI / 2, m.group.rotation.z + dt * 2); m.group.position.y = this.y - 0.6 * (1 - this.deathT / 1.2); }
  }
  go(state, t) { this.state = state; this.t = t; }

  update(dt) {
    if (NET.guest) return this.puppet(dt);
    const P = this.tgt = pickTarget(this, true), m = this.model, cfg = this.cfg;
    if (NET.host && NET.n > 1) { this.snapT = (this.snapT || 0) - dt; if (this.snapT <= 0) { this.snapT = 0.1; NET.send({ t: 'bs', s: this.snap() }); } }
    if (this.dead) { if (this.deathT > 0) this.fallAnim(dt); return; }
    const dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
    const dHome = Math.min(...[G.P, ...NET.players()].map(p => Math.hypot(p.x - ARENA_POS.x, p.z - ARENA_POS.z))); // el jugador más cercano a la arena
    if (!this.active) {
      if (dHome < 19) { this.active = true; this.go('roar', 1.8); this.inv = true; this.wakeFx(); }
      this.pose('sleep', dt); return;
    }
    if (dHome > 36) { this.reset(); toast(cfg.home); return; }
    this.moveN = false;
    this.t -= dt; this.flashT -= dt; this.cd -= dt; this.summonCd -= dt;
    const dot = dotTick(this, dt) * (this.inv ? 0 : 1); // fuego y veneno (menos efecto en el jefe)
    if (dot) { this.hp -= dot * 0.7; if (this.hp <= 0) return this.die(); this.checkPhase(); }
    const fury = (this.phase === 3 ? 1.35 : 1) * (this.angry ? 1.15 : 1), spd = cfg.spd * fury, reach = cfg.reach || 4.6;
    let move = 0;
    switch (this.state) {
      case 'roar':
        if (this.t <= 0) { this.inv = false; this.go('chase', 0); }
        break;
      case 'chase':
        this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 4);
        if (cfg.still) { // el Monstruo del Lago no sale del estanque salvo para lanzarse
          const hd = Math.hypot(this.x - ARENA_POS.x, this.z - ARENA_POS.z);
          if (hd > 0.5) { this.x += (ARENA_POS.x - this.x) * Math.min(1, dt * 1.5); this.z += (ARENA_POS.z - this.z) * Math.min(1, dt * 1.5); }
        } else if (d > 4) move = spd;
        if (this.cd <= 0) this.choose(d);
        break;
      case 'swipe':
        this.face(toP, dt, 3);
        if (this.t <= 0) {
          hurtAll(p => Math.hypot(p.x - this.x, p.z - this.z) < reach + 0.4 && Math.abs(angDiff(this.yaw, Math.atan2(p.x - this.x, p.z - this.z))) < 1.2, 16, this, { kb: 3 });
          burst({ x: this.x + Math.sin(this.yaw) * 3, y: this.y + 1, z: this.z + Math.cos(this.yaw) * 3 }, cfg.rainColor, 6);
          this.go('recover', 0.6);
        }
        break;
      case 'slam': {
        if (this.t <= 0) {
          G.shake = 0.5; burst({ x: this.x, y: this.y + 0.5, z: this.z }, cfg.rainColor, 14);
          hurtAll(p => Math.hypot(p.x - this.slamX, p.z - this.slamZ) < this.slamR, 24, { x: this.slamX, z: this.slamZ }, { kb: 3 });
          if (cfg.slamWave && this.phase >= 2 && this.combo === 0) shockwave(this.x, this.z, 14, 8, 11);
          if (this.combo > 0) { this.combo--; this.startSlam(3.6, 0.45); }
          else this.go('recover', this.phase === 3 ? 0.7 : 1.0);
        }
        break;
      }
      case 'chargeWind':
        if (this.tele) this.tele.g.rotation.y = this.yaw;
        this.face(toP, dt, 1.2);
        if (this.t <= 0) { removeTele(this.tele); this.go('charge', cfg.still ? 0.55 : 1.05); this.hit = new Set(); }
        break;
      case 'charge':
        this.x += Math.sin(this.yaw) * 18 * dt; this.z += Math.cos(this.yaw) * 18 * dt;
        hurtAll(p => !this.hit.has(p.id || 0) && Math.hypot(p.x - this.x, p.z - this.z) < this.r + 1.2 && !!this.hit.add(p.id || 0), 20, this, { kb: 5 });
        if (cfg.destroysTrees) for (const o of nearby(this.x, this.z, 3)) if (isTree(o) && o.alive && Math.hypot(o.x - this.x, o.z - this.z) < 3) { destroyObject(o); burst({ x: o.x, y: o.y + 2, z: o.z }, '#6b4a2e', 8); G.shake = 0.4; }
        if (this.t <= 0) {
          this.go('stun', cfg.still ? 2.4 : this.phase === 3 ? 0.9 : 1.5); shout({ x: this.x, y: this.y + 6, z: this.z }, '¡Aturdido!', 'good');
          if (cfg.still) { G.shake = 0.5; burst({ x: this.x, y: this.y + 0.5, z: this.z }, '#6fd0e0', 16); }
        }
        break;
      case 'rock':
        this.face(toP, dt, 4);
        if (this.t <= 0) {
          const n = this.phase === 3 ? 3 : 1;
          for (let i = 0; i < n; i++) {
            const tx = P.x + (i ? rnd(-5, 5) : 0), tz = P.z + (i ? rnd(-5, 5) : 0);
            spawnRock({ x: this.x + Math.sin(this.yaw) * 2, y: this.y + 6, z: this.z + Math.cos(this.yaw) * 2 }, tx, tz, 18, 1.15 + i * 0.2, cfg.proj);
          }
          this.go('recover', 0.8);
        }
        break;
      case 'summon':
        if (this.t <= 0) { summonMonkeys(this.x, this.z, 3, cfg.summon); toast(cfg.summonMsg, 'bad'); this.go('recover', 0.5); }
        break;
      case 'rain': // pinchos / tentáculos / estalactitas: círculos que golpean a la vez
        if (this.t <= 0) this.go('recover', 0.6);
        break;
      case 'screech':
        if (this.t <= 0) { shockwave(this.x, this.z, 16, 10, 18); if (this.phase === 3) setTimeout(() => !this.dead && this.active && shockwave(this.x, this.z, 16, 10, 18), 450); G.shake = 0.3; this.go('recover', 0.7); }
        break;
      case 'jump': {
        const k = 1 - this.t / 1.0; this.jumpY = Math.sin(k * Math.PI) * 6;
        this.x += (this.jx - this.x) * Math.min(1, dt * 3); this.z += (this.jz - this.z) * Math.min(1, dt * 3);
        if (this.t <= 0) {
          this.jumpY = 0; removeTele(this.tele); G.shake = 0.7; burst({ x: this.x, y: this.y + 0.5, z: this.z }, cfg.rainColor, 18);
          hurtAll(p => Math.hypot(p.x - this.x, p.z - this.z) < 4, 26, this, { kb: 4 });
          shockwave(this.x, this.z, 20, 10, 18);
          this.go('recover', 0.9);
        }
        break;
      }
      case 'stun': case 'recover':
        if (this.t <= 0) { this.go('chase', 0); this.cd = (this.phase === 3 ? 0.5 : 1.0) + rnd(0, 0.6); }
        break;
    }
    this.moveN = !!move;
    if (move) { this.x += Math.sin(this.yaw) * move * dt; this.z += Math.cos(this.yaw) * move * dt; this.walk += dt * move; }
    collide(this, this.r * 0.7);
    // el Monstruo del Lago se queda cerca del estanque (solo se lanza un poco a la orilla)
    if (cfg.still) { const hx = this.x - ARENA_POS.x, hz = this.z - ARENA_POS.z, hd = Math.hypot(hx, hz), mx = ARENA_POND + 4; if (hd > mx) { this.x = ARENA_POS.x + hx / hd * mx; this.z = ARENA_POS.z + hz / hd * mx; } }
    this.y = heightAt(this.x, this.z);
    // vuelo del Murciélago: baja al suelo cuando está aturdido o golpeando
    if (cfg.fly) { const want = this.state === 'stun' || this.state === 'swipe' || this.state === 'roar' ? 0 : cfg.fly; this.hover += (want - this.hover) * Math.min(1, dt * 3); }
    this.pose(this.state, dt, move);
    flash(m, this.flashT > 0 ? 0.9 : this.state === 'stun' ? 0.3 + Math.sin(performance.now() / 80) * 0.2 : this.phase === 3 ? 0.25 : 0, this.flashT > 0 ? 0xffffff : this.state === 'stun' ? 0x40a0ff : 0xff2a10);
  }
  face(a, dt, k) { this.yaw += angDiff(this.yaw, a) * Math.min(1, dt * k); }
  startSlam(r, wind) {
    this.slamX = this.x + Math.sin(this.yaw) * 1.5; this.slamZ = this.z + Math.cos(this.yaw) * 1.5; this.slamR = r;
    this.tele = telegraph({ x: this.slamX, z: this.slamZ, r, dur: wind }); this.go('slam', wind);
  }
  startRain() {
    const n = this.phase === 3 ? 6 : 4, cfg = this.cfg, who = [G.P, ...NET.players().filter(p => p.alive && Math.hypot(p.x - ARENA_POS.x, p.z - ARENA_POS.z) < 36)];
    for (const P of who) for (let i = 0; i < n; i++) { // una lluvia sobre cada jugador que esté en la arena
      const a = rnd(0, 6.28), rr = i ? rnd(2, 7) : 0, x = P.x + Math.cos(a) * rr, z = P.z + Math.sin(a) * rr;
      telegraph({ x, z, r: 2.2, dur: 1.0 + i * 0.12, hz: { d: 15, kb: 2, c: cfg.rainColor } });
    }
    shout({ x: this.x, y: this.y + 7, z: this.z }, cfg.rainName ? `¡${cfg.rainName}!` : '¡Cuidado!', 'bad');
    this.go('rain', 1.0);
  }
  choose(d) {
    const P = this.tgt || G.P, cfg = this.cfg, mv = k => cfg.moves[k] && this.phase >= cfg.moves[k], opts = [], reach = cfg.reach || 4.6;
    if (d < reach + 0.4) { if (mv('swipe')) opts.push('swipe', 'swipe'); if (mv('slam')) opts.push('slam'); }
    if (mv('charge') && d >= 5 && d < 22) opts.push('charge');
    if (mv('rock') && d > 6) opts.push('rock', 'rock');
    if (mv('rain')) opts.push('rain');
    if (mv('screech') && d < 14) opts.push('screech');
    if (mv('summon') && this.summonCd <= 0 && G.creatures.filter(c => c.summoned && !c.dead).length < 2) opts.push('summon', 'summon', 'summon');
    if (mv('jump') && d > 3) opts.push('jump');
    if (mv('frenzy') && d < 8) opts.push('frenzy');
    if (!opts.length) opts.push(mv('charge') ? 'charge' : mv('rock') ? 'rock' : 'swipe');
    const pick = opts[Math.floor(Math.random() * opts.length)];
    this.combo = 0;
    if (pick === 'swipe') this.go('swipe', 0.55);
    else if (pick === 'slam') this.startSlam(5, this.phase === 3 ? 0.7 : 0.95);
    else if (pick === 'frenzy') { this.combo = 2; this.startSlam(3.6, 0.5); }
    else if (pick === 'charge') { this.yaw = Math.atan2(P.x - this.x, P.z - this.z); this.tele = telegraph({ x: this.x, z: this.z, len: cfg.still ? 11 : 19, w: 3.4, ang: this.yaw, dur: 0.85, follow: this, cid: -1 }); this.go('chargeWind', 0.85); }
    else if (pick === 'rock') this.go('rock', 0.65);
    else if (pick === 'rain') this.startRain();
    else if (pick === 'screech') { this.go('screech', 0.6); shout({ x: this.x, y: this.y + 7, z: this.z }, this.id === 'lago' ? '¡GROAAR!' : '¡IIIIIIH!', 'bad'); }
    else if (pick === 'summon') { this.summonCd = 22; this.go('summon', 0.9); shout({ x: this.x, y: this.y + 7, z: this.z }, cfg.summonCry, 'bad'); }
    else if (pick === 'jump') { this.jx = P.x; this.jz = P.z; this.tele = telegraph({ x: P.x, z: P.z, r: 4, dur: 1.0 }); this.go('jump', 1.0); }
  }
  // Animación del jefe: cada estado marca una postura objetivo y las articulaciones la siguen con suavidad
  // (rápido en los golpes, lento al recuperarse), con respiración, balanceo al andar, codos y la cabeza siguiendo al jugador.
  pose(state, dt, move = 0) {
    const m = this.model, g = m.group, cfg = this.cfg, now = performance.now() / 1000, P = this.tgt || G.P;
    if (m.lake) this.emerge = (this.emerge || 0) + ((state === 'sleep' ? 0 : 1) - (this.emerge || 0)) * Math.min(1, dt * 1.5); // sale del agua al despertar
    g.position.set(this.x, this.y + (this.jumpY || 0) + (this.hover || 0) + (m.lake ? lerp(-10, -0.3, this.emerge) : 0), this.z); g.rotation.y = this.yaw;
    placeBlob(this.blob, this.x, this.z, (this.jumpY || 0) + (this.hover || 0), !m.lake || this.emerge > 0.5);
    if (!this.ap) { m._bx0 = m.body.rotation.x; m._by0 = m.body.position.y; this.ap = { aLx: 0.3, aRx: 0.3, aLz: 0, aRz: 0, eL: 0, eR: 0, bx: m._bx0, bY: 0, bz: 0, by: 0, hx: 0, hy: 0, lL: 0, lR: 0, nk: 0 }; }
    const B0 = m._bx0, mv = move ? 1 : 0, wk = this.walk * 1.2, s = Math.sin(wk) * mv, br = Math.sin(now * 1.7), t = this.t;
    // postura base: respira en reposo; al andar balancea brazos, hombros y cadera
    const T = { aLx: s * 0.6 + br * 0.04, aRx: -s * 0.6 + br * 0.04, aLz: -0.06 - br * 0.02, aRz: 0.06 + br * 0.02, eL: -0.2 - 0.15 * mv, eR: -0.2 - 0.15 * mv,
      bx: B0 + br * 0.025 + 0.08 * mv, bY: -s * 0.12, bz: s * 0.07, by: br * 0.02 + Math.abs(Math.cos(wk)) * 0.07 * mv, hx: 0, hy: 0, lL: s * 0.6, lR: -s * 0.6, nk: 0 };
    let rate = 9;
    const both = (x, z = 0, e = -0.2) => { T.aLx = T.aRx = x; T.aLz = -z; T.aRz = z; T.eL = T.eR = e; };
    if (m.stiff && (state === 'chase' || state === 'recover')) { both(-1.35, 0.05, -0.12); T.aLx += s * 0.15; T.aRx -= s * 0.15; T.bz = s * 0.12; } // la Momia anda con los brazos por delante
    if (state === 'sleep') { both(0.3, 0.05, -0.5); T.bx = B0 + 0.3 + Math.sin(now * 0.9) * 0.05; T.hx = 0.45; T.by = -0.12; rate = 3; }
    else if (state === 'roar') {
      T.bx = B0 - 0.4; T.hx = -0.5; T.bz = Math.sin(now * 31) * 0.025; T.by = 0.1;
      if (m.chest) { const q = Math.sin(now * 15); T.aLx = -0.95 + 0.45 * q; T.aRx = -0.95 - 0.45 * q; T.aLz = 0.4; T.aRz = -0.4; T.eL = T.eR = -1.9; rate = 22; } // se golpea el pecho
      else both(-2.5 + Math.sin(now * 20) * 0.08, 0.7, -0.35);
    }
    else if (state === 'slam') { // levanta los dos brazos arqueando la espalda y los descarga de golpe
      if (t > 0.15) { both(-2.9, 0.15, -0.5); T.bx = B0 - 0.4; T.by = 0.18; T.hx = -0.3; rate = 12; }
      else { both(0.35, 0.1, -0.1); T.bx = B0 + 0.6; T.by = -0.3; T.hx = 0.3; rate = 34; }
    }
    else if (state === 'swipe') { // lleva el brazo atrás girando el cuerpo y barre por delante
      if (t > 0.14) { T.aRx = 0.9; T.aRz = 1.1; T.eR = -0.9; T.bY = -0.55; T.aLx = -0.6; T.eL = -1.0; T.bx = B0 - 0.05; T.nk = -0.3; rate = 14; }
      else { T.aRx = -1.5; T.aRz = -0.7; T.eR = -0.15; T.bY = 0.7; T.bx = B0 + 0.3; T.aLx = 0.5; T.nk = 0.7; rate = 34; }
    }
    else if (state === 'rock') {
      if (t > 0.15) { T.aRx = -3.0; T.eR = -0.9; T.aRz = 0.2; T.bY = -0.4; T.bx = B0 - 0.25; T.aLx = -0.9; T.eL = -0.6; T.nk = -0.4; rate = 14; }
      else { T.aRx = -0.7; T.eR = -0.05; T.bY = 0.45; T.bx = B0 + 0.4; T.nk = 0.3; rate = 32; }
    }
    else if (state === 'chargeWind') { both(0.7, 0.15, -0.6); T.bx = B0 + 0.55; T.hx = 0.3; T.by = -0.15; T.lR = Math.max(0, Math.sin(now * 11)) * 0.7; T.bz = Math.sin(now * 28) * 0.02; rate = 12; } // rasca el suelo antes de embestir
    else if (state === 'charge') { this.walk += dt * 18; const q = Math.sin(this.walk * 3); T.aLx = q * 1.2; T.aRx = -q * 1.2; T.eL = T.eR = -0.5; T.lL = -q * 0.9; T.lR = q * 0.9; T.bx = B0 + 0.55; T.hx = 0.2; T.by = Math.abs(q) * 0.12; rate = 26; }
    else if (state === 'stun') { both(0.25, 0.12, -0.05); T.bx = B0 + 0.25 + Math.sin(now * 2.1) * 0.08; T.bz = Math.sin(now * 2.6) * 0.12; T.hx = 0.4; T.hy = Math.sin(now * 5) * 0.5; T.by = -0.1; rate = 6; }
    else if (state === 'summon' || state === 'rain' || state === 'screech') { both(-2.45, 0.55, -0.3); T.bx = B0 - 0.5; T.hx = -0.5; T.by = 0.08; if (state === 'screech') T.bz = Math.sin(now * 34) * 0.03; rate = 12; }
    else if (state === 'jump') { // se agacha, salta con los brazos en alto y cae encogido
      const k = 1 - t;
      if (k < 0.16) { both(0.8, 0.2, -0.7); T.bx = B0 + 0.5; T.by = -0.4; rate = 22; }
      else if (k < 0.82) { both(-2.6, 0.5, -0.2); T.lL = T.lR = -0.8; T.bx = B0 - 0.2; rate = 14; }
      else { both(-0.2, 0.3, -0.4); T.bx = B0 + 0.55; T.lL = T.lR = -0.2; rate = 30; }
    }
    if (state !== 'sleep' && state !== 'stun') T.hy += Math.max(-0.7, Math.min(0.7, angDiff(this.yaw, Math.atan2(P.x - this.x, P.z - this.z)))) * 0.8; // sigue al jugador con la cabeza
    if (this.flashT > 0) { T.bx -= 0.14; T.hx -= 0.25; rate = Math.max(rate, 24); } // encaja el golpe
    if (cfg.fly && this.hover > 0.4) { // en vuelo bate las alas y cuelgan las patas
      const f = Math.sin(now * 9); T.aLz = -0.25 - 0.6 * f; T.aRz = 0.25 + 0.6 * f; T.by -= f * 0.14; T.lL = T.lR = 0.35;
      if (state === 'chase' || state === 'recover' || state === 'charge' || state === 'chargeWind') { T.aLx = T.aRx = -0.45; T.eL = T.eR = -0.5 - 0.3 * f; }
      rate = Math.max(rate, 18);
    }
    if (m.lake) T.bx = state === 'charge' || state === 'chargeWind' ? 0.6 : state === 'stun' ? 0.9 : state === 'sleep' ? 0.2 : 0.05 + br * 0.03;
    const ap = this.ap, kk = 1 - Math.exp(-rate * dt);
    for (const key in T) ap[key] += (T[key] - ap[key]) * kk;
    m.head.rotation.set(ap.hx, ap.hy, 0);
    if (m.elbowL) { m.elbowL.rotation.x = ap.eL; m.elbowR.rotation.x = ap.eR; }
    if (m.lake) { // tentáculos ondulando y cuello que muerde
      const k = now * 2.5; m.legL.rotation.x = Math.sin(k) * 0.4; m.legR.rotation.x = Math.sin(k + 1.5) * 0.4;
      m.armL.rotation.x = ap.aLx + Math.sin(k + 0.7) * 0.25; m.armR.rotation.x = ap.aRx + Math.sin(k + 2.2) * 0.25;
      m.body.rotation.x = ap.bx; m.neck.rotation.x = ap.nk + Math.sin(k * 0.7) * 0.08; m.neck.rotation.z = Math.sin(k * 0.45) * 0.06;
    } else {
      m.armL.rotation.x = ap.aLx; m.armR.rotation.x = ap.aRx; m.armL.rotation.z = ap.aLz; m.armR.rotation.z = ap.aRz;
      m.body.rotation.set(ap.bx, ap.bY, ap.bz); m.body.position.y = m._by0 + ap.by;
      const keep = (ap.bx - B0) * 0.5; // al inclinar el cuerpo, las piernas siguen apoyadas
      m.legL.rotation.x = ap.lL - keep; m.legR.rotation.x = ap.lR - keep;
    }
  }
}

export function initBoss() { if (G.boss) { G.scene.remove(G.boss.model.group); G.scene.remove(G.boss.blob); removeTele(G.boss.tele); } G.boss = new Boss(); }
export function updateBoss(dt) { if (G.boss) G.boss.update(dt); }
NET.h.bs = m => { if (NET.guest && G.boss) G.boss.net = m.s; };
NET.h.joinBoss = id => { if (G.boss) NET.sendTo(id, { t: 'bs', s: G.boss.snap() }); };
