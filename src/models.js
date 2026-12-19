// Modelos low-poly construidos por código
import * as THREE from 'three';
import { toonMat, addOutline, OUTLINE } from './toon.js';

export function mat(color, extra = {}) { return toonMat(color, extra); }
function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z); me.castShadow = true; return me;
}
function pivot(parent, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }

// Fija color de destello (golpe) en todos los materiales de un modelo
export function flash(model, amount, color = 0xff3b2a) {
  for (const m of model.mats) { m.emissive.setHex(color); m.emissiveIntensity = amount; }
}

/* ---------------- Humano (protagonista estilizado) ---------------- */
const UP = new THREE.Vector3(0, 1, 0);
function cyl(rt, rb, h, m, seg = 7) { const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); me.castShadow = true; return me; }
function at(parent, me, x = 0, y = 0, z = 0) { me.position.set(x, y, z); parent.add(me); return me; }
function detail(me) { me.userData.noOutline = true; me.castShadow = false; return me; }
// Tronco de 6 caras con frente plano y algo aplanado
function torsoGeo(rt, rb, h, flat = 0.62) { const g = new THREE.CylinderGeometry(rt, rb, h, 6); g.rotateY(Math.PI / 6); g.scale(1, 1, flat); return g; }

// headwear: 'cowboy' | 'bowler' | 'hat' | 'band' · vest: color del chaleco · bandana: 'neck' | 'mask'
export function buildHumanoid({ skin, outfit, hat, pants = '#3a3027', hair = '#1a1512', headwear = 'band', felt = '#5a3a22', vest = null, bandana = null, mustache = false, badge = false, holster = false, longHair = false }) {
  const g = new THREE.Group();
  const accent = hat || '#c4473a';
  const mSkin = mat(skin), mOut = mat(outfit), mPants = mat(pants), mAcc = mat(accent), mBoot = mat('#2a211b'), mHair = mat(hair);
  const mats = [mSkin, mOut, mPants, mAcc, mBoot, mHair];
  const ink = mat('#17110d'), white = mat('#f7f3ea'), under = mat('#2a2a30');

  // cadera (pivote principal del cuerpo)
  const HIP = 0.95, body = pivot(g, 0, HIP, 0);
  at(body, new THREE.Mesh(torsoGeo(0.21, 0.19, 0.2, 0.72), mPants), 0, 0, 0).castShadow = true;
  // columna y torso en V
  const spine = pivot(body, 0, 0.06, 0);
  at(spine, new THREE.Mesh(torsoGeo(0.3, 0.2, 0.48), mOut), 0, 0.34, 0).castShadow = true;
  at(spine, new THREE.Mesh(torsoGeo(0.2, 0.2, 0.14), mOut), 0, 0.06, 0);
  const vneck = detail(at(spine, new THREE.Mesh(new THREE.CircleGeometry(0.1, 3), under), 0, 0.51, 0.158)); vneck.rotation.z = -Math.PI / 2; vneck.scale.set(1.1, 0.8, 1);
  // fajín con colas
  at(spine, new THREE.Mesh(torsoGeo(0.215, 0.215, 0.08, 0.66), mAcc), 0, 0.0, 0);
  const sash = pivot(spine, 0.12, -0.02, 0.1);
  at(sash, new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.02), mAcc), 0, -0.1, 0);
  at(sash, new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.02), mAcc), 0.05, -0.08, 0.01).rotation.z = 0.25;
  // cuello y cabeza
  at(spine, cyl(0.06, 0.07, 0.14, mSkin), 0, 0.62, 0);
  const head = pivot(spine, 0, 0.66, 0); head.scale.setScalar(1.1);
  const sk = new THREE.SphereGeometry(0.2, 12, 9), sp = sk.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const y = sp.getY(i), k = y < 0 ? 1 + y * 1.6 : 1;
    sp.setX(i, sp.getX(i) * k * 0.92); sp.setZ(i, sp.getZ(i) * (y < 0 ? 1 + y * 0.7 : 1)); sp.setY(i, y * 1.12);
  }
  sk.computeVertexNormals();
  at(head, new THREE.Mesh(sk, mSkin), 0, 0.2, 0).castShadow = true;
  // cara
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    eyes.push(detail(at(head, new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.03), white), s * 0.077, 0.195, 0.176)));
    eyes.push(detail(at(head, new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.066, 0.02), ink), s * 0.068, 0.192, 0.188)));
    eyes.push(detail(at(head, new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.01), white), s * 0.058, 0.21, 0.2)));
    const brow = detail(at(head, new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.03), mHair), s * 0.078, 0.258, 0.172)); brow.rotation.z = s * -0.22; brow.userData.s = s; brows.push(brow);
    at(head, new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.075, 0.055), mSkin), s * 0.178, 0.19, -0.01).castShadow = true; // orejas
  }
  const nose = detail(at(head, new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 4), mSkin), 0, 0.155, 0.2)); nose.rotation.x = -0.35;
  const mouth = detail(at(head, new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.013, 0.02), ink), 0.008, 0.085, 0.178)); mouth.rotation.z = 0.12;
  const scar = mat('#a24a3c');
  detail(at(head, new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.011, 0.01), scar), -0.1, 0.14, 0.168)).rotation.set(0, -0.5, 0.7);
  detail(at(head, new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.011, 0.01), scar), -0.1, 0.14, 0.169)).rotation.set(0, -0.5, -0.7);
  // pelo: rapado por los lados y detrás, algo de pelo arriba
  const skullCap = (theta, tilt, grow) => {
    const geo = new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, theta); geo.rotateX(tilt);
    const q = geo.attributes.position;
    for (let i = 0; i < q.count; i++) { // misma forma que el cráneo
      const y = q.getY(i), k = y < 0 ? 1 + y * 1.6 : 1;
      q.setX(i, q.getX(i) * k * 0.92 * grow); q.setZ(i, q.getZ(i) * (y < 0 ? 1 + y * 0.7 : 1) * grow); q.setY(i, y * 1.12 * grow);
    }
    geo.computeVertexNormals(); return geo;
  };
  at(head, new THREE.Mesh(skullCap(1.9, -0.55, 1.06), mHair), 0, 0.2, 0).castShadow = true;
  const hairBack = pivot(head, 0, 0.26, -0.14);
  // pelo de anime: grandes puntas hacia arriba y a los lados, mechones sobre la frente
  const spike = (par, theta, phi, len, rad, bend) => {
    const d = new THREE.Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
    const axis = d.clone().add(bend).normalize();
    const me = new THREE.Mesh(new THREE.ConeGeometry(rad * 1.35, len * (len > 0.15 ? 0.35 : 1), 5), mHair); me.castShadow = true;
    me.quaternion.setFromUnitVectors(UP, axis);
    me.position.set(d.x * 0.17, d.y * 0.2 + 0.2, d.z * 0.18).addScaledVector(axis, len * (len > 0.15 ? 0.35 : 1) * 0.38);
    if (par !== head) me.position.sub(par.position);
    par.add(me); return me;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const hatted = headwear === 'cowboy' || headwear === 'bowler';
  spike(head, -0.2, 0.5, 0.13, 0.06, V(-0.2, -1.5, 0.7));      // un mechón en la frente
  if (!hatted) {
    for (const th of [0.9, -0.9]) spike(head, th, 0.55, 0.36, 0.1, V(Math.sign(th) * 0.4, 0.9, -0.1));   // delante arriba
    for (const th of [0.35, -0.35, Math.PI]) spike(head, th, 0.15, 0.42, 0.11, V(0, 0.6, -0.5));         // coronilla
    for (const th of [1.7, -1.7]) spike(head, th, 0.45, 0.4, 0.1, V(Math.sign(th) * 0.5, 0.6, -0.3));    // arriba a los lados
    for (const th of [2.4, -2.4]) spike(head, th, 0.7, 0.38, 0.1, V(Math.sign(th) * 0.3, 0.4, -0.6));    // detrás arriba
  }
  for (const th of [1.45, -1.45]) spike(head, th, 1.0, 0.34, 0.095, V(Math.sign(th) * 0.4, 0.15, -0.25)); // lados
  for (const o of [-0.5, 0, 0.5]) spike(hairBack, Math.PI + o, 1.1, 0.3, 0.095, V(o * 0.6, -0.3, -0.7)); // nuca
  if (longHair) for (const o of [-0.13, 0, 0.13]) { const lk = at(hairBack, new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.07), mHair), o, -0.3, -0.06); lk.rotation.x = 0.15; lk.castShadow = true; }
  // sombrero (solo el mercader)
  let tails = null;
  if (headwear === 'hat') {
    at(head, new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.05, 10), mAcc), 0, 0.4, 0);
    at(head, new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 10), mAcc), 0, 0.49, 0);
  }
  const mFelt = mat(felt); mats.push(mFelt);
  if (headwear === 'cowboy') {
    // sombrero vaquero: ala ancha con los lados levantados, copa con hendidura y cinta de color
    const brim = new THREE.CylinderGeometry(0.42, 0.42, 0.035, 18, 1), bp = brim.attributes.position;
    for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i); bp.setY(i, bp.getY(i) + (Math.abs(x) / 0.42) ** 2.2 * 0.11 - (z / 0.42) * 0.02); }
    brim.scale(1, 1, 1.12); brim.computeVertexNormals();
    at(head, new THREE.Mesh(brim, mFelt), 0, 0.37, -0.01).castShadow = true;
    const crown = new THREE.CylinderGeometry(0.17, 0.215, 0.24, 10), cp = crown.attributes.position;
    for (let i = 0; i < cp.count; i++) { const y = cp.getY(i), x = cp.getX(i); if (y > 0.1) cp.setY(i, y - (1 - Math.abs(x) / 0.17) * 0.05); }
    crown.scale(1, 1, 0.9); crown.computeVertexNormals();
    at(head, new THREE.Mesh(crown, mFelt), 0, 0.5, -0.01).castShadow = true;
    at(head, new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.218, 0.05, 10).scale(1, 1, 0.9), mAcc), 0, 0.41, -0.01);
  }
  if (headwear === 'bowler') {
    const brim = new THREE.CylinderGeometry(0.3, 0.3, 0.03, 16), bp = brim.attributes.position;
    for (let i = 0; i < bp.count; i++) { const x = bp.getX(i); bp.setY(i, bp.getY(i) + (Math.abs(x) / 0.3) ** 2 * 0.05); }
    brim.computeVertexNormals();
    at(head, new THREE.Mesh(brim, mFelt), 0, 0.38, 0).castShadow = true;
    at(head, new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1), mFelt), 0, 0.39, 0).castShadow = true;
    at(head, new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.045, 12), mAcc), 0, 0.41, 0);
  }
  if (mustache) {
    for (const sd of [-1, 1]) { const mu = detail(at(head, new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.03), mHair), sd * 0.045, 0.11, 0.19)); mu.rotation.z = sd * -0.35; }
  }
  if (bandana === 'mask') {
    at(head, new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.13, 0.05), mAcc), 0, 0.1, 0.165);
    const tri = at(head, new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 3), mAcc), 0, 0.0, 0.17); tri.rotation.set(Math.PI, Math.PI / 6, 0); tri.scale.z = 0.35;
  }
  // brazos con codo
  const arm = (side) => {
    const sh = pivot(spine, side * 0.33, 0.5, 0);
    at(sh, new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 5), mOut));
    at(sh, cyl(0.088, 0.075, 0.16, mOut), 0, -0.07, 0);
    at(sh, cyl(0.066, 0.058, 0.2, mSkin), 0, -0.2, 0);
    const el = pivot(sh, 0, -0.3, 0);
    at(el, cyl(0.058, 0.05, 0.24, mSkin), 0, -0.11, 0);
    at(el, cyl(0.064, 0.064, 0.06, mAcc), 0, -0.2, 0);
    const hand = pivot(el, 0, -0.27, 0.01);
    at(hand, new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.1), mSkin), 0, -0.02, 0);
    return { sh, el, hand };
  };
  const L = arm(-1), R = arm(1);
  // piernas con rodilla
  const leg = (side) => {
    const hp = pivot(body, side * 0.11, -0.05, 0);
    at(hp, cyl(0.105, 0.085, 0.42, mPants), 0, -0.2, 0);
    const kn = pivot(hp, 0, -0.42, 0);
    at(kn, cyl(0.088, 0.068, 0.36, mPants), 0, -0.17, 0);
    const an = pivot(kn, 0, -0.38, 0);
    at(an, new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.25), mBoot), 0, -0.035, 0.045);
    return { hp, kn, an };
  };
  const LL = leg(-1), LR = leg(1);
  if (vest) {
    // chaleco abierto: se ve la camisa por delante, con botones
    const mVest = mat(vest); mats.push(mVest);
    at(spine, new THREE.Mesh(torsoGeo(0.315, 0.215, 0.44, 0.66), mVest), 0, 0.33, 0).castShadow = true;
    at(spine, new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.4, 0.03), mOut), 0, 0.33, 0.158);
    for (const y of [0.22, 0.32, 0.42]) for (const sd of [-1, 1]) detail(at(spine, new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.02), mat('#d9b44a')), sd * 0.075, y, 0.165));
  }
  if (bandana === 'neck') {
    at(spine, new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.07, 8), mAcc), 0, 0.57, 0);
    const tri = at(spine, new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.17, 3), mAcc), 0, 0.5, 0.1); tri.rotation.set(Math.PI + 0.35, Math.PI / 6, 0); tri.scale.z = 0.4;
  }
  if (badge) { // estrella de sheriff
    const star = at(spine, new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 5), mat('#f0c84a', { emissive: 0x806020, emissiveIntensity: 0.4 })), -0.12, 0.42, 0.17); star.rotation.x = Math.PI / 2;
  }
  let holsterGun = null;
  if (holster) {
    // cinturón canana con balas y funda en la cadera derecha
    const mBelt = mat('#4a3020'), brass = mat('#d9a441');
    at(body, new THREE.Mesh(torsoGeo(0.228, 0.235, 0.075, 0.74), mBelt), 0, -0.02, 0).rotation.z = -0.08;
    for (let i = 0; i < 6; i++) detail(at(body, new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.025), brass), -0.15 + i * 0.05, -0.02, 0.17));
    const hol = pivot(body, 0.24, -0.1, 0.02);
    at(hol, new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.12), mBelt), 0, -0.06, 0).castShadow = true;
    holsterGun = pivot(hol, 0, 0.06, 0.03);
    at(holsterGun, new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.07), mat('#6a4524')), 0, 0.03, -0.02).rotation.x = -0.35;
    at(holsterGun, new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.08), mat('#5a5f66')), 0, -0.02, 0.02);
  }
  g.traverse(o => { if (o.isMesh && !o.userData.noOutline) o.castShadow = true; });
  const outline = addOutline(g, OUTLINE.hero, true);
  return {
    group: g, body, torso: spine, spine, head, hairBack, tails, sash, HIP,
    armL: L.sh, armR: R.sh, elbowL: L.el, elbowR: R.el, handR: R.hand, handL: L.hand,
    legL: LL.hp, legR: LR.hp, kneeL: LL.kn, kneeR: LR.kn, ankleL: LL.an, ankleR: LR.an,
    mats, weapon: null, outline, holsterGun, eyes, brows, sw: { hair: 0, hairV: 0, tail: 0, tailV: 0 },
  };
}

// Bandas que muestran el nivel de mejora del arma: [altura, ancho] por arma
const BAND = { garrote: [0.62, 0.12], lanza: [1.45, 0.1], hacha: [0.5, 0.09], pala: [0.95, 0.09], machete: [0.22, 0.1], arco: [0.1, 0.09] };
export function buildWeapon(id, lvl = 1) {
  const g = new THREE.Group();
  const glow = lvl >= 3 ? { emissive: 0x2fbf6a, emissiveIntensity: 0.45 } : {};
  const metal = mat(lvl >= 3 ? '#9fd8b4' : '#7d868c', glow);
  const wood = mat('#8a5a2b'), dark = mat('#2a2233', lvl >= 3 ? glow : { emissive: 0x2a1a44, emissiveIntensity: 0.3 }), stone = mat(lvl >= 3 ? '#9fd8b4' : lvl >= 2 ? '#a9aaa4' : '#8d8d86', glow);
  if (id === 'garrote') { g.add(box(0.08, 0.9, 0.08, wood, 0, 0.35, 0)); g.add(box(0.18, 0.3, 0.18, mat('#6a4524'), 0, 0.8, 0)); }
  else if (id === 'lanza') { g.add(box(0.06, 1.8, 0.06, wood, 0, 0.6, 0)); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 4), stone); tip.position.y = 1.62; g.add(tip); }
  else if (id === 'hacha') {
    g.add(box(0.055, 0.8, 0.055, wood, 0, 0.32, 0));
    g.add(box(0.07, 0.16, 0.24, stone, 0, 0.64, 0.1));
    g.add(box(0.05, 0.2, 0.05, stone, 0, 0.64, 0.23));
  }
  else if (id === 'pala') {
    g.add(box(0.05, 1.15, 0.05, wood, 0, 0.45, 0));
    g.add(box(0.2, 0.05, 0.05, wood, 0, -0.12, 0));
    g.add(box(0.24, 0.3, 0.035, metal, 0, 1.14, 0));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 4), metal); tip.rotation.y = Math.PI / 4; tip.scale.z = 0.2; tip.rotation.x = Math.PI; tip.position.y = 1.34; g.add(tip);
  }
  else if (id === 'machete') { g.add(box(0.06, 0.22, 0.08, wood, 0, 0.05, 0)); g.add(box(0.03, 0.75, 0.14, dark, 0, 0.55, 0.02)); }
  else if (id === 'arco') {
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 4, 10, Math.PI * 0.9), wood);
    c.rotation.z = Math.PI / 2 + Math.PI * 0.05; c.position.y = 0.1; g.add(c);
    g.add(box(0.01, 1.05, 0.01, mat('#e9e2d0'), -0.0, 0.1, 0));
  }
  else if (id === 'revolver') {
    // tras girar el arma: +y = hacia delante, +z = hacia abajo (la culata baja desde el cañón)
    const grip = mat('#6a4524'), steel = mat(lvl >= 3 ? '#9fd8b4' : '#5a5f66', glow);
    g.add(box(0.055, 0.08, 0.17, grip, 0, -0.02, 0.02));
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 6), steel); cyl.position.set(0, 0.07, -0.1); g.add(cyl);
    g.add(box(0.04, 0.3, 0.045, steel, 0, 0.22, -0.11));
    g.add(box(0.03, 0.06, 0.03, steel, 0, 0.0, -0.13));
  }
  else if (id === 'escopeta' || id === 'rifle') {
    const rifle = id === 'rifle', steel = mat('#4a4f56'), stockM = mat(rifle ? '#7a4a24' : '#8a5a2b');
    g.add(box(0.07, 0.42, 0.12, stockM, 0, -0.26, 0.03));
    g.add(box(0.06, 0.18, 0.08, steel, 0, 0.05, -0.04));
    g.add(box(0.06, 0.05, 0.12, stockM, 0, -0.04, 0.06));
    const len = rifle ? 1.0 : 0.72;
    for (const x of rifle ? [0] : [-0.028, 0.028]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, len, 6), steel); b.position.set(x, 0.12 + len / 2, -0.07); g.add(b); }
    g.add(box(0.07, len * 0.45, 0.06, stockM, 0, 0.3, -0.03));
    if (rifle) { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 6), mat('#2a2a30')); sc.position.set(0, 0.2, -0.15); g.add(sc); }
  }
  else if (id === 'dinamita') {
    const red = mat('#c4342a'), tie = mat('#e8dcc0');
    for (const [x, z] of [[-0.035, 0], [0.035, 0], [0, -0.06]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 6), red); c.position.set(x, 0.08, z); g.add(c); }
    g.add(box(0.12, 0.03, 0.11, tie, 0, 0.08, -0.02));
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 4), mat('#2a2a2a')); fuse.position.set(0, 0.25, -0.02); g.add(fuse);
  }
  if (lvl >= 2 && BAND[id]) { // nivel 2: banda de bronce · nivel 3: bandas de jade brillante
    const [y, w] = BAND[id], bm = mat(lvl >= 3 ? '#4fbf7a' : '#c08a3e', glow);
    if (id === 'arco') g.add(box(w, 0.16, w, bm, 0, y, 0));
    else { g.add(box(w, 0.06, w, bm, 0, y, 0)); if (lvl >= 3) g.add(box(w, 0.06, w, bm, 0, y - 0.12, 0)); }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  addOutline(g, OUTLINE.hero);
  g.rotation.x = Math.PI / 2; // apunta hacia delante desde la mano
  return g;
}

export function setWeapon(model, id, lvl = 1) {
  const changed = model.weaponId !== undefined && model.weaponId !== id;
  if (model.weapon) { model.weapon.parent.remove(model.weapon); model.weapon = null; }
  model.weaponId = id;
  if (changed && id && id !== 'punos') model._draw = 1;
  if (id && id !== 'punos') {
    model.weapon = buildWeapon(id, lvl);
    if (id === 'arco') { model.weapon.rotation.set(0, 0, 0); model.handL.add(model.weapon); model.weapon.userData.left = true; }
    else {
      // armas largas: sujetas de pie, como un bastón
      if (id === 'lanza') { model.weapon.rotation.set(0.12, 0, 0); model.weapon.position.set(0, -0.6, 0.07); }
      if (id === 'pala') { model.weapon.rotation.set(Math.PI + 0.12, 0, 0); model.weapon.position.set(0, 0.44, 0.07); }
      model.handR.add(model.weapon);
    }
  }
}

// Armadura visible sobre el personaje
export function setArmor(model, id) {
  if (model.armor) { for (const p of model.armor) p.parent.remove(p); model.armor = null; }
  if (model.armorMats) { model.mats = model.mats.filter(m => !model.armorMats.includes(m)); model.armorMats = null; }
  if (!id) return;
  const parts = [], add = (parent, me, x, y, z) => { me.position.set(x, y, z); me.castShadow = true; parent.add(me); parts.push(me); return me; };
  const main = mat({ piel: '#8a5a35', cuero: '#6b4226', hueso: '#e8e0cc' }[id]);
  const trim = mat(id === 'hueso' ? '#b8ad94' : id === 'cuero' ? '#a87444' : '#5e3b22');
  // peto
  add(model.spine, new THREE.Mesh(torsoGeo(0.315, 0.225, id === 'piel' ? 0.34 : 0.42, 0.66), main), 0, id === 'piel' ? 0.38 : 0.34, 0);
  if (id === 'cuero') { const wood = mat('#a06c3a'); for (const x of [-0.1, 0.1]) add(model.spine, new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.04), wood), x, 0.4, 0.16); }
  if (id === 'hueso') for (const y of [0.26, 0.36, 0.46]) add(model.spine, new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.04), trim), 0, y, 0.165);
  // hombreras
  for (const sh of [model.armL, model.armR]) {
    const side = sh === model.armR ? 1 : -1;
    add(sh, new THREE.Mesh(new THREE.SphereGeometry(id === 'piel' ? 0.1 : 0.12, 7, 5, 0, Math.PI * 2, 0, 1.7), id === 'cuero' ? trim : main), 0, 0.02, 0);
    if (id === 'hueso') { const sp = add(sh, new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 5), trim), side * 0.05, 0.14, 0); sp.rotation.z = -side * 0.5; }
  }
  // faldón (media y pesada)
  if (id !== 'piel') for (const x of [-0.12, 0, 0.12]) add(model.body, new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.03), trim), x, -0.08, 0.16);
  for (const p of parts) addOutline(p, OUTLINE.hero);
  model.armor = parts; model.armorMats = [main, trim]; model.mats.push(main, trim);
}

// a: fase de paso, sp: 0..1 velocidad, atk: 0..1 progreso de golpe (o -1), heavy: bool, roll: 0..1
// Animación por capas: andar/reposo, ataque, salto, aterrizaje y voltereta se mezclan con pesos suaves,
// y al final cada articulación se suaviza para que nunca haya saltos bruscos de postura.
function spring(sw, k, target, dt, stiff = 60, damp = 7) {
  sw[k + 'V'] += ((target - sw[k]) * stiff - sw[k + 'V'] * damp) * dt; sw[k] += sw[k + 'V'] * dt;
}
const smooth = x => x * x * (3 - 2 * x);
const approach = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
const lerp = (a, b, t) => a + (b - a) * t;
// curva por fotogramas clave con transiciones suaves: keys = [[t, v], ...]
function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) { const [t0, v0] = keys[i - 1]; return lerp(v0, v1, smooth((t - t0) / (t1 - t0))); }
  }
  return keys[keys.length - 1][1];
}
const T4 = (v, a = 0.35, b = 0.6) => [[0, v[0]], [a, v[1]], [b, v[2]], [1, v[3]]];
const LONG = { lanza: 1, pala: 1 };
const GUNM = { revolver: 1, escopeta: 2, rifle: 2 }; // 2 = a dos manos
// muñeca: ángulo de la hoja (0 = hacia delante, π/2 = hacia arriba) → giro de la mano
const wristFor = (id, beta, arm, elbow) => (LONG[id] ? Math.PI / 2 - 0.12 - beta : -beta) - arm - elbow;

export function animHumanoid(m, a, sp, atk, heavy, roll, air = 0) {
  const now = performance.now() / 1000, dt = Math.min(0.05, now - (m._last || now)); m._last = now;
  const wid = m.weaponId || 'punos', bow = wid === 'arco', gun = GUNM[wid] || 0, armed = !!m.weapon && !bow, long = !!LONG[wid];
  // --- pesos suavizados ---
  if (m._run === undefined) Object.assign(m, { _run: 0, _turn: 0, _acc: 0, _wAtk: 0, _wAir: 0, _land: 0, _atkLast: 0, _heavyLast: false, _yaw: m.group.rotation.y, _airPrev: 0, _draw: m._draw || 0, _dF: 1, _dS: 0, _wSwim: 0, _seedB: Math.random() });
  const prevRun = m._run;
  m._run = approach(m._run, Math.min(1, sp), sp > m._run ? 7 : 9, dt);
  const r = m._run, idle = 1 - r;
  if (dt > 0) {
    m._acc = approach(m._acc, (r - prevRun) / dt, 6, dt);
    const yaw = m.group.rotation.y; let dy = yaw - m._yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; m._yaw = yaw;
    m._turn = approach(m._turn, Math.max(-8, Math.min(8, dy / dt)), 8, dt);
  }
  if (atk >= 0) { m._atkLast = atk; m._heavyLast = heavy; }
  m._wAtk = approach(m._wAtk, atk >= 0 ? 1 : 0, atk >= 0 ? 40 : 9, dt);
  m._wAir = approach(m._wAir, air ? 1 : 0, air ? 14 : 22, dt);
  if (m._airPrev && !air && roll <= 0) m._land = 1;
  m._airPrev = air; m._land = Math.max(0, m._land - dt * 3.2);
  m._draw = Math.max(0, m._draw - dt / 0.42);

  const s = Math.sin(a), c = Math.cos(a), br = Math.sin(now * 2.1), ws = Math.sin(now * 0.55);
  // dirección del paso: F = hacia delante (1) o atrás (-1), S = de lado. Así no "corre de frente" al moverse de lado o retroceder
  m._dF = approach(m._dF, m.dirF ?? 1, 10, dt); m._dS = approach(m._dS, m.dirS ?? 0, 10, dt);
  const F = m._dF, S = m._dS, stride = 0.8 * (0.5 + 0.5 * Math.abs(F)), cK = c * Math.max(-1, Math.min(1, F * 3));
  // --- capa 1: andar / correr / reposo ---
  const P = {
    by: m.HIP + r * (0.035 * Math.cos(2 * a) - 0.03) - br * 0.005 * idle, bx: 0.025 * ws * idle, bz: 0,
    brx: 0, bry: -s * 0.16 * r, brz: c * 0.05 * r + 0.035 * ws * idle,
    sx: (0.1 * r + 0.1 * r * r) * F + br * 0.018 * idle, sy: s * 0.3 * r, sz: -c * 0.04 * r - 0.03 * ws * idle,
    hx: 0, hy: 0, hz: 0,
    lL: s * stride * r - 0.04 * idle * (1 + ws), lR: -s * stride * r - 0.04 * idle * (1 - ws),
    kL: r * (0.15 + 1.2 * ((1 - cK) / 2) ** 2) + idle * (0.06 + 0.1 * (1 - ws) / 2),
    kR: r * (0.15 + 1.2 * ((1 + cK) / 2) ** 2) + idle * (0.06 + 0.1 * (1 + ws) / 2),
    nL: -0.28 * r * ((1 + s) / 2) ** 2 + 0.25 * r * ((1 - s) / 2) ** 3, nR: -0.28 * r * ((1 - s) / 2) ** 2 + 0.25 * r * ((1 + s) / 2) ** 3,
    uLX: -s * 0.75 * r + br * 0.03 * idle, uLZ: -0.1 - 0.06 * idle - 0.06 * r,
    uRX: s * 0.75 * r - br * 0.03 * idle, uRZ: 0.1 + 0.06 * idle + 0.06 * r,
    eL: -(0.3 + 0.95 * r) - 0.3 * r * ((1 - s) / 2) ** 2, eR: -(0.3 + 0.95 * r) - 0.3 * r * ((1 + s) / 2) ** 2,
    wL: 0, wR: 0, lLz: 0, lRz: 0,
  };
  // paso lateral: las piernas se abren y se cierran, y el cuerpo se inclina hacia donde va
  { const open = 0.32 * Math.abs(S) * r * (0.5 + 0.5 * s); P.lLz = -open; P.lRz = open; P.brz -= 0.1 * S * r; }
  // inclinarse al acelerar y al girar; la cabeza mira hacia el giro
  P.sx += Math.max(-0.15, Math.min(0.2, m._acc * 0.07));
  P.brz += Math.max(-0.22, Math.min(0.22, -m._turn * 0.045)) * (0.3 + r);
  P.hy += Math.max(-0.3, Math.min(0.3, m._turn * 0.06));
  // en reposo mira a su alrededor de vez en cuando
  P.hy += idle * 0.3 * Math.sin(now * 0.31) * Math.max(0, Math.sin(now * 0.13));
  // llevar el arma: antebrazo levantado y la hoja apoyada hacia el hombro
  if (gun === 1) { P.uRX = s * 0.3 * r; P.eR = -0.35 - 0.3 * r; P.uRZ = 0.14; P.wR = wristFor(wid, -1.0, P.uRX, P.eR); }
  else if (gun === 2) { // a dos manos, cañón hacia abajo y delante
    P.uRX = -0.3 + s * 0.1 * r; P.eR = -0.95; P.uRZ = 0.12; P.wR = wristFor(wid, -0.35, P.uRX, P.eR);
    P.uLX = -0.75 + s * 0.1 * r; P.eL = -1.15; P.uLZ = 0.4;
  } else if (armed) {
    if (long) { P.uRX = 0.05 + s * 0.3 * r; P.eR = -0.55 - 0.2 * r; P.uRZ = 0.16; }
    else { P.uRX = 0.08 + s * 0.35 * r; P.eR = -1.15 - 0.15 * r; P.uRZ = 0.2; }
    P.wR = wristFor(wid, long ? 1.45 - 0.15 * r : 1.95 + 0.15 * r, P.uRX, P.eR);
  } else if (bow) { P.eL = -0.45 - 0.6 * r; P.uLX = -s * 0.5 * r - 0.1; P.wL = 0.2; }
  else if (r > 0.3) { P.eL -= 0.2 * r; P.eR -= 0.2 * r; } // puños: brazos más recogidos al correr

  // --- capa 2: ataque ---
  if (m._wAtk > 0.001) {
    const t = m._atkLast, hv = m._heavyLast, A = { ...P }, standing = r < 0.35;
    if (gun) {
      // apuntar y disparar: retroceso al principio y la mano vuelve a su sitio
      const kick = Math.max(0, 1 - t / 0.45) ** 2 * (gun === 2 ? 1.3 : 1);
      if (gun === 1) {
        A.uRX = -1.5 - 0.35 * kick; A.eR = -0.05; A.uRZ = 0.02;
        A.uLX = -1.32; A.eL = -0.4; A.uLZ = 0.48;
        A.sy = -0.12; A.sx = 0.04 - 0.08 * kick;
        A.wR = wristFor(wid, 0.45 * kick, A.uRX, A.eR); A.wL = 0;
      } else {
        A.uRX = -1.15 + 0.15 * kick; A.eR = -1.0; A.uRZ = 0.25;
        A.uLX = -1.45 - 0.2 * kick; A.eL = -0.25; A.uLZ = 0.5;
        A.sy = 0.25; A.sx = 0.02 - 0.15 * kick; A.hz = 0.12; A.bz -= 0.05 * kick;
        A.wR = wristFor(wid, 0.3 * kick, A.uRX, A.eR); A.wL = 0;
      }
    } else if (wid === 'dinamita') {
      // lanzar por encima del hombro
      const K = v => kf(t, T4(v, 0.4, 0.6));
      A.uRX = K([-0.6, -2.7, -0.7, -0.4]); A.eR = K([-1.0, -1.5, -0.1, -0.6]); A.uRZ = K([0.2, 0.35, 0.1, 0.15]);
      A.uLX = K([-0.3, -1.0, -0.2, -0.2]); A.uLZ = K([-0.2, -0.5, -0.1, -0.15]);
      A.sy = K([0, 0.5, -0.45, -0.1]); A.sx = K([0, -0.2, 0.3, 0.1]);
      if (standing) { A.lR = K([0, -0.3, -0.4, -0.2]); A.lL = K([0, 0.2, 0.3, 0.15]); A.kL = K([0.1, 0.3, 0.4, 0.2]); }
    } else if (bow) {
      const p = smooth(Math.min(1, t / 0.25)), rel = t > 0.7 ? smooth((t - 0.7) / 0.3) : 0;
      A.uLX = -1.55 * p; A.uLZ = -0.05; A.eL = -0.05; A.wL = 0;
      A.uRX = -1.5 * p + 0.3 * rel; A.uRZ = 0.25; A.eR = -1.6 * p + 0.5 * rel; A.sy = -0.4 * p; A.hy = 0.35 * p; A.sx = 0.05;
    } else if (hv) {
      // golpe fuerte: por encima de la cabeza con las dos manos
      const K = v => kf(t, T4(v, 0.45, 0.62));
      A.uRX = K([-0.6, -2.95, 0.55, 0.1]); A.eR = K([-1.1, -0.55, -0.1, -0.45]); A.uRZ = K([0.2, 0.08, 0.0, 0.1]);
      A.uLX = A.uRX; A.eL = A.eR; A.uLZ = K([-0.2, -0.08, 0.0, -0.1]);
      A.sx = K([0.05, -0.32, 0.6, 0.35]); A.sy = K([0, 0.25, -0.1, 0]); A.hx = K([0, 0.2, -0.35, -0.2]);
      A.wR = K([-0.3, -0.7, 0.25, 0]);
      if (long) A.wR = wristFor(wid, K([1.4, 2.6, -0.5, 0]), A.uRX, A.eR);
      if (standing) {
        A.by += K([0, 0.03, -0.17, -0.1]); A.bz = K([0, -0.04, 0.14, 0.1]);
        A.lR = K([0, -0.2, -0.55, -0.45]); A.lL = K([0, 0.15, 0.45, 0.4]); A.kR = K([0.1, 0.2, 0.45, 0.4]); A.kL = K([0.1, 0.3, 0.75, 0.65]);
      }
    } else if (long) {
      // lanza / pala: estocada hacia delante
      const K = v => kf(t, T4(v, 0.35, 0.55));
      A.uRX = K([-0.4, 0.45, -1.45, -0.6]); A.eR = K([-0.9, -1.75, -0.05, -0.8]); A.uRZ = K([0.15, 0.3, 0.05, 0.15]);
      A.wR = wristFor(wid, K([1.4, 0.2, -0.05, 0.5]), A.uRX, A.eR);
      A.uLX = K([-0.5, -0.9, -1.3, -0.7]); A.eL = K([-1.2, -0.9, -0.3, -0.9]); A.uLZ = K([-0.2, -0.3, 0.05, -0.15]);
      A.sy = K([0, 0.55, -0.45, -0.1]); A.sx = K([0.05, -0.05, 0.3, 0.12]);
      if (standing) { A.bz = K([0, -0.06, 0.2, 0.1]); A.lR = K([0, -0.3, -0.5, -0.35]); A.lL = K([0, 0.2, 0.35, 0.25]); A.kL = K([0.1, 0.35, 0.5, 0.35]); A.by += K([0, -0.02, -0.07, -0.04]); }
    } else if (!armed) {
      // puñetazo: directo con giro de hombros, la otra mano en guardia
      const K = v => kf(t, T4(v, 0.3, 0.5)), va = m.atkVar || 0;
      if (va === 1) { // segundo golpe: directo de izquierda
        A.uLX = K([-0.5, -0.85, -1.55, -0.6]); A.eL = K([-1.6, -2.1, -0.05, -1.4]); A.uLZ = K([-0.12, -0.25, -0.05, -0.12]);
        A.uRX = -1.0; A.eR = -2.0; A.uRZ = 0.3;
        A.sy = K([0, -0.4, 0.5, 0.1]); A.sx = K([0.05, 0.0, 0.25, 0.1]);
      } else { // derechazo (el tercero, con más giro de cuerpo)
        const tw = va === 2 ? 1.4 : 1;
        A.uRX = K([-0.5, -0.85, -1.55, -0.6]); A.eR = K([-1.6, -2.1, -0.05, -1.4]); A.uRZ = K([0.12, 0.25, 0.05, 0.12]);
        A.uLX = -1.0; A.eL = -2.0; A.uLZ = -0.3;
        A.sy = K([0, 0.4 * tw, -0.5 * tw, -0.1]); A.sx = K([0.05, 0.0, 0.25 * tw, 0.1]);
      }
      if (standing) { A.bz = K([0, -0.03, 0.12, 0.05]); A.lR = K([0, -0.15, -0.35, -0.2]); A.lL = K([0, 0.1, 0.25, 0.15]); A.kL = K([0.1, 0.2, 0.35, 0.2]); }
    } else {
      // tajo en diagonal: carga atrás, corta cruzando el cuerpo y acompaña el golpe
      const K = v => kf(t, T4(v, 0.35, 0.6)), va = m.atkVar || 0;
      if (va === 1) { // revés: el arma cruza de izquierda a derecha
        A.uRX = K([-0.6, -1.5, -1.25, -0.4]); A.uRZ = K([0.2, -0.75, 0.95, 0.2]); A.eR = K([-1.1, -1.35, -0.1, -0.8]);
        A.wR = K([-0.3, -0.9, -0.1, 0]);
        A.uLX = K([-0.4, -0.3, -0.6, -0.3]); A.eL = K([-1.3, -1.2, -1.4, -1.2]); A.uLZ = K([-0.3, -0.2, -0.5, -0.25]);
        A.sy = K([0, -0.5, 0.6, 0.15]); A.sx = K([0.05, 0.0, 0.15, 0.08]); A.bry = K([0, -0.15, 0.22, 0.05]);
      } else if (va === 2) { // remate: tajo alto de arriba abajo
        A.uRX = K([-0.6, -2.75, 0.2, -0.3]); A.uRZ = K([0.2, 0.15, -0.05, 0.15]); A.eR = K([-1.1, -0.9, -0.1, -0.7]);
        A.wR = K([-0.3, -0.7, 0.3, 0]);
        A.uLX = K([-0.4, -1.2, -0.1, -0.3]); A.eL = K([-1.3, -0.8, -0.9, -1.2]); A.uLZ = K([-0.3, -0.15, -0.2, -0.25]);
        A.sy = K([0, 0.3, -0.25, 0]); A.sx = K([0.05, -0.25, 0.45, 0.15]);
      } else { // tajo en diagonal de derecha a izquierda
        A.uRX = K([-0.6, -2.3, 0.35, -0.4]); A.uRZ = K([0.2, 0.8, -0.2, 0.2]); A.eR = K([-1.1, -1.0, -0.15, -0.8]);
        A.wR = K([-0.3, -0.65, 0.35, 0]);
        A.uLX = K([-0.4, -0.75, -0.2, -0.3]); A.eL = K([-1.3, -1.5, -1.1, -1.2]); A.uLZ = K([-0.3, -0.35, -0.15, -0.25]);
        A.sy = K([0, 0.6, -0.55, -0.15]); A.sx = K([0.05, -0.12, 0.32, 0.1]); A.bry = K([0, 0.15, -0.22, -0.05]);
      }
      if (standing) {
        A.by += K([0, 0, -0.07, -0.04]); A.bz = K([0, -0.03, 0.12, 0.08]);
        A.lR = K([0, -0.25, -0.45, -0.3]); A.lL = K([0, 0.15, 0.35, 0.25]); A.kR = K([0.1, 0.25, 0.35, 0.3]); A.kL = K([0.1, 0.3, 0.45, 0.35]);
      }
    }
    for (const k in P) P[k] = lerp(P[k], A[k], m._wAtk);
  }
  // --- recargar el arma de fuego (m.reload: 0..1 mientras recarga, -1 si no) ---
  if (m._wRel === undefined) m._wRel = 0;
  m._wRel = approach(m._wRel, gun && m.reload >= 0 ? 1 : 0, 14, dt);
  if (m._wRel > 0.001) {
    const k = m._wRel, jig = Math.sin(now * 22) * 0.12;
    const A = { ...P, uRX: -0.65, eR: -1.45, uRZ: 0.25, uLX: -0.85 + jig, eL: -1.55, uLZ: 0.45, hx: 0.3, sx: P.sx + 0.08 };
    A.wR = wristFor(wid, 1.1, A.uRX, A.eR);
    for (const key in P) P[key] = lerp(P[key], A[key], k);
  }
  // --- capa 3: en el aire ---
  if (m._wAir > 0.001) {
    const w = m._wAir, plunging = atk >= 0;
    const A = { ...P, lL: -0.8, lR: 0.35, kL: 1.35, kR: 0.75, nL: 0.25, nR: 0.3, bry: 0, sx: plunging ? P.sx : 0.15, brz: P.brz * 0.5 };
    if (!plunging) Object.assign(A, { uLX: -0.55, uLZ: -0.6, eL: -0.75, sy: 0, hy: 0, hx: -0.1 }, armed ? {} : { uRX: -0.45, uRZ: 0.6, eR: -0.75 });
    for (const k in P) P[k] = lerp(P[k], A[k], w);
  }
  // --- nadar: a crol si avanza, flotando en el sitio si está quieto ---
  m._wSwim = approach(m._wSwim, m.swim ? 1 : 0, 6, dt);
  if (m._wSwim > 0.001) {
    const st = now * (2.6 + 3 * r), cs = Math.sin(st), cc = Math.cos(st), fl = Math.sin(now * 10), tr = Math.sin(now * 2.6);
    const A = { ...P, bz: 0, bry: 0, lLz: 0, lRz: 0, wL: 0 };
    A.brx = 1.1 * r; A.by = m.HIP + 0.36 * r + 0.04 * tr; A.brz = 0.14 * cs * r;
    A.sx = -0.12 * r; A.sy = 0.28 * cs * r; A.hx = -0.8 * r; A.hy = 0;
    A.uLX = lerp(-0.55 + 0.3 * tr, -1.6 + 1.5 * cs, r); A.uRX = lerp(-0.55 - 0.3 * tr, -1.6 - 1.5 * cs, r);
    A.uLZ = lerp(-0.95 - 0.2 * tr, -0.22, r); A.uRZ = lerp(0.95 + 0.2 * tr, 0.22, r);
    A.eL = lerp(-0.7, -0.25 - 0.6 * Math.max(0, cc), r); A.eR = lerp(-0.7, -0.25 - 0.6 * Math.max(0, -cc), r);
    A.lL = lerp(0.2 * tr, 0.4 * fl, r); A.lR = lerp(-0.2 * tr, -0.4 * fl, r);
    A.kL = 0.3 + 0.3 * Math.max(0, fl) * r + 0.25 * Math.max(0, tr) * idle; A.kR = 0.3 + 0.3 * Math.max(0, -fl) * r + 0.25 * Math.max(0, -tr) * idle;
    A.nL = A.nR = 0.55;
    if (!armed && !gun) A.wR = 0;
    for (const k in P) P[k] = lerp(P[k], A[k], m._wSwim);
  }
  // --- aterrizaje: flexiona las piernas y amortigua ---
  if (m._land > 0) {
    const l = Math.sin(Math.min(1, m._land) * Math.PI) ** 0.7 * m._land;
    P.by -= 0.16 * l; P.kL += 0.7 * l; P.kR += 0.7 * l; P.lL -= 0.35 * l; P.lR -= 0.35 * l; P.nL += 0.3 * l; P.nR += 0.3 * l;
    P.sx += 0.3 * l; P.hx -= 0.2 * l; P.uLZ -= 0.25 * l; P.uRZ += 0.25 * l;
  }
  // --- recibir un golpe: sacudida hacia atrás ---
  if (m.hurt > 0) { const h = Math.min(1, m.hurt * 3); P.sx -= 0.3 * h; P.hx -= 0.25 * h; P.bz -= 0.06 * h; P.uLZ -= 0.3 * h; P.uRZ += 0.3 * h; P.kL += 0.2 * h; P.kR += 0.2 * h; }
  // --- sacar el arma: la mano va al hombro y vuelve con el arma ---
  if (m._draw > 0 && m.weapon) {
    const p = 1 - m._draw, reach = Math.sin(Math.min(1, p * 1.2) * Math.PI);
    P.uRX = lerp(P.uRX, -2.7, reach); P.eR = lerp(P.eR, -1.7, reach); P.uRZ = lerp(P.uRZ, 0.35, reach); P.sy = lerp(P.sy, 0.3, reach);
    m.weapon.scale.setScalar(0.25 + 0.75 * smooth(Math.min(1, Math.max(0, (p - 0.3) / 0.35))));
  } else if (m.weapon && m.weapon.scale.x !== 1) m.weapon.scale.setScalar(1);
  // --- voltereta (encima de todo, sin suavizar el giro) ---
  let rollRX = 0;
  if (roll > 0) {
    const tuck = Math.sin(roll * Math.PI);
    rollRX = smooth(roll) * Math.PI * 2; P.by -= 0.4 * tuck;
    P.lL = lerp(P.lL, -1.3, tuck); P.lR = lerp(P.lR, -1.3, tuck); P.kL = lerp(P.kL, 2.0, tuck); P.kR = lerp(P.kR, 2.0, tuck);
    P.sx = lerp(P.sx, 0.6, tuck); P.uLX = lerp(P.uLX, -0.9, tuck); P.uRX = lerp(P.uRX, -0.9, tuck);
    P.eL = lerp(P.eL, -1.6, tuck); P.eR = lerp(P.eR, -1.6, tuck); P.hx = lerp(P.hx, 0.4, tuck);
  }
  // --- gestos (m.gest, m.gestP 0..1): comer o beber llevando la mano a la boca; 'kneel' = agacharse a beber en el río ---
  if (m.gest && m.gestP >= 0 && m.gestP < 1) {
    const p = m.gestP, w = smooth(Math.min(1, p / 0.22)) * smooth(Math.min(1, (1 - p) / 0.25)), nib = Math.sin(p * 30) * 0.06;
    const A = { ...P, uLX: -1.25 + nib, eL: -2.05, uLZ: 0.3, wL: 0, hx: m.gest === 'eat' ? 0.18 + nib : -0.4, hy: -0.1 };
    if (m.gest === 'kneel') Object.assign(A, { by: P.by - 0.45, sx: 0.55, hx: 0.1, lL: -1.15, kL: 1.75, lR: 0.35, kR: 1.6, nR: 0.5, uLX: -1.0 + nib, eL: -1.7, uRX: -0.3, eR: -0.6 });
    for (const k in P) P[k] = lerp(P[k], A[k], w);
  }
  // --- caer derrotado (m.deadK: 0..1): las rodillas ceden y cae de espaldas con los brazos abiertos ---
  if (m.deadK > 0) {
    const dk = Math.min(1, m.deadK), d = smooth(dk), fl = Math.sin(dk * Math.PI);
    const D = { bx: 0, by: 0.2, bz: -0.25, brx: -1.5, bry: 0.2, brz: 0, sx: -0.1, sy: 0.15, sz: 0, hx: -0.35, hy: 0.5, hz: 0.2,
      lL: -0.15, lR: 0.2, kL: 0.5 + 0.9 * fl, kR: 0.15 + 0.7 * fl, nL: 0.4, nR: 0.5, lLz: -0.2, lRz: 0.25,
      uLX: -0.4 - 1.2 * fl, uLZ: -1.1, uRX: -0.3 - 1.4 * fl, uRZ: 1.25, eL: -0.5, eR: -0.3, wL: 0, wR: 0 };
    for (const k in D) P[k] = lerp(P[k], D[k], d);
    rollRX = 0;
  }
  // --- suavizado final de cada articulación ---
  const Q = m._pose || (m._pose = { ...P });
  const rate = roll > 0 ? 40 : 26;
  for (const k in P) Q[k] = approach(Q[k], P[k], rate, dt);
  m.body.position.set(Q.bx, Q.by, Q.bz); m.body.rotation.set(rollRX + Q.brx, Q.bry, Q.brz);
  m.spine.rotation.set(Q.sx, Q.sy, Q.sz);
  m.head.rotation.set(Q.hx - Q.sx * 0.5, Q.hy - (Q.sy + Q.bry) * 0.55, Q.hz - (Q.sz + Q.brz) * 0.6);
  m.legL.rotation.set(Q.lL, 0, Q.lLz); m.legR.rotation.set(Q.lR, 0, Q.lRz); m.kneeL.rotation.x = Q.kL; m.kneeR.rotation.x = Q.kR;
  m.ankleL.rotation.x = Q.nL; m.ankleR.rotation.x = Q.nR;
  m.armL.rotation.set(Q.uLX, 0, Q.uLZ); m.armR.rotation.set(Q.uRX, 0, Q.uRZ);
  m.elbowL.rotation.x = Q.eL; m.elbowR.rotation.x = Q.eR;
  m.handL.rotation.x = Q.wL; m.handR.rotation.x = Q.wR;
  // --- cara: parpadea de vez en cuando y frunce el ceño al atacar ---
  if (m.eyes) { const bp = (now * 0.27 + m._seedB) % 1, ey = m.deadK > 0.3 || bp > 0.965 ? 0.12 : 1; for (const e of m.eyes) e.scale.y = ey; }
  if (m.brows) for (const b of m.brows) b.rotation.z = b.userData.s * -(0.22 + 0.3 * m._wAtk);
  // --- pelo y telas con inercia ---
  const sw = m.sw;
  spring(sw, 'hair', 0.15 + 0.75 * r + Math.abs(c) * 0.15 * r + (roll > 0 ? 0.6 : 0) + br * 0.03 * idle + m._wAir * 0.4, dt);
  spring(sw, 'tail', 0.2 + 1.0 * r + Math.abs(s) * 0.25 * r + (atk >= 0 ? 0.4 : 0), dt, 45, 5);
  m.hairBack.rotation.set(Math.max(-0.2, sw.hair), 0, s * 0.08 * r);
  if (m.tails) m.tails.rotation.set(Math.max(0, sw.tail), s * 0.3 * r, 0);
  m.sash.rotation.set(-Math.max(0, sw.tail) * 0.6, 0, s * 0.15 * r);
}

// Pata de dos tramos (muslo + caña con zarpa) para que doble la rodilla al andar
function leg2(parent, x, y, z, w, h, d, m) {
  const p = pivot(parent, x, y, z), hu = h * 0.5, hl = h - hu;
  p.add(box(w, hu + 0.03, d, m, 0, -hu / 2, 0));
  const kn = pivot(p, 0, -hu, 0);
  kn.add(box(w * 0.8, hl, d * 0.8, m, 0, -hl / 2, 0));
  kn.add(box(w * 1.05, h * 0.13, d * 1.3, m, 0, -hl + h * 0.065, d * 0.14));
  p.userData.knee = kn; return p;
}
/* ---------------- Felinos ---------------- */
export function buildCat(kind) {
  const g = new THREE.Group(), tiger = kind === 'tigre';
  const sc = tiger ? 1.25 : 1;
  const base = mat(tiger ? '#d9822b' : '#1c1c22'), belly = mat(tiger ? '#f2e3c8' : '#2a2a32'), stripe = mat('#22160f');
  const eye = mat('#f5d33a', { emissive: 0xf5d33a, emissiveIntensity: 0.9 });
  const mats = [base, belly];
  const body = pivot(g, 0, 0.62 * sc, 0);
  body.add(box(0.55 * sc, 0.5 * sc, 1.3 * sc, base));
  body.add(box(0.45 * sc, 0.12 * sc, 1.1 * sc, belly, 0, -0.25 * sc, 0));
  if (tiger) for (let i = -2; i <= 2; i++) body.add(box(0.57 * sc, 0.08 * sc, 0.08 * sc, stripe, 0, 0.12 * sc, i * 0.22 * sc));
  const head = pivot(body, 0, 0.2 * sc, 0.75 * sc);
  head.add(box(0.46 * sc, 0.4 * sc, 0.42 * sc, base));
  head.add(box(0.26 * sc, 0.18 * sc, 0.16 * sc, belly, 0, -0.08 * sc, 0.25 * sc));
  head.add(box(0.08 * sc, 0.06 * sc, 0.02 * sc, eye, -0.12 * sc, 0.06 * sc, 0.22 * sc));
  head.add(box(0.08 * sc, 0.06 * sc, 0.02 * sc, eye, 0.12 * sc, 0.06 * sc, 0.22 * sc));
  const earM = tiger ? base : base;
  head.add(box(0.1 * sc, 0.12 * sc, 0.06 * sc, earM, -0.16 * sc, 0.24 * sc, -0.05));
  head.add(box(0.1 * sc, 0.12 * sc, 0.06 * sc, earM, 0.16 * sc, 0.24 * sc, -0.05));
  const legs = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    legs.push(leg2(body, x * 0.18 * sc, -0.15 * sc, z * 0.48 * sc, 0.15 * sc, 0.55 * sc, 0.16 * sc, base));
  }
  // cola en dos tramos: la punta se mueve con retraso, como un látigo
  const tail = pivot(body, 0, 0.12 * sc, -0.65 * sc);
  tail.add(box(0.08 * sc, 0.08 * sc, 0.42 * sc, base, 0, 0, -0.2 * sc)); tail.rotation.x = 0.5;
  const tailTip = pivot(tail, 0, 0, -0.4 * sc); tailTip.add(box(0.07 * sc, 0.07 * sc, 0.42 * sc, base, 0, 0, -0.2 * sc));
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, body, head, legs, tail, tailTip, mats, quad: true, outline: addOutline(g, OUTLINE.thick, true) };
}

/* ---------------- Mono ---------------- */
export function buildMonkey(color = '#7a5233', face = '#d9b48a', sc = 1) {
  const g = new THREE.Group();
  const base = mat(color), fm = mat(face), mats = [base, fm];
  const body = pivot(g, 0, 0.55 * sc, 0);
  body.add(box(0.42 * sc, 0.5 * sc, 0.34 * sc, base)); body.rotation.x = 0.35;
  const head = pivot(body, 0, 0.42 * sc, 0.06);
  head.add(box(0.34 * sc, 0.32 * sc, 0.3 * sc, base));
  head.add(box(0.24 * sc, 0.2 * sc, 0.06 * sc, fm, 0, -0.02, 0.15 * sc));
  head.add(box(0.1 * sc, 0.12 * sc, 0.04 * sc, fm, -0.2 * sc, 0.02, 0));
  head.add(box(0.1 * sc, 0.12 * sc, 0.04 * sc, fm, 0.2 * sc, 0.02, 0));
  const arm = s => { const p = pivot(body, s * 0.26 * sc, 0.18 * sc, 0); p.add(box(0.11 * sc, 0.6 * sc, 0.12 * sc, base, 0, -0.28 * sc, 0)); return p; };
  const leg = s => { const p = pivot(body, s * 0.13 * sc, -0.24 * sc, 0); p.add(box(0.13 * sc, 0.34 * sc, 0.14 * sc, base, 0, -0.16 * sc, 0)); return p; };
  const legs = [arm(-1), arm(1), leg(-1), leg(1)];
  const tail = pivot(body, 0, -0.2 * sc, -0.18 * sc);
  tail.add(box(0.06 * sc, 0.06 * sc, 0.6 * sc, base, 0, 0, -0.3 * sc)); tail.rotation.x = -0.9;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, body, head, legs, tail, mats, quad: false, outline: addOutline(g, OUTLINE.thick, true) };
}

/* ---------------- Gorila gigante ---------------- */
export function buildGorilla(o = {}) {
  const g = new THREE.Group();
  const fur = mat(o.fur || '#2b2a2e'), skin = mat(o.skin || '#4d4448'), chest = mat(o.chest || '#5f5559'), eye = mat(o.eye || '#ff5a2a', { emissive: o.eye ? new THREE.Color(o.eye) : 0xff3a1a, emissiveIntensity: 1 });
  const mats = [fur, skin, chest];
  const body = pivot(g, 0, 1.0, 0);
  const torso = box(1.3, 1.1, 0.9, fur, 0, 0.45, 0); body.add(torso);
  body.add(box(0.9, 0.7, 0.1, chest, 0, 0.45, 0.46));
  body.rotation.x = 0.35;
  const head = pivot(body, 0, 1.15, 0.25);
  head.add(box(0.6, 0.55, 0.55, fur));
  head.add(box(0.5, 0.3, 0.2, skin, 0, -0.08, 0.3));
  head.add(box(0.56, 0.1, 0.12, fur, 0, 0.14, 0.3));
  head.add(box(0.1, 0.06, 0.03, eye, -0.13, 0.06, 0.37));
  head.add(box(0.1, 0.06, 0.03, eye, 0.13, 0.06, 0.37));
  const arm = s => {
    const p = pivot(body, s * 0.82, 0.85, 0.05);
    p.add(box(0.42, 0.9, 0.42, fur, 0, -0.42, 0));
    const el = pivot(p, 0, -0.85, 0.03); // codo
    el.add(box(0.38, 0.75, 0.38, fur, 0, -0.3, 0.02));
    el.add(box(0.46, 0.25, 0.5, skin, 0, -0.75, 0.05));
    p.userData.el = el; return p;
  };
  const leg = s => { const p = pivot(body, s * 0.38, -0.05, -0.1); p.add(box(0.42, 0.75, 0.45, fur, 0, -0.35, 0)); p.add(box(0.44, 0.15, 0.6, skin, 0, -0.75, 0.08)); return p; };
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);
  if (o.horns) for (const sd of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 5), mat('#5a6a7a')); h.position.set(sd * 0.26, 0.36, 0); h.rotation.z = -sd * 0.5; head.add(h); }
  if (o.mane) body.add(box(1.4, 0.35, 1.0, chest, 0, 1.0, 0));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, armL, armR, legL, legR, elbowL: armL.userData.el, elbowR: armR.userData.el, chest: true, mats, outline: addOutline(g, OUTLINE.boss, true) };
}

/* ---------------- Momia gigante ---------------- */
export function buildMummy() {
  const g = new THREE.Group();
  const wrap = mat('#e3d2a8'), wrap2 = mat('#c4ad7e'), gold = mat('#e8c33a', { emissive: 0x6a5010, emissiveIntensity: 0.3 }), eye = mat('#7affb0', { emissive: 0x3aff80, emissiveIntensity: 1 });
  const mats = [wrap, wrap2, gold];
  const body = pivot(g, 0, 1.3, 0);
  body.add(box(1.0, 1.3, 0.6, wrap, 0, 0.6, 0));
  for (let i = 0; i < 4; i++) { const b = box(1.04, 0.1, 0.64, wrap2, 0, 0.1 + i * 0.32, 0); b.rotation.z = i % 2 ? 0.08 : -0.08; body.add(b); }
  body.add(box(1.1, 0.25, 0.3, gold, 0, 1.2, 0.2));
  body.rotation.x = 0.15;
  const head = pivot(body, 0, 1.55, 0.05);
  head.add(box(0.55, 0.6, 0.5, wrap)); head.add(box(0.6, 0.08, 0.54, wrap2, 0, 0.1, 0)); head.add(box(0.6, 0.08, 0.54, wrap2, 0, -0.15, 0));
  head.add(box(0.12, 0.07, 0.03, eye, -0.13, 0.02, 0.26)); head.add(box(0.12, 0.07, 0.03, eye, 0.13, 0.02, 0.26));
  head.add(box(0.7, 0.18, 0.55, gold, 0, 0.32, -0.02));
  const arm = sd => { const p = pivot(body, sd * 0.68, 1.15, 0); p.add(box(0.3, 0.95, 0.3, wrap, 0, -0.45, 0)); const el = pivot(p, 0, -0.9, 0.03); el.add(box(0.27, 0.8, 0.27, wrap2, 0, -0.3, 0.02)); el.add(box(0.32, 0.22, 0.34, wrap, 0, -0.75, 0.02)); p.userData.el = el; return p; };
  const leg = sd => { const p = pivot(body, sd * 0.28, 0, 0); p.add(box(0.34, 1.3, 0.36, wrap, 0, -0.62, 0)); p.add(box(0.36, 0.14, 0.5, wrap2, 0, -1.25, 0.08)); return p; };
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, armL, armR, legL, legR, elbowL: armL.userData.el, elbowR: armR.userData.el, stiff: true, mats, outline: addOutline(g, OUTLINE.boss, true) };
}

/* ---------------- Monstruo del Lago (cuello largo y tentáculos que salen del agua) ---------------- */
export function buildLakeMonster() {
  const g = new THREE.Group();
  const skin = mat('#2f7a6a'), belly = mat('#a8d8b0'), fin = mat('#1f5a6a'), eye = mat('#ffe04a', { emissive: 0xffc020, emissiveIntensity: 1 });
  const mats = [skin, belly, fin];
  const body = pivot(g, 0, -0.2, 0);
  body.add(box(1.8, 1.2, 2.2, skin, 0, 0.3, -0.4));
  const neck = pivot(body, 0, 0.7, 0.4);
  for (let i = 0; i < 5; i++) { neck.add(box(0.75 - i * 0.05, 0.7, 0.7 - i * 0.04, skin, 0, 0.35 + i * 0.62, i * 0.08)); neck.add(box(0.5, 0.6, 0.1, belly, 0, 0.35 + i * 0.62, 0.38 + i * 0.08)); neck.add(box(0.1, 0.4, 0.4, fin, 0, 0.5 + i * 0.62, -0.3 + i * 0.08)); }
  const head = pivot(neck, 0, 3.4, 0.5);
  head.add(box(0.9, 0.6, 1.3, skin, 0, 0, 0.3)); head.add(box(0.8, 0.2, 1.0, belly, 0, -0.32, 0.45));
  head.add(box(0.14, 0.12, 0.05, eye, -0.3, 0.15, 0.85)); head.add(box(0.14, 0.12, 0.05, eye, 0.3, 0.15, 0.85));
  for (const sd of [-1, 1]) { const f = box(0.08, 0.5, 0.5, fin, sd * 0.4, 0.4, -0.1); f.rotation.z = sd * 0.4; head.add(f); }
  const tentacle = (sd, zz) => { const p = pivot(body, sd * 1.3, 0.2, zz); for (let i = 0; i < 4; i++) p.add(box(0.36 - i * 0.06, 0.7, 0.36 - i * 0.06, i % 2 ? belly : skin, 0, -0.35 - i * 0.62, 0)); p.rotation.z = sd * 2.6; return p; };
  const armL = tentacle(-1, 0.6), armR = tentacle(1, 0.6), legL = tentacle(-1, -1.2), legR = tentacle(1, -1.2);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, neck, armL, armR, legL, legR, mats, lake: true, outline: addOutline(g, OUTLINE.boss, true) };
}

/* ---------------- Murciélago gigante humanoide ---------------- */
export function buildBatBoss() {
  const g = new THREE.Group();
  const fur = mat('#3a2a44'), skin = mat('#6a4a7a'), wing = mat('#2a1a30'), eye = mat('#ff3a5a', { emissive: 0xff1a3a, emissiveIntensity: 1 });
  const mats = [fur, skin, wing];
  const body = pivot(g, 0, 1.2, 0);
  body.add(box(0.95, 1.2, 0.6, fur, 0, 0.55, 0)); body.add(box(0.6, 0.7, 0.1, skin, 0, 0.55, 0.31)); body.rotation.x = 0.2;
  const head = pivot(body, 0, 1.4, 0.05);
  head.add(box(0.55, 0.5, 0.5, fur)); head.add(box(0.3, 0.2, 0.2, skin, 0, -0.1, 0.28));
  head.add(box(0.1, 0.07, 0.03, eye, -0.13, 0.05, 0.26)); head.add(box(0.1, 0.07, 0.03, eye, 0.13, 0.05, 0.26));
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 4), fur); e.position.set(sd * 0.2, 0.45, 0); e.rotation.z = -sd * 0.25; head.add(e); }
  for (const sd of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 4), mat('#ffffff')); f.position.set(sd * 0.07, -0.24, 0.36); f.rotation.x = Math.PI; head.add(f); }
  const arm = sd => {
    const p = pivot(body, sd * 0.6, 1.05, 0);
    p.add(box(0.22, 0.9, 0.22, fur, 0, -0.42, 0)); const el = pivot(p, 0, -0.85, 0); el.add(box(0.18, 0.8, 0.18, skin, 0, -0.35, 0)); p.userData.el = el;
    const w = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1.6, 0), new THREE.Vector3(sd * 1.8, -1.0, -0.2), new THREE.Vector3(0, 0, 0), new THREE.Vector3(sd * 1.8, -1.0, -0.2), new THREE.Vector3(sd * 1.6, 0.4, -0.2)]), wing);
    w.geometry.computeVertexNormals(); w.material.side = THREE.DoubleSide; w.userData.noOutline = true; p.add(w);
    return p;
  };
  const leg = sd => { const p = pivot(body, sd * 0.25, 0, 0); p.add(box(0.26, 0.9, 0.28, fur, 0, -0.42, 0)); p.add(box(0.3, 0.12, 0.42, skin, 0, -0.9, 0.08)); return p; };
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, armL, armR, legL, legR, elbowL: armL.userData.el, elbowR: armR.userData.el, mats, outline: addOutline(g, OUTLINE.boss, true) };
}

/* ---------------- Cuadrúpedo genérico (chacal, lobo, cabra, oso, nutria, caimán) ---------------- */
export function buildQuad(o) {
  const g = new THREE.Group(), sc = o.sc || 1, L = o.long ? 1.6 : 1, lowK = o.low ? 0.45 : 1, st = o.stocky ? 1.35 : 1;
  const base = mat(o.base), belly = mat(o.belly), mats = [base, belly];
  const eye = mat('#f5d33a', { emissive: 0xf5d33a, emissiveIntensity: 0.7 });
  const body = pivot(g, 0, 0.62 * sc * lowK + (o.low ? 0.1 : 0), 0);
  body.add(box(0.5 * sc * st, 0.48 * sc * (o.low ? 0.7 : st), 1.25 * sc * L, base));
  body.add(box(0.42 * sc * st, 0.1 * sc, 1.05 * sc * L, belly, 0, -0.24 * sc * (o.low ? 0.7 : 1), 0));
  const head = pivot(body, 0, (o.low ? 0.02 : 0.2) * sc, 0.72 * sc * L);
  head.add(box(0.42 * sc * st, 0.36 * sc * (o.low ? 0.7 : 1), 0.4 * sc, base));
  if (o.snout) head.add(box(0.22 * sc, 0.16 * sc, (o.long ? 0.75 : 0.32) * sc, belly, 0, -0.06 * sc, (o.long ? 0.5 : 0.3) * sc));
  head.add(box(0.07 * sc, 0.06 * sc, 0.02, eye, -0.12 * sc, 0.06 * sc, 0.21 * sc)); head.add(box(0.07 * sc, 0.06 * sc, 0.02, eye, 0.12 * sc, 0.06 * sc, 0.21 * sc));
  if (o.ears) for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.07 * sc, 0.2 * sc, 4), base); e.position.set(sd * 0.14 * sc, 0.26 * sc, -0.04); head.add(e); }
  if (o.horns) for (const sd of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.06 * sc, 0.5 * sc, 5), mat('#6a5a48')); h.position.set(sd * 0.12 * sc, 0.32 * sc, -0.12 * sc); h.rotation.x = -0.7; head.add(h); }
  if (o.long) for (let i = -2; i <= 2; i++) body.add(box(0.12 * sc, 0.08 * sc, 0.12 * sc, base, 0, 0.2 * sc * 0.7, i * 0.25 * sc * L));
  const legs = [], lh = (o.low ? 0.25 : 0.55) * sc;
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const lx = x * (o.low ? 0.3 : 0.17) * sc * st, ly = -0.15 * sc * lowK, lz = z * 0.46 * sc * L;
    if (!o.low) { legs.push(leg2(body, lx, ly, lz, 0.15 * sc * st, lh, 0.16 * sc * st, base)); continue; }
    const p = pivot(body, lx, ly, lz);
    p.add(box(0.15 * sc * st, lh, 0.16 * sc * st, base, 0, -lh / 2, 0)); legs.push(p);
  }
  const tail = pivot(body, 0, 0.1 * sc, -0.62 * sc * L);
  tail.add(box((o.long ? 0.22 : 0.08) * sc, (o.long ? 0.14 : 0.08) * sc, (o.long ? 1.4 : o.stocky ? 0.2 : 0.65) * sc, base, 0, 0, -(o.long ? 0.7 : 0.32) * sc)); tail.rotation.x = o.long ? 0 : 0.5;
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, legs, tail, mats, quad: true, outline: addOutline(g, OUTLINE.thick, true) };
}

/* ---------------- Bichos de muchas patas (escorpión, araña, escarabajo) ---------------- */
export function buildBug(o) {
  const g = new THREE.Group(), sc = o.sc || 1, base = mat(o.color), dark = mat('#1a1418'), mats = [base];
  const eye = mat('#ff4a3a', { emissive: 0xff2a1a, emissiveIntensity: 0.9 });
  const body = pivot(g, 0, 0.45 * sc, 0);
  if (o.shell) {
    const sh = mat(o.shell, { emissive: new THREE.Color(o.shell).multiplyScalar(0.5), emissiveIntensity: 0.6 }); mats.push(sh);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5 * sc, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), sh); dome.scale.set(1, 0.9, 1.35); dome.position.set(0, 0.05 * sc, -0.08 * sc); dome.castShadow = true; body.add(dome);
  }
  body.add(box(0.6 * sc, 0.3 * sc, 0.8 * sc, base));
  const head = pivot(body, 0, 0, 0.5 * sc);
  head.add(box(0.4 * sc, 0.24 * sc, 0.3 * sc, base));
  head.add(box(0.06 * sc, 0.06 * sc, 0.02, eye, -0.1 * sc, 0.06 * sc, 0.16 * sc)); head.add(box(0.06 * sc, 0.06 * sc, 0.02, eye, 0.1 * sc, 0.06 * sc, 0.16 * sc));
  const claws = [];
  if (o.claws) for (const sd of [-1, 1]) { const c = pivot(head, sd * 0.25 * sc, 0, 0.1 * sc); c.add(box(0.12 * sc, 0.1 * sc, 0.5 * sc, base, 0, 0, 0.25 * sc)); c.add(box(0.2 * sc, 0.14 * sc, 0.25 * sc, dark, sd * 0.04 * sc, 0, 0.55 * sc)); c.rotation.y = sd * 0.35; c.userData.sd = sd; claws.push(c); }
  const legs = [], n = (o.legs || 8) / 2;
  for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
    const p = pivot(body, sd * 0.3 * sc, 0, (0.3 - i * (0.6 / Math.max(1, n - 1))) * sc);
    p.add(box(0.4 * sc, 0.06 * sc, 0.06 * sc, dark, sd * 0.2 * sc, 0.04 * sc, 0)); p.add(box(0.06 * sc, 0.5 * sc, 0.06 * sc, dark, sd * 0.4 * sc, -0.2 * sc, 0));
    p.userData.sd = sd; p.userData.i = i; legs.push(p);
  }
  const tail = pivot(body, 0, 0.1 * sc, -0.4 * sc), tailSegs = [];
  if (o.tail) {
    let t = tail; for (let i = 0; i < 4; i++) { const sg = pivot(t, 0, 0, -0.18 * sc); sg.add(box(0.18 * sc, 0.16 * sc, 0.26 * sc, base, 0, 0.08 * sc, -0.1 * sc)); sg.rotation.x = 0.6; tailSegs.push(sg); t = sg; }
    const sting = new THREE.Mesh(new THREE.ConeGeometry(0.08 * sc, 0.3 * sc, 5), dark); sting.position.set(0, 0.06 * sc, -0.3 * sc); sting.rotation.x = -1.0; t.add(sting);
  } else tail.add(box(0.5 * sc, 0.4 * sc, 0.6 * sc, base, 0, 0.05 * sc, -0.25 * sc));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, legs, tail, claws, tailSegs, mats, kind: 'bug', outline: addOutline(g, OUTLINE.thick, true) };
}

/* ---------------- Serpiente ---------------- */
export function buildSnake(color) {
  const g = new THREE.Group(), base = mat(color), belly = mat('#f0dca8'), mats = [base, belly];
  const eye = mat('#ff3a1a', { emissive: 0xff2a1a, emissiveIntensity: 0.9 });
  const body = pivot(g, 0, 0.15, 0), segs = [];
  let prev = body;
  for (let i = 0; i < 8; i++) { const sg = pivot(prev, 0, 0, i ? -0.3 : 0); sg.add(box(0.26 - i * 0.018, 0.2 - i * 0.012, 0.34, i % 2 ? belly : base)); segs.push(sg); prev = sg; }
  const head = pivot(body, 0, 0.1, 0.3);
  head.add(box(0.3, 0.18, 0.36, base, 0, 0, 0.1));
  head.add(box(0.06, 0.05, 0.02, eye, -0.09, 0.06, 0.28)); head.add(box(0.06, 0.05, 0.02, eye, 0.09, 0.06, 0.28));
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, segs, legs: [], tail: segs[7], mats, kind: 'snake', outline: addOutline(g, OUTLINE.thick, true) };
}

/* ---------------- Murciélago pequeño ---------------- */
export function buildBat(color) {
  const g = new THREE.Group(), base = mat(color), wingM = mat('#24182a'), mats = [base];
  const eye = mat('#ff4a5a', { emissive: 0xff2a3a, emissiveIntensity: 1 });
  const body = pivot(g, 0, 0, 0);
  body.add(box(0.26, 0.3, 0.3, base));
  const head = pivot(body, 0, 0.18, 0.12);
  head.add(box(0.22, 0.2, 0.2, base)); head.add(box(0.05, 0.04, 0.02, eye, -0.06, 0.02, 0.1)); head.add(box(0.05, 0.04, 0.02, eye, 0.06, 0.02, 0.1));
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), base); e.position.set(sd * 0.07, 0.16, 0); head.add(e); }
  const wing = sd => { const p = pivot(body, sd * 0.13, 0.05, 0); const w = box(0.7, 0.03, 0.4, wingM, sd * 0.36, 0, -0.05); p.add(w); return p; };
  const legs = [wing(-1), wing(1)];
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, legs, tail: body, mats, kind: 'bat', outline: addOutline(g, OUTLINE.thick, true) };
}

/* ---------------- Rana ---------------- */
export function buildFrog(color, spots) {
  const g = new THREE.Group(), base = mat(color), sp = mat(spots), belly = mat('#e8f0a0'), mats = [base, belly];
  const eye = mat('#1a1a1a');
  const body = pivot(g, 0, 0.3, 0);
  body.add(box(0.6, 0.35, 0.7, base)); body.add(box(0.5, 0.1, 0.6, belly, 0, -0.17, 0.02));
  body.add(box(0.14, 0.04, 0.14, sp, -0.15, 0.18, -0.1)); body.add(box(0.12, 0.04, 0.12, sp, 0.18, 0.18, 0.12));
  const head = pivot(body, 0, 0.1, 0.35);
  for (const sd of [-1, 1]) { head.add(box(0.16, 0.16, 0.16, base, sd * 0.18, 0.15, 0)); head.add(box(0.08, 0.08, 0.02, eye, sd * 0.18, 0.17, 0.09)); }
  const leg = (sd, z, back) => { const p = pivot(body, sd * 0.3, -0.12, z); p.add(box(0.16, back ? 0.3 : 0.25, back ? 0.4 : 0.14, base, 0, -0.1, back ? -0.1 : 0)); return p; };
  const legs = [leg(-1, 0.25), leg(1, 0.25), leg(-1, -0.25, true), leg(1, -0.25, true)];
  // lengua: sale disparada al atacar
  const tongue = pivot(head, 0, -0.02, 0.08), tg = new THREE.BoxGeometry(0.07, 0.035, 1); tg.translate(0, 0, 0.5);
  const tm = new THREE.Mesh(tg, mat('#e86a8a')); tm.userData.noOutline = true; tongue.add(tm); tongue.scale.set(1, 1, 0.001); tongue.visible = false;
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { group: g, body, head, legs, tail: body, tongue, mats, kind: 'frog', outline: addOutline(g, OUTLINE.thick, true) };
}

// Animación de criaturas: pesos suaves para pasar de andar a atacar sin saltos,
// paso distinto según la velocidad (paso/trote/galope), reposo con vida y reacciones a golpes.
const sat = (x, a = 1) => Math.max(-a, Math.min(a, x));
export function animCreature(m, a, sp, pose) {
  const now = performance.now() / 1000, dt = Math.min(0.05, now - (m._last || now)); m._last = now;
  if (!m._init) {
    m._init = true; m._seed = Math.random() * 100; m._sp = 0; m._wWind = 0; m._wLeap = 0; m._strike = 0; m._leapT = 0; m._turn = 0; m._yaw = m.group.rotation.y; m._dk = 0; m._pose = null; m._flap = Math.random() * 6;
    m._y0 = m.body.position.y; m._bx0 = m.body.rotation.x; m._tx0 = m.tail.rotation.x;
    m._hy0 = m.head.position.y; m._hz0 = m.head.position.z;
  }
  const dead = pose === 'dead';
  if (dead) { pose = null; sp = 0; }
  m._sp = approach(m._sp, sp, 6, dt);
  m._wWind = approach(m._wWind, pose === 'wind' ? 1 : 0, pose === 'wind' ? 10 : 7, dt);
  m._wLeap = approach(m._wLeap, pose === 'leap' ? 1 : 0, pose === 'leap' ? 16 : 6, dt);
  if (m._pose === 'wind' && pose !== 'wind' && pose !== 'leap' && !dead) m._strike = 1; // suelta el golpe
  m._leapT = pose === 'leap' ? m._leapT + dt : 0;
  m._pose = pose; m._strike = Math.max(0, m._strike - dt * 3.2);
  m._dk = approach(m._dk, dead ? 1 : 0, 7, dt);
  if (dt > 0) { let dy = m.group.rotation.y - m._yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; m._yaw = m.group.rotation.y; m._turn = approach(m._turn, sat(dy / dt, 8), 6, dt); }
  const v = m._sp, idle = 1 - smooth(Math.min(1, v * 2)), w = m._wWind, L = m._wLeap, st = Math.sin(Math.min(1, m._strike) * Math.PI) * (m._strike > 0 ? 1 : 0);
  const hit = smooth(Math.min(1, Math.max(0, m.hurt || 0) / 0.18)), t = now + m._seed, dk = m._dk;
  const shake = w * Math.sin(t * 38) * 0.03; // temblor de tensión antes de atacar
  const lookY = idle * 0.4 * Math.sin(t * 0.37) * Math.max(0, Math.sin(t * 0.15)) + sat(m._turn * 0.12, 0.4);
  const sniff = idle * 0.3 * Math.max(0, Math.sin(t * 0.21)) ** 3;
  const breathe = Math.sin(t * 2.4) * 0.015;

  if (m.kind === 'bug') {
    const f = a * 1.6;
    for (const l of m.legs) {
      const { i, sd } = l.userData, ph = i * 1.4 + (sd > 0 ? Math.PI : 0), q = Math.sin(f + ph);
      const twitch = idle * 0.06 * Math.max(0, Math.sin(t * 1.7 + i * 2.1 + sd)) ** 6;
      let ry = q * 0.45 * v, rz = sd * (0.1 + Math.max(0, q) * 0.3 * v + twitch);
      if (i === 0 && !m.claws.length) rz = lerp(rz, sd * 0.9, w) + sd * 0.4 * st; // araña: levanta las patas delanteras
      rz = lerp(rz, sd * -0.5, dk); ry = lerp(ry, 0, dk); // al morir encoge las patas
      l.rotation.y = ry; l.rotation.z = rz - shake * sd;
    }
    m.body.position.y = m._y0 + Math.abs(Math.sin(f)) * 0.03 * v - 0.08 * w + breathe * 0.5;
    m.body.rotation.x = m._bx0 - 0.25 * w + 0.3 * st - 0.35 * L - 0.15 * hit;
    m.body.rotation.z = Math.sin(f * 2) * 0.04 * v + sat(-m._turn * 0.03, 0.15) + 0.12 * hit;
    m.head.rotation.y = lookY * 0.5; m.head.rotation.x = -0.1 * w + 0.15 * st;
    for (const c of m.claws) { const sd = c.userData.sd; c.rotation.y = sd * (0.35 + 0.08 * Math.sin(t * 3 + sd) * idle + 0.45 * w - 0.4 * st); c.rotation.x = -0.45 * w + 0.2 * st; }
    if (m.tailSegs.length) {
      m.tail.rotation.x = m._tx0 + 0.25 + Math.sin(t * 1.1) * 0.08 - 0.25 * w + 0.7 * st;
      m.tailSegs.forEach((sg, i) => { sg.rotation.x = 0.6 + 0.12 * w + 0.1 * st; sg.rotation.y = Math.sin(t * 1.3 - i * 0.7) * 0.12 * (1 - w) + shake; });
    } else m.tail.rotation.x = Math.sin(a * 0.5) * 0.08 * v + breathe * 2;
    return;
  }
  if (m.kind === 'snake') {
    const amp = 0.12 + 0.28 * v, ph = a * 1.3 + t * 0.6 * idle;
    m.segs.forEach((sg, i) => { sg.rotation.y = lerp(Math.sin(ph - i * 0.8) * amp * (i ? 1 : 0.5), 0, Math.max(w * 0.6, dk)); sg.rotation.z = dk * 0.3 * Math.sin(i); });
    // erguirse como una cobra: la parte delantera se levanta y el resto sigue en el suelo
    const rear = Math.max(w, L * 0.6), lift = -0.75 * rear + 0.55 * st + 0.04 * Math.sin(t * 1.5) * idle;
    m.body.rotation.x = lift; m.segs[1].rotation.x = -lift * 0.45; m.segs[2].rotation.x = -lift * 0.55;
    m.head.position.y = m._hy0; m.head.position.z = m._hz0 + 0.12 * st + 0.08 * L;
    m.head.rotation.x = -lift * 0.75 + 0.2 * st + 0.25 * dk;
    m.head.rotation.y = -Math.sin(ph + 0.8) * amp * 0.6 * (1 - rear) + Math.sin(t * 3) * 0.3 * w + lookY * 0.4;
    return;
  }
  if (m.kind === 'bat') {
    m._flap += dt * (13 + 7 * v - 6 * w);
    const f = Math.sin(m._flap) + 0.3 * Math.sin(m._flap * 2), fold = Math.max(w * 0.8, dk);
    const wz = lerp(0.15 + 0.75 * f, 1.25, fold), wy = 0.45 * fold;
    m.legs[0].rotation.set(0, -wy, wz); m.legs[1].rotation.set(0, wy, -wz);
    m.body.position.y = -0.07 * f * (1 - fold) - 0.3 * dk;
    m.body.rotation.x = lerp(0.2 + 0.25 * v, -0.5, w) + 0.7 * st + 0.5 * L;
    m.body.rotation.z = sat(-m._turn * 0.08, 0.5) + 0.3 * hit;
    m.head.rotation.x = -0.15 * f * (1 - fold); m.head.rotation.y = lookY * 0.5;
    return;
  }
  if (m.kind === 'frog') {
    const u = ((a * 0.9 / (Math.PI * 2)) % 1 + 1) % 1, hw = smooth(Math.min(1, v * 1.6));
    const h = u < 0.5 ? Math.sin(u * Math.PI * 2) : 0, crouch = u > 0.8 ? smooth((u - 0.8) / 0.2) : 0, land = u > 0.5 && u < 0.7 ? Math.sin((u - 0.5) / 0.2 * Math.PI) : 0;
    const tilt = u < 0.5 ? -0.35 * Math.cos(u * Math.PI * 2) * h : 0;
    m.body.position.y = m._y0 + (0.36 * h - 0.07 * (crouch + land)) * hw - 0.08 * w + 0.12 * st + breathe * 0.6 * idle;
    m.body.rotation.x = tilt * hw + 0.12 * crouch * hw - 0.3 * w + 0.35 * st - 0.2 * hit;
    m.body.rotation.y = lookY * 0.4;
    m.body.rotation.z = 0.15 * hit + dk * 0.4;
    const back = (1.0 * h - 0.35 * crouch) * hw - 0.45 * w + 0.6 * st, front = (-0.6 * h + 0.3 * land) * hw + 0.2 * w - 0.4 * st;
    m.legs[2].rotation.x = m.legs[3].rotation.x = lerp(back, 1.2, dk); m.legs[0].rotation.x = m.legs[1].rotation.x = lerp(front, -1.0, dk);
    m.head.rotation.x = -0.1 * w + 0.1 * st;
    const tg = m.tongue, tl = st > 0.02 ? st * 1.7 : 0; tg.visible = tl > 0.02; tg.scale.z = Math.max(0.001, tl);
    return;
  }
  if (m.quad) {
    // paso (patas en diagonal) que se convierte en galope (patas delanteras juntas, traseras juntas)
    const gal = smooth(Math.max(0, Math.min(1, (v - 0.55) / 0.35)));
    const ph = [lerp(0, 0, gal), lerp(Math.PI, 0.5, gal), lerp(Math.PI, Math.PI, gal), lerp(0, Math.PI + 0.5, gal)];
    const amp = 0.5 * v + 0.28 * gal;
    const legX = ph.map(p => Math.sin(a + p) * amp);
    // agazaparse antes de saltar / estirarse en el salto / zarpazo al soltar el golpe
    const lt = Math.min(1, m._leapT / 0.45);
    for (let i = 0; i < 4; i++) {
      const fr = i < 2;
      let x = legX[i] + (fr ? -0.45 : 0.5) * w + (fr ? -1.25 : 1.15) * L + (fr ? -0.25 : 0.3) * hit * 0.3;
      if (i === 0) x += -1.3 * st; // la pata delantera da el zarpazo
      x = lerp(x, fr ? -0.5 : 0.5, dk);
      const kn = m.legs[i].userData.knee;
      if (kn) {
        // la pata se recoge mientras avanza por el aire y se estira al apoyar; las traseras van algo dobladas (corvejón)
        const lift = Math.max(0, -Math.cos(a + ph[i])) * Math.min(1, v * 2.2), rest = fr ? 0.06 : 0.5;
        let kx = rest * (1 - L) + lift * (fr ? 1.05 : 0.8) + (fr ? 0.55 : 0.35) * w - (i === 0 ? 0.3 * st : 0);
        kx = lerp(kx, 1.2, dk);
        kn.rotation.x = kx; x -= (fr ? 0.03 : 0.27) * (1 - L) * (1 - dk) + kx * 0.12 * w;
      }
      m.legs[i].rotation.x = x; m.legs[i].rotation.z = (i % 2 ? 1 : -1) * (0.06 * w + 0.15 * dk);
    }
    m.body.position.y = m._y0 + (0.035 * Math.cos(2 * a) * v * (1 - gal) + 0.08 * Math.sin(a) * gal) - 0.14 * w + 0.04 * st;
    m.body.rotation.x = m._bx0 + gal * 0.12 * Math.cos(a) + 0.12 * w + lerp(-0.35, 0.3, lt) * L + 0.18 * st - 0.2 * hit + breathe * idle;
    m.body.rotation.z = Math.sin(a) * 0.04 * v * (1 - gal) + sat(-m._turn * 0.05, 0.2) + 0.12 * hit + shake;
    m.head.rotation.x = -(m.body.rotation.x - m._bx0) * 0.6 + 0.05 * Math.sin(2 * a) * v + sniff + 0.25 * w - 0.35 * hit + 0.2 * st;
    m.head.rotation.y = lookY;
    const tx0 = m._tx0;
    m.tail.rotation.x = lerp(tx0 + breathe * 3 - 0.3 * v + 0.15 * gal * Math.sin(a * 2), tx0 + 0.55 + 0.15 * Math.sin(t * 14), w) - 0.6 * dk;
    m.tail.rotation.y = Math.sin(a * 0.5) * 0.35 * v + idle * 0.3 * Math.sin(t * 1.3) - sat(m._turn * 0.12, 0.5) + w * 0.12 * Math.sin(t * 9);
    if (m.tailTip) { m.tailTip.rotation.y = Math.sin(a * 0.5 - 0.9) * 0.45 * v + idle * 0.45 * Math.sin(t * 1.3 - 0.8) - sat(m._turn * 0.15, 0.6) + w * 0.3 * Math.sin(t * 9 - 1); m.tailTip.rotation.x = -0.35 + 0.25 * w - 0.2 * v; }
    return;
  }
  // mono: corre a cuatro patas apoyando los brazos, en reposo mira y se rasca
  const sw = Math.sin(a) * v, scratch = idle * Math.max(0, Math.sin(t * 0.33)) ** 10;
  m.body.position.y = m._y0 + 0.05 * Math.cos(2 * a) * v + breathe * idle - 0.06 * w;
  m.body.rotation.x = m._bx0 + 0.25 * v - 0.35 * w + 0.55 * st - 0.2 * hit;
  m.body.rotation.z = Math.sin(a) * 0.08 * v + sat(-m._turn * 0.05, 0.2) + 0.15 * hit;
  m.body.rotation.y = 0;
  let aL = sw * 1.0 - 0.15 * v, aR = -sw * 1.0 - 0.15 * v;
  aR = lerp(aR, -2.6, scratch) + Math.sin(t * 16) * 0.12 * scratch;
  const up = -2.5 + Math.sin(t * 20) * 0.15;
  aL = lerp(aL, up, w) + 1.9 * st; aR = lerp(aR, up, w) + 1.9 * st;
  m.legs[0].rotation.set(lerp(aL, -0.3, dk), 0, -0.25 * v - 0.3 * w); m.legs[1].rotation.set(lerp(aR, -0.3, dk), 0, 0.25 * v + 0.3 * w + 0.3 * scratch);
  m.legs[2].rotation.x = lerp(-sw * 0.9 + 0.15 * w, 0.4, dk); m.legs[3].rotation.x = lerp(sw * 0.9 + 0.15 * w, 0.4, dk);
  m.head.rotation.x = -(m.body.rotation.x - m._bx0) * 0.6 + 0.04 * Math.sin(2 * a) * v - 0.2 * hit + 0.3 * scratch;
  m.head.rotation.y = lookY + 0.25 * scratch;
  m.tail.rotation.x = m._tx0 + 0.25 * v * Math.sin(a * 2) + breathe * 4;
  m.tail.rotation.y = Math.sin(a * 0.4) * 0.5 * v + idle * 0.4 * Math.sin(t * 0.9);
}
