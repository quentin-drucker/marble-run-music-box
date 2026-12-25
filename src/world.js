import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { marbleAt, lastBefore, rng, R, HALF_THICK } from './track.js';

export const LIFT = 3.4;       // seconds the cup takes to carry the marble back up
const WALL = -3.4, MAX = 220;  // wall depth; most tiles drawn at once
const PAD_Z = -0.4, PAD_D = 2.6;

export const LOOKS = {
  midnight: { name: 'Midnight neon', wall: '#2a3d4c', tile: '#0b1d3f', bloom: 0.3, exposure: 1 },
  rose: { name: 'Rose gallery', wall: '#c8bac4', tile: '#eca092', bloom: 0, exposure: 1 },
  studio: { name: 'White studio', wall: '#cfcec9', tile: '#2b2d31', bloom: 0.12, exposure: 1 },
  grotto: { name: 'Bubble grotto', wall: '#123f86', tile: '#23252c', bloom: 0.2, exposure: 1.05 },
};

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), m = (a, b, t) => a + (b - a) * t;
  const c = (a, b, d) => hash3(i + a, j + b, k + d);
  return m(m(m(c(0, 0, 0), c(1, 0, 0), u), m(c(0, 1, 0), c(1, 1, 0), u), v), m(m(c(0, 0, 1), c(1, 0, 1), u), m(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

/** Paints a sphere texture from a 3D function, so there is no seam and no pinching. */
function marbleTexture(paint) {
  const w = 512, h = 256, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = cv.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y + 0.5) / h * Math.PI, a = x / w * Math.PI * 2, c = paint(-Math.cos(a) * Math.sin(p), Math.cos(p), Math.sin(a) * Math.sin(p));
    im.data.set([c[0], c[1], c[2], 255], (y * w + x) * 4);
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const MARBLES = {
  // White lamp with three dark panes on each face, like a paper lantern.
  midnight: () => marbleTexture((x, y, z) => { const a = Math.atan2(y, x), pane = smooth(0.1, 0.45, Math.cos(a * 3)) * smooth(0.2, 0.42, Math.hypot(x, y)) * (1 - smooth(0.7, 0.86, Math.hypot(x, y))); return mix([255, 255, 255], [70, 104, 116], pane); }),
  // Malachite: warped bands of green.
  rose: () => marbleTexture((x, y, z) => { const n = noise3(x * 2.6 + 4, y * 2.6, z * 2.6) + 0.5 * noise3(x * 6, y * 6 + 3, z * 6), b = 0.5 + 0.5 * Math.sin(n * 17), v = smooth(0.62, 0.72, noise3(x * 9, y * 9, z * 9 + 7)); return mix(mix([3, 34, 27], [18, 104, 74], b), [92, 176, 138], v * 0.55); }),
  // Art glass: colors folded into each other by warping the noise with itself.
  studio: () => marbleTexture((x, y, z) => {
    const a = noise3(x * 1.6 + 9, y * 1.6, z * 1.6), b = noise3(x * 1.6, y * 1.6 + 5, z * 1.6 + 3), n = noise3(x * 1.4 + a * 3.2, y * 1.4 + b * 3.2, z * 1.4 + a * 2), m = 0.5 + 0.5 * Math.sin(n * 15 + b * 4);
    return mix(mix(mix([48, 26, 150], [222, 34, 92], smooth(0.2, 0.8, m)), [30, 160, 220], smooth(0.55, 0.75, a)), [255, 226, 240], smooth(0.93, 0.99, m) * 0.8);
  }),
};
MARBLES.grotto = MARBLES.studio;

function mossTexture() {
  const s = 256, cv = Object.assign(document.createElement('canvas'), { width: s, height: s }), g = cv.getContext('2d'), r = rng(12);
  g.fillStyle = '#0d3a1c'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 46; i++) {
    const x = 24 + r() * (s - 48), y = 24 + r() * (s - 48), q = 12 + r() * 22;
    g.fillStyle = '#0a2a15'; g.beginPath(); g.arc(x, y + 4, q + 3, 0, 7); g.fill();
    const f = g.createRadialGradient(x - q * 0.3, y - q * 0.4, 1, x, y, q); f.addColorStop(0, '#b6ee72'); f.addColorStop(0.35, '#4fb048'); f.addColorStop(1, '#1b6a34');
    g.fillStyle = f; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** A wall that never repeats: its plaster, and the studio's window light, live in world space. */
function wallMaterial(look) {
  const m = new THREE.MeshStandardMaterial({ color: LOOKS[look].wall, roughness: 0.92, metalness: 0, envMapIntensity: look === 'midnight' ? 0.12 : 0.35 });
  m.customProgramCacheKey = () => 'wall-' + look;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAt;
      float h2(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float plaster = n2(vAt.xy * 0.35) * 0.6 + n2(vAt.xy * 1.7) * 0.3 + n2(vAt.xy * 24.0) * 0.1;
      ${{
        midnight: 'diffuseColor.rgb *= 0.62 + 0.72 * plaster; diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.55, 0.8, n2(vec2(vAt.x * 0.9 + vAt.y * 0.5, vAt.y * 0.22) * 0.8));',
        rose: 'diffuseColor.rgb *= 0.975 + 0.05 * plaster;',
        studio: `diffuseColor.rgb *= 0.96 + 0.08 * plaster;
          float s1 = vAt.y - vAt.x * 0.16, slat = smoothstep(-0.55, 0.65, sin(s1 * 0.95) + 0.25 * sin(s1 * 0.21)), room = smoothstep(9.0, -7.0, vAt.x);
          diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.46, 0.48, 0.57), vec3(1.0), slat), 0.85 * room); diffuseColor.rgb *= mix(vec3(1.02, 1.01, 0.985), vec3(0.97, 0.98, 1.0), room);`,
        grotto: 'diffuseColor.rgb *= 0.7 + 0.5 * plaster; diffuseColor.rgb += vec3(0.0, 0.03, 0.07) * smoothstep(0.55, 0.9, sin(vAt.x * 1.3 + vAt.y * 0.45 + n2(vAt.xy * 0.4) * 5.0));',
      }[look]}`);
  };
  return m;
}

/** Adds a per-tile glow, driven each frame by the hit animation. */
function withGlow(m) {
  m.customProgramCacheKey = () => 'glow';
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 glow; varying vec4 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow.rgb * vGlow.a; diffuseColor.rgb *= 1.0 - 0.75 * min(1.0, vGlow.a);');
  };
  return m;
}

/** Midnight tiles: a glass box drawn only by its glowing edges, with a grille on the faces the marble strikes. */
const neonMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `attribute vec4 glow; varying vec3 vP, vN, vS; varying float vA;
    void main(){ vS = vec3(length(instanceMatrix[0].xyz), 1.0, 1.0); vP = position * vS; vN = normal; vA = glow.a; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec3 vP, vN, vS; varying float vA;
    float line(float d, float w){ float a = fwidth(d) * 1.1; return 1.0 - smoothstep(w, w + a, d); }
    void main(){
      vec3 e = vec3(1.0, ${HALF_THICK}, ${PAD_D / 2}) * vS - abs(vP), n = abs(vN); float d, grille = 0.0;
      if (n.y > 0.5) { d = min(e.x, e.z); float c = vP.x / vS.x * 3.0; grille = line(abs(fract(c) - 0.5) * vS.x / 3.0, 0.012) * step(0.16, e.z); }
      else if (n.x > 0.5) d = min(e.y, e.z); else d = min(e.x, e.y);
      d = max(d, 0.0); // antialiasing can sample just outside a face, where the halo would blow up
      float core = line(d, 0.026), halo = exp(-d * 11.0) * 0.5;
      vec3 blue = vec3(0.03, 0.14, 0.9), pale = vec3(0.36, 0.58, 1.0);
      float up = 1.0 + 2.2 * vA;
      vec3 c = blue * halo * up + pale * core * 1.15 * up + pale * grille * 0.5 * up + blue * vA * 0.5;
      float a = clamp(core + halo * 0.7 + grille * 0.8 + 0.16 + vA * 0.3, 0.0, 1.0);
      gl_FragColor = vec4(c / max(a, 0.2), a);
      #include <colorspace_fragment>
    }`,
});

function studioLight(renderer) {
  // Our own softbox room: one broad overhead panel, two strips and a warm floor, so metal and glass have something to reflect.
  const room = new THREE.Scene(); room.background = new THREE.Color('#5d5862');
  const panel = (c, k, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); room.add(m); };
  panel('#ffffff', 7, 9, 5, [0, 9, 5]); panel('#cfe0ff', 5, 1.6, 9, [-9, 1, 4]); panel('#ffe2cc', 5, 1.6, 9, [9, 2, 3]); panel('#d9a7a0', 0.7, 14, 14, [0, -9, 0]); panel('#17141c', 1, 6, 3, [0, -2, 10]);
  const gen = new THREE.PMREMGenerator(renderer), env = gen.fromScene(room, 0.03).texture; gen.dispose();
  return env;
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.5, 90);
  scene.environment = studioLight(renderer);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.7, 0.55, 0.9);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  const view = { yaw: 0, pitch: 0, zoom: 1 }, aim = { yaw: 0, pitch: 0, zoom: 1 };
  const mat = new THREE.Matrix4(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), size = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(), focus = new THREE.Vector3();
  let set = null, track = null, look = 'midnight', ratio = Math.min(devicePixelRatio, 2), slow = 0, last = [0, 0], shown = 0;

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const instanced = (geo, material, n, shadow = true) => {
    const m = new THREE.InstancedMesh(geo, material, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = shadow; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); set.group.add(m); return m;
  };
  const tube = (pts, r, seg = 20, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), seg, r, sides);
  const ball = (r, x, y, z, d = 12) => new THREE.SphereGeometry(r, d, d).translate(x, y, z);

  /** Tears the scene down and rebuilds it for this track and look. */
  function build(newTrack, newLook) {
    if (set) { scene.remove(set.group); set.group.traverse(o => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } o.shadow?.dispose?.(); if (o.isInstancedMesh) o.dispose(); }); }
    track = newTrack; look = newLook;
    const L = LOOKS[look], night = look === 'midnight', group = new THREE.Group();
    set = { group }; scene.add(group);
    scene.background = new THREE.Color(look === 'grotto' ? LOOKS.studio.wall : L.wall);
    renderer.toneMapping = night ? THREE.LinearToneMapping : THREE.NeutralToneMapping; // Neutral drains the gray out of dark walls scene.environmentIntensity = { midnight: 0.18, rose: 0.42, studio: 0.5, grotto: 0.55 }[look];
    renderer.toneMappingExposure = L.exposure; bloom.enabled = L.bloom > 0; bloom.strength = L.bloom; bloom.threshold = night ? 0.55 : 1; bloom.radius = 0.6;
    renderer.shadowMap.type = night ? THREE.PCFShadowMap : THREE.VSMShadowMap;

    // Lights
    if (night) {
      group.add(new THREE.HemisphereLight('#9fb2c4', '#566a7e', 0.62));
      set.lamp = new THREE.PointLight('#8fd9ea', 15, 26, 1.7); set.lamp.castShadow = true; set.lamp.shadow.mapSize.set(512, 512); set.lamp.shadow.radius = 5; set.lamp.shadow.bias = -0.004; set.lamp.shadow.camera.near = 0.55;
      group.add(set.lamp);
    } else {
      const s = { rose: ['#fffaf6', 2.1, [-0.8, 5, 12], '#fbf6fa', '#e6bcc2', 1.75], studio: ['#ffffff', 2.45, [13, 4.2, 7.5], '#f1f4ff', '#bdbdc4', 1.35], grotto: ['#fff8e6', 2.6, [4, 8, 13], '#a8d6ff', '#1f3d86', 1.2] }[look];
      group.add(new THREE.HemisphereLight(s[3], s[4], s[5]));
      const sun = set.sun = new THREE.DirectionalLight(s[0], s[1]); set.from = new THREE.Vector3(...s[2]);
      sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = look === 'rose' ? 13 : 10; sun.shadow.blurSamples = 14; sun.shadow.bias = -0.0008;
      Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 15, bottom: -15, near: 1, far: 50 });
      group.add(sun, sun.target);
    }

    // Wall
    set.wall = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), wallMaterial(look)); set.wall.position.z = WALL; set.wall.receiveShadow = true; group.add(set.wall);

    // Tiles and the hooks that hold them
    const metal = (color, roughness = 0.24) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMapIntensity: 2.2 });
    const tileGeo = night ? new THREE.BoxGeometry(2, HALF_THICK * 2, PAD_D) : new RoundedBoxGeometry(2, HALF_THICK * 2, PAD_D, 4, look === 'rose' ? 0.1 : 0.06);
    set.glow = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); tileGeo.setAttribute('glow', set.glow);
    set.tiles = instanced(tileGeo, night ? neonMaterial() : withGlow(new THREE.MeshPhysicalMaterial({ color: L.tile, roughness: look === 'rose' ? 0.42 : 0.3, clearcoat: look === 'rose' ? 0.25 : 0.7, clearcoatRoughness: 0.3, sheen: look === 'rose' ? 0.6 : 0, sheenColor: '#ffd9cf', sheenRoughness: 0.5 })), MAX);
    const drop = -HALF_THICK;
    set.hooks = instanced(tube([[0, drop + 0.05, -0.7], [0, drop - 0.32, -0.72], [0, drop - 0.62, -1], [0, drop - 0.68, -1.7], [0, drop - 0.7, WALL - 0.05]], 0.05, 26), metal(night ? '#1d2c4a' : look === 'rose' ? '#f0b98a' : '#8d9096'), MAX);
    set.pins = instanced(mergeGeometries([ball(0.13, 0, drop - 0.7, WALL + 0.08), ball(0.085, 0, HALF_THICK + 0.05, 0.62)]), night ? metal('#3b5c96', 0.35) : look === 'rose' ? new THREE.MeshPhysicalMaterial({ color: '#fffafa', roughness: 0.18, clearcoat: 1 }) : metal('#d4d6da', 0.15), MAX);

    // Rails: two wires on posts
    const wire = night ? new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fe0d6').multiplyScalar(1.15) }) : metal(look === 'rose' ? '#c9c7cc' : '#7d8086', 0.18);
    const post = metal(night ? '#17434a' : look === 'rose' ? '#e0a98a' : '#8d9096', 0.35), knob = night ? metal('#1b6460', 0.3) : look === 'rose' ? new THREE.MeshPhysicalMaterial({ color: '#fffafa', roughness: 0.18, clearcoat: 1 }) : metal('#c4c7cc', 0.2);
    for (const r of track.rails) {
      const pts = [], step = Math.max(3, Math.round(r.pts.length / Math.max(3, Math.ceil((r.t1 - r.t0) * 16))));
      const at = i => { const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = R * 0.8 + 0.045; return [r.pts[i][0] + r.side * (b[1] - a[1]) / l * q, r.pts[i][1] - r.side * (b[0] - a[0]) / l * q]; };
      for (let i = 0; i < r.pts.length - 1; i += step) pts.push(at(i));
      pts.push(at(r.pts.length - 1));
      const seg = pts.length * 3, wires = mergeGeometries([0.3, -0.3].flatMap(z => [tube(pts.map(p => [p[0], p[1], z]), 0.045, seg, 7), ball(0.055, ...pts[0], z, 8), ball(0.055, ...pts.at(-1), z, 8)]));
      const legs = [], knobs = [];
      let run = 0, next = 0.5;
      for (let k = 1; k < pts.length; k++) {
        run += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        if (run < next) continue;
        next = run + 1.7; const [x, y] = pts[k];
        legs.push(tube([[x, y - 0.03, 0.3], [x, y - 0.1, 0], [x, y - 0.1, -0.5], [x, y - 0.22, -1.6], [x, y - 0.3, WALL - 0.05]], 0.032, 14, 6)); knobs.push(ball(0.12, x, y - 0.3, WALL + 0.07, 10));
      }
      for (const [g, m] of [[wires, wire], ...(legs.length ? [[mergeGeometries(legs), post], [mergeGeometries(knobs), knob]] : [])]) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = !night || m !== wire; group.add(o); }
    }

    // Marble
    const map = MARBLES[look]();
    set.marble = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), night ? new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.25, 1.35, 1.4) }) : new THREE.MeshPhysicalMaterial({ map, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5, iridescence: look === 'rose' ? 0 : 0.6 }));
    set.marble.castShadow = !night; group.add(set.marble);

    if (night) { // light hanging in the air around the marble
      set.haze = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } },
        vertexShader: 'varying vec2 q; void main(){ q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 q; uniform float k; void main(){ float d = length(q), f = max(0.0, 1.0 - d); gl_FragColor = vec4(vec3(0.075, 0.20, 0.25) * f * f * (0.35 + 1.5 * exp(-d * 5.0)) * k, 1.0); }' }));
      group.add(set.haze);
    }

    // The cup that catches the marble and carries it home
    const bowl = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 1.45; bowl.push(new THREE.Vector2(Math.sin(a) * 0.72, -Math.cos(a) * 0.72)); }
    for (let i = 14; i >= 0; i--) { const a = i / 14 * 1.45; bowl.push(new THREE.Vector2(Math.sin(a) * 0.64, -Math.cos(a) * 0.64)); }
    set.cup = new THREE.Mesh(new THREE.LatheGeometry(bowl, 40), night ? new THREE.MeshStandardMaterial({ color: '#8fe3d6', emissive: '#2a8f88', emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.6 }) : metal(look === 'rose' ? '#e0a070' : '#cfd1d6', 0.2));
    set.cup.castShadow = !night; group.add(set.cup);

    if (look === 'grotto') buildGrotto(metal);
    last = marbleAt(track, track.t0);
  }

  /** The themed alcove: a sunken block-walled shaft cut into a white wall, with coins on the marble's path. */
  function buildGrotto() {
    const g = set.group, r = rng(5), left = track.minX - 1.25, right = track.maxX + 1.25, top = track.start[1] + 7, floor = track.bottom - 5, B = 1.3, front = 1.7;
    set.block = { left, right, top, floor, B };
    set.blocks = instanced(new RoundedBoxGeometry(B * 0.97, B * 0.97, B * 0.97, 3, 0.16), new THREE.MeshPhysicalMaterial({ map: mossTexture(), roughness: 0.5, clearcoat: 0.35 }), 700);
    const plaster = wallMaterial('studio'), rim = new THREE.MeshStandardMaterial({ color: '#5fb0e6', roughness: 0.6 });
    const slab = (x0, x1, y0, y1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.4), [rim, rim, rim, rim, plaster, rim]); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, front); m.receiveShadow = true; g.add(m); };
    const l = left - B, q = right + B;
    slab(l - 70, l, floor - 60, top + 60); slab(q, q + 70, floor - 60, top + 60); slab(l, q, top, top + 60); slab(l, q, floor - 60, floor - B);
    // Coral grows on the back wall
    const twigs = [];
    for (let y = top - 6; y > floor; y -= 5.5 + r() * 5) {
      const x = left + 1.5 + r() * (right - left - 3);
      for (let k = 0; k < 6; k++) { const a = (k - 2.5) * 0.34 + r() * 0.2, h = 1.2 + r() * 1.7; twigs.push(tube([[x, y, WALL + 0.1], [x + a * 0.5, y + h * 0.5, WALL + 0.4], [x + Math.sin(a) * h, y + h, WALL + 0.45 + r() * 0.3]], 0.13, 10, 7), ball(0.17, x + Math.sin(a) * h, y + h, WALL + 0.5, 8)); }
    }
    if (twigs.length) { const m = new THREE.Mesh(mergeGeometries(twigs), new THREE.MeshStandardMaterial({ color: '#a05ad0', roughness: 0.55 })); m.castShadow = m.receiveShadow = true; g.add(m); }
    // Coins sit exactly where the marble will fly through
    set.coinList = track.segs.filter(s => s.kind === 'fly' && s.t1 - s.t0 > 0.3 && s.t1 < track.t1 - 0.1).map(s => { const t = (s.t0 + s.t1) / 2, p = marbleAt(track, t); return { t, x: p[0], y: p[1] }; });
    const coin = mergeGeometries([new THREE.CylinderGeometry(0.42, 0.42, 0.09, 28).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.4, 0.06, 8, 28), new THREE.TorusGeometry(0.2, 0.035, 6, 18).translate(0, 0, 0.05), new THREE.TorusGeometry(0.2, 0.035, 6, 18).translate(0, 0, -0.05)].map(x => x.toNonIndexed()));
    set.coins = instanced(coin, new THREE.MeshStandardMaterial({ color: '#ffc02e', metalness: 0.9, roughness: 0.22, emissive: '#7a4300', emissiveIntensity: 0.5, envMapIntensity: 2 }), 80);
    set.bubbles = instanced(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#cfeeff', transparent: true, opacity: 0.32, roughness: 0.05, clearcoat: 1, envMapIntensity: 3 }), 46, false);
  }

  /** Marble position over the whole cycle, including the ride back up. */
  function where(t, out) {
    const up = track.t0 - LIFT, s = track.start, e = track.end;
    if (t < track.t0) {
      const k = smooth(up + 0.35, track.t0 - 0.12, t), bump = smooth(0, 0.12, k) * smooth(1, 0.88, k);
      return out.set(e[0] + (s[0] - e[0]) * k, e[1] + (s[1] - e[1]) * k, bump * 3.2);
    }
    const p = marbleAt(track, t), over = t - track.t1;
    return out.set(p[0], p[1] + (over > 0 ? Math.abs(Math.sin(over * 9)) * 0.3 * Math.exp(-over * 5) : 0), 0);
  }

  const spot = new THREE.Vector3(), probe = new THREE.Vector3();
  function put(mesh, i, x, y, z, angle, sx = 1, sy = sx, sz = sx) { mesh.setMatrixAt(i, mat.compose(pos.set(x, y, z), quat.setFromAxisAngle(Z, angle), size.set(sx, sy, sz))); }
  const done = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; };

  function frame(t, dt, clock) {
    if (!set) return;
    where(t, spot);
    // The camera looks at where the marble is on average over the next and last moments: smooth, and never late.
    focus.set(0, 0, 0); let sum = 0;
    for (let k = -6; k <= 7; k++) { const w = Math.exp(-k * k / 18); focus.addScaledVector(where(t + k * 0.11, probe), w); sum += w; }
    focus.divideScalar(sum); focus.y -= 0.5; focus.z *= 0.3;
    for (const k of ['yaw', 'pitch', 'zoom']) view[k] += (aim[k] - view[k]) * (1 - Math.exp(-dt * 9));
    const tall = camera.aspect < 1, dist = (tall ? 14 : 14.5) * view.zoom;
    const fov = tall ? 66 : 58; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.position.set(focus.x + Math.sin(view.yaw) * Math.cos(view.pitch) * dist, focus.y + Math.sin(view.pitch) * dist, focus.z + Math.cos(view.yaw) * Math.cos(view.pitch) * dist);
    camera.lookAt(focus);
    set.wall.position.x = focus.x; set.wall.position.y = focus.y;
    if (set.sun) { const step = 38 / 1024, x = Math.round(focus.x / step) * step, y = Math.round(focus.y / step) * step; set.sun.target.position.set(x, y, 0); set.sun.position.set(x, y, 0).addScaledVector(set.from, 1.6); }

    // Marble: position from the song, spin from the distance it covered
    set.marble.position.copy(spot);
    const dx = spot.x - last[0], dy = spot.y - last[1]; last = [spot.x, spot.y];
    if (Math.hypot(dx, dy) < 3 && t > track.t0) { quat.setFromAxisAngle(Z, -(Math.abs(dx) > 1e-5 ? Math.sign(dx) : 0) * Math.hypot(dx, dy) / R * 0.8); set.marble.quaternion.premultiply(quat); }
    const lastHit = lastBefore(track.tiles, t), since = lastHit < 0 ? 9 : t - track.tiles[lastHit].t;
    if (set.lamp) { set.lamp.position.copy(spot); set.lamp.intensity = 15 + 13 * Math.exp(-since * 7); }
    if (set.haze) { set.haze.position.set(spot.x, spot.y, WALL + 0.15); set.haze.material.uniforms.k.value = 0.9 + 0.7 * Math.exp(-since * 6); }
    // The cup waits at the bottom, rides up with the marble, then folds away at the top
    const riding = t < track.t0 + 0.45, home = t < track.t0;
    set.cup.position.set(riding ? (home ? spot.x : track.start[0]) : track.end[0], (riding ? (home ? spot.y : track.start[1] - (t - track.t0) * 3) : track.end[1]) + 0.12, riding && home ? spot.z : 0);
    set.cup.scale.setScalar(home || !riding ? 1 : Math.max(0.001, 1 - (t - track.t0) / 0.45));

    // Tiles near the camera, with the ones just struck springing back and glowing
    const reach = 15 * view.zoom + 4, wide = reach * Math.max(1, camera.aspect); let n = 0;
    for (const s of track.tiles) {
      if (Math.abs(s.y - focus.y) > reach || Math.abs(s.x - focus.x) > wide || n >= MAX) continue;
      const age = t - s.t, hot = age >= 0 && age < 2.5, spring = hot ? Math.sin(age * 34) * Math.exp(-age * 8) * 0.2 * (0.5 + s.vel) : 0;
      put(set.tiles, n, s.x - s.nx * spring, s.y - s.ny * spring, PAD_Z, Math.atan2(-s.nx, s.ny), s.hw, 1, 1);
      put(set.hooks, n, s.x, s.y, 0, Math.atan2(-s.nx, s.ny)); put(set.pins, n, s.x, s.y, 0, Math.atan2(-s.nx, s.ny));
      const g = hot ? Math.min(1, age * 60 + 0.4) * Math.exp(-age * (look === 'midnight' ? 4.5 : 2.6)) : 0;
      if (look === 'rose') col.set('#ff7a5c'); else col.setHSL(((s.pitch * 5) % 12) / 12, 0.95, 0.55);
      set.glow.setXYZW(n, col.r, col.g, col.b, g * (look === 'rose' ? 0.55 : 1.15)); n++;
    }
    for (const m of [set.tiles, set.hooks, set.pins]) done(m, n);
    set.glow.needsUpdate = true; shown = n;
    if (set.block) frameGrotto(t, clock);
    composer.render(dt);
  }

  function frameGrotto(t, clock) {
    const { left, right, top, floor, B } = set.block; let n = 0;
    const y0 = Math.max(0, Math.floor((top - focus.y - 17) / B)), rows = Math.floor((top - floor) / B), y1 = Math.min(rows, y0 + 27);
    const add = (x, y, z) => { if (n < 700) put(set.blocks, n++, x, y, z, 0); };
    for (let k = y0; k <= y1; k++) for (let d = 0; d < 4; d++) {
      const y = top - (k + 0.5) * B, z = 0.85 - d * B;
      add(left - B / 2, y, z); add(right + B / 2, y, z);
      if (k === 0 || k === rows) for (let x = left + B / 2; x < right; x += B) add(x, y, z);
    }
    done(set.blocks, n); n = 0;
    for (const c of set.coinList) {
      const got = t - c.t; if (Math.abs(c.y - focus.y) > 18 || got > 0.4 || n >= 80) continue;
      const k = got > 0 ? 1 - got / 0.4 : 1; quat.setFromAxisAngle(probe.set(0, 1, 0), clock * 2.6 + c.y + (got > 0 ? got * 22 : 0));
      set.coins.setMatrixAt(n++, mat.compose(pos.set(c.x, c.y + (got > 0 ? got * 5 : 0), 0), quat, size.setScalar(k)));
    }
    done(set.coins, n);
    for (let i = 0; i < 46; i++) { // bubbles wrap around the view, so a few dozen fill any depth of shaft
      const s = hash3(i, 1, 1), h = 26, rise = i * 5.31 + clock * (0.7 + s), y = focus.y - 13 + (((rise - focus.y) % h) + h) % h;
      put(set.bubbles, i, left + 0.6 + hash3(i, 2, 5) * (right - left - 1.2) + Math.sin(clock * 1.4 + i) * 0.2, y, WALL + 0.5 + hash3(i, 7, 2) * 3.4, 0, y < top - B && y > floor + B ? 0.05 + s * 0.13 : 0);
    }
    done(set.bubbles, 46);
  }

  /** Lowers the resolution if this machine cannot keep up. */
  function pace(dt) {
    slow = slow * 0.97 + (dt > 0.026 ? 0.03 : 0);
    if (slow > 0.6 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); slow = 0; resize(); }
  }
  return { build, frame, pace, aim, look: () => look, stats: () => ({ tiles: shown, calls: renderer.info.render.calls, ratio }), debug: () => ({ set, scene, bloom }), marbleSpot: () => set.marble.position.clone() };
}
