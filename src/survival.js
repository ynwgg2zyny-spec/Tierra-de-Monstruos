// Supervivencia: día/noche, lluvia, temperatura, hambre, sed, estados, comer y beber
import * as THREE from 'three';
import { G, isNight } from './state.js';
import { DAY_LEN, CLASSES, WORLD } from './data.js';
import { biome } from './biomes.js';
import { waterDepth } from './world.js';
import { hurtPlayer, floatText, playerDied, dust } from './combat.js';
import { FXU } from './toon.js';
import { initAmbient, updateAmbient, WATER } from './fx.js';
import { toast } from './ui.js';
import { clamp, lerp, rnd } from './noise.js';

let sun, hemi, rain, rainPos, fogDay = new THREE.Color('#9cc7b4'), fogNight = new THREE.Color('#0d1622'), fogDusk = new THREE.Color('#d98a5a'), fogRain = new THREE.Color('#5d6f6a');
const tmpC = new THREE.Color();
let dome, clouds, sunDisc, moonDisc, stars, sunGlow, breathT = 0;
const glowCol = new THREE.Color('#ff9a52'), duskTop = new THREE.Color('#7a5aa8'), waterNight = new THREE.Color(0.1, 0.15, 0.3), WHITE = new THREE.Color(1, 1, 1), sunV = new THREE.Vector3();
const skyDay = new THREE.Color('#7cc4f5'), skyNight = new THREE.Color('#0d1a3a'), skyRain = new THREE.Color('#56676c'), skyTop = new THREE.Color();
const cloudDay = new THREE.Color('#ffffff'), cloudDusk = new THREE.Color('#ffc2a8'), cloudNight = new THREE.Color('#26334d');

// Cielo de dibujo animado: degradado, sol/luna redondos y nubes planas
function buildCartoonSky(scene) {
  dome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 12), new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, glowCol: { value: glowCol }, duskTop: { value: duskTop }, glowDir: { value: new THREE.Vector2(1, 0) }, glow: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // degradado + resplandor naranja hacia donde sale o se pone el sol y tono violeta en lo alto
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 glowCol; uniform vec3 duskTop; uniform vec2 glowDir; uniform float glow; varying vec3 vD;
      void main(){ float t = smoothstep(-0.02, 0.3, vD.y); vec3 c = mix(horizon, top, t);
        float az = max(dot(normalize(vD.xz + 0.0001), glowDir), 0.0);
        c = mix(c, duskTop, glow * 0.45 * smoothstep(0.08, 0.7, vD.y));
        c = mix(c, glowCol, glow * (0.25 + 0.75 * az * az) * (1.0 - smoothstep(0.0, 0.5, vD.y)));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  dome.renderOrder = -2; dome.frustumCulled = false; scene.add(dome);
  const disc = (r, c) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: c, fog: false, depthWrite: false })); m.renderOrder = -1; m.frustumCulled = false; scene.add(m); return m; };
  sunDisc = disc(7, '#fff6c8'); moonDisc = disc(4.5, '#e8eefc');
  // cráteres de la luna
  for (const [x, y, r] of [[-1.3, 1.2, 1.1], [1.5, -0.4, 0.8], [-0.4, -1.9, 0.6], [0.9, 2.1, 0.5]]) { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 14), new THREE.MeshBasicMaterial({ color: '#c3cde6', fog: false, depthWrite: false })); c.position.set(x, y, 0.2); c.renderOrder = -0.5; c.frustumCulled = false; moonDisc.add(c); }
  // halo del sol
  { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,240,190,0.9)'); gr.addColorStop(0.35, 'rgba(255,220,150,0.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    sunGlow = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })); sunGlow.frustumCulled = false; scene.add(sunGlow); }
  // estrellas
  { const N = 260, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = rnd(0, 6.283), y = rnd(0.06, 1), r = Math.sqrt(1 - y * y); pos.set([Math.cos(a) * r * 132, y * 132, Math.sin(a) * r * 132], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); stars.frustumCulled = false; scene.add(stars); }
  clouds = new THREE.Group(); clouds.renderOrder = -1;
  const cm = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, depthWrite: false }), puff = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group(), a = i / 16 * Math.PI * 2 + rnd(-0.15, 0.15), R = rnd(100, 122);
    c.position.set(Math.cos(a) * R, rnd(32, 55), Math.sin(a) * R);
    const n = 3 + Math.floor(rnd(0, 4)), w = rnd(7, 12);
    for (let j = 0; j < n; j++) {
      const p = new THREE.Mesh(puff, cm), s = w * rnd(0.45, 0.8);
      p.scale.set(s, s * 0.55, s * 0.6); p.position.set((j - (n - 1) / 2) * w * 0.6, rnd(-0.5, 1.5) + (j % 2) * 1.2, rnd(-1, 1));
      p.renderOrder = -1; p.frustumCulled = false; c.add(p);
    }
    c.lookAt(0, c.position.y, 0); clouds.add(c);
  }
  clouds.userData.mat = cm; scene.add(clouds);
}
let warnT = 0;

export function initSky(scene) {
  const B = biome(), sk = B.sky;
  fogDay.set(sk.fogDay); fogNight.set(sk.fogNight); fogRain.set(sk.fogRain); skyDay.set(sk.skyDay); skyNight.set(sk.skyNight); skyRain.set(sk.skyRain);
  if (B.terrain === 'desierto') fogDusk.set('#e89a5a');
  hemi = new THREE.HemisphereLight(B.dark ? 0x8a70c0 : 0xcfe8ff, B.hemiGround, 0.9); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1d6, 1.6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -30; sc.right = sc.top = 30; sc.near = 1; sc.far = 120;
  sun.shadow.bias = -0.0015; scene.add(sun); scene.add(sun.target);
  scene.fog = new THREE.Fog(fogDay, 25, 95); scene.background = fogDay.clone();
  buildCartoonSky(scene);
  // lluvia: segmentos que caen alrededor de la cámara
  const N = 900; rainPos = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) { const x = rnd(-25, 25), y = rnd(0, 22), z = rnd(-25, 25); rainPos.set([x, y, z, x + 0.05, y - 0.7, z], i * 6); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const wx = B.weather || {};
  rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: wx.sand ? 0xe0c080 : wx.snow ? 0xffffff : 0xbfd8e6, transparent: true, opacity: 0.5 }));
  rain.frustumCulled = false; scene.add(rain);
  rain.userData.fall = wx.sand ? 6 : wx.snow ? 5 : 26; rain.userData.side = wx.sand ? 22 : wx.snow ? 1.5 : 0;
  if (B.dark) { clouds.visible = false; sunDisc.visible = moonDisc.visible = false; stars.visible = sunGlow.visible = false; }
  // niebla baja sobre el agua en los Lagos
  const spots = [];
  if (B.terrain === 'lagos') for (let i = 0; i < 400 && spots.length < 18; i++) { const x = rnd(-105, 105), z = rnd(-105, 105); if (waterDepth(x, z) > 0.5) spots.push({ x, y: WORLD.WATER_Y, z }); }
  initAmbient(scene, spots);
}

function updateSky(dt) {
  const P = G.P, t = G.time, w = G.weather, B = biome();
  if (B.dark) { // Cuevas: siempre oscuro; la antorcha deja ver más lejos
    const torch = P.items.antorcha;
    sun.intensity = 0.12; hemi.intensity = 0.34; sun.position.set(P.x + 10, P.y + 40, P.z + 10); sun.target.position.set(P.x, P.y, P.z);
    G.scene.fog.color.copy(fogDay); G.scene.background.copy(fogDay);
    G.scene.fog.near = torch ? 8 : 3; G.scene.fog.far = torch ? 46 : 20;
    dome.position.copy(G.camera.position); dome.material.uniforms.horizon.value.copy(fogDay); dome.material.uniforms.top.value.copy(skyDay);
    rain.visible = false;
    WATER.sky.value.copy(fogDay); WATER.light.value.setRGB(0.5, 0.55, 0.75); WATER.glint.value = 0; FXU.wind.value = 0.25;
    updateAmbient(dt, { mode: 'dust', py: P.y, wind: 0, mist: 0 });
    return;
  }
  const ang = (t - 0.25) * Math.PI * 2; // 0 al amanecer, PI/2 al mediodía
  const elev = Math.sin(ang), day = clamp(elev * 3 + 0.3, 0, 1);
  sun.position.set(P.x + Math.cos(ang) * 50, P.y + Math.max(8, elev * 60), P.z + 25);
  sun.target.position.set(P.x, P.y, P.z);
  sun.intensity = lerp(0.08, 1.6, day) * (1 - w.rain * 0.55);
  sun.color.setHSL(0.1, 0.6, lerp(0.6, 0.92, clamp(elev * 2, 0, 1)));
  hemi.intensity = lerp(0.22, 0.95, day) * (1 - w.rain * 0.3);
  const dusk = clamp(1 - Math.abs(elev) * 4, 0, 1) * 0.6;
  tmpC.copy(fogNight).lerp(fogDay, day).lerp(fogDusk, dusk * day).lerp(fogRain, w.rain * 0.7 * Math.max(day, 0.3));
  G.scene.fog.color.copy(tmpC); G.scene.background.copy(tmpC);
  // cielo de caricatura que sigue a la cámara
  const cp = G.camera.position;
  dome.position.copy(cp); dome.material.uniforms.horizon.value.copy(tmpC);
  skyTop.copy(skyNight).lerp(skyDay, day).lerp(skyRain, w.rain * 0.8 * Math.max(day, 0.3));
  dome.material.uniforms.top.value.copy(skyTop);
  const sd = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.4).normalize();
  sunDisc.position.copy(cp).addScaledVector(sd, 125); sunDisc.lookAt(cp); sunDisc.visible = sd.y > -0.1 && w.rain < 0.6;
  // amanecer y atardecer: resplandor, halo del sol y estrellas
  const glow = clamp(dusk / 0.6, 0, 1) * clamp(day + 0.45, 0, 1) * (1 - w.rain * 0.85), du = dome.material.uniforms;
  du.glow.value = glow; du.glowDir.value.set(Math.cos(ang), 0.4).normalize();
  sunDisc.material.color.set('#fff6c8').lerp(glowCol, glow * 0.6);
  sunGlow.position.copy(cp).addScaledVector(sd, 124); sunGlow.lookAt(cp); sunGlow.visible = sunDisc.visible; sunGlow.material.opacity = 0.55 + glow * 0.45;
  stars.position.copy(cp); stars.rotation.y += dt * 0.002; stars.material.opacity = clamp(1 - day * 2.2, 0, 1) * (1 - w.rain); stars.visible = stars.material.opacity > 0.02;
  // agua: refleja el color del cielo y brilla con el sol; viento más fuerte con mal tiempo
  WATER.sky.value.copy(tmpC).lerp(glowCol, glow * 0.45); WATER.light.value.copy(waterNight).lerp(WHITE, day).multiplyScalar(1 - w.rain * 0.3);
  WATER.sun.value.copy(sunV.copy(sd).multiplyScalar(sd.y > 0 ? 1 : -1)); WATER.glint.value = (sd.y > 0 ? day : 0.3) * (1 - w.rain);
  const wx = B.weather || {}; FXU.wind.value = 0.7 + w.rain * (wx.sand ? 1.4 : 0.9);
  // motas de ambiente según el territorio y la hora
  const T = B.terrain, night = day < 0.25, mode = T === 'desierto' ? 'sand' : T === 'montanas' ? 'snow' : w.rain > 0.4 ? null : night && (T === 'jungla' || T === 'lagos') ? 'firefly' : T === 'jungla' && day > 0.6 ? 'leaf' : null;
  updateAmbient(dt, { mode, py: P.y, wind: FXU.wind.value, mist: clamp(1 - Math.abs(t - 0.27) / 0.09, 0, 1) * (1 - w.rain) });
  // vaho al respirar cuando hace frío
  if (P.temp < 42 && G.camMode === 'third') { breathT -= dt; if (breathT <= 0) { breathT = 2.6; dust(P.x + Math.sin(P.yaw) * 0.4, P.y + 1.5, P.z + Math.cos(P.yaw) * 0.4, 2, '#ffffff', 0.45); } }
  moonDisc.position.copy(cp).addScaledVector(sd, -125); moonDisc.lookAt(cp); moonDisc.visible = sd.y < 0.1 && w.rain < 0.6;
  clouds.position.set(cp.x, 0, cp.z); clouds.rotation.y += dt * 0.004;
  clouds.userData.mat.color.copy(cloudNight).lerp(cloudDay, day).lerp(cloudDusk, dusk * day).lerp(tmpC, w.rain * 0.6);
  G.scene.fog.near = lerp(25, 10, w.rain); G.scene.fog.far = lerp(isNight() ? 60 : 95, 45, w.rain);
  // lluvia
  rain.visible = w.rain > 0.05; rain.material.opacity = w.rain * 0.55;
  if (rain.visible) {
    const cam = G.camera.position; rain.position.set(cam.x, cam.y - 10, cam.z);
    for (let i = 0; i < rainPos.length; i += 6) {
      const f = rain.userData.fall, sd = rain.userData.side;
      rainPos[i + 1] -= f * dt; rainPos[i + 4] -= f * dt;
      if (sd) { rainPos[i] += sd * dt; rainPos[i + 3] += sd * dt; if (rainPos[i] > 25) { rainPos[i] -= 50; rainPos[i + 3] -= 50; } }
      if (rainPos[i + 1] < 0) { rainPos[i + 1] += 22; rainPos[i + 4] += 22; }
    }
    rain.geometry.attributes.position.needsUpdate = true;
  }
}

function updateWeather(dt) {
  const w = G.weather, wx = biome().weather; w.t -= dt;
  if (!wx) { w.target = 0; w.rain = 0; return; }
  if (w.t <= 0) {
    const raining = w.target > 0.5;
    w.target = raining ? 0 : (Math.random() < wx.chance ? 1 : 0);
    w.t = w.target ? rnd(50, 90) : rnd(80, 160);
    if (w.target && !raining) toast(wx.msg, '', 4);
  }
  w.rain += (w.target - w.rain) * Math.min(1, dt * 0.15);
}

export const inCampFire = () => G.camp && G.camp.parts.hoguera && Math.hypot(G.P.x - G.camp.x, G.P.z - G.camp.z) < 5;
export const underRoof = () => G.camp && G.camp.parts.refugio && Math.hypot(G.P.x - G.camp.x, G.P.z - G.camp.z) < 5;

function updateNeeds(dt) {
  const P = G.P, cl = CLASSES[P.cls], w = G.weather, B = biome(), wx = B.weather || {};
  const fire = inCampFire(), roof = underRoof();
  // mojado (la arena y la nieve no mojan como la lluvia)
  const wetRain = !wx.sand ? w.rain * (wx.snow ? 0.5 : 1) : 0;
  if ((wetRain > 0.4 && !roof) || waterDepth(P.x, P.z) > 0.4) P.wet = Math.min(30, P.wet + dt * 3);
  else P.wet = Math.max(0, P.wet - dt * (fire ? 6 : B.hazard === 'calor' ? 3 : 1));
  // temperatura corporal (50 = cómoda); cada territorio tiene su clima
  const elev = B.dark ? 0 : Math.sin((G.time - 0.25) * Math.PI * 2);
  let target = 50 + B.clim.off + elev * B.clim.amp - (roof ? 0 : wx.sand ? -6 * w.rain : w.rain * 14) - Math.min(14, P.wet * 0.6);
  if (target > 50) { if (P.items.turbante) target = 50 + (target - 50) * 0.4; if (roof) target = Math.min(target, 60); }
  if (target < 50 && P.items.abrigo) target = Math.min(50, target + 24);
  if (P.items.antorcha && B.hazard === 'frio' && (isNight() || w.rain > 0.5)) target += 4;
  if (fire) target = Math.max(target, 55);
  P.temp += (target - P.temp) * Math.min(1, dt * 0.08);
  // necesidades
  const hot = P.temp > 66 ? 1.6 : 1;
  P.hunger = Math.max(0, P.hunger - dt * 0.2 * cl.need);
  P.thirst = Math.max(0, P.thirst - dt * 0.3 * cl.need * hot * (w.rain > 0.5 && !wx.sand ? 0.5 : 1));
  // llenar cantimplora con la lluvia
  if (P.items.cantimplora && w.rain > 0.6 && !wx.sand && !wx.snow && P.water < 3) { P.waterRain = (P.waterRain || 0) + dt; if (P.waterRain > 8) { P.waterRain = 0; P.water++; floatText(P, '+1 trago (lluvia)', 'good'); } }
  // daño y regeneración
  let dmg = 0;
  if (P.hunger <= 0) dmg += 1;
  if (P.thirst <= 0) dmg += 1.5;
  if (P.temp < 24) dmg += 0.8;
  if (P.temp > 80) dmg += 0.6;
  if (P.status.veneno > 0) { P.status.veneno -= dt; dmg += P.cls === 'superviviente' ? 0.8 : 1.5; }
  if (P.status.sangrado > 0) { P.status.sangrado -= dt; dmg += 2; }
  if (dmg > 0) { P.hp -= dmg * dt; if (P.hp <= 0) { playerDied(); return; } }
  else if (P.hunger > 40 && P.thirst > 40) P.hp = Math.min(P.maxHp, P.hp + dt * (fire ? 3 : 0.5));
  // avisos
  warnT -= dt;
  if (warnT <= 0) {
    if (P.thirst < 20) { toast(B.hazard === 'calor' ? 'Tienes mucha sed. Busca un oasis o bebe de tu cantimplora.' : 'Tienes mucha sed. Bebe del río o de tu cantimplora.', 'bad'); warnT = 25; }
    else if (P.hunger < 20) { toast('Tienes hambre. Come fruta o carne asada.', 'bad'); warnT = 25; }
    else if (P.temp < 30) { toast(B.hazard === 'frio' ? 'Te estás congelando. Haz una hoguera o ponte un abrigo de pieles.' : 'Estás helado y empapado. Acércate a una hoguera.', 'bad'); warnT = 25; }
    else if (P.temp > 74) { toast('¡Golpe de calor! Ponte un turbante, refúgiate a la sombra del campamento o bebe mucho.', 'bad'); warnT = 25; }
  }
}

export function updateSurvival(dt) {
  const before = G.time;
  G.time += dt / DAY_LEN; if (G.time >= 1) { G.time -= 1; G.day++; }
  const B = biome();
  if (before < 0.77 && G.time >= 0.77 && B.night) toast(B.night, 'bad', 4);
  if (before < 0.25 && G.time >= 0.25 && !B.dark) toast(`Amanece el día ${G.day}.`, 'good');
  updateWeather(dt); updateNeeds(dt); updateSky(dt);
}

/* ---------------- Comer / beber / curar ---------------- */
export function drink() {
  const P = G.P;
  if (P.thirst >= 98 && !(P.items.cantimplora && P.water < 3)) { floatText(P, 'No tienes sed'); return; }
  P.thirst = Math.min(100, P.thirst + 30);
  if (P.items.cantimplora && P.water < 3) { P.water = 3; toast('Bebes y llenas la cantimplora (3 tragos).', 'good'); }
  else floatText(P, '+30 sed', 'good');
  if (Math.random() < 0.08 && P.cls !== 'superviviente') { P.status.veneno = Math.max(P.status.veneno, 8); toast('El agua no estaba limpia… estás envenenado.', 'bad'); }
}
export function drinkCanteen() {
  const P = G.P; if (P.water <= 0) { toast('La cantimplora está vacía.', 'bad'); return; }
  P.water--; P.thirst = Math.min(100, P.thirst + 30); floatText(P, '+30 sed', 'good');
}
export function drinkBottle() {
  const P = G.P; if (!(P.inv.botellaAgua > 0)) { toast('No tienes botellas de agua.', 'bad'); return; }
  P.inv.botellaAgua--; P.inv.botella++; P.thirst = Math.min(100, P.thirst + 30); floatText(P, '+30 sed', 'good');
}
// Botón Beber: primero la cantimplora, luego las botellas de agua
export function drinkAny() {
  const P = G.P;
  if (P.thirst >= 98) { floatText(P, 'No tienes sed'); return; }
  if (P.items.cantimplora && P.water > 0) return drinkCanteen();
  if (P.inv.botellaAgua > 0) return drinkBottle();
  toast(P.items.cantimplora ? 'La cantimplora está vacía. Llénala en el río.' : 'No llevas agua. Fabrica una cantimplora o botellas.', 'bad');
}
export const FOOD = { asada: 32, fruta: 14, carne: 12 };
export function eat(k) {
  const P = G.P; if (!P.inv[k]) return;
  P.inv[k]--; P.hunger = Math.min(100, P.hunger + FOOD[k]);
  if (k === 'fruta') P.thirst = Math.min(100, P.thirst + 6);
  floatText(P, `+${FOOD[k]} comida`, 'good');
  if (k === 'carne' && Math.random() < 0.35) { P.status.veneno = Math.max(P.status.veneno, 10); toast('La carne cruda te ha sentado mal: veneno. Ásala en la hoguera.', 'bad'); }
}
export function eatBest() {
  const P = G.P;
  if (P.hunger > 95) { if (P.thirst < 90 && P.water > 0) return drinkCanteen(); floatText(P, 'No tienes hambre'); return; }
  for (const k of ['asada', 'fruta', 'carne']) if (P.inv[k] > 0) return eat(k);
  if (P.water > 0) return drinkCanteen();
  toast('No tienes comida. Recoge fruta o caza.', 'bad');
}
export function useItem(k) {
  const P = G.P; if (!P.inv[k]) return;
  if (k === 'venda') { P.inv.venda--; P.hp = Math.min(P.maxHp, P.hp + 20); P.status.sangrado = 0; toast('Te vendas la herida.', 'good'); }
  if (k === 'antidoto') { P.inv.antidoto--; P.status.veneno = 0; toast('El veneno desaparece.', 'good'); }
  if (k === 'botiquin') { P.inv.botiquin--; P.hp = Math.min(P.maxHp, P.hp + 50); P.status.sangrado = 0; toast('+50 de vida.', 'good'); }
  if (k in FOOD) eat(k);
}
export function tempLabel(t) { return t < 24 ? 'Helado' : t < 38 ? 'Frío' : t < 62 ? 'Templado' : t < 75 ? 'Caluroso' : 'Sofocante'; }
