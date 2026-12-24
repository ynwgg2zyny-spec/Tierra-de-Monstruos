// Estado compartido del juego. Pensado para serializarse (guardado) y,
// más adelante, sincronizarse en cooperativo: todo lo "de partida" vive aquí.
export const G = {
  scene: null, camera: null, renderer: null,
  mode: 'menu',          // 'menu' | 'play'
  paused: true,
  seed: 1,
  P: null,               // jugador
  creatures: [],
  boss: null,
  biome: 'jungla',       // territorio actual (cada uno es un mapa propio)
  defeated: false,       // jefe del territorio actual vencido (copia de bosses[biome])
  bosses: {},            // jefes vencidos por territorio
  rails: {},             // vías construidas: rails[a] = a está unido al siguiente territorio
  camp: null,            // campamento del territorio actual {x,z,parts:{hoguera,refugio,mesa,empalizada}}
  camps: {},             // campamentos guardados por territorio
  time: 0.3,             // 0 medianoche, .25 amanecer, .5 mediodía, .75 atardecer
  day: 1,
  weather: { rain: 0, target: 0, t: 90 },
  camMode: 'third',
  look: { name: 'Pedro', cls: 'cazador', skin: '#e2b28b', outfit: '#b5523b' },
  stats: { gathered: 0, visited: false, kills: 0 },
  // historia: telegramas recibidos, notas leídas, recompensas (bounty[biome] = 'ready' | 'paid'), charla con Barney
  lore: { tele: [], notes: {}, bounty: {}, sheriff: false, talk: 0 },
  shake: 0,
  hitstop: 0,
};
// Partida en grupo: lo rellena net.js. host = este dispositivo manda sobre el mundo; guest = recibe el mundo del anfitrión.
// send(msg): el invitado envía al anfitrión, el anfitrión a todos. sendTo(id, msg): solo anfitrión. h = qué hacer con cada mensaje.
// players(): los demás jugadores ({id, x, y, z, alive, remote}).
const none = [];
export const NET = { on: false, host: false, guest: false, n: 1, send() { }, sendTo() { }, players: () => none, h: {} };
export const isNight = () => G.time < 0.23 || G.time > 0.77;
