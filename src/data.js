// Datos de diseño: clases, armas, recursos, recetas, criaturas, tienda
export const WORLD = { SIZE: 260, HALF: 130, LIMIT: 116, WATER_Y: -0.9 };
export const STATION_POS = { x: -78, z: 66 };
export const ARENA_POS = { x: 82, z: -72 };
export const DAY_LEN = 420; // segundos por día completo
export const SAVE_KEY = 'tdm3d-v1';

export const CLASSES = {
  cazador: { felt: '#4a3020', n: 'Cazador', d: '+30 % de daño. Las presas sueltan más monedas. Mejor puntería con armas de fuego.', dmg: 1.3, spd: 1, hp: 100, need: 1, yield: 0, skill: 'Golpe certero', sd: 'El siguiente golpe hace triple daño.', hat: '#6b4a2b', weapon: 'arco' },
  explorador: { felt: '#8a6a44', n: 'Explorador', d: '+20 % de velocidad y gasta menos energía al esquivar. Recarga más rápido.', dmg: 1, spd: 1.2, hp: 100, need: 1, yield: 0, skill: 'Esprint', sd: 'Corre muy rápido durante 4 s.', hat: '#c9a46a', weapon: 'hacha' },
  ingeniero: { felt: '#3a3530', n: 'Ingeniero', d: 'Recoge +1 de cada recurso. Fabricar cuesta menos (también balas y dinamita).', dmg: 1, spd: 1, hp: 100, need: 1, yield: 1, skill: 'Doble cosecha', sd: 'Recoge el doble durante 12 s.', hat: '#e8c33a', weapon: 'pala' },
  superviviente: { felt: '#6a2a22', n: 'Superviviente', d: '130 de vida, menos hambre y sed, resiste el veneno. Aguanta mejor el retroceso.', dmg: 1, spd: 1, hp: 130, need: 0.7, yield: 0, skill: 'Segundo aliento', sd: 'Recupera 40 de vida y cura estados.', hat: '#c4473a', weapon: 'lanza' },
};
export const SKINS = ['#f3d5b5', '#e2b28b', '#c68a5e', '#9b6541', '#6c4529', '#4a2e1c'];
export const OUTFITS = ['#b5523b', '#3f6e8c', '#5d7d3a', '#8a5aa8', '#d29a2e', '#41474d'];

export const WEAPONS = {
  punos: { n: 'Puños', dmg: 5, reach: 1.7, cd: 0.38, color: null },
  garrote: { n: 'Garrote', dmg: 10, reach: 2.1, cd: 0.5, color: '#7a5230' },
  hacha: { n: 'Hacha', dmg: 12, reach: 2.2, cd: 0.5, color: '#8d8d86' },
  pala: { n: 'Pala', dmg: 11, reach: 2.4, cd: 0.48, color: '#7d868c' },
  lanza: { n: 'Lanza', dmg: 13, reach: 2.9, cd: 0.55, color: '#a07a48' },
  machete: { n: 'Machete de obsidiana', dmg: 19, reach: 2.2, cd: 0.42, color: '#2a2233', bleed: true },
  arco: { n: 'Arco', dmg: 15, reach: 30, cd: 0.6, color: '#8a5a2b', ranged: true },
  // armas de fuego: cap = balas en el tambor, reload = segundos de recarga, ammo = munición que usan
  revolver: { n: 'Revólver', dmg: 20, reach: 28, cd: 0.32, ranged: true, gun: true, cap: 6, reload: 1.7, ammo: 'balas', spread: 0.05, noise: 24 },
  escopeta: { n: 'Escopeta', dmg: 9, reach: 11, cd: 0.7, ranged: true, gun: true, cap: 2, reload: 1.9, ammo: 'cartuchos', spread: 0.22, pellets: 6, noise: 30, twoHand: true },
  rifle: { n: 'Rifle', dmg: 46, reach: 48, cd: 1.0, ranged: true, gun: true, cap: 4, reload: 2.3, ammo: 'balas', spread: 0.01, noise: 34, twoHand: true },
  dinamita: { n: 'Dinamita', dmg: 65, reach: 14, cd: 0.9, ranged: true, throw: true, ammo: 'dinamita', noise: 40 },
};
export const GUNS = ['revolver', 'escopeta', 'rifle'];

export const RES = {
  madera: 'Madera', piedra: 'Piedra', liana: 'Liana', fibra: 'Fibra', hierba: 'Hierba medicinal',
  obsidiana: 'Obsidiana', fruta: 'Fruta', carne: 'Carne cruda', asada: 'Carne asada', piel: 'Piel',
  venda: 'Venda', antidoto: 'Antídoto', botiquin: 'Botiquín', flechas: 'Flechas', colmillo: 'Colmillo de Gorila',
  botella: 'Botella vacía', botellaAgua: 'Botella de agua', botellaVeneno: 'Botella de veneno',
  flechasFuego: 'Flechas de fuego', flechasVeneno: 'Flechas envenenadas',
  vendaMomia: 'Venda de la Momia', pielYeti: 'Piel de Yeti', escama: 'Escama del Monstruo', ala: 'Ala de Murciélago',
  balas: 'Balas', cartuchos: 'Cartuchos', polvora: 'Pólvora', azufre: 'Azufre', dinamita: 'Dinamita',
};
export const TROPHIES = ['colmillo', 'vendaMomia', 'pielYeti', 'escama', 'ala'];

// cost: recursos; out: lo que da; need: 'mesa' | 'hoguera' (estructura del campamento cercana)
export const RECIPES = [
  { id: 'hacha', n: 'Hacha de piedra', d: 'Herramienta: doble de madera al talar.', cost: { madera: 3, piedra: 2, liana: 1 }, tool: 'hacha' },
  { id: 'pico', n: 'Pico de piedra', d: 'Herramienta: doble de piedra y permite extraer obsidiana.', cost: { madera: 3, piedra: 3, liana: 1 }, tool: 'pico' },
  { id: 'garrote', n: 'Garrote', d: 'Arma · daño 10.', cost: { madera: 4 }, weapon: 'garrote' },
  { id: 'lanza', n: 'Lanza', d: 'Arma · daño 13 · gran alcance.', cost: { madera: 3, piedra: 1, liana: 2 }, weapon: 'lanza' },
  { id: 'arco', n: 'Arco', d: 'Arma a distancia · daño 15. Usa flechas.', cost: { madera: 4, liana: 3, fibra: 3 }, weapon: 'arco', need: 'mesa' },
  { id: 'flechas', n: 'Flechas ×6', d: 'Munición para el arco.', cost: { madera: 2, piedra: 1, fibra: 2 }, give: { flechas: 6 } },
  { id: 'machete', n: 'Machete de obsidiana', d: 'Arma · daño 19 · provoca sangrado.', cost: { madera: 2, obsidiana: 4, liana: 2 }, weapon: 'machete', need: 'mesa' },
  { id: 'flechasFuego', n: 'Flechas de fuego ×3', d: 'Queman al enemigo unos segundos y asustan a las fieras. Con lluvia queman menos.', cost: { flechas: 3, fibra: 1, madera: 1 }, give: { flechasFuego: 3 }, need: 'hoguera' },
  { id: 'botella', n: 'Botella de calabaza', d: 'Llénala de agua en el río o de veneno arrancando plantas venenosas (sin envenenarte).', cost: { madera: 1, liana: 1, fibra: 1 }, give: { botella: 1 } },
  { id: 'armPiel', n: 'Armadura de piel', d: 'Ligera · −15 % de daño recibido.', cost: { piel: 3, fibra: 2 }, armor: 'piel', need: 'mesa' },
  { id: 'armCuero', n: 'Armadura de madera y cuero', d: 'Media · −30 % de daño · rodar y saltar gastan +25 % de energía.', cost: { piel: 2, madera: 5, liana: 3 }, armor: 'cuero', need: 'mesa' },
  { id: 'armHueso', n: 'Armadura de hueso de Gorila', d: 'Pesada · −45 % de daño · rodar y saltar gastan +50 % de energía.', cost: { colmillo: 1, piel: 3, piedra: 6 }, armor: 'hueso', need: 'mesa' },
  { id: 'venda', n: 'Venda', d: 'Recupera 20 de vida y detiene el sangrado.', cost: { fibra: 3 }, give: { venda: 1 } },
  { id: 'antidoto', n: 'Antídoto', d: 'Cura el veneno.', cost: { hierba: 3, fruta: 1 }, give: { antidoto: 1 }, need: 'hoguera' },
  { id: 'cantimplora', n: 'Cantimplora', d: 'Guarda 3 tragos de agua. Se llena en el río o con lluvia.', cost: { piel: 1, liana: 1 }, item: 'cantimplora' },
  { id: 'turbante', n: 'Turbante', d: 'Desierto: te protege del calor del día.', cost: { fibra: 4, piel: 1 }, item: 'turbante' },
  { id: 'abrigo', n: 'Abrigo de pieles', d: 'Montañas: te protege del frío.', cost: { piel: 4, fibra: 2 }, item: 'abrigo', need: 'mesa' },
  { id: 'flotador', n: 'Flotador', d: 'Lagos: nadas sin gastar energía en aguas profundas.', cost: { madera: 3, liana: 3, piel: 1 }, item: 'flotador' },
  { id: 'polvora', n: 'Pólvora ×3', d: 'Azufre y carbón de la hoguera. Sirve para balas, cartuchos y dinamita.', cost: { azufre: 1, madera: 2 }, give: { polvora: 3 }, need: 'hoguera' },
  { id: 'balas', n: 'Balas ×6', d: 'Para el revólver y el rifle.', cost: { polvora: 2, piedra: 1 }, give: { balas: 6 }, need: 'mesa' },
  { id: 'cartuchos', n: 'Cartuchos ×4', d: 'Para la escopeta.', cost: { polvora: 2, fibra: 1 }, give: { cartuchos: 4 }, need: 'mesa' },
  { id: 'dinamita', n: 'Dinamita ×2', d: 'Se lanza y explota: daña en área y rompe rocas. ¡No te quedes cerca!', cost: { polvora: 3, fibra: 1, liana: 1 }, give: { dinamita: 2 }, need: 'mesa' },
  { id: 'antorcha', n: 'Antorcha', d: 'Ilumina a tu alrededor (imprescindible en las Cuevas) y aleja a las fieras que acechan.', cost: { madera: 1, fibra: 2 }, item: 'antorcha' },
];

export const STRUCTS = [
  { id: 'hoguera', n: 'Hoguera', d: 'Crea tu campamento aquí. Cura, calienta, asa carne y ahuyenta animales.', cost: { madera: 5, piedra: 3 } },
  { id: 'refugio', n: 'Refugio de hojas', d: 'Te protege de la lluvia. Permite dormir hasta el amanecer.', cost: { madera: 8, fibra: 6, liana: 3 } },
  { id: 'mesa', n: 'Mesa de trabajo', d: 'Desbloquea arco, machete, armaduras y mejoras de armas.', cost: { madera: 6, piedra: 4 } },
  { id: 'empalizada', n: 'Empalizada', d: 'Ningún animal entra en el campamento.', cost: { madera: 14, liana: 5 } },
];

// beh: thief (roba fruta) · aggr (ataca) · stalker (acecha) · terr (defiende su guarida) · prey (huye)
// coin: moneda del territorio que suelta · model: cómo se dibuja
export const CREATURES = {
  mono: { n: 'Mono', hp: 18, dmg: 0, spd: 4.4, beh: 'thief', r: 0.45, drops: { carne: 1 }, coin: [1, 2], color: '#7a5233', face: '#d9b48a', model: 'monkey', h: 0.9 },
  monoFurioso: { n: 'Mono furioso', hp: 16, dmg: 5, spd: 5, beh: 'aggr', r: 0.45, drops: {}, coin: [0, 1], color: '#5b3a22', face: '#e08a6a', windup: 0.35, range: 1.5, model: 'monkey', sc: 1.05, h: 0.9 },
  pantera: { n: 'Pantera', hp: 45, dmg: 11, spd: 5.3, beh: 'stalker', r: 0.6, drops: { carne: 2, piel: 1 }, coin: [2, 4], color: '#1c1c22', windup: 0.5, range: 2, model: 'cat', stealth: true, h: 1.1 },
  tigre: { n: 'Tigre', hp: 85, dmg: 16, spd: 4.7, beh: 'terr', r: 0.75, drops: { carne: 3, piel: 2 }, coin: [4, 6], color: '#d9822b', windup: 0.45, range: 2.3, bleed: true, model: 'cat', h: 1.3 },
  // Desierto
  chacal: { n: 'Chacal', hp: 30, dmg: 7, spd: 5.8, beh: 'aggr', aggroR: 14, nightOnly: false, r: 0.5, drops: { carne: 1, piel: 1 }, coin: [1, 3], windup: 0.35, range: 1.6, model: 'quad', look: { base: '#c99a5a', belly: '#ecd6a8', sc: 0.85, ears: true, snout: true }, h: 0.9 },
  serpiente: { n: 'Serpiente de arena', hp: 26, dmg: 9, spd: 4.2, beh: 'stalker', ambush: true, stealth: true, r: 0.4, drops: { carne: 1 }, coin: [2, 3], windup: 0.4, range: 1.6, poison: 8, model: 'snake', color: '#d8b070', h: 0.6 },
  escorpion: { n: 'Escorpión gigante', hp: 90, dmg: 14, spd: 3.6, beh: 'terr', r: 0.85, drops: { carne: 2 }, coin: [5, 7], windup: 0.5, range: 2.2, poison: 10, model: 'bug', look: { color: '#5a3a22', legs: 8, tail: true, sc: 1.3, claws: true }, h: 1.0 },
  // Montañas
  cabra: { n: 'Cabra montés', hp: 26, dmg: 0, spd: 5.4, beh: 'prey', r: 0.5, drops: { carne: 2, piel: 1 }, coin: [1, 2], model: 'quad', look: { base: '#e8e2d4', belly: '#bfb5a0', sc: 0.9, horns: true }, h: 1.0 },
  lobo: { n: 'Lobo', hp: 40, dmg: 10, spd: 5.6, beh: 'aggr', aggroR: 16, r: 0.55, drops: { carne: 2, piel: 1 }, coin: [2, 4], windup: 0.4, range: 1.8, model: 'quad', look: { base: '#6b7178', belly: '#c4c8cc', sc: 1.0, ears: true, snout: true }, h: 1.0 },
  oso: { n: 'Oso pardo', hp: 120, dmg: 18, spd: 4.2, beh: 'terr', r: 0.9, drops: { carne: 4, piel: 3 }, coin: [5, 8], windup: 0.55, range: 2.4, bleed: true, model: 'quad', look: { base: '#5a3a24', belly: '#7a5638', sc: 1.5, ears: true, stocky: true }, h: 1.5 },
  // Lagos
  nutria: { n: 'Nutria', hp: 16, dmg: 0, spd: 4.8, beh: 'thief', r: 0.4, drops: { carne: 1, piel: 1 }, coin: [1, 2], model: 'quad', look: { base: '#6a4a30', belly: '#b08a60', sc: 0.6, low: true, ears: true }, h: 0.6 },
  rana: { n: 'Rana venenosa', hp: 20, dmg: 6, spd: 4.6, beh: 'aggr', aggroR: 12, r: 0.45, drops: { carne: 1 }, coin: [1, 3], windup: 0.35, range: 1.6, poison: 7, model: 'frog', color: '#3fbf5a', spots: '#1a2a8a', h: 0.6 },
  caiman: { n: 'Caimán', hp: 100, dmg: 17, spd: 4.0, beh: 'terr', r: 0.8, drops: { carne: 3, piel: 2 }, coin: [5, 7], windup: 0.5, range: 2.4, bleed: true, model: 'quad', look: { base: '#4a5a30', belly: '#9aa070', sc: 1.3, low: true, long: true, snout: true }, h: 0.8, water: true },
  // Cuevas
  // Forajidos del Cañón Rojo: mantienen la distancia, apuntan (línea roja) y disparan. Rodar esquiva la bala.
  forajido: { n: 'Forajido', hp: 48, dmg: 11, spd: 4.4, beh: 'gunman', aggroR: 22, r: 0.5, drops: { balas: 3, polvora: 1 }, coin: [3, 5], windup: 0.8, range: 14, model: 'human', h: 1.8 },
  murcielago: { n: 'Murciélago', hp: 14, dmg: 5, spd: 6.0, beh: 'aggr', aggroR: 16, r: 0.4, drops: {}, coin: [1, 2], windup: 0.3, range: 1.6, model: 'bat', color: '#3a2a3a', fly: 1.8, h: 0.6 },
  arana: { n: 'Araña de cueva', hp: 34, dmg: 9, spd: 5.0, beh: 'stalker', ambush: true, stealth: true, r: 0.55, drops: { carne: 1 }, coin: [2, 4], windup: 0.45, range: 1.8, poison: 9, model: 'bug', look: { color: '#2a2230', legs: 8, sc: 1.0 }, h: 0.8 },
  escarabajo: { n: 'Escarabajo de cristal', hp: 140, dmg: 15, spd: 3.4, beh: 'terr', r: 0.9, drops: { piedra: 3, obsidiana: 1 }, coin: [6, 9], windup: 0.55, range: 2.3, model: 'bug', look: { color: '#3a6a9a', legs: 6, sc: 1.5, shell: '#7ad0ff' }, h: 1.2 },
};

// Armaduras: def = daño que absorben; st = multiplicador de energía al rodar y saltar
export const ARMORS = {
  piel: { n: 'Armadura de piel', def: 0.15, st: 1 },
  cuero: { n: 'Armadura de madera y cuero', def: 0.3, st: 1.25 },
  hueso: { n: 'Armadura de hueso de Gorila', def: 0.45, st: 1.5 },
};
// Mejora de armas: nivel 2 en la mesa de trabajo (materiales), nivel 3 en el mercado (jade)
export const WEAPON_LVL = [0, 1, 1.3, 1.65]; // multiplicador de daño por nivel
export const UPGRADE2 = {
  garrote: { piedra: 3, liana: 2 }, hacha: { piedra: 4, liana: 2, piel: 1 }, pala: { piedra: 4, liana: 2, piel: 1 },
  lanza: { obsidiana: 1, liana: 2, piel: 1 }, machete: { obsidiana: 2, piel: 1, liana: 1 }, arco: { liana: 3, fibra: 3, piel: 1 },
};
export const UPGRADE3_PRICE = 20;


export const SHOP = [
  { id: 'botiquin', n: 'Botiquín', d: 'Recupera 50 de vida.', price: 8, give: { botiquin: 1 } },
  { id: 'flechas', n: 'Flechas ×10', d: 'Munición.', price: 6, give: { flechas: 10 } },
  { id: 'antidoto', n: 'Antídoto', d: 'Cura el veneno.', price: 6, give: { antidoto: 1 } },
  { id: 'carne', n: 'Carne asada ×2', d: 'Comida lista.', price: 4, give: { asada: 2 } },
  { id: 'arco', n: 'Arco', d: 'Arma a distancia.', price: 20, weapon: 'arco' },
  { id: 'cantimplora', n: 'Cantimplora', d: 'Lleva agua contigo.', price: 6, item: 'cantimplora' },
  { id: 'botella', n: 'Botella vacía', d: 'Para agua o veneno.', price: 3, give: { botella: 1 } },
  { id: 'balas', n: 'Balas ×6', d: 'Para el revólver y el rifle.', price: 7, give: { balas: 6 } },
  { id: 'azufre', n: 'Azufre ×2', d: 'Para fabricar pólvora en la hoguera.', price: 5, give: { azufre: 2 } },
];
export const SELL = [['madera', 4, 1], ['piedra', 4, 1], ['fibra', 4, 1], ['fruta', 3, 1], ['carne', 1, 1], ['piel', 1, 3], ['obsidiana', 1, 3], ['azufre', 2, 2], ['vendaMomia', 1, 25], ['pielYeti', 1, 25], ['escama', 1, 25], ['ala', 1, 25]];

export const OBJECTIVES = [
  { t: 'Recoge madera y piedra', ok: g => g.stats.gathered >= 6 },
  { t: 'Fabrica un hacha (Mochila › Fabricar)', ok: g => g.P.tools.hacha },
  { t: 'Monta una hoguera para tu campamento', ok: g => !!g.camp },
  { t: 'Visita la estación de la Jungla', ok: g => g.stats.visited },
  { t: 'Fabrica o compra un arma', ok: g => g.P.weapons.length > 2 },
  { t: 'Habla con el sheriff (tablón de SE BUSCA)', ok: g => g.lore && g.lore.sheriff },
  { t: 'Derrota al Gorila gigante en las ruinas', ok: g => g.defeated },
  { t: 'Tiende la vía al Desierto (Mercado › Vías)', ok: g => g.rails && g.rails.jungla },
];
