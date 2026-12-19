// Efectos gráficos: agua de dibujo animado, partículas de ambiente y contornos de cómic en toda la pantalla
import * as THREE from 'three';
import { G } from './state.js';
import { FXU } from './toon.js';
import { rnd } from './noise.js';

/* ---------------- Agua ---------------- */
// Olas que se mueven, espuma en la orilla, brillos del sol y el color del cielo reflejado.
export const WATER = { sky: { value: new THREE.Color('#9cc7b4') }, light: { value: new THREE.Color(1, 1, 1) }, sun: { value: new THREE.Vector3(0.5, 0.8, 0.3) }, glint: { value: 1 } };
export function makeWater(tex, heights, R, size, waterY) {
  // mapa de profundidad (±2,5 m alrededor del nivel del agua) para saber dónde está la orilla
  const data = new Uint8Array(R * R);
  for (let i = 0; i < R * R; i++) data[i] = Math.max(0, Math.min(255, Math.round(((waterY - heights[i]) / 5 + 0.5) * 255)));
  const hmap = new THREE.DataTexture(data, R, R, THREE.RedFormat); hmap.magFilter = hmap.minFilter = THREE.LinearFilter; hmap.needsUpdate = true;
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, hmap: { value: null }, hScale: { value: new THREE.Vector3(1 / size * (R - 1) / R, 0.5 / R, size / 2) } }]),
    vertexShader: /* glsl */`
      varying vec3 vW;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4( position, 1.0 ); vW = wp.xyz;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform sampler2D hmap; uniform vec3 hScale;
      uniform float tdmTime; uniform vec3 uSky; uniform vec3 uLight; uniform vec3 uSun; uniform float uGlint;
      varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vW.xz; float t = tdmTime;
        float d = ( texture2D( hmap, ( p + hScale.z ) * hScale.x + hScale.y ).r - 0.5 ) * 5.0; // metros de fondo
        vec2 wob = vec2( sin( p.y * 0.6 + t * 0.9 ), cos( p.x * 0.5 + t * 0.7 ) ) * 0.035;
        vec2 uv = p * 0.1;
        vec3 a = texture2D( map, uv + wob + vec2( t * 0.012, 0.0 ) ).rgb;
        vec3 b = texture2D( map, uv * 0.63 - wob * 1.4 + vec2( -t * 0.008, t * 0.006 ) + 0.37 ).rgb;
        vec3 col = mix( a, b, 0.4 ) * mix( 1.15, 0.7, smoothstep( 0.2, 2.2, d ) ) * uLight; // más oscura en lo hondo
        vec3 V = normalize( cameraPosition - vW );
        col = mix( col, uSky, pow( 1.0 - max( V.y, 0.0 ), 3.0 ) * 0.5 ); // el cielo se refleja al mirar a ras de agua
        // brillos del sol
        vec2 g = p * 1.3 + wob * 6.0;
        float sp = sin( g.x * 1.7 + t * 1.3 ) * sin( g.y * 2.1 - t * 1.1 ) * sin( ( g.x + g.y ) * 0.9 + t * 0.6 );
        float band = pow( max( dot( reflect( -uSun, vec3( 0.0, 1.0, 0.0 ) ), V ), 0.0 ), 6.0 );
        col += vec3( 1.0, 0.94, 0.78 ) * step( 0.6, sp ) * uGlint * ( 0.2 + 0.8 * band );
        // espuma: borde de la orilla y una segunda línea que va y viene
        float wave = sin( t * 1.4 + p.x * 0.8 + p.y * 0.6 ) * 0.5 + 0.5;
        float foam = 1.0 - smoothstep( 0.0, 0.2 + 0.12 * wave, d );
        foam += 0.7 * ( 1.0 - smoothstep( 0.0, 0.07, abs( d - ( 0.55 + 0.14 * sin( t * 0.9 + p.x * 0.4 - p.y * 0.5 ) ) ) ) );
        col = mix( col, vec3( 0.95, 0.98, 1.0 ) * uLight, clamp( foam, 0.0, 1.0 ) * 0.85 );
        gl_FragColor = vec4( col, 0.9 );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, fog: true,
  });
  const u = m.uniforms; u.map.value = tex; u.hmap.value = hmap; u.tdmTime = FXU.time; u.uSky = WATER.sky; u.uLight = WATER.light; u.uSun = WATER.sun; u.uGlint = WATER.glint;
  return m;
}

/* ---------------- Partículas de ambiente ---------------- */
// Un puñado de motas alrededor de la cámara; cada territorio tiene las suyas.
const MODES = {
  firefly: { n: 46, size: 0.3, add: true, box: 15, y0: 0.3, y1: 3.2, col: [0.75, 1, 0.35] },
  leaf: { n: 26, size: 0.2, box: 15, y0: 0, y1: 8, col: [0.42, 0.62, 0.2], col2: [0.62, 0.5, 0.18] },
  sand: { n: 70, size: 0.11, box: 15, y0: 0.05, y1: 2.6, col: [0.95, 0.82, 0.55] },
  snow: { n: 60, size: 0.13, box: 15, y0: 0, y1: 9, col: [1, 1, 1] },
  dust: { n: 50, size: 0.1, add: true, box: 10, y0: 0.2, y1: 4, col: [0.6, 0.55, 0.8] },
};
const AN = 70;
let amb = null, mist = null;
function dotTexture(soft) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  if (soft) { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,1)'); gr.addColorStop(0.85, 'rgba(255,255,255,0)'); }
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(cv);
}
export function initAmbient(scene, mistSpots) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(AN * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(AN * 3), 3));
  const mat = new THREE.PointsMaterial({ size: 0.2, map: dotTexture(false), transparent: true, opacity: 0, depthWrite: false, vertexColors: true, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts);
  amb = { pts, mode: null, a: 0, soft: dotTexture(true), hard: mat.map, ph: Array.from({ length: AN }, () => rnd(0, 6.28)), sp: Array.from({ length: AN }, () => rnd(0.6, 1.4)), c2: Array.from({ length: AN }, () => Math.random() < 0.4) };
  mist = null;
  if (mistSpots && mistSpots.length) { // niebla baja sobre el agua (Lagos, al amanecer)
    const mm = new THREE.SpriteMaterial({ map: amb.soft, color: 0xf2f8fa, transparent: true, opacity: 0, depthWrite: false });
    mist = { mat: mm, list: mistSpots.map(s => { const sp = new THREE.Sprite(mm); sp.position.set(s.x, s.y + 1.1, s.z); sp.scale.set(rnd(14, 22), rnd(3.5, 5), 1); sp.userData.x = s.x; sp.userData.ph = rnd(0, 6.28); sp.visible = false; scene.add(sp); return sp; }) };
  }
}
function seedMote(i, pos, M, cam, py, fresh) {
  pos[i * 3] = cam.x + rnd(-M.box, M.box); pos[i * 3 + 2] = cam.z + rnd(-M.box, M.box);
  pos[i * 3 + 1] = py + (fresh ? rnd(M.y0, M.y1) : M.y1);
}
// env: { mode, py (altura del suelo junto al jugador), wind, mist (0..1) }
export function updateAmbient(dt, env) {
  if (!amb) return;
  const cam = G.camera.position, t = FXU.time.value, pts = amb.pts, pos = pts.geometry.attributes.position.array, col = pts.geometry.attributes.color.array;
  // cambio de tipo: se apaga, cambia y se vuelve a encender
  if (env.mode !== amb.mode) { amb.a = Math.max(0, amb.a - dt * 1.5); if (amb.a <= 0) { amb.mode = env.mode; const M = MODES[amb.mode]; if (M) { pts.material.size = M.size; pts.material.blending = M.add ? THREE.AdditiveBlending : THREE.NormalBlending; pts.material.map = M.add ? amb.soft : amb.hard; pts.material.needsUpdate = true; pts.geometry.setDrawRange(0, M.n); for (let i = 0; i < M.n; i++) seedMote(i, pos, M, cam, env.py, true); } } }
  else amb.a = Math.min(1, amb.a + dt * 0.8);
  const M = MODES[amb.mode]; pts.visible = !!M && amb.a > 0.01;
  if (pts.visible) {
    pts.material.opacity = amb.a * (amb.mode === 'sand' ? 0.75 : amb.mode === 'dust' ? 0.6 : 1);
    const w = env.wind;
    for (let i = 0; i < M.n; i++) {
      const j = i * 3, ph = amb.ph[i], sp = amb.sp[i]; let b = 1, c = M.col2 && amb.c2[i] ? M.col2 : M.col;
      if (amb.mode === 'firefly') { pos[j] += Math.sin(t * 0.7 * sp + ph) * 0.5 * dt; pos[j + 1] += Math.sin(t * 0.9 * sp + ph * 2) * 0.3 * dt; pos[j + 2] += Math.cos(t * 0.6 * sp + ph) * 0.5 * dt; b = Math.pow(Math.max(0, Math.sin(t * 1.6 * sp + ph)), 2); }
      else if (amb.mode === 'leaf') { pos[j] += (Math.sin(t * 1.3 * sp + ph) * 0.9 + w * 0.8) * dt; pos[j + 1] -= 0.75 * sp * dt; pos[j + 2] += Math.cos(t * 1.1 * sp + ph) * 0.7 * dt; }
      else if (amb.mode === 'sand') { pos[j] += (4 + w * 5) * sp * dt; pos[j + 1] += Math.sin(t * 2 * sp + ph) * 0.5 * dt; pos[j + 2] += (1.5 + Math.sin(ph) * 1.2) * dt; }
      else if (amb.mode === 'snow') { pos[j] += (Math.sin(t * 0.8 * sp + ph) * 0.5 + w * 0.6) * dt; pos[j + 1] -= 0.95 * sp * dt; pos[j + 2] += Math.cos(t * 0.7 * sp + ph) * 0.4 * dt; }
      else { pos[j] += Math.sin(t * 0.3 * sp + ph) * 0.12 * dt; pos[j + 1] += Math.sin(t * 0.25 * sp + ph * 3) * 0.08 * dt; pos[j + 2] += Math.cos(t * 0.28 * sp + ph) * 0.12 * dt; b = 0.5 + 0.5 * Math.sin(t * 0.8 * sp + ph); }
      // las que se salen de la caja vuelven a entrar por el otro lado
      const dx = pos[j] - cam.x, dz = pos[j + 2] - cam.z, B = M.box;
      if (dx > B) pos[j] -= 2 * B; else if (dx < -B) pos[j] += 2 * B;
      if (dz > B) pos[j + 2] -= 2 * B; else if (dz < -B) pos[j + 2] += 2 * B;
      if (pos[j + 1] < env.py + M.y0 - 0.5 || pos[j + 1] > env.py + M.y1 + 1.5) pos[j + 1] = env.py + (amb.mode === 'leaf' || amb.mode === 'snow' ? M.y1 : rnd(M.y0, M.y1));
      col[j] = c[0] * b; col[j + 1] = c[1] * b; col[j + 2] = c[2] * b;
    }
    pts.geometry.attributes.position.needsUpdate = true; pts.geometry.attributes.color.needsUpdate = true;
  }
  if (mist) {
    const o = env.mist * 0.34; mist.mat.opacity = o;
    for (const sp of mist.list) { sp.visible = o > 0.01; if (sp.visible) sp.position.x = sp.userData.x + Math.sin(t * 0.08 + sp.userData.ph) * 3; }
  }
}

/* ---------------- Contornos de cómic en toda la pantalla ---------------- */
// La escena se dibuja primero en una imagen intermedia; después se repasa buscando saltos y pliegues
// en la profundidad y se entintan. Opcional (G.ink): cuesta rendimiento en tabletas.
let rt = null, post = null;
const size = new THREE.Vector2();
function buildPost() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { tC: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(0.1, 160) }, k: { value: 1 }, ink: { value: new THREE.Color('#15100c') } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tC; uniform sampler2D tD; uniform vec2 px; uniform vec2 nf; uniform float k; uniform vec3 ink;
      varying vec2 vUv;
      float W( vec2 uv ) { return 1.0 / nf.x + texture2D( tD, uv ).x * ( 1.0 / nf.y - 1.0 / nf.x ); } // 1/distancia: recta sobre cualquier superficie plana
      void main() {
        vec3 col = texture2D( tC, vUv ).rgb;
        float c = W( vUv ), l = W( vUv - vec2( px.x, 0.0 ) ), r = W( vUv + vec2( px.x, 0.0 ) ), d = W( vUv - vec2( 0.0, px.y ) ), u = W( vUv + vec2( 0.0, px.y ) );
        float lap = abs( l + r - 2.0 * c ) + abs( u + d - 2.0 * c );
        float tilt = min( min( abs( l - c ), abs( r - c ) ) + min( abs( u - c ), abs( d - c ) ), c ) / c * k; // inclinación de la superficie respecto a la cámara
        float e = lap / c * k / ( 1.0 + 2.5 * tilt ); // cuánto se dobla la superficie; en superficies vistas muy de lado se exige más, o el suelo se llena de rayas
        float z = 1.0 / c;
        float edge = smoothstep( 0.75, 1.5, e ) * ( 1.0 - smoothstep( 22.0, 48.0, z ) );
        gl_FragColor = vec4( mix( col, ink, edge * 0.85 ), 1.0 );
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  const scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
  post = { mat, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}
export function renderScene(renderer, scene, camera) {
  if (!G.ink) { renderer.render(scene, camera); return; }
  renderer.getDrawingBufferSize(size);
  if (!rt || rt.width !== size.x || rt.height !== size.y) {
    if (rt) { rt.depthTexture.dispose(); rt.dispose(); }
    rt = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType) });
  }
  if (!post) buildPost();
  const u = post.mat.uniforms, pr = renderer.getPixelRatio() >= 1.75 ? 2 : 1; // píxeles enteros: con medios píxeles la medida sale torcida
  u.tC.value = rt.texture; u.tD.value = rt.depthTexture; u.px.value.set(pr / size.x, pr / size.y); u.nf.value.set(camera.near, camera.far);
  u.k.value = size.y / (2 * Math.tan(camera.fov * Math.PI / 360)) / pr;
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.render(post.scene, post.cam);
}
