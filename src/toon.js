// Estilo "cel-shading": sombras en 2 tonos y contornos negros (técnica del casco invertido)
import * as THREE from 'three';

// Rampa de luz de 3 tonos, como en los dibujos animados: sombra (teñida de azul violáceo, no gris),
// media luz y luz plena. Los cortes entre tonos son duros.
const ramp = new THREE.DataTexture(new Uint8Array([
  88, 96, 146, 255,
  88, 96, 146, 255,
  188, 190, 210, 255,
  255, 255, 255, 255,
]), 4, 1, THREE.RGBAFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.generateMipmaps = false; ramp.needsUpdate = true;
export const TOON_RAMP = ramp;

// Ajustes al sombreador toon de three.js (se aplican una vez, antes de dibujar nada):
// 1) la rampa se lee en color (three solo usa el canal rojo), para poder teñir las sombras;
// 2) "luz de contorno": un filo claro en el borde de los personajes por el lado iluminado (TDM_RIM).
{
  const C = THREE.ShaderChunk, a = 'vec3( texture2D( gradientMap, coord ).r )';
  if (C.gradientmap_pars_fragment.includes(a)) C.gradientmap_pars_fragment = C.gradientmap_pars_fragment.replace(a, 'texture2D( gradientMap, coord ).rgb');
  const RIM = /* glsl */`
  #ifdef TDM_RIM
    float tdmNV = saturate( dot( normalize( vViewPosition ), normal ) );
    float tdmLit = dot( reflectedLight.directDiffuse, vec3( 1.0 ) ) / max( dot( diffuseColor.rgb, vec3( 1.0 ) ), 0.03 );
    float tdmRim = ( 1.0 - step( 0.36, tdmNV ) ) * smoothstep( 0.2, 0.34, tdmLit );
    outgoingLight += ( diffuseColor.rgb * 0.5 + vec3( 0.1, 0.09, 0.07 ) ) * tdmRim;
  #endif
  `;
  const T = THREE.ShaderLib.toon;
  for (const inc of ['#include <opaque_fragment>', '#include <output_fragment>']) if (T.fragmentShader.includes(inc)) { T.fragmentShader = T.fragmentShader.replace(inc, RIM + inc); break; }
}

const tmp = new THREE.Color();
// Material toon con colores algo más vivos
export function toonMat(color, extra = {}) {
  const m = new THREE.MeshToonMaterial({ gradientMap: ramp, ...extra });
  if (color !== undefined) { tmp.set(color); tmp.offsetHSL(0, 0.1, 0.02); m.color.copy(tmp); }
  m.flatShading = extra.flatShading ?? true;
  return m;
}

// Grosor de contorno (en metros, cerca de la cámara)
export const OUTLINE = { thick: 0.045, hero: 0.026, boss: 0.07, fine: 0.022 };
const INK = new THREE.Color('#15100c');

const VS = /* glsl */`
attribute vec3 oNormal;
uniform float thickness;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec3 p = position; vec3 n = oNormal;
  #ifdef USE_INSTANCING
    p = (instanceMatrix * vec4(p, 1.0)).xyz; n = mat3(instanceMatrix) * n;
  #endif
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  vec3 vn = normalize(normalMatrix * n);
  mvPosition.xyz += vn * thickness * clamp(-mvPosition.z * 0.07, 1.0, 3.5);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FS = /* glsl */`
uniform vec3 color; uniform float opacity;
#include <common>
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(color, opacity);
  #include <fog_fragment>
}`;

const shared = new Map();
export function outlineMat(thickness, own = false) {
  if (!own && shared.has(thickness)) return shared.get(thickness);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { thickness: { value: thickness }, color: { value: INK.clone() }, opacity: { value: 1 } }]),
    vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, fog: true,
  });
  if (!own) shared.set(thickness, m);
  return m;
}

// Normales "suavizadas" (promedio por posición) para que el contorno no se abra en las esquinas
function prepGeo(geo) {
  if (geo.attributes.oNormal) return;
  const pos = geo.attributes.position, nor = geo.attributes.normal, map = new Map(), out = new Float32Array(pos.count * 3);
  const k = i => `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
  for (let i = 0; i < pos.count; i++) {
    const key = k(i); let a = map.get(key); if (!a) map.set(key, a = [0, 0, 0]);
    a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
  }
  for (let i = 0; i < pos.count; i++) {
    const a = map.get(k(i)), l = Math.hypot(a[0], a[1], a[2]) || 1;
    out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l;
  }
  geo.setAttribute('oNormal', new THREE.BufferAttribute(out, 3));
}

// Sombra redonda bajo los personajes, para el modo sin sombras (tabletas y móviles): así no parecen flotar
const blobGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const blobMat = new THREE.MeshBasicMaterial({ color: 0x14101c, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
export function makeBlob(r) { const m = new THREE.Mesh(blobGeo, blobMat); m.scale.setScalar(r); m.userData.r = r; m.renderOrder = 1; m.raycast = () => {}; return m; }

// Añade contorno a todas las piezas toon de un modelo. Devuelve el material usado.
export function addOutline(root, thickness = OUTLINE.thick, own = false) {
  const om = outlineMat(thickness, own), list = [];
  root.traverse(o => { if (o.isMesh && !o.userData.isOutline && !o.userData.noOutline && o.material?.isMeshToonMaterial) list.push(o); });
  const rim = thickness !== OUTLINE.fine; // personajes, fieras y jefes llevan luz de contorno; el paisaje no
  for (const me of list) {
    if (rim && !me.material.defines?.TDM_RIM) { me.material.defines = { ...(me.material.defines || {}), TDM_RIM: '' }; me.material.needsUpdate = true; }
    prepGeo(me.geometry);
    const ol = new THREE.Mesh(me.geometry, om);
    ol.userData.isOutline = true; ol.castShadow = false; ol.receiveShadow = false; ol.raycast = () => {};
    me.add(ol);
  }
  return om;
}

// Contorno para vegetación instanciada (comparte las posiciones de cada copia)
export function instancedOutline(im, thickness = OUTLINE.fine) {
  prepGeo(im.geometry);
  const ol = new THREE.InstancedMesh(im.geometry, outlineMat(thickness), im.instanceMatrix.count);
  ol.instanceMatrix = im.instanceMatrix; ol.frustumCulled = im.frustumCulled; ol.castShadow = false;
  return ol;
}
