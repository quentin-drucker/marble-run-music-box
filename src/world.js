// One look: a white plaster studio in window light that turns to neon after dark.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { marbleAt, lastBefore, R, HALF_THICK, G } from './track.js';
import { planCamera } from './camera.js';
import { readMood } from './mood.js';

export const LIFT = 3.6;       // seconds the cup takes to carry the marble back up
const WALL = -3.4, MAX = 200, RINGS = 7, SPARKS = 220, TRAIL = 44;
const PAD_Z = -0.4, PAD_D = 2.6;
const TIERS = { high: { ratio: 2, bloom: true, glowShadows: true, rings: 7, dust: 150 }, medium: { ratio: 1.25, bloom: true, glowShadows: true, rings: 5, dust: 70 }, low: { ratio: 0.85, bloom: false, glowShadows: false, rings: 3, dust: 0 } };
export const PALETTES = { rainbow: 'Rainbow', song: 'Song mood', random: 'Random', candy: 'Candy', neon: 'Neon' };
export const MARBLES = { chrome: 'Chrome', gold: 'Gold', copper: 'Rose copper', oil: 'Oil slick', glass: 'Art glass', galaxy: 'Galaxy', mint: 'Peppermint', lamp: 'White lamp', malachite: 'Malachite' };
const METALS = { chrome: { color: '#f4f6fa' }, gold: { color: '#ffc658' }, copper: { color: '#f3a184' }, oil: { color: '#c9ccda' } };
const MIRRORED = 8; // keys near enough to show up in a metal marble
export const WALLS = { panels: 'Paneled', score: 'Sheet music', plain: 'Plain' };

const STOPS = {
  rainbow: ['#f23b3f', '#ff7a1c', '#ffc21a', '#3cc463', '#12b5c9', '#2f73f2', '#8650ea', '#f0529f'], candy: ['#ff9a9e', '#ffc58f', '#ffe48a', '#a4e6b0', '#93dcec', '#a5b8ff', '#d5a6f5'], neon: ['#12f0f0', '#4a7dff', '#a04dff', '#ff3fd0', '#ff3d7f'],
  major: ['#ff5d4a', '#ff9d2e', '#ffd23c', '#5fcf80', '#34b8e0'], minor: ['#1fb8b0', '#2f7fe8', '#5b56e6', '#a34be0', '#ee4a90'],
};
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), c = (a, b, d) => hash(i + a, j + b, k + d);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v), lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const PAINT = {
  // Art glass: colors folded into each other by warping the noise with itself.
  glass: (x, y, z) => {
    const a = noise(x * 1.6 + 9, y * 1.6, z * 1.6), b = noise(x * 1.6, y * 1.6 + 5, z * 1.6 + 3), n = noise(x * 1.4 + a * 3.2, y * 1.4 + b * 3.2, z * 1.4 + a * 2), m = 0.5 + 0.5 * Math.sin(n * 15 + b * 4);
    return mix(mix(mix([48, 26, 150], [222, 34, 92], smooth(0.2, 0.8, m)), [30, 160, 220], smooth(0.55, 0.75, a)), [255, 226, 240], smooth(0.93, 0.99, m) * 0.8);
  },
  galaxy: (x, y, z) => {
    const n = noise(x * 2 + 3, y * 2, z * 2) * 0.65 + noise(x * 5, y * 5 + 7, z * 5) * 0.35, band = smooth(0.42, 0.72, n), star = noise(x * 34, y * 34, z * 34 + 5);
    return mix(mix(mix([8, 8, 34], [92, 40, 190], band), [60, 190, 235], smooth(0.62, 0.8, noise(x * 2.4, y * 2.4 + 11, z * 2.4)) * 0.8), [255, 250, 235], smooth(0.86, 0.92, star));
  },
  mint: (x, y, z) => mix([255, 250, 246], [226, 24, 52], smooth(-0.12, 0.12, Math.sin(Math.atan2(y, x) * 4 + Math.hypot(x, y) * 3.4))),
  lamp: (x, y, z) => { const a = Math.atan2(y, x), q = Math.hypot(x, y); return mix([255, 255, 255], [84, 120, 138], smooth(0.1, 0.45, Math.cos(a * 3)) * smooth(0.2, 0.42, q) * (1 - smooth(0.7, 0.86, q))); },
  malachite: (x, y, z) => { const n = noise(x * 2.6 + 4, y * 2.6, z * 2.6) + 0.5 * noise(x * 6, y * 6 + 3, z * 6); return mix(mix([3, 40, 32], [20, 122, 86], 0.5 + 0.5 * Math.sin(n * 17)), [120, 214, 170], smooth(0.62, 0.72, noise(x * 9, y * 9, z * 9 + 7)) * 0.55); },
};
/** Paints a sphere texture from a 3D function, so there is no seam and no pinching. */
function marbleTexture(paint) {
  const w = 512, h = 256, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = cv.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y + 0.5) / h * Math.PI, a = x / w * Math.PI * 2, c = paint(-Math.cos(a) * Math.sin(p), Math.cos(p), Math.sin(a) * Math.sin(p)); im.data.set([c[0], c[1], c[2], 255], (y * w + x) * 4); }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Everything that lights the wall, in one place. The shadow shapes call the same function with a light left out. */
const SHADE = `
  uniform float uOut, uNight, uSunPow, uMPow, uInk, uWindows, uImpact; uniform vec2 uSun; uniform vec3 uSunCol, uAmb, uMCol, uMPos; uniform int uPattern, uRings;
  uniform vec4 uRing[${RINGS}]; uniform vec3 uRingCol[${RINGS}];
  float h2(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
  float inside(float d, float px){ return 1.0 - smoothstep(-px, px, d); }
  // Light falling through tall windows with slatted blinds, slanting as the sun moves.
  float windows(vec2 p){
    vec2 q = p - uSun * 6.0; q.x += q.y * uSun.x * 0.35; float px = max(fwidth(q.x), fwidth(q.y)) * 0.75;
    float row = floor(q.y / 17.0); vec2 c = vec2(mod(q.x + row * 9.0, 25.0) - 12.5, mod(q.y, 17.0) - 8.5);
    float pane = inside(max(abs(c.x) - 10.2, abs(c.y) - 7.3), px), mullion = inside(0.32 - abs(c.x), px), slat = inside(0.34 - abs(mod(c.y, 2.43) - 1.215), px);
    return pane * mullion * slat;
  }
  vec3 shade(vec2 p, float sun, float marble){
    float px = max(fwidth(p.x), fwidth(p.y)) * 0.75;
    vec3 albedo = vec3(0.815, 0.81, 0.80) * (0.975 + 0.05 * n2(p * 0.35));
    if (uPattern == 0) { // raised panels: a lit edge and a shaded edge
      vec2 c = abs(vec2(mod(p.x, 19.0) - 9.5, mod(p.y, 12.0) - 6.0)) - vec2(8.7, 5.2), e = vec2(mod(p.x, 19.0) - 9.5, mod(p.y, 12.0) - 6.0);
      float d = length(max(c, 0.0)) + min(max(c.x, c.y), 0.0) - 0.0, rim = inside(abs(d) - 0.055, px), inner = inside(abs(d + 0.42) - 0.03, px);
      float lit = clamp((dot(normalize(e / vec2(8.7, 5.2) + 1e-4), normalize(vec2(-uSun.x, -uSun.y) + 1e-4))), -1.0, 1.0);
      albedo *= 1.0 + rim * (lit > 0.0 ? 0.09 : -0.17) - inner * 0.09;
    } else if (uPattern == 1) { // engraved staff
      float y = mod(p.y + p.x * 0.05, 15.0), l = abs(mod(y, 1.15) - 0.575) - 0.035;
      albedo *= 1.0 - 0.22 * inside(l, px) * step(y, 5.75);
    }
    vec3 light = uAmb * mix(1.0 - 0.34 * uInk, 1.0, sun) + uSunCol * uSunPow * mix(1.0, windows(p), uWindows) * mix(1.0 - uInk, 1.0, sun);
    vec2 to = p - uMPos.xy; float h = uMPos.z + 3.4, fall = pow(h * h / (h * h + dot(to, to)), 1.5 + 2.5 * uOut); // in a blackout the marble lights only a small pool
    light += uMCol * uMPow * fall * mix(1.0 - uInk * smoothstep(0.12, 0.5, uNight), 1.0, marble); // by day the sun drowns out the marble's shadows
    vec3 c = albedo * light;
    for (int i = 0; i < ${RINGS}; i++) { // a struck key glows, and its light falls softly on the wall behind it
      if (i >= uRings) break; vec4 r = uRing[i]; if (r.w <= 0.0) continue;
      float d = length((p - r.xy) * vec2(0.8, 1.0)); c += uRingCol[i] * exp(-d * d / 7.0) * exp(-r.z * 2.6) * min(1.0, r.z * 30.0) * r.w * mix(0.10, 0.3, uNight);
    }
    return c * (0.985 + 0.03 * h2(gl_FragCoord.xy)); // fine plaster grain, which also hides banding
  }`;

function studioLight(renderer) {
  // Our own softbox room, so metal and glass have something to reflect.
  const room = new THREE.Scene(); room.background = new THREE.Color('#6a6a70');
  const panel = (c, k, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); room.add(m); };
  panel('#ffffff', 7, 9, 5, [0, 9, 5]); panel('#cfe0ff', 5, 1.6, 9, [-9, 1, 4]); panel('#ffe9d8', 5, 1.6, 9, [9, 2, 3]); panel('#b9b9c2', 0.6, 14, 14, [0, -9, 0]); panel('#17141c', 1, 6, 3, [0, -2, 10]);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) panel('#fff8ec', 9, 1.7, 2.1, [-4.5 + i * 2, 3.6 + k * 2.4, 7]); // a paned window, for the marble to catch
  const gen = new THREE.PMREMGenerator(renderer), env = gen.fromScene(room, 0.03).texture; gen.dispose(); return env;
}

export function createWorld(canvas, knobs) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.LinearToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.5, 120);
  scene.environment = studioLight(renderer);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.55, 1);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  const view = { yaw: 0, pitch: 0, zoom: 1, inset: 0 }, aim = { yaw: 0, pitch: 0, zoom: 1, inset: 0 };
  const mat = new THREE.Matrix4(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), size = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(), WHITE = new THREE.Color('#ffffff'), IVORY = new THREE.Color('#aeaba4');
  const spot = new THREE.Vector3(), probe = new THREE.Vector3(), pos2 = new THREE.Vector3(), focus = { x: 0, y: 0, dist: 0, lean: 0 }, slip = { x: 0, y: 0, dist: 0, lean: 0 };
  let set = null, track = null, mood = null, end = 1, film = null, tall = false, tier = 'high', slow = 0, last = [0, 0], shown = 0, lastT = null, dark = 0, forced = 0;

  const U = {
    uNight: { value: 0 }, uOut: { value: 0 }, uSunPow: { value: 0.4 }, uMPow: { value: 0.2 }, uInk: { value: 0.8 }, uWindows: { value: 1 }, uImpact: { value: 0.7 }, uSun: { value: new THREE.Vector2(-1, -0.5) }, uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uMCol: { value: new THREE.Color() }, uMPos: { value: new THREE.Vector3() }, uPattern: { value: 0 }, uRings: { value: RINGS },
    uRing: { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) }, uRingCol: { value: Array.from({ length: RINGS }, () => new THREE.Color()) }, 
  };

  // ---------- Things that never change between songs
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(190, 150), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `${SHADE} varying vec2 vP; void main(){ gl_FragColor = vec4(shade(vP, 1.0, 1.0), 1.0); }` }));
  wall.position.z = WALL; wall.renderOrder = -9; wall.frustumCulled = false; scene.add(wall);

  // Shadows are the objects' own outlines, flattened onto the wall along the light. They are geometry, not pixels, so
  // their edges stay clean at any size. The stencil marks sun shadow so the two lights overlap correctly.
  const shadowMaterial = (light, sun, marble, stencil, tint = 0) => new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFuncMask: 1, ...stencil,
    vertexShader: `uniform vec2 uSun; uniform vec3 uMPos; varying vec2 vP; ${tint ? 'attribute vec3 glow; varying vec3 vT;' : ''}
      void main(){ vec4 w = vec4(position, 1.0); ${tint ? 'vT = glow;' : ''}
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        w = modelMatrix * w;
        ${light === 'sun' ? `vP = w.xy + uSun * (w.z - (${WALL.toFixed(1)}));` : `float z = min(w.z, uMPos.z - 0.55); vP = uMPos.xy + (w.xy - uMPos.xy) * (uMPos.z - (${WALL.toFixed(1)})) / (uMPos.z - z);`}
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, ${(WALL + 0.02).toFixed(2)}, 1.0); }`,
    fragmentShader: `${SHADE} varying vec2 vP; ${tint ? 'varying vec3 vT;' : ''} void main(){ vec3 c = shade(vP, ${sun}, ${marble}); ${tint ? `c *= mix(vec3(1.0), vT / max(0.25, dot(vT, vec3(0.3, 0.55, 0.15))), ${tint} * (1.0 - smoothstep(0.0, 0.25, uNight)));` : ''} gl_FragColor = vec4(c, 1.0); }`,
  });
  const casts = tint => [ // colored plastic lets a little of its color through into the shadow
    [shadowMaterial('sun', '0.0', '1.0', { stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }, tint), -8],
    [shadowMaterial('marble', '1.0', '0.0', { stencilFunc: THREE.NotEqualStencilFunc }), -7],
    [shadowMaterial('marble', '0.0', '0.0', { stencilFunc: THREE.EqualStencilFunc }), -6],
  ], CAST = casts(0), KEYCAST = casts(0.26);

  const hemi = new THREE.HemisphereLight('#ffffff', '#b9b9c4', 1), sun = new THREE.DirectionalLight('#ffffff', 1), lamp = new THREE.PointLight('#ffffff', 1, 22, 1.6);
  scene.add(hemi, sun, sun.target, lamp);

  // Dust in the light
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 450 }, () => Math.random()), 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uAt: { value: new THREE.Vector3() }, uTime: { value: 0 }, uPx: { value: 1 } },
    vertexShader: 'uniform vec3 uAt; uniform float uTime, uPx; varying float vA; void main(){ vec3 b = vec3(38.0, 26.0, 8.0), p = position * b + vec3(uTime * 0.25, sin(uTime * 0.3 + position.z * 30.0) * 0.6 - uTime * 0.12, 0.0); p.xy = mod(p.xy - uAt.xy, b.xy) - b.xy * 0.5 + uAt.xy; p.z -= 3.0; vec4 v = viewMatrix * vec4(p, 1.0); vA = 0.35 + 0.65 * fract(position.x * 91.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * (18.0 + 26.0 * fract(position.y * 57.0)) / -v.z; }',
    fragmentShader: 'uniform float uNight; uniform vec3 uMCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(mix(vec3(1.0), uMCol * 1.3, uNight), (1.0 - smoothstep(0.55, 1.0, d)) * vA * mix(0.5, 0.42, uNight)); }' }));
  dust.frustumCulled = false; scene.add(dust);

  // Sunbeams hanging in the air in front of the wall: the same windows, sampled at a few depths along each line of sight
  const beams = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec2 uSun; uniform vec3 uSunCol; uniform float uNight, uWindows, uOut; varying vec3 vW;
      float soft(vec2 p, float b){ vec2 q = p - uSun * 6.0; q.x += q.y * uSun.x * 0.35; float row = floor(q.y / 17.0); vec2 c = abs(vec2(mod(q.x + row * 9.0, 25.0) - 12.5, mod(q.y, 17.0) - 8.5)) - vec2(9.6, 6.8); float ray = 0.5 + 0.5 * sin(q.x * 0.9 + sin(q.x * 0.37) * 2.6); return (1.0 - smoothstep(-b, b, c.x)) * (1.0 - smoothstep(-b, b, c.y)) * (0.15 + 0.85 * ray * ray); } // streaky, like light through haze
      void main(){ vec3 d = (vW - cameraPosition) / (cameraPosition.z - vW.z); float a = 0.0; for (int i = 0; i < 5; i++) { float z = -2.6 + float(i) * 1.0; vec3 p = cameraPosition + d * (cameraPosition.z - z); a += soft(p.xy + uSun * (z + 3.4), 0.9 + float(i) * 0.25); }
        gl_FragColor = vec4(uSunCol * a * 0.2 * uWindows * mix(0.13, 0.15, uNight) * (1.0 - uOut), 1.0); }` }));
  beams.position.z = 1.6; beams.frustumCulled = false; beams.renderOrder = 5; scene.add(beams);

  const instanced = (geo, material, n, parent) => { const m = new THREE.InstancedMesh(geo, material, n); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(m); return m; };
  const sparks = instanced(new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshBasicMaterial(), SPARKS, scene);
  for (let i = 0; i < SPARKS; i++) sparks.setColorAt(i, WHITE);

  // Light trail: a ribbon rebuilt each frame from where the marble was
  const ribbon = new THREE.BufferGeometry(); ribbon.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3)); ribbon.setAttribute('fade', new THREE.BufferAttribute(Float32Array.from({ length: TRAIL * 2 }, (_, i) => 1 - (i >> 1) / (TRAIL - 1)), 1));
  ribbon.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const trail = new THREE.Mesh(ribbon, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: 'attribute float fade; varying float vF; void main(){ vF = fade; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uNight; uniform vec3 uMCol; varying float vF; void main(){ gl_FragColor = vec4(uMCol * mix(0.95, 1.7, uNight), vF * vF * mix(0.22, 0.26, uNight)); }' }));
  trail.frustumCulled = false; scene.add(trail);

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uK: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uMCol; uniform float uK; varying vec2 q; void main(){ float d = max(0.0, 1.0 - length(q)); gl_FragColor = vec4(uMCol * d * d * d * uK, 1.0); }' }));
  halo.position.z = -0.6; scene.add(halo);

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, ratio = Math.min(devicePixelRatio, TIERS[tier].ratio);
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
    camera.aspect = w / h; camera.fov = w < h ? 66 : 56; dust.material.uniforms.uPx.value = h * ratio / 900; lastInset = -1;
    if (tall !== w < h) { tall = w < h; if (track) plan(); }
  }
  let lastInset = -1;
  function applyTier() { const t = TIERS[tier]; U.uRings.value = t.rings; dust.geometry.setDrawRange(0, t.dust); if (set) for (const m of set.glowShadows) m.visible = t.glowShadows; resize(); }

  const tube = (pts, r, seg = 20, sides = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), seg, r, sides);
  const ball = (r, x, y, z, d = 12) => new THREE.SphereGeometry(r, d, d).translate(x, y, z);

  /** Colors only: cheap enough to call while a slider moves. */
  function paint() {
    // Spread the palette over the pitches this song really uses, so close melodies still change color.
    const all = track.tiles, used = [...new Set(all.map(q => q.pitch))].sort((a, b) => a - b), top = Math.max(1, used.length - 1), stops = (STOPS[knobs.palette === 'song' ? (mood.minor ? 'minor' : 'major') : knobs.palette] ?? STOPS.rainbow).map(c => new THREE.Color(c));
    all.forEach((q, i) => {
      if (knobs.palette === 'random') { q.color = stops[Math.floor(hash(i, knobs.layout, 7) * stops.length)]; return; }
      const f = (used.length === 1 ? 0.5 : used.indexOf(q.pitch) / top) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(f)); q.color = stops[k].clone().lerp(stops[k + 1], f - k);
    });
  }
  function plan() { film = planCamera(track, { calm: knobs.calm, room: tall ? [1.5, 2.4] : [3, 1.8], from: track.t0 - LIFT - 0.6, until: Math.max(end, track.t1) + 0.5, before: t => { where(t, probe); return [probe.x, probe.y]; } }); }

  const keyMaterial = () => { // molded plastic: solid color, a clear glossy skin, and light that soaks in at the edges
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.09, envMapIntensity: 1 });
    m.onBeforeCompile = s => {
      s.uniforms.uNight = U.uNight; s.uniforms.uOut = U.uOut; s.uniforms.uImpact = U.uImpact;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 glow; attribute vec2 hit; varying vec3 vGlow; varying vec2 vHit; varying float vAlong;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float hw = length(instanceMatrix[0].xyz); transformed.x = sign(position.x) * (hw - (1.0 - abs(position.x))) / hw; // round corners stay round at any length
          vGlow = glow; vHit = hit; vAlong = transformed.x * hw;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight, uImpact, uOut; varying vec3 vGlow; varying vec2 vHit; varying float vAlong;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vGlow;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0), wave = exp(-pow((abs(vAlong) - vHit.y * 7.0) * 2.6, 2.0)) * exp(-vHit.y * 5.0) * uImpact;
          totalEmissiveRadiance += vGlow * (0.05 + 0.1 * rim + uNight * (0.52 + 0.5 * rim) * (1.0 - 0.93 * uOut) + vHit.x * mix(0.42, 0.85, uNight)) + mix(vGlow, vec3(1.0), 0.25) * wave * mix(0.4, 0.45, uNight);`);
    };
    return m;
  };
  /** Glass with depth: the swirls sit under the surface and shift as the light bends through it. */
  const glassy = m => { m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn, vEye;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvIn = position / ${R.toFixed(2)}; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz / ${R.toFixed(2)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      varying vec3 vIn, vEye; vec3 swirlColor;
      vec3 layer(vec3 o, vec3 d, float r, float turn){ float b = dot(o, d), k = b * b - dot(o, o) + r * r; vec3 q = normalize(o + d * (k > 0.0 ? -b - sqrt(k) : -b)); float c = cos(turn), s = sin(turn); q.xz = mat2(c, s, -s, c) * q.xz; return textureLod(map, vec2(fract(atan(q.z, -q.x) / 6.2831853), 1.0 - acos(clamp(q.y, -1.0, 1.0)) / 3.14159265), 0.6).rgb; }`)
      .replace('#include <map_fragment>', `vec3 nIn = normalize(vIn), dIn = refract(normalize(vIn - vEye), nIn, 0.68), near = layer(nIn, dIn, 0.86, 0.0), deep = layer(nIn, dIn, 0.52, 1.7);
        float veil = smoothstep(0.03, 0.42, dot(near, vec3(0.34))); swirlColor = mix(deep * 0.75, near, 0.3 + 0.7 * veil); diffuseColor.rgb *= swirlColor;`)
      .replace('#include <emissivemap_fragment>', 'float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); totalEmissiveRadiance *= swirlColor * (1.0 - 0.35 * edge) + 0.12 * edge;');
  }; return m; };

  /** Polished metal that truly mirrors the run: each reflected ray looks for a nearby key, then the wall, then the studio's lamps. */
  const mirror = { uKey: { value: Array.from({ length: MIRRORED }, () => new THREE.Vector4(0, -999, 0, 0)) }, uKeyCol: { value: Array.from({ length: MIRRORED }, () => new THREE.Color()) }, uLamps: { value: 1 }, uFilm: { value: 0 } };
  const mirrored = m => { m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, mirror);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vAt, vOut; uniform vec4 uKey[${MIRRORED}]; uniform vec3 uKeyCol[${MIRRORED}]; uniform float uLamps, uFilm;\n${SHADE}
      float box(vec2 p, vec2 h, float e){ vec2 d = abs(p) - h; return 1.0 - smoothstep(-e, e, max(d.x, d.y)); }
      vec3 studio(vec3 r){ // the room in front of the wall: a paned window, two tall strip lamps, a dark floor
        vec3 c = mix(vec3(0.075, 0.08, 0.1), vec3(0.6, 0.63, 0.7), smoothstep(-0.25, 0.9, r.y)); c += vec3(0.16, 0.17, 0.2) * exp(-abs(r.y + 0.05) * 9.0);
        if (r.z > 0.02) { vec2 q = r.xy / r.z - vec2(-0.55, 0.85); float e = 0.02 + 0.02 * length(q); c += vec3(2.3, 2.25, 2.15) * box(q, vec2(0.52, 0.42), e) * (1.0 - box(vec2(q.x, 0.0), vec2(0.028, 1.0), e * 0.6)) * (1.0 - box(vec2(0.0, q.y), vec2(1.0, 0.028), e * 0.6)); }
        float side = abs(r.x); if (side > 0.05) { vec2 q = vec2(r.z, r.y) / side; c += (r.x > 0.0 ? vec3(1.25, 1.1, 0.98) : vec3(0.8, 0.95, 1.3)) * box(q - vec2(0.34, 0.12), vec2(0.09, 0.95), 0.03); }
        return c * uLamps;
      }
      void main() {`)
      .replace('#include <opaque_fragment>', `vec3 look = normalize(vAt - cameraPosition), out3 = normalize(vOut), ray = reflect(look, out3), tint = mix(diffuse, vec3(1.0), pow(1.0 - abs(dot(look, out3)), 5.0) * 0.6);
        if (uFilm > 0.5) tint *= 0.35 + 0.75 * (0.5 + 0.5 * cos(6.2832 * (abs(dot(look, out3)) * 1.7 + 0.25 * vAt.x * 0.1 + vec3(0.0, 0.33, 0.67))));
        outgoingLight = studio(ray) * tint;
        float toWall = ray.z < -0.001 ? (${WALL.toFixed(2)} - vAt.z) / ray.z : 60.0; vec3 seen = shade((vAt + ray * min(toWall, 60.0)).xy, 1.0, 1.0);
        outgoingLight = mix(outgoingLight, seen * tint, smoothstep(0.0, -0.12, ray.z)); float nearest = 40.0;
        for (int i = 0; i < ${MIRRORED}; i++) {
          float c = cos(uKey[i].z), s = sin(uKey[i].z); vec3 o = vAt - vec3(uKey[i].xy, ${PAD_Z.toFixed(2)}), d = ray; o.xy = mat2(c, -s, s, c) * o.xy; d.xy = mat2(c, -s, s, c) * d.xy; d += vec3(1e-5);
          vec3 inv = 1.0 / d, k = abs(inv) * vec3(uKey[i].w, ${HALF_THICK.toFixed(2)}, ${(PAD_D / 2).toFixed(2)}), a = -inv * o - k, b = -inv * o + k; float tin = max(max(a.x, a.y), a.z), tout = min(min(b.x, b.y), b.z);
          if (tin > 0.0 && tin < tout && tin < nearest) { nearest = tin; float top = step(a.x, a.y) * step(a.z, a.y); outgoingLight = uKeyCol[i] * tint * (0.62 + 0.38 * top) ; }
        }
        #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'mirror'; return m; };
  const marbleMaterial = () => METALS[knobs.marbleStyle] ? mirrored(new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.03, ...METALS[knobs.marbleStyle] }))
    : glassy(new THREE.MeshPhysicalMaterial({ map: marbleTexture(PAINT[knobs.marbleStyle] ?? PAINT.glass), emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5 }));

  /** Tears the run down and rebuilds it for this track. */
  function build(newTrack, hits, newEnd) {
    if (set) { scene.remove(set.group); set.group.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material ?? []].flat()) if (![...CAST, ...KEYCAST].some(c => c[0] === m)) { m.map?.dispose(); m.dispose(); } }); }
    track = newTrack; end = newEnd; mood = readMood(hits, end); paint();
    const group = new THREE.Group(); set = { group, glowShadows: [], rails: [] }; scene.add(group);
    const metal = (color, roughness = 0.22) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMapIntensity: 1.5 });
    const cast = (mesh, geo, n, set3 = CAST) => set3.map(([m, order], k) => { // the same matrices drawn three times, flat on the wall
      const s = n ? new THREE.InstancedMesh(geo, m, n) : new THREE.Mesh(geo, m); if (n) { s.instanceMatrix = mesh.instanceMatrix; s.count = 0; }
      s.frustumCulled = false; s.renderOrder = order; (n ? group : mesh).add(s); if (k) set.glowShadows.push(s); return s;
    });

    const geo = new RoundedBoxGeometry(2, HALF_THICK * 2, PAD_D, 6, 0.15), flat = new RoundedBoxGeometry(2, HALF_THICK * 2, PAD_D, 2, 0.15);
    set.glow = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage); set.hit = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('glow', set.glow); geo.setAttribute('hit', set.hit); flat.setAttribute('glow', set.glow);
    set.tiles = instanced(geo, keyMaterial(), MAX, group); set.tileShadows = cast(set.tiles, flat, MAX, KEYCAST);
    const low = -HALF_THICK, hook = tube([[0, low + 0.05, -0.7], [0, low - 0.32, -0.72], [0, low - 0.62, -1], [0, low - 0.68, -1.7], [0, low - 0.7, WALL - 0.05]], 0.05, 22);
    set.hooks = instanced(hook, metal('#a2a5ad'), MAX, group); set.hookShadows = cast(set.hooks, hook.clone(), MAX);
    set.pins = instanced(mergeGeometries([ball(0.13, 0, low - 0.7, WALL + 0.08), ...[0.52, -1.3].map(z => new THREE.CylinderGeometry(0.085, 0.1, 0.05, 20).translate(0, HALF_THICK + 0.02, z))]), metal('#e4e6ea', 0.12), MAX, group);

    // Rails: two wires on posts, lit from within after dark
    const steel = set.wire = new THREE.MeshStandardMaterial({ color: '#8b8f98', metalness: 1, roughness: 0.2, envMapIntensity: 1.5, emissive: '#8fe6ff', emissiveIntensity: 0 }), post = metal('#a2a5ad', 0.3);
    for (const r of track.rails) {
      const pts = [], step = 5, at = i => { const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = R * 0.8 + 0.045; return [r.pts[i][0] + r.side * (b[1] - a[1]) / l * q, r.pts[i][1] - r.side * (b[0] - a[0]) / l * q, r.pts[i][2]]; };
      for (let i = 0; i < r.pts.length - 2; i += step) pts.push(at(i));
      pts.push(at(r.pts.length - 1));
      const wires = [0.3, -0.3].flatMap(z => [tube(pts.map(p => [p[0], p[1], p[2] + z]), 0.045, pts.length * 3, 12), ball(0.06, pts[0][0], pts[0][1], pts[0][2] + z, 8), ball(0.06, pts.at(-1)[0], pts.at(-1)[1], pts.at(-1)[2] + z, 8)]), legs = [];
      let run = 0, next = 0.5;
      for (let k = 1; k < pts.length; k++) {
        run += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); if (run < next) continue;
        next = run + 1.6; const [x, y, z] = pts[k];
        legs.push(tube([[x, y - 0.03, z + 0.3], [x, y - 0.1, z], [x, y - 0.1, z - 0.5], [x, y - 0.22, -1.7], [x, y - 0.3, WALL - 0.05]], 0.032, 12, 5), ball(0.12, x, y - 0.3, WALL + 0.07, 10));
      }
      const w = new THREE.Mesh(mergeGeometries(wires), steel), all = mergeGeometries([...wires, ...legs]), xs = r.pts.map(p => p[0]), ys = r.pts.map(p => p[1]), holder = new THREE.Group();
      holder.add(w); if (legs.length) holder.add(new THREE.Mesh(mergeGeometries(legs), post)); cast(holder, all);
      set.rails.push({ holder, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }); group.add(holder);
    }

    set.marble = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), marbleMaterial()); group.add(set.marble);
    const ballShadow = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), CAST[0][0]); ballShadow.renderOrder = -8; ballShadow.frustumCulled = false; set.marble.add(ballShadow);

    const bowl = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 1.45; bowl.push(new THREE.Vector2(Math.sin(a) * 0.72, -Math.cos(a) * 0.72)); }
    for (let i = 14; i >= 0; i--) { const a = i / 14 * 1.45; bowl.push(new THREE.Vector2(Math.sin(a) * 0.64, -Math.cos(a) * 0.64)); }
    set.cup = new THREE.Mesh(new THREE.LatheGeometry(bowl, 40), metal('#d9dbe0', 0.16)); const cs = new THREE.Mesh(set.cup.geometry, CAST[0][0]); cs.renderOrder = -8; cs.frustumCulled = false; set.cup.add(cs); group.add(set.cup);
    last = marbleAt(track, track.t0); lastT = null; plan(); applyTier();
  }

  /** Marble position over the whole cycle, including the ride back up. */
  function where(t, out) {
    const up = track.t0 - LIFT, s = track.start, e = track.end;
    if (t < track.t0) { const k = smooth(up + 0.35, track.t0 - 0.12, t), bump = smooth(0, 0.12, k) * smooth(1, 0.88, k); return out.set(lerp(e[0], s[0], k), lerp(e[1], s[1], k), bump * 3.2); }
    const p = marbleAt(track, t), over = t - track.t1;
    return out.set(p[0], p[1] + (over > 0 ? Math.abs(Math.sin(over * 9)) * 0.3 * Math.exp(-over * 5) : 0), p[2]);
  }
  const put = (mesh, i, x, y, z, angle, sx = 1, sy = sx, sz = sx) => mesh.setMatrixAt(i, mat.compose(pos.set(x, y, z), quat.setFromAxisAngle(Z, angle), size.set(sx, sy, sz)));
  const done = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };

  /** Sun, sky and neon for this moment. Mornings are white; the busiest, latest part of a song is night. */
  function weather(t, dt, lightsOut) {
    const m = mood.at(t), arc = Math.sin(m.day * Math.PI) ** 2;
    let want = { day: 0, dusk: 0.45, night: 1 }[knobs.mood] ?? smooth(0.42, 1.02, arc * 0.92 + (m.energy - 0.5) * 0.42);
    forced += ((lightsOut ? 1 : 0) - forced) * (1 - Math.exp(-dt * 7)); want = Math.max(want, forced);
    dark += (want - dark) * (lastT === null ? 1 : 1 - Math.exp(-dt * 3.2));
    const swing = knobs.sunMoves ? lerp(-1.25, 1.25, m.day) : -1.05, dusk = smooth(0.08, 0.4, dark) * (1 - smooth(0.5, 0.95, dark));
    U.uNight.value = dark; U.uSun.value.set(swing, -0.42 - 0.3 * (1 - Math.abs(swing) / 1.25));
    U.uSunCol.value.set(mood.minor ? '#f3f3ff' : '#fff1dc').lerp(col.set(mood.minor ? '#ff7d9c' : '#ff8a45'), dusk * 0.85).lerp(col.set('#6f8dff'), smooth(0.6, 1, dark));
    U.uSunPow.value = lerp(0.46, 0.026, dark) + dusk * 0.2; U.uAmb.value.setRGB(0.61, 0.625, 0.67).lerp(col.setRGB(0.33, 0.24, 0.44), dusk * 0.9).lerp(col.setRGB(0.013, 0.016, 0.031), smooth(0.35, 1, dark));
    U.uInk.value = knobs.ink; U.uWindows.value = knobs.windows; U.uPattern.value = { panels: 0, score: 1, plain: 2 }[knobs.wall] ?? 0;
    hemi.intensity = lerp(1.7, 0.22, dark); sun.intensity = lerp(2.4, 0.12, dark); sun.color.copy(U.uSunCol.value); scene.environmentIntensity = lerp(0.75, 0.24, dark);
    // Lights out goes past night: no moon, no glow from waiting keys, only the marble and whatever it touches
    const lit = 1 - forced; U.uOut.value = forced; U.uSunPow.value *= lit; U.uAmb.value.multiplyScalar(lerp(0.12, 1, lit)); hemi.intensity *= lerp(0.1, 1, lit); sun.intensity *= lit; scene.environmentIntensity *= lerp(0.2, 1, lit);
    bloom.enabled = TIERS[tier].bloom && knobs.bloom > 0; bloom.strength = knobs.bloom * lerp(0.35, 0.8, dark);
    U.uImpact.value = knobs.impact; set.wire.emissiveIntensity = lerp(0, 0.75, dark) * (1 - 0.85 * forced);
    return m;
  }

  function frame(t, dt, clock, { lightsOut = false } = {}) {
    if (!set) return;
    where(t, spot);
    // ---- Camera: follows its own planned path. After a jump in time it eases across instead of cutting.
    const shot = film(t), jumped = lastT !== null && Math.abs(t - lastT) > 0.35;
    for (const k in slip) { if (jumped) slip[k] = focus[k] - shot[k]; slip[k] *= Math.exp(-dt * 5); focus[k] = shot[k] + slip[k]; }
    for (const k in view) view[k] += (aim[k] - view[k]) * (1 - Math.exp(-dt * 8));
    const yaw = view.yaw - focus.lean * 0.2 * knobs.lean, pitch = view.pitch, dist = (tall ? 12 : 10.2 + focus.dist * 2) * view.zoom * knobs.zoom;
    if (Math.abs(view.inset - lastInset) > 0.4) { const w = canvas.clientWidth, h = canvas.clientHeight; lastInset = view.inset; if (lastInset > 1) camera.setViewOffset(w, h, 0, lastInset / 2, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
    camera.position.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * dist, focus.y - 0.5 + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); camera.lookAt(focus.x, focus.y - 0.5, 0);
    wall.position.x = focus.x; wall.position.y = focus.y; sun.target.position.set(focus.x, focus.y, 0); sun.position.set(focus.x - U.uSun.value.x * 10, focus.y - U.uSun.value.y * 10, 10);

    const m = weather(t, lastT === null ? 9 : dt, lightsOut), force = knobs.impact;
    // ---- The last few hits drive every effect, so scrubbing and slow motion replay them exactly
    const newest = lastBefore(track.tiles, t); let rings = 0, flash = 0; col.set('#a9e8ff');
    U.uMCol.value.copy(col).lerp(WHITE, 0.35);
    if (newest >= 0) { const q = track.tiles[newest], age = t - q.t; flash = Math.exp(-age * 6) * (0.4 + 0.6 * q.vel) * force; U.uMCol.value.lerp(q.color, 0.75 * Math.exp(-age * 2.2) * Math.min(1, force * 1.4)); }
    for (let i = newest; i >= 0 && rings < RINGS; i--) {
      const q = track.tiles[i], age = t - q.t; if (age > 1.15) break;
      U.uRing.value[rings].set(q.x + q.nx * HALF_THICK, q.y + q.ny * HALF_THICK, age, knobs.spill ? force * (0.45 + 0.65 * q.vel) : 0); U.uRingCol.value[rings++].copy(q.color);
    }
    for (; rings < RINGS; rings++) U.uRing.value[rings].w = 0;
    let n = 0;
    if (knobs.sparks && force > 0) for (let i = newest; i >= 0 && n < SPARKS; i--) {
      const q = track.tiles[i], age = t - q.t; if (age > 1.3) break; // fine dust knocked loose from the key, drifting down through the light
      const count = Math.round((2 + 5 * q.vel) * force * (tier === 'low' ? 0.5 : 1)), slowed = (1 - Math.exp(-age * 4)) / 4;
      for (let k = 0; k < count && n < SPARKS; k++) {
        const life = 0.7 + 0.6 * hash(i, k, 3), left = 1 - age / life; if (left <= 0) continue;
        const along = (hash(i, k, 1) - 0.5) * q.hw * 1.5, up = 1.5 + 3.5 * hash(i, k, 2), out = along * 2.2, px = q.x + q.nx * HALF_THICK + q.ny * along, py = q.y + q.ny * HALF_THICK - q.nx * along;
        mat.compose(pos.set(px + (q.nx * up + q.ny * out) * slowed, py + (q.ny * up - q.nx * out) * slowed - 0.9 * age * age, 0.9 * (hash(i, k, 4) - 0.4) + age * hash(i, k, 5)), quat.identity(), size.setScalar((0.035 + 0.05 * hash(i, k, 6)) * Math.sqrt(left)));
        sparks.setMatrixAt(n, mat); sparks.setColorAt(n++, col.copy(q.color).lerp(WHITE, 0.45).multiplyScalar(lerp(0.85, 1.1, dark)));
      }
    }
    done(sparks, n);

    // ---- Marble
    set.marble.position.copy(spot); U.uMPos.value.copy(spot); lamp.position.copy(spot); halo.position.set(spot.x, spot.y, spot.z - 0.55); lamp.color.copy(U.uMCol.value);
    U.uMPow.value = knobs.glow * (lerp(0.16, 1.15, dark) + flash * lerp(0.08, 0.3, dark)); lamp.intensity = knobs.glow * (lerp(3, 20, dark) + flash * 7); halo.material.uniforms.uK.value = knobs.glow * lerp(0, 0.42, dark) * (1 + flash * 0.25);
    U.uMPow.value *= 1 - 0.45 * forced; lamp.intensity *= 1 - 0.5 * forced;
    const shiny = METALS[knobs.marbleStyle];
    if (shiny) { mirror.uLamps.value = lerp(1.15, 0.8, dark) * lerp(1, 0.5, forced); mirror.uFilm.value = knobs.marbleStyle === 'oil' ? 1 : 0; }
    else set.marble.material.emissiveIntensity = knobs.glow * ({ lamp: 0.32, mint: 0.2 }[knobs.marbleStyle] ?? 1) * (lerp(0.12, 2.6, dark) + flash * 0.9);
    const dx = spot.x - last[0], dy = spot.y - last[1]; last = [spot.x, spot.y];
    if (Math.hypot(dx, dy) < 3 && t > track.t0) { quat.setFromAxisAngle(Z, -(Math.abs(dx) > 1e-5 ? Math.sign(dx) : 0) * Math.hypot(dx, dy) / R * 0.8); set.marble.quaternion.premultiply(quat); }
    trail.visible = knobs.trail && t > track.t0 + 0.05 && t < track.t1 + 0.4;
    if (trail.visible) {
      const a = ribbon.attributes.position.array; let px = 0, py = 0;
      for (let k = 0; k < TRAIL; k++) {
        const at = t - k * 0.0125, p = marbleAt(track, at), b = marbleAt(track, at - 0.006), l = Math.hypot(p[0] - b[0], p[1] - b[1]); if (l > 1e-4) { px = -(p[1] - b[1]) / l; py = (p[0] - b[0]) / l; }
        const w = 0.3 * (1 - k / (TRAIL - 1)); a.set([p[0] + px * w, p[1] + py * w, p[2] - 0.05, p[0] - px * w, p[1] - py * w, p[2] - 0.05], k * 6);
      }
      ribbon.attributes.position.needsUpdate = true;
    }
    // The cup waits at the bottom, rides up with the marble, then folds away at the top
    const riding = t < track.t0 + 0.45, home = t < track.t0;
    set.cup.position.set(riding ? (home ? spot.x : track.start[0]) : track.end[0], (riding ? (home ? spot.y : track.start[1] - (t - track.t0) * 3) : track.end[1]) + 0.12, riding && home ? spot.z : 0); set.cup.scale.setScalar(home || !riding ? 1 : Math.max(0.001, 1 - (t - track.t0) / 0.45));

    // ---- Tiles in view, with the ones just struck springing back
    const reach = 13 * view.zoom * knobs.zoom + 6, wide = reach * Math.max(1, camera.aspect), near = []; n = 0;
    for (const s of track.tiles) {
      if (Math.abs(s.y - focus.y) > reach || Math.abs(s.x - focus.x) > wide || n >= MAX) continue;
      const age = t - s.t, hot = age >= 0 && age < 3, spring = hot ? Math.sin(age * 30) * Math.exp(-age * 7) * 0.4 * (0.4 + s.vel) * (0.3 + force) : 0, a = Math.atan2(-s.nx, s.ny);
      put(set.tiles, n, s.x - s.nx * spring, s.y - s.ny * spring, PAD_Z, a, s.hw, 1, 1); put(set.hooks, n, s.x, s.y, 0, a); put(set.pins, n, s.x, s.y, 0, a);
      col.copy(s.color); if (knobs.keys === 'touch') col.lerp(IVORY, age < 0 ? 1 : Math.exp(-age * 55)); // ivory until the marble wakes it
      const over = t - track.t1 - Math.hypot(s.x - track.end[0], s.y - track.end[1]) / 16, cheer = over > 0 ? Math.exp(-over * 3) * 0.8 : 0; // the last landing sends a wave of light back up the run
      set.glow.setXYZ(n, col.r, col.g, col.b); set.hit.setXY(n, Math.max(cheer, hot ? Math.min(1, age * 60 + 0.4) * Math.exp(-age * 2.6) * (0.35 + 0.65 * s.vel) * (0.4 + 0.86 * force) : 0), hot ? age : 9);
      const off = (s.x - spot.x) ** 2 + (s.y - spot.y) ** 2; if (shiny && off < 64) near.push([off, s.x, s.y, a, s.hw, col.r, col.g, col.b, set.hit.getX(n)]); n++;
    }
    if (shiny) {
      const close = near.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < MIRRORED; i++) { const q = close[i]; if (!q) { mirror.uKey.value[i].set(0, -999, 0, 0); continue; } mirror.uKey.value[i].set(q[1], q[2], q[3], q[4]); mirror.uKeyCol.value[i].setRGB(q[5], q[6], q[7]).multiplyScalar(lerp(1, 0.55, dark) * lerp(1, 0.6, forced) + q[8] * 1.6); }
    }
    for (const q of [set.tiles, set.hooks, set.pins]) done(q, n);
    for (const q of [...set.tileShadows, ...set.hookShadows]) q.count = n;
    for (const q of set.glowShadows) q.visible = TIERS[tier].glowShadows && dark > 0.12;
    set.glow.needsUpdate = set.hit.needsUpdate = true; shown = n;
    for (const r of set.rails) r.holder.visible = r.x1 > focus.x - wide - 6 && r.x0 < focus.x + wide + 6 && r.y1 > focus.y - reach - 5 && r.y0 < focus.y + reach + 5;
    beams.visible = knobs.beams && tier !== 'low'; beams.position.x = focus.x; beams.position.y = focus.y;
    dust.visible = knobs.dust && TIERS[tier].dust > 0; dust.material.uniforms.uAt.value.set(focus.x, focus.y, 0); dust.material.uniforms.uTime.value = clock;
    lastT = t; composer.render(dt); return m;
  }

  /** Steps the detail down when this device cannot keep up. */
  function pace(dt) {
    if (knobs.quality !== 'auto') return;
    slow = slow * 0.97 + (dt > 0.025 ? 0.03 : 0);
    if (slow > 0.55 && tier !== 'low') { tier = tier === 'high' ? 'medium' : 'low'; slow = 0; applyTier(); }
  }
  function setQuality() { slow = 0; tier = knobs.quality === 'auto' ? (matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4 ? 'medium' : 'high') : knobs.quality; applyTier(); }
  function setMarble() { const m = set.marble.material; set.marble.material = marbleMaterial(); m.map?.dispose(); m.dispose(); }
  setQuality(); new ResizeObserver(resize).observe(canvas); resize();
  return { build, frame, pace, plan, paint, setQuality, setMarble, aim, tier: () => tier, night: () => dark, stats: () => ({ tiles: shown, tier, night: +dark.toFixed(2), triangles: renderer.info.render.triangles }), marbleSpot: () => set.marble.position.clone(), focus: () => ({ ...focus }) };
}
