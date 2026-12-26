// Fauna de cada territorio (ver BIOMES.spawn / terr): ladrones, agresivos, acechadores, territoriales y presas
import { G, isNight, NET } from './state.js';
import { CREATURES, STATION_POS, ARENA_POS } from './data.js';
import { biome } from './biomes.js';
import { buildCat, buildMonkey, buildQuad, buildBug, buildSnake, buildBat, buildFrog, animCreature, flash, buildHumanoid, animHumanoid, setWeapon } from './models.js';
import { heightAt, collide, isWater, isWall, placeBlob } from './world.js';
import { makeBlob } from './toon.js';
import { addMoney, coinLabel } from './player.js';
import { floatText, telegraph, removeTele, dotTick, spawnBullet, muzzleFx, pickTarget, hitTarget, shout } from './combat.js';
import { toast } from './ui.js';
import { mulberry32, angDiff, irnd, rnd } from './noise.js';

let spawnT = 0, tigerHomes = [], nidN = 0, snapT = 0;
// Zona tranquila alrededor de la estación (donde se empieza y está el mercader)
const HOSTILE = { aggr: 1, gunman: 1, stalker: 1, terr: 1 };
const CALM_P = 28, CALM_E = 32, CALM_OUT = 38, SPAWN_HOSTILE = 50, SPAWN_OTHER = 30, OUTSKIRTS = 80, REST = 40; // OUTSKIRTS: afueras, con la mitad de enemigos y REST segundos de respiro tras cada baja
const toStation = o => Math.hypot(o.x - STATION_POS.x, o.z - STATION_POS.z);
const lastKill = {};
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;

class Creature {
  constructor(type, x, z, extra = {}) {
    this.type = type; this.def = CREATURES[type]; Object.assign(this, extra);
    this.x = x; this.z = z; this.y = heightAt(x, z); this.yaw = Math.random() * 6.28; if (!this.nid) this.nid = ++nidN;
    this.r = this.def.r; this.h = this.def.h || 0.9; this.fly = this.def.fly || 0;
    this.hp = this.maxHp = this.def.hp; this.state = 'wander'; this.t = 0; this.walk = 0;
    this.wx = x; this.wz = z; this.flashT = 0; this.bleed = 0; this.kx = 0; this.kz = 0; this.aggro = false; this.alpha = 1;
    this.model = buildModel(this.def, type); this.human = this.def.model === 'human';
    if (this.def.stealth) { for (const m of this.model.mats) m.transparent = true; this.model.outline.transparent = true; }
    this.model.group.position.set(x, this.y, z); // que no aparezca un instante en el centro del mapa
    G.scene.add(this.model.group);
    this.blob = makeBlob(this.r * 1.1 + 0.12); this.blob.visible = false; G.scene.add(this.blob);
  }
  get name() { return this.def.n; }
  hurt(dmg, from, opts) {
    this.hp -= dmg; this.flashT = 0.18; this.aggro = true;
    const dx = this.x - from.x, dz = this.z - from.z, d = Math.hypot(dx, dz) || 1, kb = opts.heavy ? 7 : 3.5;
    this.kx = dx / d * kb; this.kz = dz / d * kb;
    if (opts.bleed) this.bleed = 5;
    if (opts.burn && !this.summoned) { this.state = 'flee'; this.t = 2.5; this.aggro = true; } // el fuego asusta a las fieras
    if (this.def.beh === 'thief' || this.def.beh === 'prey') { this.state = 'flee'; this.t = 6; }
    else if (this.state === 'wander' || this.state === 'stalk' || this.state === 'home') { this.state = 'chase'; }
    if (opts.heavy && this.state === 'wind') { this.state = 'recover'; this.t = 0.8; removeTele(this.tele); } // el golpe cargado interrumpe
    if (this.hp <= 0) this.die();
  }
  die() {
    this.dead = true; this.deadT = 1.2; removeTele(this.tele);
    loot(this.type, this.x, this.y, this.z);
    if (NET.host) NET.send({ t: 'loot', ty: this.type, x: r1(this.x), y: r1(this.y), z: r1(this.z) }); // en grupo, el botín es para todos
    if (this.home) this.home.respawn = 150;
    lastKill[this.type] = performance.now();
  }
  // Invitado: el animal lo mueve el anfitrión; aquí solo se dibuja siguiendo lo que llega
  puppet(dt) {
    const m = this.model, s = this.net;
    if (this.dead) return this.fall(dt);
    this.flashT -= dt; if (!s) return;
    const k = 1 - Math.exp(-12 * dt);
    if (Math.hypot(s[2] - this.x, s[4] - this.z) > 9) { this.x = s[2]; this.z = s[4]; this.gy = s[3]; }
    this.x += (s[2] - this.x) * k; this.z += (s[4] - this.z) * k; this.gy = (this.gy ?? s[3]) + (s[3] - (this.gy ?? s[3])) * k; this.yaw += angDiff(this.yaw, s[5]) * k;
    this.y = this.fly ? this.gy : heightAt(this.x, this.z);
    if (this.state === 'wind' && s[6] === 'recover' && this.human) this.atkT = 0.3;
    this.state = s[6]; this.hp = s[7]; if (s[8] && this.flashT <= 0) this.flashT = 0.12;
    const pose = s[9] || null, spd = s[10]; this.walk += dt * spd * 2.2; this.alpha = s[11];
    m.group.position.set(this.x, this.gy, this.z); m.group.rotation.y = this.yaw;
    placeBlob(this.blob, this.x, this.z, this.fly ? this.gy - heightAt(this.x, this.z) : 0, this.alpha > 0.5);
    m.hurt = this.flashT;
    if (this.human) { this.atkT = (this.atkT || 0) - dt; animHumanoid(m, this.walk * 0.7, Math.min(1, spd / 4), this.atkT > 0 ? 1 - this.atkT / 0.3 : s[12] ? 0.99 : -1, false, 0); }
    else animCreature(m, this.walk, Math.min(1, spd / 3), pose);
    flash(m, this.flashT > 0 ? 1 : pose === 'wind' ? 0.45 : 0, this.flashT > 0 ? 0xffffff : 0xff6a20);
    if (this.def.stealth) { for (const mt of m.mats) mt.opacity = this.alpha; m.outline.uniforms.opacity.value = this.alpha * this.alpha; m.outline.visible = this.alpha > 0.25; }
  }
  snap() {
    return [this.nid, this.type, r1(this.x), r2(this.model.group.position.y), r1(this.z), r2(this.yaw), this.dead ? 'dead' : this.state, Math.round(this.hp), this.flashT > 0 ? 1 : 0,
      this.poseN || 0, r1(this.spdN || 0), r2(this.alpha), this.aimN ? 1 : 0, this.summoned ? 1 : 0];
  }
  fall(dt) {
    const m = this.model;
    {
      // cae de lado con un pequeño rebote, encoge las patas y luego se hunde
      this.deadT -= dt; const k = 1.2 - this.deadT, x = Math.min(1, k / 0.5) - 1;
      placeBlob(this.blob, this.x, this.z, 0, k < 0.75);
      if (k > 0.75) m.group.position.y -= dt * 0.7;
      m.hurt = 0;
      if (this.human) { m.deadK = Math.max(0.01, k / 0.55); animHumanoid(m, this.walk, 0, -1, false, 0); } // el forajido se desploma de espaldas
      else { m.group.rotation.z = Math.PI / 2 * (1 + 2.7 * x * x * x + 1.7 * x * x); animCreature(m, this.walk, 0, 'dead'); }
      if (this.deadT <= 0) this.remove = true;
    }
  }
  update(dt) {
    const P = this.tgt = pickTarget(this), m = this.model;
    if (this.dead) return this.fall(dt);
    this.flashT -= dt; this.t -= dt;
    if (this.bleed > 0) { this.bleed -= dt; this.hp -= 3 * dt; if (this.hp <= 0) return this.die(); }
    const dot = dotTick(this, dt); if (dot) { this.hp -= dot; if (this.hp <= 0) return this.die(); }
    const dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
    const dark = !!biome().dark, night = isNight() || dark;
    let tx = null, tz = null, spd = 0, pose = null;
    const torchOn = P.items.antorcha && (night || G.weather.rain > 0.5);
    const hunting = night || this.def.ambush; // las serpientes y arañas acechan también de día
    const beh = this.def.beh;
    // sin provocar, ningún enemigo entra en la zona de la estación ni ataca a quien está en ella
    const calm = !this.summoned && !this.aggro && HOSTILE[beh] && (toStation(P) < CALM_P || toStation(this) < CALM_E);
    if (calm && (this.state === 'chase' || this.state === 'stalk' || this.state === 'roar' || (this.state === 'wander' && toStation(this) < CALM_E))) { this.state = 'retreat'; this.t = 8; }
    if (this.state === 'retreat' && this.aggro) this.state = 'chase';

    // evitar campamento (hoguera / empalizada)
    if (G.camp && !this.summoned) {
      const cd = Math.hypot(this.x - G.camp.x, this.z - G.camp.z);
      if (cd < 8 && G.camp.parts.hoguera && this.state !== 'flee') { this.state = 'flee'; this.t = 3; }
      if (G.camp.parts.empalizada && cd < 9 && cd > 0.01) { this.x = G.camp.x + (this.x - G.camp.x) / cd * 9; this.z = G.camp.z + (this.z - G.camp.z) / cd * 9; }
    }

    switch (this.state) {
      case 'wander':
        if (this.t <= 0 || Math.hypot(this.wx - this.x, this.wz - this.z) < 1) { this.t = rnd(2, 6); const a = rnd(0, 6.28), rr = rnd(3, 10); this.wx = this.x + Math.cos(a) * rr; this.wz = this.z + Math.sin(a) * rr; if (this.home) { this.wx = this.home.x + Math.cos(a) * 8; this.wz = this.home.z + Math.sin(a) * 8; } }
        tx = this.wx; tz = this.wz; spd = this.def.spd * 0.3;
        if (beh === 'thief' && P.inv.fruta > 0 && d < 11 && !(this.stoleCd > 0)) this.state = 'steal';
        if (calm) break;
        if ((beh === 'aggr' || beh === 'gunman') && d < (this.def.aggroR || 18)) { this.state = 'chase'; if (beh === 'gunman' && !this.shout) { this.shout = true; shout({ x: this.x, y: this.y + 2.2, z: this.z }, ['¡Ahí está!', '¡Manos arriba!', '¡Por el Cañón Rojo!'][irnd(0, 2)], 'bad'); } }
        if (beh === 'prey' && d < 10) { this.state = 'flee'; this.t = 4; }
        if (beh === 'stalker') { if (hunting && d < (this.def.ambush ? 18 : 30) && !(torchOn && !this.def.ambush)) this.state = 'stalk'; else if (d < 6) this.state = 'chase'; }
        if (beh === 'terr' && Math.hypot(P.x - this.home.x, P.z - this.home.z) < 13) { this.state = 'roar'; this.t = 0.9; shout({ x: this.x, y: this.y + 1.8, z: this.z }, '¡GRRR!', 'bad'); }
        break;
      case 'retreat': // se aleja de la estación
        tx = this.x + (this.x - STATION_POS.x); tz = this.z + (this.z - STATION_POS.z); spd = this.def.spd * 0.7;
        if (this.t <= 0 || toStation(this) > CALM_OUT) { this.state = 'wander'; this.t = 0; }
        break;
      case 'steal':
        tx = P.x; tz = P.z; spd = this.def.spd;
        if (d < 1.3) {
          if (P.inv.fruta > 0) { P.inv.fruta--; toast(`¡Una ${this.def.n.toLowerCase()} te ha robado una fruta!`.replace('Una mono', 'Un mono'), 'bad'); }
          this.state = 'flee'; this.t = 8; this.stoleCd = 40;
        } else if (d > 16 || P.inv.fruta <= 0) this.state = 'wander';
        break;
      case 'flee':
        tx = this.x - dx; tz = this.z - dz; spd = this.def.spd * 1.1;
        if (G.camp && Math.hypot(this.x - G.camp.x, this.z - G.camp.z) < 9) { tx = this.x + (this.x - G.camp.x); tz = this.z + (this.z - G.camp.z); }
        if (this.t <= 0) this.state = this.aggro && beh !== 'thief' && beh !== 'prey' ? 'chase' : 'wander';
        break;
      case 'stalk': // pantera / serpiente / araña: se acerca despacio y casi invisible
        tx = P.x; tz = P.z; spd = this.def.spd * 0.45;
        if (d < (this.def.ambush ? 6 : 9) && !(torchOn && !this.def.ambush)) { this.state = 'wind'; this.t = 0.6; this.pounce = true; this.tele = telegraph({ x: this.x, z: this.z, len: this.def.ambush ? 8 : 11, w: 1.2, ang: toP, dur: 0.6, cid: this.nid }); }
        if (!hunting || d > 34 || (torchOn && !this.def.ambush)) this.state = 'wander';
        break;
      case 'roar':
        pose = 'wind'; this.yaw = toP; if (this.t <= 0) this.state = 'chase';
        break;
      case 'chase':
        if (beh === 'gunman') { // forajido: guarda la distancia, se mueve de lado y dispara
          spd = this.def.spd; this.gunCd = (this.gunCd ?? rnd(0.6, 1.4)) - dt;
          const side = this.side || (this.side = Math.random() < 0.5 ? 1 : -1);
          if (d > this.def.range) { tx = P.x; tz = P.z; }
          else if (d < 7) { tx = this.x - dx; tz = this.z - dz; }
          else { tx = this.x + dz / d * side * 4; tz = this.z - dx / d * side * 4; spd *= 0.55; if (Math.random() < dt * 0.4) this.side = -side; }
          if (d > 34 && !this.aggro) this.state = 'wander';
          if (this.gunCd <= 0 && d < this.def.range + 3) {
            this.state = 'wind'; this.t = this.def.windup; this.aimLock = false; this.yaw = toP;
            this.tele = telegraph({ x: this.x, z: this.z, len: Math.min(d + 3, 22), w: 0.45, ang: toP, dur: this.def.windup, cid: this.nid });
          }
          break;
        }
        tx = P.x; tz = P.z; spd = this.def.spd;
        if (this.home && Math.hypot(P.x - this.home.x, P.z - this.home.z) > 26) { this.state = 'home'; break; }
        if (beh === 'stalker' && !this.aggro && d > 20) { this.state = 'wander'; break; }
        if (d < this.def.range + this.r) { this.state = 'wind'; this.t = this.def.windup; this.pounce = false; }
        break;
      case 'wind':
        if (beh === 'gunman') { // apunta (sigue al jugador hasta el último momento) y dispara
          if (this.t > this.def.windup * 0.3) this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * 7);
          if (this.tele) { this.tele.g.rotation.y = this.yaw; this.tele.g.position.set(this.x, heightAt(this.x, this.z) + 0.12, this.z); }
          if (this.t <= 0) {
            const from = { x: this.x + Math.sin(this.yaw) * 0.7, y: this.y + 1.42, z: this.z + Math.cos(this.yaw) * 0.7 };
            const dir = { x: Math.sin(this.yaw), y: (P.y + 1.1 - from.y) / Math.max(d, 1), z: Math.cos(this.yaw) };
            spawnBullet(from, dir, this.def.dmg, 26, { hostile: true }); muzzleFx(from, dir, 0.8);
            removeTele(this.tele); this.tele = null; this.atkT = 0.3;
            this.state = 'recover'; this.t = 0.45; this.gunCd = rnd(1.4, 2.4);
          }
          break;
        }
        pose = 'wind'; this.yaw += angDiff(this.yaw, toP) * Math.min(1, dt * (this.pounce ? 2 : 6));
        if (this.tele && this.pounce) { this.tele.g.rotation.y = this.yaw; this.tele.g.position.x = this.x; this.tele.g.position.z = this.z; }
        if (this.t <= 0) {
          if (this.pounce) { this.state = 'leap'; this.t = 0.45; this.hitDone = false; }
          else {
            if (d < this.def.range + this.r + 0.5 && Math.abs(angDiff(this.yaw, toP)) < 1.1) hitTarget(P, this.def.dmg, this, { bleed: this.def.bleed, poison: this.def.poison });
            this.state = 'recover'; this.t = 0.7;
          }
        }
        break;
      case 'leap':
        pose = 'leap'; this.x += Math.sin(this.yaw) * 14 * dt; this.z += Math.cos(this.yaw) * 14 * dt;
        if (!this.hitDone && d < this.r + 0.9) { this.hitDone = true; hitTarget(P, this.def.dmg * 1.4, this, { kb: 2, poison: this.def.poison }); }
        if (this.t <= 0) { this.state = 'recover'; this.t = 1.1; this.aggro = true; }
        break;
      case 'recover':
        tx = this.x - dx; tz = this.z - dz; spd = this.def.spd * (beh === 'gunman' ? 0 : 0.25);
        if (this.t <= 0) this.state = 'chase';
        break;
      case 'home':
        tx = this.home.x; tz = this.home.z; spd = this.def.spd * 0.8; this.hp = Math.min(this.maxHp, this.hp + 8 * dt);
        if (Math.hypot(this.x - tx, this.z - tz) < 2) { this.state = 'wander'; this.aggro = false; }
        break;
    }
    if (this.stoleCd > 0) this.stoleCd -= dt;
    if (this.tele && this.state !== 'wind') { removeTele(this.tele); this.tele = null; } // si deja de atacar (huye, lo interrumpen), se borra el aviso
    // movimiento
    if (tx !== null && spd > 0) {
      const a = Math.atan2(tx - this.x, tz - this.z);
      if (this.state !== 'wind') this.yaw += angDiff(this.yaw, a) * Math.min(1, dt * 8);
      let nx = this.x + Math.sin(this.yaw) * spd * dt, nz = this.z + Math.cos(this.yaw) * spd * dt;
      if (!isWater(nx, nz) || this.state === 'chase' || this.def.water || this.fly) { this.x = nx; this.z = nz; } else this.t = 0;
      this.walk += dt * spd * 2.2;
    }
    this.x += this.kx * dt; this.z += this.kz * dt; this.kx *= 1 - dt * 8; this.kz *= 1 - dt * 8;
    collide(this, this.r * 0.8);
    this.y = heightAt(this.x, this.z);
    if (this.fly) this.y = Math.max(this.y, -0.9) + (pose === 'wind' || pose === 'leap' ? 0.9 : this.fly) + Math.sin(performance.now() / 300 + this.x) * 0.25;
    // aspecto
    m.group.position.set(this.x, this.y + (pose === 'leap' && !this.fly ? Math.sin((0.45 - this.t) / 0.45 * Math.PI) * 1.2 : 0), this.z);
    m.group.rotation.y = this.yaw;
    placeBlob(this.blob, this.x, this.z, this.fly ? this.y - heightAt(this.x, this.z) : 0, this.alpha > 0.5);
    m.hurt = this.flashT; this.poseN = pose; this.spdN = tx !== null ? spd : 0;
    if (this.human) {
      this.atkT = (this.atkT || 0) - dt;
      const aiming = this.aimN = this.state === 'wind' || (beh === 'gunman' && this.state !== 'wander' && d < this.def.range + 4);
      if (this.state === 'wind' || this.state === 'recover') m.group.rotation.y = this.yaw;
      animHumanoid(m, this.walk * 0.7, Math.min(1, spd / 4), this.atkT > 0 ? 1 - this.atkT / 0.3 : aiming ? 0.99 : -1, false, 0);
    } else animCreature(m, this.walk, Math.min(1, spd / 3), pose);
    flash(m, this.flashT > 0 ? 1 : pose === 'wind' ? 0.45 : 0, this.flashT > 0 ? 0xffffff : 0xff6a20);
    if (this.def.stealth) {
      const want = this.state === 'stalk' ? Math.max(0.12, Math.min(1, (16 - d) / 14)) : 1;
      this.alpha += (want - this.alpha) * Math.min(1, dt * 4);
      for (const mt of m.mats) mt.opacity = this.alpha;
      m.outline.uniforms.opacity.value = this.alpha * this.alpha; m.outline.visible = this.alpha > 0.25;
    }
  }
  dispose() { G.scene.remove(this.model.group); G.scene.remove(this.blob); removeTele(this.tele); }
}

// Forajido del Cañón Rojo: pañuelo rojo en la cara, sombrero y revólver
const OUTLAW = [['#7a4a2a', '#2e2620', '#5a3a26'], ['#4a5a6a', '#3a2a1e', '#2a2420'], ['#8a7a5a', '#1e1816', '#6a2a24']];
function buildOutlaw() {
  const [outfit, felt, vest] = OUTLAW[irnd(0, OUTLAW.length - 1)];
  const m = buildHumanoid({ skin: ['#c68a5e', '#e2b28b', '#8a5a3a'][irnd(0, 2)], outfit, hat: '#b02020', pants: '#3a3027', felt, vest, bandana: 'mask', holster: false });
  setWeapon(m, 'revolver'); m._draw = 0;
  return m;
}
function buildModel(d, type) {
  if (d.model === 'human') return buildOutlaw();
  if (d.model === 'monkey') return buildMonkey(d.color, d.face, d.sc || 0.9);
  if (d.model === 'cat') return buildCat(type);
  if (d.model === 'quad') return buildQuad(d.look);
  if (d.model === 'bug') return buildBug(d.look);
  if (d.model === 'snake') return buildSnake(d.color);
  if (d.model === 'bat') return buildBat(d.color);
  if (d.model === 'frog') return buildFrog(d.color, d.spots);
  return buildCat('pantera');
}

// Guaridas de los animales territoriales (tigre, escorpión, oso, caimán, escarabajo)
export function initCreatures(seed) {
  const r = mulberry32(seed + 404), B = biome(); tigerHomes = [];
  const nearWater = (x, z) => [[4, 0], [-4, 0], [0, 4], [0, -4], [7, 7], [-7, -7]].some(([a, b]) => isWater(x + a, z + b));
  for (let k = 0; tigerHomes.length < 3 && k < 3000; k++) {
    const x = (r() - 0.5) * 190, z = (r() - 0.5) * 190;
    if (Math.hypot(x - STATION_POS.x, z - STATION_POS.z) < 60 || Math.hypot(x - ARENA_POS.x, z - ARENA_POS.z) < 35 || isWater(x, z) || isWall(x, z)) continue;
    if (CREATURES[B.terr].water && !nearWater(x, z) && k < 2500) continue;
    if (tigerHomes.some(h => Math.hypot(h.x - x, h.z - z) < 50)) continue;
    tigerHomes.push({ x, z, alive: false, respawn: 0 });
  }
}
export const getTigerHomes = () => tigerHomes;

export function summonMonkeys(x, z, n, type = 'monoFurioso') {
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.28, c = new Creature(type, x + Math.cos(a) * 4, z + Math.sin(a) * 4, { summoned: true });
    c.state = 'chase'; c.aggro = true; G.creatures.push(c);
  }
}

function spawnSpot(P, hostile) {
  for (let k = 0; k < 8; k++) {
    const a = rnd(0, 6.28), d = rnd(28, 42), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
    if (Math.abs(x) > 110 || Math.abs(z) > 110 || isWater(x, z) || isWall(x, z)) continue;
    if (Math.hypot(x - STATION_POS.x, z - STATION_POS.z) < (hostile ? SPAWN_HOSTILE : SPAWN_OTHER) || Math.hypot(x - ARENA_POS.x, z - ARENA_POS.z) < 28) continue;
    if (G.camp && Math.hypot(x - G.camp.x, z - G.camp.z) < (hostile ? 30 : 14)) continue;
    return { x, z };
  }
  return null;
}

// Botín de un animal abatido (en grupo lo recibe cada jugador)
function loot(type, x, y, z) {
  const P = G.P, d = CREATURES[type]; if (!d) return; const txt = [];
  for (const [k, v] of Object.entries(d.drops)) { P.inv[k] = (P.inv[k] || 0) + v; txt.push(`+${v} ${k}`); }
  const j = Math.round(irnd(d.coin[0], d.coin[1]) * (P.cls === 'cazador' ? 1.5 : 1));
  if (j) { addMoney(j); txt.push(`+${j} ${coinLabel()}`); }
  G.stats.kills++;
  if (txt.length && Math.hypot(P.x - x, P.z - z) < 60) floatText({ x, y: y + 1.2, z }, txt.join('  '), 'good');
}
NET.h.loot = m => loot(m.ty, m.x, m.y, m.z);
// Invitado: la lista de animales llega del anfitrión unas 10 veces por segundo
NET.h.cr = m => {
  if (!NET.guest || G.mode !== 'play') return; const seen = new Set();
  for (const s of m.l) {
    seen.add(s[0]); let c = G.creatures.find(c => c.nid === s[0]);
    if (!c) { if (s[6] === 'dead' || !CREATURES[s[1]]) continue; c = new Creature(s[1], s[2], s[4], { nid: s[0], summoned: !!s[13] }); c.yaw = s[5]; G.creatures.push(c); }
    if (s[6] === 'dead') { if (!c.dead) { c.dead = true; c.deadT = 1.2; } } else c.net = s;
  }
  for (const c of G.creatures) if (!seen.has(c.nid) && !c.dead) c.remove = true;
};
NET.h.noise = m => { if (NET.host) alertNoise(m.x, m.z, m.r); };

export function updateCreatures(dt) {
  if (NET.guest) {
    for (const c of G.creatures) c.puppet(dt);
    for (let i = G.creatures.length - 1; i >= 0; i--) if (G.creatures[i].remove) { G.creatures[i].dispose(); G.creatures.splice(i, 1); }
    return;
  }
  const all = [G.P, ...NET.players()], near = (x, z) => Math.min(...all.map(p => Math.hypot(p.x - x, p.z - z)));
  spawnT -= dt;
  if (spawnT <= 0) {
    spawnT = 1.5;
    const count = t => G.creatures.filter(c => c.type === t && !c.dead).length;
    const B = biome(), night = isNight() && !B.dark, more = 1 + 0.5 * (all.length - 1); // con más jugadores, más fauna
    for (const [t, [day, nightN]] of Object.entries(B.spawn)) {
      const p = all[irnd(0, all.length - 1)], beh = CREATURES[t].beh, hostile = !!HOSTILE[beh], quiet = beh !== 'prey' && toStation(p) < OUTSKIRTS;
      if (count(t) >= Math.ceil((night ? nightN : day) * more * (quiet ? 0.5 : 1)) || (quiet && performance.now() - (lastKill[t] || -1e9) < REST * 1000)) continue;
      const s = spawnSpot(p, hostile); if (s && near(s.x, s.z) > 24) G.creatures.push(new Creature(t, s.x, s.z));
    }
    for (const h of tigerHomes) {
      if (h.respawn > 0) { h.respawn -= 1.5; continue; }
      const alive = G.creatures.some(c => c.home === h && !c.dead), d = near(h.x, h.z);
      if (!alive && d < 55 && d > 20) G.creatures.push(new Creature(B.terr, h.x, h.z, { home: h }));
    }
  }
  for (const c of G.creatures) {
    c.update(dt);
    if (!c.summoned && near(c.x, c.z) > 70) c.remove = true;
  }
  for (let i = G.creatures.length - 1; i >= 0; i--) if (G.creatures[i].remove) { G.creatures[i].dispose(); G.creatures.splice(i, 1); }
  if (NET.host && NET.n > 1) { snapT -= dt; if (snapT <= 0) { snapT = 0.1; NET.send({ t: 'cr', l: G.creatures.map(c => c.snap()) }); } }
}
// Un disparo o una explosión: las fieras cercanas se enteran (las presas huyen, las demás atacan)
export function alertNoise(x, z, r) {
  if (NET.guest) { NET.send({ t: 'noise', x: r1(x), z: r1(z), r }); return; }
  for (const c of G.creatures) {
    if (c.dead || Math.hypot(c.x - x, c.z - z) > r) continue;
    const b = c.def.beh; c.aggro = true;
    if (b === 'thief' || b === 'prey') { c.state = 'flee'; c.t = 5; }
    else if (c.state === 'wander' || c.state === 'stalk') c.state = 'chase';
  }
}
export function clearCreatures() { for (const c of G.creatures) c.dispose(); G.creatures.length = 0; }
