// Quién puede crear partidas en grupo: solo los dispositivos que tienen la clave de anfitrión del autor.
// La clave secreta NO está en el código (se activa abriendo un enlace privado y queda en ese dispositivo).
// Aquí solo está la parte pública: con ella, los invitados comprueban que la sala la ha creado quien tiene la clave.
const PUB = { kty: 'EC', crv: 'P-256', x: '6Kz_yt0LqnwN-5oGCXwz3W3tLnJHyU_SsYjAFcxBTnI', y: 'YLNckLOdfuo_0m68OxI65yN8BQLVqV2DiAUYGe6i3Co' };
const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' }, STORE = 'tdm3d-host-key';
const enc = s => new TextEncoder().encode(s), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let key = null;
const text = (code, nonce, guest) => enc(['tdm3d-sala', code, nonce, guest].join('|'));

async function useKey(d) {
  try {
    const k = await crypto.subtle.importKey('jwk', { ...PUB, d }, ALG, false, ['sign']);
    const s = b64(await crypto.subtle.sign(SIG, k, text('test', 'n', 'g')));
    if (!await checkRoom('test', 'n', 'g', s)) return false;
    key = k; return true;
  } catch (e) { return false; }
}
// Al arrancar: activa la clave si se ha abierto el enlace privado, o la que ya tenga guardada el dispositivo.
// Devuelve 'new' (recién activada), 'bad' (enlace incorrecto), 'ok' o null (este dispositivo solo puede unirse).
export async function initAuth() {
  const m = location.hash.match(/anfitrion=([\w-]+)/);
  if (m) { history.replaceState(null, '', location.pathname + location.search); return (await claimKey(m[1])) ? 'new' : 'bad'; }
  let d = null; try { d = localStorage.getItem(STORE); } catch (e) { }
  return d && await useKey(d) ? 'ok' : null;
}
// Activar con el enlace o la clave (también se puede pegar en la casilla del código)
export async function claimKey(txt) {
  const m = String(txt).match(/(?:anfitrion=|^\s*)([\w-]{43})\s*$/); if (!m || !await useKey(m[1])) return false;
  try { localStorage.setItem(STORE, m[1]); } catch (e) { } return true;
}
export const canHost = () => !!key;
// El anfitrión firma el reto de cada invitado; el invitado comprueba la firma antes de entrar
export const signRoom = async (code, nonce, guest) => b64(await crypto.subtle.sign(SIG, key, text(code, nonce, guest)));
export async function checkRoom(code, nonce, guest, sig) {
  try { return await crypto.subtle.verify(SIG, await crypto.subtle.importKey('jwk', PUB, ALG, false, ['verify']), un64(sig), text(code, nonce, guest)); } catch (e) { return false; }
}
