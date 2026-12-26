// Interfaz: HUD, avisos, hojas (mochila, campamento, estación, pausa) y minimapa
import { Net, netPlayers } from './net.js';
import { G, isNight } from './state.js';
import { RES, RECIPES, STRUCTS, WEAPONS, SHOP, SELL, OBJECTIVES, CLASSES, STATION_POS, ARENA_POS, WORLD, ARMORS, UPGRADE2, UPGRADE3_PRICE, WEAPON_LVL } from './data.js';
import { R, equip, cam, weaponLvl, weaponDmg, equipArmor, AMMO, money, addMoney, coinKey, coinLabel } from './player.js';
import { craft, buildStruct, costOf, hasAll, needOk, owned, nearCamp, moveCampHere, cook, sleep, canSleepNow, upgradeAtBench, upgradeAtMerchant, poisonArrows, buildRail, exchange } from './crafting.js';
import { BIOMES, BIOME_ORDER, BOSSES, COINS, biome, reachable, nextBiome, RAIL_COST, RAIL_PRICE, EXCHANGE, coinName } from './biomes.js';
import { TROPHIES } from './data.js';
import { useItem, drinkCanteen, drinkBottle, tempLabel, FOOD } from './survival.js';
import { minimapCanvas, refreshBoard } from './world.js';
import { WANTED, TELEGRAMS, NOTES, BARNEY_HI, BARNEY_LORE, SHERIFF, ROSA } from './lore.js';
import { getTigerHomes } from './creatures.js';
import { save } from './save.js';
import { soundLevel, nextSoundLevel } from './sound.js';
import { resetInput } from './input.js';

const $ = s => document.querySelector(s);
let sheetFn = null, tab = {}, hudT = 0, miniT = 0, onQuit = null, onQuality = null, onTravel = null;

export function initUI(opts) {
  onQuit = opts.onQuit; onQuality = opts.onQuality; onTravel = opts.onTravel;
  $('#sheetWrap').addEventListener('pointerdown', e => { if (e.target.id === 'sheetWrap') closeSheet(); });
  $('#sheet').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'close') return closeSheet();
    if (a === 'tab') { tab[b.dataset.g] = v; return refresh(); }
    if (a === 'craft') craft(v);
    if (a === 'struct') buildStruct(v);
    if (a === 'use') useItem(v);
    if (a === 'canteen') drinkCanteen();
    if (a === 'bottle') drinkBottle();
    if (a === 'poisonArrows') poisonArrows();
    if (a === 'armor') equipArmor(v || null);
    if (a === 'ammo') { G.P.ammo = v; toast(`Munición: ${RES[v]}`); }
    if (a === 'upg2') upgradeAtBench(v);
    if (a === 'upg3') upgradeAtMerchant(v);
    if (a === 'equip') equip(v);
    if (a === 'moveCamp') moveCampHere();
    if (a === 'cook') cook(v === 'all');
    if (a === 'sleep') { sleep(); }
    if (a === 'buy') buy(v);
    if (a === 'rail') { buildRail(); if (G.rails[G.biome]) sendTelegram('via'); }
    if (a === 'bounty') claimBounty();
    if (a === 'exchange') exchange(v);
    if (a === 'travel') { closeSheet(); onTravel(v); return; }
    if (a === 'sell') sell(+v);
    if (a === 'quit') { closeSheet(); save(); onQuit(); return; }
    if (a === 'quality') { onQuality(); }
    if (a === 'ink') { G.ink = !G.ink; try { localStorage.setItem('tdm3d-ink', G.ink ? '1' : '0'); } catch (e) { } }
    if (a === 'sound') nextSoundLevel();
    if (a === 'resume') return closeSheet();
    if (a === 'give') return openSheet(give);
    if (a === 'pause') return openSheet(pause);
    if (a === 'giveCoin') { const [k, n] = v.split(':'); addMoney(+n, k); }
    if (a === 'giveRes') { const [k, n] = v.split(':'); G.P.inv[k] = Math.max(0, (G.P.inv[k] || 0) + +n); }
    refresh();
  });
}

/* ---------------- Avisos ---------------- */
export function toast(msg, kind = '', sec = 3) {
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = msg;
  const box = $('#toasts'); box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), sec * 1000); return el;
}
export function bossIntro() {
  const el = $('#bossIntro'); el.hidden = false; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  setTimeout(() => { el.hidden = true; }, 2600);
}

/* ---------------- Hojas ---------------- */
function openSheet(fn) { sheetFn = fn; G.paused = true; resetInput(); $('#sheetWrap').hidden = false; refresh(); }
export function closeSheet() { $('#sheetWrap').hidden = true; sheetFn = null; G.paused = false; save(); }
export const sheetOpen = () => !!sheetFn;
function refresh() { if (!sheetFn) return; const b = $('.sh-body'), sc = b ? b.scrollTop : 0; $('#sheet').innerHTML = sheetFn(); const nb = $('.sh-body'); if (nb) nb.scrollTop = sc; }
const head = (t, p) => `<div class="sh-head"><div><h2>${t}</h2>${p ? `<p>${p}</p>` : ''}</div><button class="x" data-a="close" aria-label="Cerrar">✕</button></div>`;
const tabs = (fn, list) => { const cur = tab[fn] || list[0][0]; return [cur, `<div class="tabs">${list.map(([k, n]) => `<button data-a="tab" data-v="${k}" data-g="${fn}" class="${cur === k ? 'on' : ''}">${n}</button>`).join('')}</div>`]; };
const costTxt = c => Object.entries(c).map(([k, v]) => `<span class="${(G.P.inv[k] || 0) >= v ? 'ok' : 'no'}">${v} ${RES[k].toLowerCase()} (${G.P.inv[k] || 0})</span>`).join(' · ');
const row = (t, d, btn) => `<div class="row"><div><div class="t">${t}</div><div class="d">${d}</div></div>${btn}</div>`;

/* Mochila */
export function openBag() { openSheet(bag); }
function bag() {
  const P = G.P, [cur, tb] = tabs('bag', [['inv', 'Inventario'], ['craft', 'Fabricar'], ['equip', 'Equipo']]);
  let h = head('Mochila', `${money()} de ${coinLabel()} · ${biome().n} · Día ${G.day}`) + '<div class="sh-body">' + tb;
  if (cur === 'inv') {
    h += '<div class="sec">Recursos</div><div class="grid2">';
    for (const k of ['madera', 'piedra', 'liana', 'fibra', 'hierba', 'obsidiana', 'piel', 'flechas', 'flechasFuego', 'flechasVeneno', 'botella']) h += `<div class="chip">${RES[k]}<b>${P.inv[k] || 0}</b></div>`;
    for (const k of TROPHIES) if (P.inv[k]) h += `<div class="chip">${RES[k]}<b>${P.inv[k]}</b></div>`;
    h += '</div><div class="sec">Monedas</div><div class="grid2">';
    for (const k in COINS) if (money(k) || k === coinKey()) h += `<div class="chip"><span><i class="coin" style="background:${COINS[k].c}"></i> ${coinName(k)}</span><b>${money(k)}</b></div>`;
    h += '</div><div class="sec">Comida y curas</div>';
    for (const k of ['asada', 'fruta', 'carne']) if (P.inv[k]) h += row(`${RES[k]} ×${P.inv[k]}`, `+${FOOD[k]} de comida${k === 'carne' ? ' · puede envenenar' : ''}`, `<button class="btn" data-a="use" data-v="${k}">Comer</button>`);
    for (const k of ['venda', 'antidoto', 'botiquin']) if (P.inv[k]) h += row(`${RES[k]} ×${P.inv[k]}`, { venda: '+20 vida, cura sangrado', antidoto: 'Cura veneno', botiquin: '+50 vida' }[k], `<button class="btn" data-a="use" data-v="${k}">Usar</button>`);
    if (P.items.cantimplora) h += row(`Cantimplora ${P.water}/3`, 'Llénala en el río o bajo la lluvia.', `<button class="btn" data-a="canteen" ${P.water ? '' : 'disabled'}>Beber</button>`);
    if (P.inv.botellaAgua) h += row(`Botella de agua ×${P.inv.botellaAgua}`, '+30 de sed. La botella queda vacía para volver a llenarla.', '<button class="btn" data-a="bottle">Beber</button>');
    if (P.inv.botellaVeneno) h += row(`Botella de veneno ×${P.inv.botellaVeneno}`, `Envenena hasta 6 flechas normales (tienes ${P.inv.flechas}).`, `<button class="btn" data-a="poisonArrows" ${P.inv.flechas ? '' : 'disabled'}>Envenenar</button>`);
    if (P.inv.botella) h += `<p class="note">Botellas vacías: ${P.inv.botella}. Llénalas de agua bebiendo en el río, o de veneno arrancando una planta venenosa (así no te envenenas).</p>`;
    if (!['asada', 'fruta', 'carne', 'venda', 'antidoto', 'botiquin', 'botellaAgua', 'botellaVeneno'].some(k => P.inv[k]) && !P.items.cantimplora) h += '<p class="note">No llevas comida ni curas.</p>';
    h += '<div class="sec">Campamento</div>';
    if (!G.camp) h += `<p class="note">Aún no tienes campamento. Constrúyelo en la pestaña Fabricar (Hoguera).</p>`;
    else if (!nearCamp(9)) h += row('Trasladar campamento aquí', 'Campamento nómada: recoges todo lo construido y lo montas donde estás.', `<button class="btn" data-a="moveCamp">Trasladar</button>`);
    else h += '<p class="note">Estás en tu campamento.</p>';
  }
  if (cur === 'craft') {
    if (!G.camp) { const s = STRUCTS[0], c = costOf(s.cost); h += '<div class="sec">Campamento</div>' + row(s.n, `${s.d}<br>${costTxt(c)}`, `<button class="btn" data-a="struct" data-v="hoguera" ${hasAll(c) ? '' : 'disabled'}>Montar</button>`); }
    h += '<div class="sec">Fabricar</div>';
    for (const rc of RECIPES) {
      const c = costOf(rc.cost), own = owned(rc), nOk = needOk(rc.need);
      const needTxt = rc.need ? `<br><span class="${nOk ? 'ok' : 'no'}">Requiere ${rc.need === 'mesa' ? 'mesa de trabajo' : 'hoguera'} cerca</span>` : '';
      h += row(rc.n, `${rc.d}<br>${costTxt(c)}${needTxt}`, own ? '<span class="status" style="--c:#87ba6b">Tienes</span>' : `<button class="btn" data-a="craft" data-v="${rc.id}" ${hasAll(c) && nOk ? '' : 'disabled'}>Fabricar</button>`);
    }
  }
  if (cur === 'equip') {
    h += '<div class="sec">Armas</div>';
    for (const w of P.weapons) { const W = WEAPONS[w], lv = w === 'punos' ? '' : ` · nv ${weaponLvl(w)}`; h += row(W.n + lv, W.gun ? `Arma de fuego · daño ${Math.round(weaponDmg(w))}${W.pellets ? ` ×${W.pellets} perdigones` : ''} · ${W.cap} disparos · usa ${RES[W.ammo].toLowerCase()} (${P.inv[W.ammo] || 0})` : W.throw ? `Se lanza y explota · tienes ${P.inv.dinamita}` : W.ranged ? `A distancia · daño ${Math.round(weaponDmg(w))}` : `Daño ${Math.round(weaponDmg(w))} · alcance ${W.reach}${W.bleed ? ' · sangrado' : ''}`, P.weapon === w ? '<span class="status" style="--c:#e2a440">Equipada</span>' : `<button class="btn" data-a="equip" data-v="${w}">Equipar</button>`); }
    if (P.weapons.includes('arco')) {
      h += '<div class="sec">Munición del arco</div>';
      for (const k of AMMO) h += row(`${RES[k]} ×${P.inv[k] || 0}`, { flechas: 'Normales.', flechasFuego: 'Queman y asustan a las fieras.', flechasVeneno: 'Envenenan: daño durante unos segundos.' }[k], P.ammo === k ? '<span class="status" style="--c:#e2a440">En uso</span>' : `<button class="btn" data-a="ammo" data-v="${k}" ${P.inv[k] ? '' : 'disabled'}>Usar</button>`);
    }
    h += '<div class="sec">Armadura</div>';
    if (!P.armors.length) h += '<p class="note">No tienes armaduras. Fabrícalas con la mesa de trabajo del campamento.</p>';
    for (const a of P.armors) { const A = ARMORS[a]; h += row(A.n, `−${Math.round(A.def * 100)} % de daño${A.st > 1 ? ` · rodar y saltar +${Math.round((A.st - 1) * 100)} % energía` : ''}`, P.armor === a ? '<button class="btn" data-a="armor" data-v="">Quitar</button>' : `<button class="btn" data-a="armor" data-v="${a}">Poner</button>`); }
    h += '<div class="sec">Herramientas y objetos</div><div class="grid2">';
    const list = [['hacha', 'Hacha', P.tools.hacha], ['pico', 'Pico', P.tools.pico], ['cantimplora', 'Cantimplora', P.items.cantimplora], ['antorcha', 'Antorcha', P.items.antorcha],
      ['turbante', 'Turbante', P.items.turbante], ['abrigo', 'Abrigo de pieles', P.items.abrigo], ['flotador', 'Flotador', P.items.flotador]];
    for (const [, n, has] of list) h += `<div class="chip">${n}<b>${has ? '✓' : '—'}</b></div>`;
    const cl = CLASSES[P.cls];
    h += `</div><div class="sec">${cl.n}</div><p class="note">${cl.d}<br><b>${cl.skill}:</b> ${cl.sd}</p>`;
  }
  return h + '</div>';
}

/* Campamento */
export function openCamp() { openSheet(campSheet); }
function campSheet() {
  const P = G.P, cp = G.camp.parts, [cur, tb] = tabs('camp', [['build', 'Construir'], ['cook', 'Cocina'], ['upg', 'Mejorar'], ['rest', 'Descanso']]);
  let h = head('Campamento', `Tu base nómada en ${biome().art}`) + '<div class="sh-body">' + tb;
  if (cur === 'build') for (const s of STRUCTS) { const c = costOf(s.cost); h += row(s.n, `${s.d}${cp[s.id] ? '' : '<br>' + costTxt(c)}`, cp[s.id] ? '<span class="status" style="--c:#87ba6b">Construido</span>' : `<button class="btn" data-a="struct" data-v="${s.id}" ${hasAll(c) ? '' : 'disabled'}>Construir</button>`); }
  if (cur === 'cook') {
    if (!cp.hoguera) h += '<p class="note">Necesitas la hoguera.</p>';
    else h += row(`Asar carne (${P.inv.carne} cruda)`, 'La carne asada alimenta más y no envenena.', `<span><button class="btn" data-a="cook" data-v="one" ${P.inv.carne ? '' : 'disabled'}>Asar 1</button> <button class="btn" data-a="cook" data-v="all" ${P.inv.carne > 1 ? '' : 'disabled'}>Todo</button></span>`);
    const rc = RECIPES.find(r => r.id === 'antidoto'), c = costOf(rc.cost);
    h += row(rc.n, `${rc.d}<br>${costTxt(c)}`, `<button class="btn" data-a="craft" data-v="antidoto" ${hasAll(c) && cp.hoguera ? '' : 'disabled'}>Preparar</button>`);
  }
  if (cur === 'upg') {
    if (!cp.mesa) h += '<p class="note">Construye la mesa de trabajo para mejorar tus armas.</p>';
    else {
      h += `<p class="note">Nivel 2 aquí con materiales. El nivel 3 (máximo) se compra en el mercado de la estación por ${UPGRADE3_PRICE} de ${coinLabel()}.</p>`;
      for (const w of P.weapons) {
        if (!UPGRADE2[w]) continue;
        const lv = weaponLvl(w), c = costOf(UPGRADE2[w]);
        h += row(`${WEAPONS[w].n} · nv ${lv}`, lv === 1 ? `Daño ${Math.round(weaponDmg(w))} → ${Math.round(WEAPONS[w].dmg * WEAPON_LVL[2])}<br>${costTxt(c)}` : lv === 2 ? 'Nivel 2. El nivel 3 está en el mercado.' : 'Nivel máximo.',
          lv === 1 ? `<button class="btn" data-a="upg2" data-v="${w}" ${hasAll(c) ? '' : 'disabled'}>Mejorar</button>` : `<span class="status" style="--c:#87ba6b">Nv ${lv}</span>`);
      }
    }
  }
  if (cur === 'rest') {
    const ok = canSleepNow();
    h += `<p class="note">Junto a la hoguera recuperas vida rápidamente y te secas. ${ok ? 'Ya puedes descansar.' : 'Se puede descansar desde el atardecer (18:00).'}</p>`;
    h += row('Descansar hasta el amanecer', cp.refugio ? 'Vida y energía al máximo, se curan veneno y sangrado. Al despertar tendrás algo de hambre y sed.' : 'Necesitas construir un refugio.', `<button class="btn solid" data-a="sleep" ${cp.refugio && ok ? '' : 'disabled'}>Descansar</button>`);
  }
  return h + '</div>';
}

/* Estación */
export function openStation() { openSheet(station); }
const shopList = () => [...SHOP, ...biome().shop];
function buy(id) {
  const it = shopList().find(s => s.id === id), P = G.P;
  if (money() < it.price) return;
  if (it.weapon && P.weapons.includes(it.weapon)) return;
  if (it.item && P.items[it.item]) return;
  addMoney(-it.price);
  if (it.give) for (const [k, v] of Object.entries(it.give)) P.inv[k] += v;
  if (it.weapon) { P.weapons.push(it.weapon); if (WEAPONS[it.weapon].gun) P.mag[it.weapon] = WEAPONS[it.weapon].cap; equip(it.weapon); if (it.weapon === 'escopeta') sendTelegram('escopeta'); }
  if (it.item) P.items[it.item] = true;
  toast(`Has comprado: ${it.n}`, 'good');
}
function sell(i) { const [k, n, price] = SELL[i], P = G.P; if ((P.inv[k] || 0) < n) return; P.inv[k] -= n; addMoney(price); }
function station() {
  const P = G.P, B = biome(), cn = coinLabel(), cc = COINS[B.coin].c;
  const [cur, tb] = tabs('station', [['talk', 'Charlar'], ['buy', 'Comprar'], ['sell', 'Vender'], ['upg', 'Mejorar'], ['cambio', 'Cambio'], ['rail', 'Vías']]);
  let h = head(`Estación de ${B.art}`, `Tienes <b style="color:${cc}">${money()} de ${cn}</b>`) + '<div class="sh-body">' + tb;
  if (cur === 'talk') {
    h += say('Barney Cobre, mercader', BARNEY_HI[G.biome] || BARNEY_HI.jungla);
    const n = bossesDown(); for (const l of BARNEY_LORE) if (l.need <= n) h += say('Barney', l.t);
    if (n < 5) h += '<p class="note">Vence a más guardianes y Barney te contará más cosas.</p>';
  }
  if (cur === 'buy') for (const it of shopList()) {
    const has = (it.weapon && P.weapons.includes(it.weapon)) || (it.item && P.items[it.item]);
    h += row(it.n, it.d, has ? '<span class="status" style="--c:#87ba6b">Tienes</span>' : `<button class="btn" data-a="buy" data-v="${it.id}" ${money() >= it.price ? '' : 'disabled'}>${it.price} ${cn}</button>`);
  }
  if (cur === 'sell') SELL.forEach(([k, n, p], i) => { if (TROPHIES.includes(k) && !P.inv[k]) return; h += row(`${n} × ${RES[k]}`, `Tienes ${P.inv[k] || 0}`, `<button class="btn" data-a="sell" data-v="${i}" ${(P.inv[k] || 0) >= n ? '' : 'disabled'}>+${p} ${cn}</button>`); });
  if (cur === 'upg') {
    h += `<p class="note">El herrero del mercado lleva tus armas de nivel 2 al nivel 3 (máximo) por ${UPGRADE3_PRICE} de ${cn}. El nivel 2 se hace en la mesa de tu campamento.</p>`;
    for (const w of P.weapons) {
      if (!UPGRADE2[w]) continue;
      const lv = weaponLvl(w);
      h += row(`${WEAPONS[w].n} · nv ${lv}`, lv === 2 ? `Daño ${Math.round(weaponDmg(w))} → ${Math.round(WEAPONS[w].dmg * WEAPON_LVL[3])}` : lv === 1 ? 'Primero mejórala a nivel 2 en la mesa de trabajo.' : 'Nivel máximo.',
        lv === 2 ? `<button class="btn" data-a="upg3" data-v="${w}" ${money() >= UPGRADE3_PRICE ? '' : 'disabled'}>${UPGRADE3_PRICE} ${cn}</button>` : `<span class="status" style="--c:${lv === 3 ? '#87ba6b' : '#8a96a0'}">Nv ${lv}</span>`);
    }
  }
  if (cur === 'cambio') {
    const [give, get] = EXCHANGE;
    h += `<p class="note">Aquí se paga con ${cn}. El cambista te da ${get} de ${cn} por cada ${give} de otra moneda.</p>`;
    let any = false;
    for (const k in COINS) {
      if (k === B.coin) continue;
      if (!money(k)) continue; any = true;
      h += row(`${coinName(k)[0].toUpperCase() + coinName(k).slice(1)}: tienes ${money(k)}`, `${give} de ${coinName(k)} → ${get} de ${cn}`, `<button class="btn" data-a="exchange" data-v="${k}" ${money(k) >= give ? '' : 'disabled'}>Cambiar</button>`);
    }
    if (!any) h += '<p class="note">No tienes monedas de otros territorios.</p>';
  }
  if (cur === 'rail') h += railTab();
  return h + '</div>';
}
function railTab() {
  const B = biome(), reach = reachable(), nx = nextBiome(G.biome), boss = BOSSES[B.boss];
  let h = '<div class="sec">Viajar en tren</div>';
  BIOME_ORDER.forEach(id => {
    const b = BIOMES[id], here = id === G.biome, ok = reach.includes(id);
    const d = here ? 'Estás aquí.' : ok ? `Guardián: ${BOSSES[b.boss].n}${G.bosses[id] ? ' (vencido)' : ''} · moneda: ${coinName(b.coin)}` : 'Sin vía todavía.';
    h += row(b.n, d, here ? '<span class="status" style="--c:#e2a440">Aquí</span>' : ok ? `<button class="btn solid" data-a="travel" data-v="${id}">Viajar</button>` : '<span class="status" style="--c:#8a96a0">Cerrado</span>');
  });
  if (nx) {
    h += `<div class="sec">Vía hacia ${BIOMES[nx].art}</div>`;
    if (G.rails[G.biome]) h += '<p class="note"><span class="status" style="--c:#87ba6b">Vía construida</span></p>';
    else if (!G.defeated) h += `<p class="note"><span class="status">${boss.n} bloquea la línea</span><br><br>Derrota al guardián de este territorio (marcado en rojo en el minimapa) para poder tender la vía.</p>`;
    else { const c = costOf(RAIL_COST); h += row(`Tender la vía a ${BIOMES[nx].n}`, `${costTxt(c)} · <span class="${money() >= RAIL_PRICE ? 'ok' : 'no'}">${RAIL_PRICE} ${coinLabel()} (${money()})</span>`, `<button class="btn solid" data-a="rail" ${hasAll(c) && money() >= RAIL_PRICE ? '' : 'disabled'}>Construir</button>`); }
  } else h += `<p class="note">Las Cuevas son el final de la línea.${G.defeated ? ' ¡Has unido los cinco territorios con el tren y vencido a sus guardianes!' : ''}</p>`;
  h += '<p class="note">Tu campamento de cada territorio se queda donde lo dejaste. Al viajar llegas a la estación del destino.</p>';
  return h;
}

/* ---------------- Historia: sheriff, telegramas, notas, Rosa ---------------- */
const say = (who, t) => `<div class="row"><div><div class="t">${who}</div><div class="d">«${t}»</div></div></div>`;
export function bossesDown() { return BIOME_ORDER.filter(id => id === G.biome ? G.defeated : G.bosses[id]).length; }
export function sendTelegram(k) {
  const L = G.lore; if (!L || L.tele.includes(k) || !TELEGRAMS[k]) return;
  L.tele.push(k); toast('TELEGRAMA · ' + TELEGRAMS[k], 'tele', 9);
}
function bountyState() { const b = G.lore.bounty[G.biome]; return b || (G.defeated ? 'ready' : ''); }
function claimBounty() {
  if (bountyState() !== 'ready') return;
  const W = WANTED[G.biome]; G.lore.bounty[G.biome] = 'paid'; addMoney(W.reward);
  toast(`El sheriff te paga la recompensa: +${W.reward} de ${coinLabel()}.`, 'good', 5); refreshBoard();
}
export function openSheriff() { G.lore.sheriff = true; refreshBoard(); openSheet(sheriffSheet); }
function sheriffSheet() {
  const [cur, tb] = tabs('sheriff', [['wanted', 'Se busca'], ['tele', 'Telegramas'], ['notes', 'Notas']]), W = WANTED[G.biome];
  let h = head(`Sheriff de ${biome().art}`, 'Oficina del sheriff y telégrafo de la Compañía') + '<div class="sh-body">' + tb;
  if (cur === 'wanted') {
    h += say('Sheriff', SHERIFF[G.biome]);
    const st = bountyState();
    h += '<div class="sec">Carteles</div>';
    h += row(`SE BUSCA: ${W.alias}`, `${W.d}<br>Recompensa: <b>${W.reward} de ${coinLabel()}</b>`,
      st === 'paid' ? '<span class="status" style="--c:#87ba6b">Cobrada</span>' : st === 'ready' ? '<button class="btn solid" data-a="bounty">Cobrar</button>' : '<span class="status" style="--c:#c0392b">Suelto</span>');
    h += row('SE BUSCA: "La Viuda" Rosa Calavera', 'Jefa de los Forajidos del Cañón Rojo. Vuela los trenes de la Compañía. Recompensa: 500 (pagada por Hierro y Vapor).', '<span class="status" style="--c:#c0392b">Suelta</span>');
    h += '<p class="note">Los forajidos llevan pañuelo rojo en la cara. Cuando apuntan verás una línea roja en el suelo: ¡rueda para esquivar la bala!</p>';
  }
  if (cur === 'tele') {
    if (!G.lore.tele.length) h += '<p class="note">No has recibido telegramas.</p>';
    for (const k of [...G.lore.tele].reverse()) h += `<div class="row"><div><div class="t">Compañía Hierro y Vapor</div><div class="d tele">${TELEGRAMS[k]}</div></div></div>`;
  }
  if (cur === 'notes') {
    const read = BIOME_ORDER.filter(id => G.lore.notes[id]);
    if (!read.length) h += '<p class="note">Aún no has encontrado notas. Busca un poste con un papel cerca de las ruinas de cada guardián.</p>';
    for (const id of read) h += row(NOTES[id].t, NOTES[id].d, '');
  }
  return h + '</div>';
}
export function openNote() {
  const first = !G.lore.notes[G.biome]; G.lore.notes[G.biome] = true;
  if (first) toast('Nota guardada (Sheriff › Notas).', 'good');
  openSheet(() => { const N = NOTES[G.biome]; return head(N.t, 'Clavada en un poste junto a las ruinas') + `<div class="sh-body"><p class="note letter">${N.d}</p></div>`; });
}
export function openRosa() {
  openSheet(() => {
    let h = head('"La Viuda" Rosa Calavera', 'Jefa de los Forajidos del Cañón Rojo') + '<div class="sh-body">';
    const n = bossesDown(); for (const l of ROSA) if (l.need <= n) h += say('Rosa', l.t);
    if (n < 4) h += '<p class="note">Rosa te mira con desconfianza. Quizá te cuente más cuando hayas avanzado por la línea.</p>';
    return h + '</div>';
  });
}

/* Añadir dinero y recursos al personaje propio (opcional) */
function give() {
  const P = G.P, btns = (a, k, ns) => `<div class="gv">${ns.map(n => `<button class="btn" data-a="${a}" data-v="${k}:${n}">+${n}</button>`).join('')}</div>`;
  return head('Añadir dinero y recursos', 'Solo para tu personaje. Se guarda con él.') + `<div class="sh-body">
    <div class="sec">Dinero</div>${Object.keys(COINS).map(k => row(COINS[k].n, `Tienes ${money(k)}`, btns('giveCoin', k, [10, 100]))).join('')}
    <div class="sec">Recursos</div>${Object.keys(RES).filter(k => !TROPHIES.includes(k)).map(k => row(RES[k], `Tienes ${P.inv[k] || 0}`, btns('giveRes', k, [5, 50]))).join('')}
    <div class="m-actions" style="margin-top:12px"><button class="big alt" data-a="pause">Volver a Pausa</button></div></div>`;
}

/* Pausa */
export function openPause() { openSheet(pause); }
function pause() {
  return head('Pausa', `${G.P.name} · ${CLASSES[G.P.cls].n} · Día ${G.day}`) + `<div class="sh-body">
    ${Net.role ? row('Partida en grupo', `Código de sala: <b>${Net.code}</b> · ${Net.count} ${Net.count === 1 ? 'jugador' : 'jugadores'}${Net.role === 'host' ? ' · tú has creado la sala' : ''}`, '') : ''}
    ${row('Calidad gráfica', `Ahora: ${G.quality === 'low' ? 'rendimiento (sin sombras)' : 'alta (con sombras)'}`, '<button class="btn" data-a="quality">Cambiar</button>')}
    ${row('Sonido ambiental', `Ahora: ${soundLevel()}`, '<button class="btn" data-a="sound">Cambiar</button>')}
    ${row('Líneas de cómic', `Ahora: ${G.ink ? 'activadas' : 'apagadas'} · dibuja contornos también por dentro; puede ir más lento`, '<button class="btn" data-a="ink">Cambiar</button>')}
    ${row('Dinero y recursos', 'Añade a tu personaje lo que quieras, si quieres', '<button class="btn" data-a="give">Añadir</button>')}
    <div class="sec">Controles</div>
    <p class="note"><b>Mover:</b> joystick en la mitad izquierda · <b>Cámara:</b> arrastra en la mitad derecha<br>
    <b>Atacar:</b> toca; mantén para golpe cargado · <b>Rodar:</b> esquiva con invulnerabilidad<br>
    <b>Saltar:</b> salta las ondas del Gorila · <b>Atacar en el aire:</b> caes golpeando el suelo alrededor<br>
    <b>Fijar:</b> centra la cámara en un enemigo · <b>Acción:</b> talar, recoger, beber, abrir<br>
    <b>Beber:</b> cantimplora o botellas · <b>Flecha:</b> cambia el tipo de flecha (con el arco)<br>
    <b>Armas de fuego:</b> toca Atacar para disparar; el botón de munición muestra las balas y sirve para recargar. Con lluvia la pólvora mojada puede fallar, y los disparos atraen a las fieras. La dinamita se lanza: ¡aléjate!<br>
    Teclado: WASD, flechas, Espacio (atacar), J (saltar), Mayús (rodar), E, F, Q, R, C, I, G (beber), Z (flecha / recargar).</p>
    <div class="m-actions" style="margin-top:12px"><button class="big" data-a="resume">Seguir jugando</button><button class="big alt" data-a="quit">Guardar y salir al menú</button></div></div>`;
}

/* ---------------- Objetivos de cada territorio ---------------- */
const HAZARD_OBJ = { calor: ['Consigue un turbante contra el calor', g => g.P.items.turbante], frio: ['Consigue un abrigo de pieles contra el frío', g => g.P.items.abrigo], agua: ['Consigue un flotador para nadar', g => g.P.items.flotador], oscuridad: ['Lleva una antorcha para ver en la oscuridad', g => g.P.items.antorcha] };
function objectives() {
  const B = biome(); if (G.biome === 'jungla') return OBJECTIVES;
  const nx = nextBiome(G.biome), bn = BOSSES[B.boss].n, list = [];
  if (B.hazard) list.push({ t: HAZARD_OBJ[B.hazard][0], ok: HAZARD_OBJ[B.hazard][1] });
  list.push({ t: `Monta tu campamento en ${B.art}`, ok: g => !!g.camp });
  list.push({ t: `Derrota ${bn === 'Momia gigante' ? 'a la' : 'al'} ${bn} (punto rojo del minimapa)`, ok: g => g.defeated });
  if (nx) list.push({ t: `Tiende la vía a ${BIOMES[nx].art} (Mercado › Vías)`, ok: g => g.rails[g.biome] });
  return list;
}

/* ---------------- HUD ---------------- */
const bar = (id, v, max) => { $(id).style.width = Math.max(0, v / max * 100) + '%'; };
export function updateHud(dt) {
  const P = G.P;
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.1;
    bar('#hpI', P.hp, P.maxHp); $('#hpv').textContent = Math.ceil(Math.max(0, P.hp));
    bar('#stI', P.stamina, 100);
    bar('#foodI', P.hunger, 100); bar('#waterI', P.thirst, 100);
    $('#tempI').style.left = `calc(${P.temp}% - 1px)`; $('#tempv').textContent = tempLabel(P.temp) + (P.wet > 5 ? ' · empapado' : '');
    $('#jade').textContent = money(); $('#hudCoin').style.background = COINS[coinKey()].c;
    const hour = Math.floor(G.time * 24), min = Math.floor((G.time * 24 % 1) * 60);
    $('#clock').textContent = `Día ${G.day} · ${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}${G.weather.rain > 0.4 ? ' · lluvia' : ''}`;
    const st = []; if (P.status.veneno > 0) st.push('<span class="st poison">Veneno</span>'); if (P.status.sangrado > 0) st.push('<span class="st bleed">Sangrado</span>');
    if (R.sprintT > 0) st.push('<span class="st buff">Esprint</span>'); if (R.doubleT > 0) st.push('<span class="st buff">Doble cosecha</span>'); if (R.powerHit) st.push('<span class="st buff">Golpe certero</span>');
    $('#statuses').innerHTML = st.join('');
    const obj = objectives().find(o => !o.ok(G));
    $('#objective').innerHTML = obj ? `<b>Objetivo</b><br>${obj.t}` : `<b>¡${biome().n} completado!</b><br>${nextBiome(G.biome) ? 'Viaja en tren al siguiente territorio' : 'Has conquistado la Tierra de Monstruos'}`;
    $('#btnAct').textContent = R.ctx ? R.ctx.label : '—'; $('#btnAct').classList.toggle('dim', !R.ctx || !R.ctx.type);
    $('#btnSkill').style.setProperty('--cd', Math.max(0, R.skillCd / 25));
    $('#btnLock').classList.toggle('on', !!R.lock);
    $('#btnWeapon').textContent = WEAPONS[P.weapon].n.split(' ')[0];
    const ammoB = $('#btnAmmo'), W = WEAPONS[P.weapon]; ammoB.hidden = P.weapon !== 'arco' && !W.gun;
    if (W.gun) { ammoB.innerHTML = R.reloadT > 0 ? 'Cargando<br>…' : `${P.mag[P.weapon] || 0}/${W.cap}<br><small>+${P.inv[W.ammo] || 0}</small>`; ammoB.dataset.k = 'gun'; ammoB.classList.toggle('dim', !(P.mag[P.weapon] > 0)); }
    else if (!ammoB.hidden) { ammoB.innerHTML = `${{ flechas: 'Flecha', flechasFuego: 'Fuego', flechasVeneno: 'Veneno' }[P.ammo]}<br>${P.inv[P.ammo] || 0}`; ammoB.dataset.k = P.ammo; ammoB.classList.remove('dim'); }
    const water = (P.items.cantimplora ? P.water : 0) + (P.inv.botellaAgua || 0), drinkB = $('#btnDrink');
    drinkB.hidden = !P.items.cantimplora && !P.inv.botellaAgua && !P.inv.botella;
    drinkB.textContent = `Beber ${water}`; drinkB.classList.toggle('dim', !water);
    // jefe
    const b = G.boss, bb = $('#bossbar');
    if (b && b.active && !b.dead) { bb.hidden = false; $('#bossI').style.width = (b.hp / b.maxHp * 100) + '%'; $('#bossPhase').textContent = `Fase ${b.phase}`; } else bb.hidden = true;
    const tg = $('#target');
    if (R.lock && R.lock !== b) { tg.hidden = false; tg.querySelector('span').textContent = R.lock.name; tg.querySelector('i').style.width = (R.lock.hp / R.lock.maxHp * 100) + '%'; } else tg.hidden = true;
    // caído, esperando ayuda
    const db = $('#downBox'); db.hidden = !(R.down > 0); if (R.down > 0) $('#downT').textContent = Math.ceil(R.down);
    // aviso de vida baja
    document.body.classList.toggle('lowhp', P.hp < P.maxHp * 0.25);
  }
  miniT -= dt; if (miniT <= 0) { miniT = 0.25; drawMini(); }
}

function drawMini() {
  const cv = $('#mini'), g = cv.getContext('2d'), P = G.P, S = cv.width, scale = S / 70; // 70 unidades de radio visible ~ 35
  g.save(); g.fillStyle = '#0b0e11'; g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2); g.rotate(cam.yaw); g.translate(-P.x * scale, -P.z * scale);
  const k = WORLD.SIZE / minimapCanvas.width;
  g.imageSmoothingEnabled = false;
  g.drawImage(minimapCanvas, -WORLD.HALF * scale, -WORLD.HALF * scale, minimapCanvas.width * k * scale, minimapCanvas.height * k * scale);
  const dot = (x, z, col, r = 4) => { g.fillStyle = col; g.beginPath(); g.arc(x * scale, z * scale, r, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); };
  dot(STATION_POS.x, STATION_POS.z, '#4fbf7a', 6);
  dot(ARENA_POS.x, ARENA_POS.z, G.defeated ? '#777' : '#d4573b', 7);
  if (G.camp) dot(G.camp.x, G.camp.z, '#e2a440', 5);
  for (const o of netPlayers()) dot(o.x, o.z, o.down ? '#ff5a4a' : '#6fc3ff', o.down ? 6 : 4.5); // compañeros de partida
  for (const c of G.creatures) if (!c.dead && (!c.def.stealth || c.alpha > 0.5) && Math.hypot(c.x - P.x, c.z - P.z) < 30) dot(c.x, c.z, c.def.dmg ? '#e98c74' : '#c9b48a', 2.5);
  g.restore();
  // jugador (siempre arriba = hacia donde mira la cámara)
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  const vx = fx * c - fz * s, vy = fx * s + fz * c;
  g.save(); g.translate(S / 2, S / 2); g.rotate(Math.atan2(vx, -vy));
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2); g.lineTo(-5, 5); g.closePath(); g.fill(); g.restore();
}
