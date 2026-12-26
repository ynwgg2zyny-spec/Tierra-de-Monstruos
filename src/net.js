// Partida en grupo (cooperativo, 2 a 4 jugadores). Los dispositivos se conectan directamente entre sí
// (WebRTC, con la librería PeerJS): quien crea la partida es el "anfitrión" y reparte un código de sala.
// Los jugadores se ven y comparten mundo: el dispositivo del anfitrión mueve animales, forajidos y jefe, y reparte
// los cambios (árboles talados, campamento, vías). Cada módulo apunta en NET.h qué hacer con sus mensajes.
import { G, NET } from './state.js';
import { CLASSES, WEAPONS } from './data.js';
import { buildHumanoid, setWeapon, setArmor, animHumanoid, flash } from './models.js';
import { makeBlob } from './toon.js';
import { placeBlob, heightAt } from './world.js';
import { R, weaponLvl } from './player.js';
import { input } from './input.js';
import { angDiff } from './noise.js';
import * as THREE from 'three';
import { canHost, signRoom, checkRoom } from './auth.js';

const PREFIX = 'tdm3d-sala-', MAX = 4, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // sin I, L ni O, que se confunden
export const Net = { role: null, code: null, id: 0, count: 1, onLost: null, onTravel: null, onWorld: null };
const others = new Map(); // id → jugador remoto
let peer = null, hostConn = null, conns = new Map(), nextId = 1, sendT = 0, envT = 0, roster = [], PeerLib = null;
const v3 = new THREE.Vector3();

async function lib() {
  if (!PeerLib) PeerLib = (await import('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm')).Peer;
  return PeerLib;
}
const myInfo = () => ({ name: G.P.name, cls: G.P.cls, skin: G.P.skin, outfit: G.P.outfit });
const world = () => ({ seed: G.seed, biome: G.biome, time: G.time, day: G.day, weather: G.weather, defeated: G.defeated, bosses: G.bosses, rails: G.rails, camp: G.camp });
const setRole = r => { Net.role = r; NET.on = !!r; NET.host = r === 'host'; NET.guest = r === 'guest'; if (!r) NET.n = 1; };
NET.send = (m, except) => { if (NET.guest) { if (hostConn && hostConn.open) hostConn.send(m); } else if (NET.host) for (const [id, c] of conns) if (id !== except && c.conn.open && c.info) c.conn.send(m); };
NET.sendTo = (id, m) => { const c = conns.get(id); if (c && c.conn.open) c.conn.send(m); };
NET.players = () => targets;
let targets = [];
// Identifica a este dispositivo durante la sesión: si vuelve a entrar tras un corte, el anfitrión retira su conexión anterior
let uid = String(Math.random()).slice(2); try { uid = sessionStorage.getItem('tdm3d-uid') || uid; sessionStorage.setItem('tdm3d-uid', uid); } catch (e) { }
let joinN = 0, lastHost = 0, lastBeat = 0;
// Latido cada 2 s (sigue aunque la pestaña esté en segundo plano): detecta cortes que el navegador no avisa
setInterval(() => {
  const now = Date.now(), woke = now - lastBeat > 6000; lastBeat = now; if (!Net.role) return;
  if (woke) { lastHost = now; for (const c of conns.values()) c.seen = now; } // este dispositivo ha estado dormido: se da un margen a los demás
  if (Net.role === 'guest') {
    if (hostConn && hostConn.open) { hostConn.send({ t: 'k' }); if (now - lastHost > 12000) hostConn.close(); }
  } else {
    if (peer && peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch (e) { }
    for (const c of [...conns.values()]) { if (now - c.seen > 30000) c.conn.close(); else if (c.conn.open) c.conn.send({ t: 'k' }); }
  }
}, 2000);
const r2 = n => Math.round(n * 100) / 100;

// Mi estado, en una lista corta que se envía unas 12 veces por segundo
function myState() {
  const P = G.P, w = WEAPONS[P.weapon];
  const atkP = R.plunge ? 0.38 : R.atk ? R.atk.t / R.atk.dur : w.gun ? (R.aimT > 0 ? 0.99 : -1) : (input.atk && R.charge > 0.1 ? 0.35 : -1);
  return [r2(P.x), r2(P.y), r2(P.z), r2(P.yaw), r2(R.air ? 0 : R.speed), r2(atkP), (R.plunge || (R.atk ? R.atk.heavy : R.charge > 0.45)) ? 1 : 0,
    r2(R.roll > 0 ? 1 - R.roll / 0.42 : 0), R.air ? 1 : 0, R.swim ? 1 : 0, r2(R.dirF), r2(R.dirS), R.atk ? R.atk.v || 0 : 0, r2(R.dead > 0 ? 0 : R.hurtT || 0),
    r2(R.dead > 0 ? Math.max(0.01, (1.6 - R.dead) / 0.6) : 0), P.weapon, weaponLvl(P.weapon), P.armor || '', R.gest ? R.gest.k : '', r2(R.gest ? R.gest.t / R.gest.dur : -1),
    r2(R.reloadT > 0 ? 1 - R.reloadT / R.reloadDur : -1), P.hp > 0 && !(R.dead > 0) ? Math.max(1, Math.round(P.hp / P.maxHp * 100)) : 0, G.paused ? 1 : 0, R.down > 0 ? Math.ceil(R.down) : 0];
}

/* ---------------- Jugadores remotos ---------------- */
function addOther(id, info) {
  let o = others.get(id);
  if (o && o.info.cls === info.cls && o.info.skin === info.skin && o.info.outfit === info.outfit) { o.info = info; o.tag.textContent = info.name; return o; }
  if (o) dropOther(id);
  const c = CLASSES[info.cls] || CLASSES.cazador;
  const model = buildHumanoid({ skin: info.skin, outfit: info.outfit, hat: c.hat, headwear: 'cowboy', felt: c.felt, vest: '#5a3a26', bandana: 'neck', holster: true });
  model.group.visible = false; G.scene.add(model.group);
  const blob = makeBlob(0.5); blob.visible = false; G.scene.add(blob);
  const tag = document.createElement('div'); tag.className = 'ptag'; tag.textContent = info.name; tag.hidden = true; document.body.appendChild(tag);
  o = { id, info, model, blob, tag, s: null, x: 0, y: 0, z: 0, yaw: 0, sp: 0, walk: 0, weapon: null, wl: 0, armor: null };
  o.tgt = { id, remote: true, x: 0, y: 0, z: 0, alive: false, inv: { fruta: 0 }, items: {} }; // lo que ven de él las fieras del anfitrión
  others.set(id, o); targets = [...others.values()].map(x => x.tgt); return o;
}
function dropOther(id) {
  const o = others.get(id); if (!o) return;
  G.scene.remove(o.model.group); G.scene.remove(o.blob); o.tag.remove(); others.delete(id); targets = [...others.values()].map(x => x.tgt);
}
function clearOthers() { for (const id of [...others.keys()]) dropOther(id); }
function setRoster(list) {
  roster = list; Net.count = NET.n = list.length;
  for (const p of list) if (p.id !== Net.id) addOther(p.id, p);
  for (const id of [...others.keys()]) if (!list.some(p => p.id === id)) dropOther(id);
  const chip = document.getElementById('netChip'); if (chip) { chip.hidden = !Net.role; chip.textContent = `Sala ${Net.code} · ${Net.count} ${Net.count === 1 ? 'jugador' : 'jugadores'}`; }
}
function updateOthers(dt) {
  const k = 1 - Math.exp(-14 * dt), W = innerWidth, H = innerHeight;
  for (const o of others.values()) {
    const s = o.s, m = o.model; if (!s) continue;
    const T = o.tgt; T.x = s[0]; T.y = s[1]; T.z = s[2]; T.alive = s[21] > 0; T.busy = !!s[22]; T.down = s[23] || 0; T.name = o.info.name;
    const lab = T.down ? `${o.info.name} · caído (${T.down})` : o.info.name; if (o.lab !== lab) { o.lab = lab; o.tag.textContent = lab; o.tag.classList.toggle('down', !!T.down); }
    if (!m.group.visible || Math.hypot(s[0] - o.x, s[2] - o.z) > 8) { o.x = s[0]; o.y = s[1]; o.z = s[2]; o.yaw = s[3]; } // aparece o se teletransporta
    o.x += (s[0] - o.x) * k; o.y += (s[1] - o.y) * k; o.z += (s[2] - o.z) * k; o.yaw += angDiff(o.yaw, s[3]) * k; o.sp += (s[4] - o.sp) * k;
    m.group.visible = true; m.group.position.set(o.x, o.y, o.z); m.group.rotation.y = o.yaw;
    if (o.weapon !== s[15] || o.wl !== s[16]) { o.weapon = s[15]; o.wl = s[16]; if (WEAPONS[o.weapon]) setWeapon(m, o.weapon, o.wl); }
    if (o.armor !== s[17]) { o.armor = s[17]; setArmor(m, o.armor || null); }
    if (m.holsterGun) m.holsterGun.visible = o.weapon !== 'revolver';
    o.walk += dt * 5.2 * 1.6 * Math.max(0, Math.min(1, o.sp)) * (o.sp > 0.05 ? 1 : 0);
    m.hurt = s[13]; m.swim = !!s[9]; m.dirF = s[10]; m.dirS = s[11]; m.atkVar = s[12]; m.deadK = s[14]; m.gest = s[18] || null; m.gestP = s[19]; m.reload = s[20];
    animHumanoid(m, o.walk, s[8] ? 0 : o.sp, s[14] > 0 ? -1 : s[5], !!s[6], s[7], s[8]);
    flash(m, s[13] > 0 ? s[13] * 3 : 0);
    placeBlob(o.blob, o.x, o.z, o.y - heightAt(o.x, o.z), !s[9]);
    // nombre sobre la cabeza
    v3.set(o.x, o.y + 2.45, o.z).project(G.camera);
    const d = Math.hypot(o.x - G.camera.position.x, o.z - G.camera.position.z);
    o.tag.hidden = v3.z > 1 || d > 60 || G.mode !== 'play';
    if (!o.tag.hidden) o.tag.style.transform = `translate(${((v3.x + 1) / 2 * W).toFixed(1)}px, ${((1 - v3.y) / 2 * H).toFixed(1)}px) translate(-50%, -100%)`;
  }
}
// Para el minimapa
export const netPlayers = () => [...others.values()].filter(o => o.s).map(o => ({ x: o.x, z: o.z, name: o.info.name, down: o.tgt.down }));

/* ---------------- Anfitrión ---------------- */
// Crea la sala. Devuelve el código (4 letras). Si se pasa un código (tras viajar en tren) se reutiliza.
export async function hostGame(code = null) {
  if (!canHost()) throw new Error('Este dispositivo no puede crear partidas');
  const Peer = await lib();
  for (let tries = 0; tries < 6; tries++) {
    const c = code || Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
    try {
      await new Promise((ok, bad) => {
        const p = new Peer(PREFIX + c);
        const t = setTimeout(() => { p.destroy(); bad(new Error('timeout')); }, 12000);
        p.on('open', () => { clearTimeout(t); peer = p; ok(); });
        p.on('error', e => { clearTimeout(t); if (!peer) { p.destroy(); bad(e); } });
      });
      setRole('host'); Net.code = c; Net.id = 0; nextId = 1; conns = new Map();
      peer.on('connection', onGuest);
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } }); // el servicio de salas se cayó un momento: los ya conectados siguen
      setRoster([{ id: 0, ...myInfo() }]);
      return c;
    } catch (e) {
      if (code && e && e.type === 'unavailable-id') await new Promise(r => setTimeout(r, 1500)); // el código anterior aún no se ha liberado
      else if (!e || e.type !== 'unavailable-id') throw e;
    }
  }
  throw new Error('No se ha podido crear la sala');
}
function onGuest(conn) {
  conn.on('open', () => {
    const id = nextId++; conn.tdmId = id; conns.set(id, { conn, info: null, s: null, seen: Date.now() });
    conn.on('data', async m => {
      const c = conns.get(id); if (!c || !m) return; c.seen = Date.now();
      if (m.t === 'me') {
        if (c.info) return;
        c.uid = m.uid; // antes de esperar a la firma: así dos intentos seguidos del mismo dispositivo no se cuelan a la vez
        for (const [oid, oc] of conns) if (oid !== id && m.uid && oc.uid === m.uid) { conns.delete(oid); oc.conn.close(); } // el mismo dispositivo, que vuelve tras un corte
        if ([...conns.values()].filter(x => x.info).length >= MAX - 1) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); return; }
        const sig = await signRoom(Net.code, m.nonce, conn.peer); if (!conns.has(id)) return; c.info = m.info; conn.send({ t: 'hello', id, world: world(), sig }); sendRoster(); for (const k in NET.h) if (k.startsWith('join')) NET.h[k](id); Net.onJoin && Net.onJoin(m.info.name); }
      else if (m.t === 's') { c.s = m.s; const o = others.get(id); if (o) o.s = m.s; }
      else if (NET.h[m.t]) NET.h[m.t](m, id);
    });
    const bye = () => { if (conns.delete(id)) { const o = others.get(id); Net.onLeave && o && Net.onLeave(o.info.name); sendRoster(); } };
    conn.on('close', bye); conn.on('error', bye);
  });
}
function sendRoster() {
  const list = [{ id: 0, ...myInfo() }]; for (const [id, c] of conns) if (c.info) list.push({ id, ...c.info });
  setRoster(list);
  for (const c of conns.values()) if (c.conn.open) c.conn.send({ t: 'roster', list });
}
// Avisar a todos de que el tren sale hacia otro territorio
export function announceTravel() { for (const c of conns.values()) if (c.conn.open) c.conn.send({ t: 'travel' }); }

/* ---------------- Invitado ---------------- */
// Se conecta a una sala. Devuelve el mundo del anfitrión ({seed, biome, time...}). Reintenta unos segundos.
export async function joinGame(code, info, seconds = 25) {
  const Peer = await lib(); code = code.toUpperCase().trim();
  const until = performance.now() + seconds * 1000, me = ++joinN; let last = null;
  while (performance.now() < until) {
    if (me !== joinN) throw Object.assign(new Error('left'), { type: 'left' }); // ha salido al menú mientras se reconectaba
    try {
      const hello = await new Promise((ok, bad) => {
        const p = new Peer(), nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); let done = false, wait = null;
        const fail = e => { if (done) return; done = true; clearTimeout(t); p.destroy(); bad(e); };
        const t = setTimeout(() => fail(new Error('timeout')), 9000);
        p.on('error', fail);
        p.on('open', () => {
          const conn = p.connect(PREFIX + code, { reliable: true, serialization: 'json' });
          conn.on('open', () => conn.send({ t: 'me', info, nonce, uid }));
          conn.on('data', async m => {
            if (!m) return; lastHost = Date.now();
            if (wait) { wait.push(m); return; } // hasta comprobar la sala y cargar el mapa, los mensajes esperan
            if (m.t === 'full') return fail(Object.assign(new Error('full'), { type: 'full' }));
            if (m.t === 'hello' && !done) {
              wait = []; if (!await checkRoom(code, nonce, p.id, m.sig)) return fail(Object.assign(new Error('auth'), { type: 'auth' }));
              if (me !== joinN) return fail(new Error('left')); if (done) return; done = true; clearTimeout(t); const old = peer; peer = p; hostConn = conn; if (old) try { old.destroy(); } catch (e) { } setRole('guest'); Net.code = code; Net.id = m.id; ok(m.world);
              setTimeout(() => { const l = wait; wait = null; for (const x of l) onHostMsg(x); }, 0);
            } else if (done) onHostMsg(m);
          });
          const lost = () => { if (hostConn === conn) { hostConn = null; clearOthers(); Net.onLost && Net.onLost(); } };
          conn.on('close', lost); conn.on('error', lost);
        });
      });
      return hello;
    } catch (e) { last = e; if (e && (e.type === 'full' || e.type === 'auth')) throw e; await new Promise(r => setTimeout(r, 1200)); }
  }
  throw last || new Error('No se ha podido conectar');
}
function onHostMsg(m) {
  if (m.t === 'roster') setRoster(m.list);
  else if (m.t === 'all') { for (const [id, s] of m.p) { const o = others.get(id); if (o) o.s = s; } }
  else if (m.t === 'env') { if (Math.abs(m.time - G.time) > 0.004) G.time = m.time; G.day = m.day; G.weather.target = m.target; if (Math.abs(G.weather.rain - m.rain) > 0.15) G.weather.rain = m.rain; G.weather.t = 30; }
  else if (m.t === 'travel') Net.onTravel && Net.onTravel();
  else if (NET.h[m.t]) NET.h[m.t](m, 0);
}

/* ---------------- Cada fotograma ---------------- */
export function updateNet(dt) {
  if (!Net.role) return;
  if (G.mode === 'play' && G.P) {
    sendT -= dt;
    if (sendT <= 0) {
      sendT = 1 / 12; const mine = myState();
      if (Net.role === 'guest') { if (hostConn && hostConn.open) hostConn.send({ t: 's', s: mine }); }
      else for (const [id, c] of conns) {
        if (!c.conn.open || !c.info) continue;
        const p = [[0, mine]]; for (const [oid, oc] of conns) if (oid !== id && oc.s) p.push([oid, oc.s]);
        c.conn.send({ t: 'all', p });
      }
    }
    if (Net.role === 'host') { envT -= dt; if (envT <= 0) { envT = 2; for (const c of conns.values()) if (c.conn.open) c.conn.send({ t: 'env', time: G.time, day: G.day, target: G.weather.target, rain: G.weather.rain }); } }
  }
  updateOthers(dt);
}
// Salir de la sala (al volver al menú)
export function leaveGame() {
  joinN++;
  clearOthers(); const p = peer; peer = null; hostConn = null; conns = new Map(); setRole(null); Net.code = null; Net.count = 1;
  const chip = document.getElementById('netChip'); if (chip) chip.hidden = true;
  if (p) try { p.destroy(); } catch (e) { }
}
