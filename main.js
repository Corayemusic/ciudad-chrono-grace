// Gato "Chrono-Grace" como modelo 3D en código (three.js): cuerpo, cabeza, patas y cola por secciones elípticas (malla de triángulos),
// y todo el andamiaje como piezas 3D: mochila de relojería, arnés, discos articulares con correas, collar, antiparras, cola con abrazaderas.
// Lámina: el mismo modelo fotografiado desde 4 ángulos (t 0–1, 1–2, 2–3, 3–4).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const W = innerWidth || 1280, H = innerHeight || 720, TAU = Math.PI * 2, DUR = 4; window.DUR = 5;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, eio = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const GOLD = new THREE.Color('#f2c27a'), GL = new THREE.Color('#ffe2b4');

// ---------------- render ----------------
const LITE = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || /lite/.test(location.hash);
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: !LITE, powerPreference: 'default' }); }
catch (e) { window.NOGL && window.NOGL(); throw e; }
renderer.domElement.addEventListener('webglcontextlost', ev => { ev.preventDefault(); window.NOGL && window.NOGL(); });
renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio, 1.5)); renderer.setSize(W, H, false);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, W / H, .1, 600);
const PLAIN = { render: () => renderer.render(scene, camera), setSize: () => {} };   // versión liviana: sin brillo de posproceso
let composer = PLAIN;
if (!LITE) try { const rt = new THREE.WebGLRenderTarget(W, H, { samples: 2, type: THREE.HalfFloatType }); const c = new EffectComposer(renderer, rt);
  c.addPass(new RenderPass(scene, camera)); c.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), .24, .45, .38)); c.addPass(new OutputPass()); composer = c; } catch (e) { composer = PLAIN; }
// fondo: cielo ciruela con estelas circulares que giran sobre su eje (fondo fijo)
const BGC = document.createElement('canvas'); BGC.width = 1920; BGC.height = 1080; const BGX = BGC.getContext('2d');
const BGT = new THREE.CanvasTexture(BGC); BGT.colorSpace = THREE.SRGBColorSpace; scene.background = BGT;
let POLE = [1330, 70];
function drawBG(t) { const x = BGX;
  const gr = x.createLinearGradient(0, 0, 0, 1080); gr.addColorStop(0, '#0f050c'); gr.addColorStop(.55, '#230c24'); gr.addColorStop(1, '#3d1739'); x.fillStyle = gr; x.fillRect(0, 0, 1920, 1080);
  x.lineCap = 'round';
  for (let i = 0; i < 900; i++) { const r = 40 + hash(i * 1.37) ** .8 * 1900, a = hash(i * 2.1) * TAU + t * .07, l = Math.max(.18 + hash(i * 3.7) * .55, 30 / r);
    const lil = hash(i * 9.1) < .3, o = (.05 + hash(i * 7.9) ** 2 * .4) * (r < 60 ? .5 : 1);
    x.strokeStyle = lil ? `rgba(190,160,255,${o})` : `rgba(255,226,200,${o})`; x.lineWidth = .5 + hash(i * 5.3) * 1.1;
    x.beginPath(); x.arc(POLE[0], POLE[1], r, a, a + l); x.stroke(); }
  BGT.needsUpdate = true; }
scene.fog = new THREE.Fog(0x1a0818, 40, 300);

// ---------------- materiales ----------------
const OLDMAT = new URLSearchParams(location.search).get('mat') !== 'macizo';   // en la web: el material de malla luminosa (?mat=macizo para el nuevo)
const fillMat = (rim = 1, base = .14) => new THREE.ShaderMaterial({ defines: OLDMAT ? { OLD: 1 } : {},
  uniforms: { uGold: { value: GOLD }, uG0: { value: GOLD.r }, uRim: { value: rim }, uBase: { value: base } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uGold; uniform float uRim, uBase, uG0; varying vec3 vN; varying vec3 vV;
    void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float f = pow(1. - clamp(dot(n, normalize(vV)), 0., 1.), 2.6);
      vec3 L = normalize((viewMatrix * vec4(.35, 1., .45, 0.)).xyz); float d = max(dot(n, L), 0.);
      float w = clamp((dot(n, L) + .35) / 1.35, 0., 1.), sh = pow(w, 1.8);                                  // luz envolvente: redondea el volumen
      vec3 H = normalize(L + normalize(vV)); float sp = pow(max(dot(n, H), 0.), 28.);                       // brillo metálico chico
      float kR = clamp(uGold.r / uG0, 0., 1.); vec3 col = (vec3(.022, .006, .02) + vec3(.03, .008, .024) * (1. - sh)) * kR + uGold * (.035 + sh * uBase * .6 + f * .24 * uRim) + uGold * sp * .3 * uBase;   // sombra ciruela y brillo dorado, como Grace en la ciudad
      #ifdef OLD
      col = vec3(.028, .008, .026) + uGold * (f * .38 * uRim + d * uBase * .75) + vec3(.02, .005, .015) * (1. - d);
      #endif
      gl_FragColor = vec4(col, 1.); }`,
  polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide });
const MAT = OLDMAT ? { skin: fillMat(1, .12), mech: fillMat(1.3, .22) } : { skin: fillMat(1.0, .78), mech: fillMat(1.2, .88) }; // el mismo acabado que el duende, en su dorado
const WIRE = OLDMAT ? new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: .3 }) : new THREE.LineBasicMaterial({ color: GL, transparent: true, opacity: .55 });
const EDGE = new THREE.LineBasicMaterial({ color: GL, transparent: true, opacity: OLDMAT ? .6 : .85 });
const BRIGHT = new THREE.MeshBasicMaterial({ color: new THREE.Color(GL).multiplyScalar(.7) });
const GLOW = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(.8) });
let cat = new THREE.Group(); const CAT = cat; scene.add(cat); const GEARS = [];
function skin(geo, parent = cat, wireOp = .3) {   // pieza orgánica: relleno + malla de triángulos
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, MAT.skin));
  const w = new THREE.LineSegments(OLDMAT ? new THREE.WireframeGeometry(geo) : new THREE.EdgesGeometry(geo, 16), WIRE); g.add(w);   // solo bordes, como el duende
  parent.add(g); return g;
}
function mech(geo, parent = cat, ang = 25) {        // pieza mecánica: relleno metálico + aristas nítidas
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, MAT.mech)); g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, ang), EDGE)); parent.add(g); return g;
}
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

// ---------------- loft: tubo con secciones elípticas a lo largo de un eje ----------------
function loft(spine, rad, o = {}) {
  const { segs = 24, step = .075, th0 = 0, th1 = TAU, caps = true, scale = 1, nst = 0 } = o;
  const curve = new THREE.CatmullRomCurve3(spine.map(p => new THREE.Vector3(p[0], p[1], p[2] || 0)), false, 'centripetal');
  const n = spine.length, steps = nst || Math.max(4, Math.ceil(curve.getLength() / step));
  const rAt = u => { const f = u * (n - 1), i = Math.min(n - 2, Math.floor(f)), k = f - i, s = k * k * (3 - 2 * k); return [lerp(rad[i][0], rad[i + 1][0], s) * scale, lerp(rad[i][1], rad[i + 1][1], s) * scale]; };
  const pos = [], idx = [], Z = new THREE.Vector3(0, 0, 1), closed = th1 - th0 >= TAU - 1e-6, cols = closed ? segs : segs + 1;
  for (let i = 0; i <= steps; i++) { const u = i / steps, C = curve.getPoint(u), T = curve.getTangent(u), U = new THREE.Vector3().crossVectors(Z, T).normalize(), [rz, ry] = rAt(u);
    for (let j = 0; j < cols; j++) { const th = th0 + (th1 - th0) * j / segs; pos.push(C.x + U.x * ry * Math.cos(th), C.y + U.y * ry * Math.cos(th), C.z + U.z * ry * Math.cos(th) + rz * Math.sin(th)); } }
  for (let i = 0; i < steps; i++) for (let j = 0; j < (closed ? segs : segs); j++) { const a = i * cols + j, b = i * cols + (closed ? (j + 1) % segs : j + 1), c = a + cols, d = b + cols; idx.push(a, c, b, b, c, d); }
  if (caps && closed) for (const [i, flip] of [[0, true], [steps, false]]) { const C = curve.getPoint(i / steps), ci = pos.length / 3; pos.push(C.x, C.y, C.z);
    for (let j = 0; j < segs; j++) { const a = i * cols + j, b = i * cols + (j + 1) % segs; flip ? idx.push(ci, b, a) : idx.push(ci, a, b); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  geo.userData = { curve, rAt, steps, cols }; return geo;
}
// ---------------- piezas mecánicas ----------------
function gearGeo(r, n, th = .08, holes = 5) {
  const s = new THREE.Shape(), ri = r * .84, st = TAU / n;
  for (let i = 0; i < n; i++) { const b = i * st, P = (rr, a) => [Math.cos(a) * rr, Math.sin(a) * rr];
    if (i === 0) s.moveTo(...P(ri, b)); s.lineTo(...P(r, b + st * .12)); s.lineTo(...P(r, b + st * .45)); s.lineTo(...P(ri, b + st * .57)); s.lineTo(...P(ri, b + st)); }
  for (let k = 0; k < holes; k++) { const a = (k + .5) / holes * TAU, h = new THREE.Path(); h.absarc(Math.cos(a) * r * .45, Math.sin(a) * r * .45, r * .17, 0, TAU, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -th / 2); return g;
}
function gear(r, n, x, y, z, rx = 0, ry = 0, rz = 0, parent = cat) {
  const g = at(new THREE.Group(), x, y, z, rx, ry, rz); mech(gearGeo(r, n), g, 30);
  const hub = mech(new THREE.CylinderGeometry(r * .2, r * .2, .14, 20), g); hub.rotation.x = Math.PI / 2;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(r * .07, 8, 6), GLOW); dot.position.z = .075; g.add(dot);
  parent.add(g); GEARS.push({ g, r, n, rz }); return g;
}
function rivet(x, y, z, r = .025, parent = cat) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), BRIGHT); m.position.set(x, y, z); parent.add(m); return m; }
function disc(r, x, y, z, parent = cat, flip = false) {           // disco articular: cilindro corto con anillos y pernos (mirando a +z)
  const g = at(new THREE.Group(), x, y, z); const c = mech(new THREE.CylinderGeometry(r, r, .09, 40), g, 30); c.rotation.x = Math.PI / 2;
  for (const k of [.8, .52]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r * k, .012, 6, 48), BRIGHT); t.position.z = .05; g.add(t); }
  const hub = mech(new THREE.CylinderGeometry(r * .2, r * .2, .16, 20), g); hub.rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; rivet(Math.cos(a) * r * .66, Math.sin(a) * r * .66, .05, Math.max(.014, r * .05), g); }
  if (flip) g.rotation.y = Math.PI; parent.add(g); return g;
}
function strap(a, b, w, z, parent = cat) {          // correa plana entre dos puntos (sobre la superficie, z fijo)
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
  const m = mech(new THREE.BoxGeometry(L, w, .03), parent); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); m.rotation.z = Math.atan2(dy, dx);
  for (let k = .2; k < .9; k += .3) rivet(lerp(a[0], b[0], k), lerp(a[1], b[1], k), z + .02, .018, parent);
  return m;
}
// banda que rodea un tubo existente entre u0 y u1 (arnés, collar, abrazaderas)
function bandOn(geo, u0, u1, grow = 1.08, o = {}) {
  const { curve, rAt } = geo.userData, sp = [], rd = [];
  for (let k = 0; k <= 4; k++) { const u = lerp(u0, u1, k / 4), p = curve.getPoint(u); sp.push([p.x, p.y, p.z]); rd.push(rAt(u)); }
  const bg = loft(sp, rd, { scale: grow, caps: false, step: .05, segs: 32, ...o }); return mech(bg, o.parent || cat, 40);
}

// ---------------- pose (marcha congelada) ----------------
const STRIDE = 1.5, DUTY = .6;
function foot(ph) { const p = ((ph % 1) + 1) % 1; if (p < DUTY) return [STRIDE / 2 - STRIDE * p / DUTY, 0]; const u = (p - DUTY) / (1 - DUTY); return [-STRIDE / 2 + STRIDE * eio(u), .46 * Math.sin(Math.PI * u)]; }
function ik(rx, ry, tx, ty, a, b, bend) { const dx = tx - rx, dy = ty - ry; let d = Math.min(Math.hypot(dx, dy), a + b - .005);
  const off = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), t1 = Math.atan2(dy, dx) + bend * off, jx = rx + Math.cos(t1) * a, jy = ry + Math.sin(t1) * a, t2 = Math.atan2(ty - jy, tx - jx);
  return [jx, jy, jx + Math.cos(t2) * b, jy + Math.sin(t2) * b]; }
const ANC = {};

// ---------------- cuerpo ----------------
const BODY = loft([[-2.06, 2.98], [-1.9, 2.96], [-1.4, 2.96], [-.8, 2.86], [-.2, 2.78], [.4, 2.76], [.95, 2.84], [1.4, 3.06], [1.75, 3.42], [1.98, 3.78], [2.26, 4.08]],
  [[.12, .14], [.4, .46], [.5, .6], [.46, .6], [.42, .64], [.45, .72], [.48, .76], [.4, .6], [.3, .42], [.27, .34], [.26, .32]].map(([a, b], i) => [a * (i ? 1.45 : 1.2), b * 1.13]), { segs: 32, step: .07 });
skin(BODY);
// ---------------- cabeza ----------------
const head = at(new THREE.Group(), 2.68, 4.3, 0, 0, 0, -.05); head.scale.setScalar(1.32); cat.add(head);
// cráneo redondo de gato: esfera deformada (mejillas anchas, frente plana, hocico corto de dos lóbulos, mentón)
const HEADG = (() => { const g = new THREE.SphereGeometry(1, 56, 40), P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const { x, y, z } = v;
    let X = .54, Y = .5, Z = .6;
    Z *= 1 + .16 * Math.exp(-(((y + .3) / .38) ** 2));                    // mejillas
    if (x < 0) X *= .92;                                                // nuca
    if (y > .55) Z *= 1 - .12 * (y - .55);                              // coronilla
    const fx = Math.max(x, 0) ** 2, lob = Math.exp(-((y + .42) ** 2) / .045) * (Math.exp(-((Math.abs(z) - .2) ** 2) / .03) * .9 + Math.exp(-(z * z) / .02) * .5);
    const chin = Math.exp(-((y + .78) ** 2) / .03 - z * z / .05) * fx;
    v.set(x * X + .22 * lob * fx + .05 * chin, y * Y - .03 * chin, z * Z); P.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g; })();
skin(HEADG, head, .3);
const surf = (y, z) => { const P = HEADG.attributes.position; let best = 1e9, bx = 0; for (let i = 0; i < P.count; i++) { if (P.getX(i) <= 0) continue; const d = (P.getY(i) - y) ** 2 + (P.getZ(i) - z) ** 2; if (d < best) { best = d; bx = P.getX(i); } } return bx; };
const GOG = [];
for (const sgn of [1, -1]) {
  // orejas grandes de base ancha, abiertas hacia los lados, con pabellón interior
  const eg = at(new THREE.Group(), -.06, .42, .3 * sgn, .42 * sgn, 0, .12); head.add(eg);
  const e = new THREE.ConeGeometry(.33, .5, 16, 5); e.translate(0, .25, 0); e.scale(.5, 1, 1); skin(e, eg, .45);
  const ei = new THREE.ConeGeometry(.21, .34, 10, 3); ei.translate(0, .19, 0); ei.scale(.3, 1, 1); const inn = skin(ei, eg, .6); inn.position.x = .07;
  // antiparras sobre los ojos: lente grande con aro, vidrio, remaches; el ojo brilla detrás
  const ey = .1, ez = .25 * sgn, ex = surf(ey, ez);
  const lg = at(new THREE.Group(), ex, ey, ez, 0, -.32 * sgn, 0); head.add(lg); if (sgn > 0) ANC.goggle = lg; GOG.push([lg, sgn]);
  const cyl = mech(new THREE.CylinderGeometry(.2, .22, .16, 32, 1, true), lg, 40); cyl.rotation.z = -Math.PI / 2; cyl.position.x = .04;
  for (const [x, r, t] of [[.12, .2, .03], [-.03, .23, .035]]) { const tr = mech(new THREE.TorusGeometry(r, t, 6, 40), lg, 12); tr.rotation.y = Math.PI / 2; tr.position.x = x; }
  const glass = new THREE.Mesh(new THREE.CircleGeometry(.19, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0'), transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false })); glass.rotation.y = Math.PI / 2; glass.position.x = .1; lg.add(glass);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; rivet(.0, Math.cos(a) * .215, Math.sin(a) * .215, .016, lg); }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e9a860') })); eye.scale.set(.03, .1, .13); eye.position.x = .0; lg.add(eye);
  const pup = new THREE.Mesh(new THREE.BoxGeometry(.03, .17, .03), new THREE.MeshBasicMaterial({ color: 0x0c040d })); pup.position.x = .03; lg.add(pup);
  // bigotes desde los lóbulos del hocico
  const mx = surf(-.2, .2 * sgn), pts = []; for (let k = 0; k < 4; k++) pts.push(new THREE.Vector3(mx - .02, -.18 - k * .025, .2 * sgn), new THREE.Vector3(mx + .45 - k * .08, -.12 - k * .1, (.85 + k * .08) * sgn));
  head.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: GL, transparent: true, opacity: .7 })));
}
{ // puente de las antiparras y correa alrededor de la cabeza
  const bx = surf(.12, 0); const br = mech(new THREE.BoxGeometry(.06, .05, .16), head); at(br, bx + .05, .12, 0);
  // la correa nace en el borde exterior de cada aro (oculta detrás del aro) y da la vuelta por la nuca: nunca cruza el lente
  { const att = GOG.map(([lg, sg]) => { lg.updateMatrix(); return new THREE.Vector3(-.05, 0, .2 * sg).applyMatrix4(lg.matrix); });
    const ell = f => new THREE.Vector3(-.04 + .56 * Math.cos(f), .12, .63 * Math.sin(f));
    const pa = att.find((_, i) => GOG[i][1] > 0), pb = att.find((_, i) => GOG[i][1] < 0), f0 = Math.asin(Math.min(.99, pa.z / .63)) + .12;
    const pts = [pa]; for (let k = 0; k <= 24; k++) pts.push(ell(f0 + (2 * Math.PI - 2 * f0) * k / 24)); pts.push(pb);
    mech(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, .045, 8, false), head, 40); }
  // nariz triangular y boca
  const ny = -.12, nx = surf(ny, 0); const nose = mech(new THREE.ConeGeometry(.08, .12, 3), head); at(nose, nx + .02, ny, 0, 0, 0, Math.PI); nose.rotation.set(Math.PI / 2, 0, Math.PI); nose.scale.set(1, 1, .5); nose.rotation.order = 'XYZ';
  const my = -.24, mx0 = surf(my, 0) + .01, mp = [];
  for (const sgn of [1, -1]) { mp.push(new THREE.Vector3(nx + .01, ny - .04, 0), new THREE.Vector3(mx0, my, 0)); mp.push(new THREE.Vector3(mx0, my, 0), new THREE.Vector3(surf(my - .03, .1 * sgn) + .01, my - .02, .11 * sgn)); }
  head.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(mp), new THREE.LineBasicMaterial({ color: GL }))); }
// peto del arnés en el pecho, con remaches
{ const pl = bandOn(BODY, .815, .855, 1.12, { th0: Math.PI - .55, th1: Math.PI + .55, segs: 10 });
  const { curve, rAt } = BODY.userData; for (const u of [.82, .85]) { const C = curve.getPoint(u), T = curve.getTangent(u), U = new THREE.Vector3(-T.y, T.x, 0), [rz, ry] = rAt(u);
    for (let k = 0; k < 3; k++) { const th = Math.PI - .38 + k * .38; rivet(C.x + U.x * ry * 1.12 * Math.cos(th), C.y + U.y * ry * 1.12 * Math.cos(th), rz * 1.12 * Math.sin(th), .022); } } }
// collar con hebilla y argolla
{ const c = bandOn(BODY, .83, .875, 1.16, { segs: 32 });
  const bk = mech(new THREE.BoxGeometry(.2, .2, .08), cat); at(bk, 1.86, 3.18, .02, 0, 0, .6);
  const ring = mech(new THREE.TorusGeometry(.1, .022, 8, 24), cat); at(ring, 1.92, 2.98, 0, 0, 0, .6); ANC.collar = bk; }
// arnés: dos bandas alrededor del torso + montura sobre el lomo
bandOn(BODY, .55, .585, 1.07, { th0: -1.35, th1: 1.35, segs: 20 }); bandOn(BODY, .41, .44, 1.07, { th0: -1.35, th1: 1.35, segs: 20 });
bandOn(BODY, .36, .64, 1.06, { th0: -1.05, th1: 1.05, segs: 16 });
ANC.harness = new THREE.Object3D(); ANC.harness.position.set(.72, 2.4, .5); cat.add(ANC.harness);
// remaches del arnés
for (const u of [.565, .425]) { const { curve } = BODY.userData, p = curve.getPoint(u); for (let k = 0; k < 6; k++) { const th = -1.2 + k * .48; rivet(p.x + .02, p.y + Math.cos(th) * .86, Math.sin(th) * .7, .022); } }
// mochila de relojería: caja con rejillas, chimenea, rueda grande y engranajes
{ const pk = at(new THREE.Group(), .15, 3.76, 0); cat.add(pk);
  const box = mech(new THREE.BoxGeometry(1.0, .62, .62), pk); 
  for (let k = 0; k < 4; k++) { const v = mech(new THREE.BoxGeometry(.4, .035, .02), pk); at(v, .18, .16 - k * .1, .32); }
  for (const [x, y] of [[-.44, .25], [.44, .25], [-.44, -.25], [.44, -.25]]) { rivet(x, y, .32, .03, pk); rivet(x, y, -.32, .03, pk); }
  const ch = mech(new THREE.CylinderGeometry(.12, .12, .62, 24), pk); at(ch, .3, .6, .05);
  const cap = mech(new THREE.CylinderGeometry(.16, .12, .08, 24), pk); at(cap, .3, .93, .05);
  for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(.125, .012, 6, 30), BRIGHT); at(t, .3, .4 + k * .13, .05, Math.PI / 2); pk.add(t); }
  gear(.42, 18, -.42, .1, .36, 0, 0, .1, pk); gear(.42, 18, -.42, .1, -.36, 0, 0, -.1, pk);
  gear(.15, 9, .55, .42, .2, 0, 0, 0, pk); gear(.12, 8, -.05, .44, .2, Math.PI / 2, 0, 0, pk);
  const base = mech(new THREE.BoxGeometry(1.25, .07, .8), pk); at(base, 0, -.34, 0);
  ANC.pack = new THREE.Object3D(); ANC.pack.position.set(.3, .95, .05); pk.add(ANC.pack); }
// ---------------- patas ----------------
let BODYN = null;
const smoothstep01 = x => { x = clamp(x); return x * x * (3 - 2 * x); };
function legSkin(geo, parent = cat) {
  const P = geo.attributes.position, N = geo.attributes.normal, { steps, cols } = geo.userData, L = [];
  if (BODYN) { const n = new THREE.Vector3(), bn = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) { const u = i / steps; if (u > .7) continue;   // donde la pata toca el cuerpo o el anca: la misma luz que ellos
      for (let j = 0; j < cols; j++) { const k = i * cols + j, x = P.getX(k), y = P.getY(k), z = P.getZ(k); let best = 1e9, bi = 0;
        for (let q = 0; q < BODYN.n; q++) { const dx = BODYN.p[q * 3] - x, dy = BODYN.p[q * 3 + 1] - y, dz = BODYN.p[q * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; bi = q; } }
        const w = 1 - smoothstep01((Math.sqrt(best) - .04) / .32); if (w <= 0) continue;
        bn.set(BODYN.nn[bi * 3], BODYN.nn[bi * 3 + 1], BODYN.nn[bi * 3 + 2]); n.fromBufferAttribute(N, k); if (bn.dot(n) < 0) bn.negate(); n.lerp(bn, w).normalize(); N.setXYZ(k, n.x, n.y, n.z); } }
    N.needsUpdate = true; }
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, MAT.skin));
  const V = (i, j) => [P.getX(i * cols + j % cols), P.getY(i * cols + j % cols), P.getZ(i * cols + j % cols)];
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.add(new THREE.LineSegments(OLDMAT ? new THREE.WireframeGeometry(geo) : lg, WIRE)); parent.add(g); return g; }
let BOB = 0;
function leg(front, ph, zs) {
  const z = zs * (front ? .34 : .5), [fx, fy0] = foot(ph), fy = fy0 * (front ? 1 : .72) + .5 - BOB, dim = zs < 0;
  let chain, rad;
  if (front) { const sx = tfx(1.18), sy = 2.8, [ex, ey, wx, wy] = ik(sx, sy, sx + fx + .06, fy + .3, 1.05, 1.0, -1);
    chain = [[sx + .02, sy + .3], [sx, sy], [ex, ey], [(ex + wx) / 2, (ey + wy) / 2], [wx, wy], [wx + .06, fy + .14]];
    rad = [[.09, .22], [.15, .38], [.18, .29], [.15, .19], [.12, .15], [.12, .14]];
    { const o = zs, f = dim; disc(.32, sx, sy, z + .54 * o, cat, f); disc(.2, ex, ey, z + .27 * o, cat, f); disc(.14, wx, wy, z + .18 * o, cat, f); strap([sx, sy], [ex, ey], .13, z + .42 * o); } }
  else { const hx = -1.32, hy = 2.86, px = hx + fx, [nx, ny, kx, ky] = ik(hx, hy, px - .3, fy + .74, .9, .84, .72);   // rodilla: se dobla menos y no sube hasta la panza
    chain = [[hx - .04, hy + .28], [hx, hy], [nx, ny], [(nx + kx) / 2, (ny + ky) / 2], [kx, ky], [px - .04, fy + .14]];
    rad = [[.12, .3], [.24, .52], [.18, .3], [.15, .19], [.12, .15], [.12, .14]];
    { const o = zs, f = dim; disc(.4, hx, hy, z + .56 * o, cat, f); disc(.22, nx, ny, z + .25 * o, cat, f); disc(.15, kx, ky, z + .18 * o, cat, f); strap([hx, hy], [nx, ny], .15, z + .42 * o); strap([nx, ny], [kx, ky], .1, z + .2 * o); } }
  // eje redondeado (Chaikin): las rodillas dobladas quedan como curva suave y el tubo no se pliega por dentro
  let sp = chain.map((p, i) => [p[0], p[1], rad[i][0] * 1.25, rad[i][1] * 1.18]);
  for (let it = 0; it < 3; it++) { const o = [sp[0]]; for (let i = 0; i < sp.length - 1; i++) { const a = sp[i], b = sp[i + 1];
      o.push(a.map((v, k) => .75 * v + .25 * b[k]), a.map((v, k) => .25 * v + .75 * b[k])); } o.push(sp[sp.length - 1]); sp = o; }
  const lg = loft(sp.map(p => [p[0], p[1], z]), sp.map(p => [p[2], p[3]]), { segs: 20, nst: 48 });
  { const P = lg.attributes.position, { steps, cols } = lg.userData, A = P.array;   // suavizado a lo largo de la pata: borra pliegues
    for (let it = 0; it < 4; it++) for (let j = 0; j < cols; j++) { let prev = [A[j * 3], A[j * 3 + 1], A[j * 3 + 2]];
      for (let i = 1; i < steps; i++) { const q = (i * cols + j) * 3, n = ((i + 1) * cols + j) * 3, cur = [A[q], A[q + 1], A[q + 2]];
        for (let k = 0; k < 3; k++) A[q + k] = .5 * cur[k] + .25 * (prev[k] + A[n + k]); prev = cur; } }
    lg.computeVertexNormals(); }
  legSkin(lg);
  const last = chain[chain.length - 1], pw = new THREE.SphereGeometry(1, 20, 12); pw.scale(.34, .14, .25); skin(pw, cat, .35).position.set(last[0] + .1, fy + .12, z);
  for (let k = 0; k < 3; k++) { const t = new THREE.SphereGeometry(.07, 10, 8); skin(t, cat, .4).position.set(last[0] + .3, fy + .07, z + (k - 1) * .11); }
}
const HAUNCH = [];
const LEGS = new THREE.Group(); CAT.add(LEGS);
function buildLegs(PH) {
  for (const o of [...LEGS.children]) { o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); LEGS.remove(o); }
  cat = LEGS; leg(false, PH, 1); leg(true, PH + .25, 1); leg(false, PH + .5, -1); leg(true, PH + .75, -1); cat = CAT;
}
buildLegs(.3);
// ---------------- cola ----------------
const TAILP = at(new THREE.Group(), -1.9, 3.06, 0), TAILG = at(new THREE.Group(), 1.9, -3.06, 0); TAILP.add(TAILG); CAT.add(TAILP); cat = TAILG;
{ // cola: sale hacia atrás, ondula y sube, y arriba se enrosca hacia adelante como un signo de pregunta
  const sp = [[-1.9, 3.06, 0], [-2.35, 3.0, .03], [-2.78, 3.22, .06], [-2.98, 3.72, .06], [-2.9, 4.28, .04], [-2.62, 4.72, .02], [-2.42, 5.12, 0], [-2.44, 5.5, -.02], [-2.66, 5.78, -.03], [-2.98, 5.82, -.03], [-3.18, 5.6, -.02], [-3.14, 5.36, -.01], [-2.98, 5.3, 0]];
  const N = sp.length, rd = sp.map((_, i) => { const r = lerp(.15, .075, (i / (N - 1)) ** .8); return [r, r]; });
  const TG = loft(sp, rd, { segs: 16, step: .05 }); skin(TG, cat, .25);
  const L = TG.userData.curve.getLength(), seg = .17, gap = .035; let k = 0;
  for (let d = .1; d + seg < L - .05; d += seg + gap, k++) { const u0 = d / L, u1 = (d + seg) / L;
    bandOn(TG, u0, u1, 1.28, { segs: 20 });
    if (k % 4 === 0) bandOn(TG, u0 + seg * .35 / L, u0 + seg * .65 / L, 1.6, { segs: 20 }); }
  bandOn(TG, 0, .035, 1.55, { segs: 24 });
  const p = TG.userData.curve.getPoint(.42); ANC.tail = [p.x, p.y, .2];
  const e = TG.userData.curve.getPoint(1); const capm = mech(new THREE.ConeGeometry(.1, .22, 12)); capm.position.set(e.x, e.y, e.z);
  capm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), TG.userData.curve.getTangent(1)); }
cat = CAT;

// ---------------- torso más corto: se comprime el tramo entre cadera y hombro (y un poco el cuello); pecho, cuello y cabeza se corren hacia atrás ----------------
function tfx(x) { const TX0 = -1.4, TX1 = 1.0, TC = .7, TD = (TX1 - TX0) * (1 - TC), TX2 = 2.1, NC2 = .72;
  return x <= TX0 ? x : x <= TX1 ? TX0 + (x - TX0) * TC : x <= TX2 ? TX1 - TD + (x - TX1) * NC2 : x - TD - (TX2 - TX1) * (1 - NC2); }
{ CAT.updateMatrixWorld(true); const Ci = CAT.matrixWorld.clone().invert(), bb = new THREE.Box3(), v = new THREE.Vector3(), M = new THREE.Matrix4(), Mi = new THREE.Matrix4();
  const SKIP = new Set([LEGS, TAILP]);
  const visit = node => { if (SKIP.has(node)) return; if (node === head) { node.position.x = tfx(node.position.x); node.updateMatrixWorld(true); return; }
    if (node !== CAT) { bb.setFromObject(node); if (!bb.isEmpty()) { bb.applyMatrix4(Ci);
      if (bb.max.x - bb.min.x < 1.8) { const cx = (bb.min.x + bb.max.x) / 2, dx = tfx(cx) - cx; if (Math.abs(dx) > 1e-6) {
          const a = node.parent.worldToLocal(CAT.localToWorld(new THREE.Vector3(cx, 0, 0))), b = node.parent.worldToLocal(CAT.localToWorld(new THREE.Vector3(cx + dx, 0, 0)));
          node.position.add(b.sub(a)); node.updateMatrixWorld(true); } return; } } else if (!node.children.length) { const w = CAT.worldToLocal(node.getWorldPosition(new THREE.Vector3())), a = node.parent.worldToLocal(CAT.localToWorld(w.clone())), b = node.parent.worldToLocal(CAT.localToWorld(w.clone().setX(tfx(w.x)))); node.position.add(b.sub(a)); node.updateMatrixWorld(true); return; }
      if (node.geometry) { M.multiplyMatrices(Ci, node.matrixWorld); Mi.copy(M).invert(); const P = node.geometry.attributes.position;
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); v.x = tfx(v.x); v.applyMatrix4(Mi); P.setXYZ(i, v.x, v.y, v.z); }
        P.needsUpdate = true; node.geometry.computeBoundingBox(); node.geometry.computeBoundingSphere(); } }
    for (const c of [...node.children]) visit(c); };
  visit(CAT); }
{ let bm0 = null; CAT.traverse(o => { if (o.isMesh && o.geometry === BODY) bm0 = o; });
  const P = BODY.attributes.position, v = new THREE.Vector3(), HX = [[-1.32, 2.62, .55, .7, .3], [tfx(1.18), 2.66, .45, .55, .2]];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); let d = 0;
    for (const [cx, cy, sx, sy, A] of HX) d += A * Math.exp(-(((v.x - cx) / sx) ** 2) - (((v.y - cy) / sy) ** 2));
    v.z += Math.sign(v.z) * d * smoothstep01(Math.abs(v.z) / .45); P.setXYZ(i, v.x, v.y, v.z); }
  P.needsUpdate = true; BODY.computeVertexNormals(); BODY.computeBoundingSphere();
  const ln = bm0.parent.children.find(o => o.isLineSegments); if (ln) { ln.geometry.dispose(); ln.geometry = OLDMAT ? new THREE.WireframeGeometry(BODY) : new THREE.EdgesGeometry(BODY, 16); } }
{ CAT.updateMatrixWorld(true); const Ci = CAT.matrixWorld.clone().invert(); let bm = null; CAT.traverse(o => { if (o.isMesh && o.geometry === BODY) bm = o; });
  const M = new THREE.Matrix4().multiplyMatrices(Ci, bm.matrixWorld), Nm = new THREE.Matrix3().getNormalMatrix(M), g = BODY.clone(); g.computeVertexNormals();
  const P = g.attributes.position, Nn = g.attributes.normal, p = [], nn = [], v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); p.push(v.x, v.y, v.z); v.fromBufferAttribute(Nn, i).applyMatrix3(Nm).normalize(); nn.push(v.x, v.y, v.z); }
  for (const hm of HAUNCH) { const M2 = new THREE.Matrix4().multiplyMatrices(Ci, hm.matrixWorld), N3 = new THREE.Matrix3().getNormalMatrix(M2), P2 = hm.geometry.attributes.position, N2 = hm.geometry.attributes.normal; for (let i = 0; i < P2.count; i++) { v.fromBufferAttribute(P2, i).applyMatrix4(M2); p.push(v.x, v.y, v.z); v.fromBufferAttribute(N2, i).applyMatrix3(N3).normalize(); nn.push(v.x, v.y, v.z); } }
  BODYN = { p, nn, n: p.length / 3 }; buildLegs(.3); }
// ================= LLÉVAME · paisajes de la ciudad (una toma por ?shot=) =================
const DARK = new THREE.MeshBasicMaterial({ color: 0x0c040b, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const lineMat = op => new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: op });
function wireObj(geo, op, x, y, z, parent = scene) { const g = new THREE.Group(); g.add(new THREE.Mesh(geo, DARK)); g.add(new THREE.LineSegments(new THREE.WireframeGeometry(geo), lineMat(op))); g.position.set(x, y, z); parent.add(g); return g; }
const BPM = 129, BEAT = 60 / BPM, PER = BEAT, V = STRIDE / (DUTY * PER);
const Q = new URLSearchParams(location.search), SHOT = 'web';
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,240,220,.8)'); g.addColorStop(1, 'rgba(255,220,200,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
// suelo: malla plana, la avenida con losas
{ const gg = new THREE.PlaneGeometry(460, 300, 200, 130); gg.rotateX(-Math.PI / 2); gg.translate(200, 0, 0); const P = gg.attributes.position;
  for (let i = 0; i < P.count; i++) { P.setX(i, P.getX(i) + (hash(i) - .5) * .8); P.setZ(i, P.getZ(i) + (hash(i * 3.1) - .5) * .8); P.setY(i, (hash(i * 7.7) - .5) * .12 - .03); }
  gg.computeVertexNormals(); wireObj(gg, .18, 0, 0, 0); }
for (let x = 60; x < 186; x += 1.6) wireObj(new THREE.BoxGeometry(1.3, .08, 4.2), .2, x, .02, 0);
// portal de entrada (como en la escena 6)
{ const g = new THREE.Group(); g.position.set(91, 0, 0); g.rotation.y = Math.PI / 2; scene.add(g);
  for (const s of [-1, 1]) { const p = new THREE.BoxGeometry(1.1, 9, 1.1); p.translate(s * 4.6, 4.5, 0); wireObj(p, .45, 0, 0, 0, g);
    const c = new THREE.BoxGeometry(1.6, .5, 1.6); c.translate(s * 4.6, 9.2, 0); wireObj(c, .45, 0, 0, 0, g); }
  const arch = mech(new THREE.TorusGeometry(4.6, .32, 8, 40, Math.PI), g); arch.position.y = 9.2;
  const arch2 = mech(new THREE.TorusGeometry(3.9, .14, 6, 40, Math.PI), g); arch2.position.y = 9.2;
  gear(1.5, 16, 0, 13.4, .2, 0, 0, 0, g); }
// edificios: manzanas a los dos lados de la avenida y calles que la cruzan; la torre del reloj en la plaza (x 200)
const TW = { value: 0 };
const twinkle = m => { m.onBeforeCompile = sh => { sh.uniforms.uT = TW;
  sh.vertexShader = 'uniform float uT; varying float vTw;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float hh = fract(sin(dot(position, vec3(12.9898, 78.233, 37.719))) * 43758.5453), h2 = fract(hh * 91.7);
  vTw = .62 + .38 * (.5 + .5 * sin(uT * (.35 + 1.1 * h2) + hh * 6.2832)) * (.8 + .2 * sin(uT * 2.3 * h2 + hh * 40.));`);
  sh.fragmentShader = 'varying float vTw;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vTw;'); }; return m; };
let HMAX = 0; const WIN = [], WINL = [], XEND = LITE ? 330 : 420, NROW = LITE ? 6 : 8, CROSS = [122, 160, 240, 280, 320, 370], PAR = 4, PLAZA = [200, 0, 22];
function bld(x, z, i, face) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; scene.add(g); g.updateMatrixWorld(true);
  const kind = hash(i * 3.3), far = clamp((Math.abs(z) - 8) / 60), w = 3.4 + hash(i * 1.1) * 5, d = 3.4 + hash(i * 2.2) * 4, h = 7 + far * 16 + hash(i * 4.4) ** 1.4 * (16 + far * 26), op = .32; HMAX = Math.max(HMAX, h + 12);
  const winBox = (bw, bh, bd, y0) => { const nx = Math.max(1, Math.floor(bw / 1.1)), ny = Math.max(1, Math.floor(bh / 1.6));
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) if (hash(i * 17 + a * 7 + b * 13 + y0) < .36) { const v = new THREE.Vector3((a + .5) / nx * bw - bw / 2, y0 + (b + .6) / ny * bh, bd / 2 + .08); g.localToWorld(v); (hash(i * 5.3 + a * 1.7 + b * 2.9) < .16 ? WINL : WIN).push(v.x, v.y, v.z); } };
  if (kind < .5) { let y = 0, ww = w, dd = d, hh = h; for (let k = 0; k < 3 && hh > 3; k++) { const sg = k === 2 ? hh : hh * (.45 + hash(i + k) * .2), b = new THREE.BoxGeometry(ww, sg, dd); b.translate(0, y + sg / 2, 0); wireObj(b, op, 0, 0, 0, g); winBox(ww, sg, dd, y); y += sg; hh -= sg; ww *= .72; dd *= .72; }
    if (hash(i * 9) < .5) { const sp = new THREE.ConeGeometry(ww * .5, 4 + hash(i) * 5, 8); sp.translate(0, y + 2.5, 0); wireObj(sp, op, 0, 0, 0, g); } }
  else if (kind < .78) { const rr = w * .45, c = new THREE.CylinderGeometry(rr, rr * 1.08, h, 14); c.translate(0, h / 2, 0); wireObj(c, op, 0, 0, 0, g); winBox(rr * 1.4, h, rr * 2, 0);
    const top = hash(i * 7) < .5 ? new THREE.SphereGeometry(rr * 1.05, 14, 8, 0, TAU, 0, Math.PI / 2) : new THREE.ConeGeometry(rr * 1.1, rr * 3, 12); top.translate(0, h + (top.type === 'ConeGeometry' ? rr * 1.5 : 0), 0); wireObj(top, op, 0, 0, 0, g); }
  else { const b = new THREE.BoxGeometry(w, h * .55, d); b.translate(0, h * .275, 0); wireObj(b, op, 0, 0, 0, g); winBox(w, h * .55, d, 0);
    for (let k = 0; k < 2 + Math.floor(hash(i) * 3); k++) { const ch = new THREE.CylinderGeometry(.45, .6, h * .35, 8); ch.translate((k - 1) * 1.4, h * .55 + h * .175, (hash(i + k) - .5) * d * .5); wireObj(ch, op + .05, 0, 0, 0, g); } } }
{ let i = 0; for (let x = 96; x < XEND; x += 7.5 + hash(x) * 4) for (const sd of [-1, 1]) for (let row = 0; row < (sd < 0 ? NROW : 6); row++) {
    const z = sd * (10 + row * 10 + hash(i * 3.7) * 3);
    if (row === PAR || CROSS.some(c => Math.abs(x - c) < 5) || Math.hypot(x - PLAZA[0], z) < PLAZA[2]) { i++; continue; }
    bld(x + (hash(i * 1.9) - .5) * 2, z, i++, sd > 0 ? Math.PI : 0); } }
// torre del reloj
const CLOCK = {};
{ const g = new THREE.Group(); g.position.set(PLAZA[0], 0, 0); g.rotation.y = -Math.PI / 2; scene.add(g);
  const base = new THREE.CylinderGeometry(11, 12, 1.2, 24); base.translate(0, .6, 0); wireObj(base, .35, 0, 0, 0, g);
  const b = new THREE.BoxGeometry(8, 52, 8); b.translate(0, 26, 0); wireObj(b, .42, 0, 0, 0, g);
  const top = new THREE.BoxGeometry(9.6, 10, 9.6); top.translate(0, 57, 0); wireObj(top, .46, 0, 0, 0, g);
  const sp = new THREE.ConeGeometry(7, 16, 4); sp.rotateY(Math.PI / 4); sp.translate(0, 70, 0); wireObj(sp, .46, 0, 0, 0, g);
  CLOCK.hands = [];
  for (let f = 0; f < 4; f++) { const fg = new THREE.Group(); fg.rotation.y = f * Math.PI / 2; g.add(fg);
    const face = mech(new THREE.TorusGeometry(3.6, .28, 8, 48), fg); face.position.set(0, 57, 4.9);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(3.5, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a'), transparent: true, opacity: .2 })); disk.position.set(0, 57, 4.85); fg.add(disk);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, m = new THREE.Mesh(new THREE.BoxGeometry(.28, .9, .1), BRIGHT); m.position.set(Math.sin(a) * 2.9, 57 + Math.cos(a) * 2.9, 4.95); m.rotation.z = -a; fg.add(m); }
    const hh = new THREE.Mesh(new THREE.BoxGeometry(.32, 2, .1), BRIGHT); hh.geometry.translate(0, 1, 0); hh.position.set(0, 57, 5); hh.rotation.z = -1.1; fg.add(hh);
    CLOCK.hours = CLOCK.hours || []; CLOCK.hours.push(hh);
    const mh = new THREE.Mesh(new THREE.BoxGeometry(.22, 2.9, .1), BRIGHT); mh.geometry.translate(0, 1.45, 0); mh.position.set(0, 57, 5.02); fg.add(mh); CLOCK.hands.push(mh); gear(1.4, 14, 0, 49.5, 4.1, 0, 0, 0, fg); } }
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(WIN, 3));
  scene.add(new THREE.Points(g, twinkle(new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, color: new THREE.Color('#ffc978'), transparent: true, opacity: .9, fog: true })))); }
const LILA = new THREE.Color('#b48cff'), LILA2 = new THREE.Color('#9a74e0');
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(WINL, 3));
  scene.add(new THREE.Points(g, twinkle(new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, color: LILA, transparent: true, opacity: .9, fog: true })))); }
// calles nuevas: faroles a lo largo de las transversales y de la calle paralela (postes en una sola malla de líneas)
{ const L = [], LL = [], PL = [], ZP = 10 + PAR * 10 - 3;
  const lamp = (x, z, lil) => { PL.push(x, 0, z, x, 3.9, z); (lil ? LL : L).push(x, 3.95, z); };
  for (const c of CROSS) if (c < XEND) for (const s of [-1, 1]) for (let z = 12; z < 10 + (s < 0 ? NROW : 6) * 10; z += 9) for (const e of [-1, 1]) lamp(c + e * 3.2, s * z, hash(c + z * 3 + s + e * 7) < .2);
  for (let x = 100; x < XEND; x += 12) for (const s of [-1, 1]) if (!CROSS.some(c => Math.abs(x - c) < 5)) lamp(x, s * ZP, hash(x * 1.3 + s) < .2);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(PL, 3)); scene.add(new THREE.LineSegments(pg, lineMat(.4)));
  for (const [A, col] of [[L, '#ffcf8a'], [LL, '#b48cff']]) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(A, 3));
    scene.add(new THREE.Points(gg, twinkle(new THREE.PointsMaterial({ size: 1.1, sizeAttenuation: true, map: dotTex, transparent: true, opacity: .62, depthWrite: false, color: new THREE.Color(col), blending: THREE.AdditiveBlending })))); } }
// faroles a lo largo de la avenida
{ const L = [];
  for (let x = 96; x < 186; x += 9) for (const s of [-1, 1]) { const p = new THREE.CylinderGeometry(.06, .09, 4.2, 6); p.translate(0, 2.1, 0); wireObj(p, .45, x, 0, s * 5.6);
    const a = new THREE.BoxGeometry(.9, .06, .06); wireObj(a, .45, x, 4.1, s * 5.3); L.push(x, 3.95, s * 4.95); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
  scene.add(new THREE.Points(g, twinkle(new THREE.PointsMaterial({ size: 1.1, sizeAttenuation: true, map: dotTex, transparent: true, opacity: .62, depthWrite: false, color: new THREE.Color('#ffcf8a'), blending: THREE.AdditiveBlending })))); }
// viaducto del tranvía elevado (a la izquierda de la avenida) y el tranvía
const VZ = -7.6, VY = 10;
{ for (let x = 70; x < 330; x += 10) { if (Math.abs(x - PLAZA[0]) < 14) continue; const p = new THREE.BoxGeometry(.8, VY, .8); p.translate(0, VY / 2, 0); wireObj(p, .38, x, 0, VZ);
    const br = new THREE.BoxGeometry(.4, .4, 3.2); wireObj(br, .38, x, VY - .6, VZ); }
  const deck = new THREE.BoxGeometry(260, .6, 3.4, 130, 1, 2); wireObj(deck, .3, 200, VY, VZ);
  for (const s of [-1, 1]) wireObj(new THREE.BoxGeometry(260, .12, .12, 130, 1, 1), .5, 200, VY + .45, VZ + s * .8); }
const TRAM = new THREE.Group(); scene.add(TRAM);
{ for (let c = 0; c < 3; c++) { const b = new THREE.BoxGeometry(8.4, 2.6, 2.6, 6, 2, 2); b.translate(c * 8.9, 1.6, 0); wireObj(b, .5, 0, 0, 0, TRAM);
    const r = new THREE.CylinderGeometry(1.35, 1.35, 8.4, 12, 1, false, 0, Math.PI); r.rotateZ(Math.PI / 2); r.rotateX(-Math.PI / 2); r.scale(1, .35, 1); r.translate(c * 8.9, 2.9, 0); wireObj(r, .45, 0, 0, 0, TRAM);
    for (let w = 0; w < 6; w++) for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, .8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a'), transparent: true, opacity: .45, side: THREE.DoubleSide })); m.position.set(c * 8.9 - 3.4 + w * 1.36, 2, s * 1.32); TRAM.add(m); } }
  const pan = new THREE.BoxGeometry(.1, 1.6, 1.2); pan.translate(4, 3.9, 0); wireObj(pan, .55, 0, 0, 0, TRAM); TRAM.position.set(0, VY + .3, VZ); }
// dirigibles
const SHIPS = [];
for (const [x, z, y, sc, v] of [[150, -40, 3, 1.3, 1.2], [190, 35, 9, 1.6, -.9], [250, -70, 14, 2, .6], [120, 60, 0, 1.1, -1.1], [290, 20, 6, 1.4, .8]]) { const g = new THREE.Group(); scene.add(g);
  const hull = new THREE.SphereGeometry(1, 24, 12); hull.scale(7, 2.2, 2.2); wireObj(hull, .45, 0, 0, 0, g);
  const gon = new THREE.BoxGeometry(3, .9, 1.1); gon.translate(0, -2.8, 0); wireObj(gon, .5, 0, 0, 0, g);
  for (const s of [1, -1]) { const fin = new THREE.BoxGeometry(2, .1, 1.6); fin.translate(-6.4, 0, s * 1.4); wireObj(fin, .5, 0, 0, 0, g); }
  const pr = gear(.9, 6, -7.6, 0, 0, 0, Math.PI / 2, 0, g);
  g.scale.setScalar(sc); g.rotation.y = v > 0 ? 0 : Math.PI; SHIPS.push({ g, x, z, y: HMAX + 4 * sc + y, v }); }
// ---------------- el volcán al fondo, con brillo y fumarola lila ----------------
const VCX = 680, VCZ = -210, VCB = -8, VCH = 150, VCR = 250;
const vnoise = (a, b) => Math.sin(a * 1.7 + Math.sin(b * .9)) * .5 + Math.sin(a * 3.3 - b * 1.3 + 1.2) * .3 + Math.sin(a * 7.1 + b * 2.9) * .2;
function vH(x, z) { const dx = x - VCX, dz = z - VCZ, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  const cone = VCH * Math.max(0, 1 - d / VCR) ** 1.75, sh = .5 * VCH * Math.max(0, 1 - Math.hypot(x - (VCX + 30), z - (VCZ - 130)) / 160) ** 1.5;
  const ridge = 1 - .16 * Math.abs(Math.sin(a * 9 + vnoise(a * 2, d * .01) * 1.6)) * clamp(d / 60), crater = -6 * Math.exp(-((d / 9) ** 2));
  return Math.max(cone * ridge + crater, sh * (1 - .12 * Math.abs(Math.sin(a * 7 + 1)))) + 4 * vnoise(x * .02, z * .02) * clamp(d / 80); }
const fogFree = (op, col = GOLD) => new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, fog: false });
{ const n = LITE ? 70 : 110, geo = new THREE.PlaneGeometry(560, 560, n, n); geo.rotateX(-Math.PI / 2); const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) + VCX + (hash(i) - .5) * 3, z = P.getZ(i) + VCZ + (hash(i * 3.1) - .5) * 3; P.setXYZ(i, x, VCB + vH(x, z) - .5, z); }
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x120610, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
  scene.add(new THREE.LineSegments(new THREE.WireframeGeometry(geo), fogFree(.2))); }
const VTOP = [VCX, VCB + VCH - 4, VCZ];
const VGLOW = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: LILA, transparent: true, opacity: .5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
VGLOW.scale.setScalar(40); VGLOW.position.set(VTOP[0], VTOP[1] + 4, VTOP[2]); scene.add(VGLOW);
const PLUME = []; for (let i = 0; i < (LITE ? 24 : 40); i++) { const geo = new THREE.IcosahedronGeometry(1, 1), P = geo.attributes.position, v = new THREE.Vector3();
  for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); const m = 1 + (hash(i * 31 + Math.round(v.x * 5) * 7 + Math.round(v.y * 5) * 3 + Math.round(v.z * 5)) - .5) * .3; P.setXYZ(k, v.x * m, v.y * m, v.z * m); }
  const fm = new THREE.MeshBasicMaterial({ color: 0x0f050d, transparent: true, opacity: .9, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const wm = fogFree(.3, LILA), w = new THREE.Group(); w.add(new THREE.Mesh(geo, fm)); w.add(new THREE.LineSegments(new THREE.WireframeGeometry(geo), wm)); scene.add(w);
  PLUME.push({ w, wm, fm, ph: i / (LITE ? 24 : 40), j: hash(i * 2.2) }); }
const plumeAt = (f, j) => [VTOP[0] - 20 * f + (j - .5) * 18 * (1 + 3 * f), VTOP[1] + 4 + 100 * f ** .7 + (j - .5) * 10 * f, VTOP[2] + 220 * f ** 1.45 + (j - .5) * 26 * (1 + 3 * f)];
// ---------------- fantasmas lila que caminan por las veredas ----------------
const GHOSTS = [];
{ const gm = () => ({ fill: new THREE.MeshBasicMaterial({ color: LILA2, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), line: new THREE.LineBasicMaterial({ color: new THREE.Color('#e6d6ff'), transparent: true, opacity: .35, depthWrite: false }) });
  const part = (geo, M, par, x, y, z) => { const o = new THREE.Group(); o.add(new THREE.Mesh(geo, M.fill)); o.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), M.line)); o.position.set(x, y, z); par.add(o); return o; };
  for (let i = 0; i < (LITE ? 8 : 16); i++) { const M = gm(), g = new THREE.Group(); scene.add(g);
    part(new THREE.CylinderGeometry(.2, .28, .8, 10), M, g, 0, 1.15, 0); part(new THREE.SphereGeometry(.17, 12, 8), M, g, 0, 1.72, 0);
    const legs = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(0, .78, s * .1); g.add(p); const l = new THREE.CylinderGeometry(.06, .05, .76, 6); l.translate(0, -.38, 0); part(l, M, p, 0, 0, 0); return p; });
    const arms = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(0, 1.48, s * .27); g.add(p); const a = new THREE.CylinderGeometry(.045, .04, .6, 6); a.translate(0, -.3, 0); part(a, M, p, 0, 0, 0); return p; });
    const dir = hash(i * 4.1) < .5 ? 1 : -1, side = hash(i * 7.7) < .5 ? 1 : -1;
    g.rotation.y = dir > 0 ? 0 : Math.PI; g.scale.setScalar(1.1 + hash(i) * .25);
    GHOSTS.push({ g, M, legs, arms, x0: 96 + hash(i * 2.3) * 234, z: side * (4.2 + hash(i * 9.1) * 1.2), v: dir * (1.1 + hash(i * 3.3) * .7), ph: hash(i * 5.5) * 20 }); } }
// la libélula mecánica
const DF = new THREE.Group(); scene.add(DF); const DFW = [];
{ const thx = new THREE.SphereGeometry(1, 16, 10); thx.scale(.34, .22, .2); skin(thx, DF, .45);
  const hd = new THREE.SphereGeometry(.16, 14, 10); skin(hd, DF, .45).position.set(.36, .02, 0);
  for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), GLOW); e.position.set(.42, .07, s * .11); DF.add(e); }
  for (let k = 0; k < 8; k++) { const c = new THREE.CylinderGeometry(.075 - k * .006, .085 - k * .006, .2, 8); c.rotateZ(Math.PI / 2); const m = skin(c, DF, .5); m.position.set(-.38 - k * .2, -.01 - k * .006, 0);
    if (k % 2 === 0) { const r = mech(new THREE.TorusGeometry(.088 - k * .006, .016, 6, 16), DF); r.rotation.y = Math.PI / 2; r.position.set(-.29 - k * .2, -.01 - k * .006, 0); } }
  const tip = mech(new THREE.ConeGeometry(.04, .18, 8), DF); tip.rotation.z = Math.PI / 2; tip.position.set(-2.06, -.06, 0);
  const wingGeo = (L, Wd) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(L * .3, Wd, L * .85, Wd * 1.1, L, Wd * .35); sh.bezierCurveTo(L * .9, -Wd * .15, L * .4, -Wd * .35, 0, 0); return new THREE.ShapeGeometry(sh, 14); };
  const WM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0'), transparent: true, opacity: .14, side: THREE.DoubleSide, depthWrite: false });
  for (const [x0, L, Wd] of [[.12, 1.55, .3], [-.1, 1.4, .32]]) for (const s of [1, -1]) {
    const piv = new THREE.Group(); piv.position.set(x0, .16, s * .06); DF.add(piv); const geo = wingGeo(L, Wd); geo.rotateX(Math.PI / 2); if (s < 0) geo.scale(1, 1, -1); geo.rotateY(s * Math.PI / 2 + (x0 > 0 ? -s * .12 : s * .22));
    piv.add(new THREE.Mesh(geo, WM)); piv.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: GL, transparent: true, opacity: .85 })));
    piv.add(new THREE.LineSegments(new THREE.WireframeGeometry(geo), new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: .25 })));
    DFW.push({ piv, s, ph: x0 > 0 ? 0 : 1.3 }); } }
DF.scale.setScalar(1.05);
// luciérnaga: otro bichito que acompaña a Grace del otro lado (cuerpo dorado chico, cola que late con luz)
const FF = new THREE.Group(); scene.add(FF); const FFW = [];
{ const b = new THREE.SphereGeometry(1, 12, 8); b.scale(.2, .1, .1); skin(b, FF, .45);
  const hd = new THREE.SphereGeometry(.07, 10, 8); skin(hd, FF, .45).position.set(.21, .01, 0);
  for (const s of [1, -1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(.2, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdca6'), transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false }));
    w.geometry.translate(0, 0, .2); w.scale.set(1, 1, .5); const piv = new THREE.Group(); piv.position.set(.02, .08, s * .04); piv.rotation.x = Math.PI / 2; w.rotation.x = 0; piv.add(w); if (s < 0) piv.scale.z = -1; FF.add(piv); FFW.push({ piv, s }); } }
const FFL = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: new THREE.Color('#ffd28e'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); FFL.position.set(-.2, -.02, 0); FF.add(FFL);
FF.visible = false;
const TRN = 60, trail = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRN * 3), 3)),
  new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, map: dotTex, transparent: true, opacity: .55, depthWrite: false, color: new THREE.Color('#ffd28e'), blending: THREE.AdditiveBlending }));
scene.add(trail);
const GS = .8, ROOT = new THREE.Group(); ROOT.scale.setScalar(GS); scene.add(ROOT); scene.remove(cat); ROOT.add(cat);
const smooth = k => k * k * (3 - 2 * k);
// ---------------- tomas ----------------
// cat: x de partida de la gata (null = sin gata) · tram: [x inicial, velocidad] · pole: centro de las estelas en pantalla
const LOOP = 84;
const SH = {
  web: { nb: 1e6, cat: 100, df: 1, ff: 1, loop: LOOP, pole: [1330, 70], tram: [230, -9], cam: () => [[0, 0, 0], [0, 0, 0]] },
  skyline:  { nb: 16, cat: null, pole: [1500, 60], cam: k => [[lerp(40, 80, k), lerp(70, 64, k), lerp(170, 176, k)], [lerp(190, 214, k), 18, -10]] },
  tejados:  { nb: 16, cat: null, pole: [960, -40], tram: [60, 7], cam: k => [[lerp(110, 170, k), 44, -84], [lerp(170, 226, k), 10, 8]] },
  reloj:    { nb: 16, cat: null, pole: [420, 90], cam: k => { const a = lerp(-.95, .35, k), r = lerp(36, 30, k); return [[PLAZA[0] + Math.cos(a) * r * -1, lerp(44, 50, k), Math.sin(a) * r], [PLAZA[0], 56, 0]]; } },
  avenida:  { nb: 16, cat: 100, df: 1, pole: [1500, 60], tram: [210, -9], cam: (k, cx) => [[cx + lerp(8.5, 12, k), lerp(2.2, 3.2, k), lerp(2.6, 1.2, k)], [cx + 1, lerp(1.9, 2.4, k), 0]] },
  tranvia:  { nb: 16, cat: 118, df: 1, pole: [600, 40], tram: [230, -14], cam: (k, cx) => [[cx + lerp(-3, 3, k), 1.1, 7.8], [cx + lerp(4, 10, k), lerp(4.5, 7, k), -4]] },
  grua:     { nb: 16, cat: 136, df: 1, pole: [960, 30], tram: [100, 8], cam: (k, cx) => { const u = smooth(k); return [[cx - lerp(6, 16, u), lerp(1.6, 34, u), lerp(1.4, 4, u)], [cx + lerp(3, 60, u), lerp(1.8, 30, u), 0]]; } },
  perfil:   { nb: 16, cat: 98, df: 1, pole: [1600, 80], cam: (k, cx) => [[cx + 1.4, 1.9, 6.6], [cx + 1.4, 2.4, -2]] },
  altura:   { nb: 16, cat: 150, df: 1, pole: [300, 60], tram: [80, 9], cam: k => [[PLAZA[0] - 6, lerp(62, 58, k), lerp(-3, 3, k)], [lerp(140, 150, k), 0, 0]] },
  // 1:42.27–1:47.84 · relleno de "altura": tomas altas parecidas, con una de tejados intercalada (3 pulsos cada una; la gata sigue corriendo)
  alturaT:  { nb: 3, ff: 1, cat: 120, df: 1, pole: [300, 60], tram: [80, 9], cam: (k, cx) => [[PLAZA[0] - 6, lerp(62, 61, k), lerp(-3, -1.5, k)], [cx + lerp(-2, 1, k), 0, 0]] },
  tejadosB: { nb: 3, ff: 1, cat: 120 + 3 * BEAT * V, df: 1, pole: [960, -40], tram: [90, 9], cam: (k, cx) => [[cx + lerp(-26, -14, k), 76, -56], [cx + lerp(12, 20, k), 2, 6]] },
  alturaB:  { nb: 3, ff: 1, cat: 120 + 6 * BEAT * V, df: 1, pole: [300, 60], tram: [110, 9], cam: (k, cx) => [[cx + lerp(26, 22, k), lerp(44, 40, k), lerp(10, 6, k)], [cx - 6, 1, 0]] },
  alturaC:  { nb: 3, ff: 1, cat: 120 + 9 * BEAT * V, df: 1, pole: [300, 60], tram: [120, 9], cam: (k, cx) => [[cx + lerp(-10, -6, k), lerp(64, 58, k), lerp(-7, -5, k)], [cx + 4, 0, 0]] },
  alturaD:  { nb: 3, ff: 1, cat: 120 + 12 * BEAT * V, df: 1, pole: [300, 60], tram: [130, 9], cam: (k, cx) => [[cx + lerp(-8, 2, k), 48, lerp(30, 24, k)], [cx + 2, 0, 0]] },
  tejadosC: { nb: 3, ff: 1, cat: 120 + 15 * BEAT * V, df: 1, pole: [960, -40], tram: [140, 9], cam: (k, cx) => [[cx + lerp(-24, -12, k), 74, 58], [cx + lerp(14, 20, k), 2, -6]] },
  alturaE:  { nb: 3, ff: 1, cat: 120 + 18 * BEAT * V, df: 1, pole: [300, 60], tram: [150, 9], cam: (k, cx) => [[cx - 18, lerp(52, 48, k), 3], [cx + 7, 0, 0]] },
  alturaF:  { nb: 3, ff: 1, cat: 120 + 21 * BEAT * V, df: 1, pole: [300, 60], tram: [160, 9], cam: (k, cx) => [[cx + 2, lerp(48, 66, k), 8], [cx + 2, 0, 0]] },
  noche:    { nb: 16, cat: null, pole: [1180, 260], tram: [330, -8], cam: k => [[lerp(306, 290, k), lerp(4, 7, k), lerp(-1.5, 1.5, k)], [200, lerp(34, 30, k), 0]] },
  // 1:37 · zoom lento al reloj desde cerca y las agujas retroceden 4 tiempos desde el arranque (pulsos 0–3), un salto por pulso
  nocheReloj: { nb: 16, cat: null, pole: [1180, 260], tram: [330, -8], clockBack: 1, cam: k => { const b = k * 16, z = 1 - (1 - clamp(b / 4)) ** 2;   // 4 pulsos: zoom desde cerca (30 → 15) mientras las agujas retroceden
      const d = lerp(30, 15, z), cl = [PLAZA[0] + 4.9, lerp(55.5, 57, z), 0];
      return [[PLAZA[0] + 4.9 + d, lerp(52, 57.2, z), lerp(-2.5, .3, z)], cl]; } },
};
const S = SH[SHOT]; const DURW = S.nb * BEAT; window.DUR = DURW; POLE = S.pole;
ROOT.visible = S.cat !== null; DF.visible = trail.visible = !!S.df;
const head0 = head.rotation.z, headY0 = head.position.y, headRY0 = head.rotation.y;
window.render = t => { TW.value = t;
  const k = clamp(t / DURW), ph = t / PER + .3, cx = (S.cat ?? 0) + (V * GS * t) % LOOP;
  if (S.cat !== null) {
    BOB = .05 * Math.sin(ph * TAU * 2 + .6);
    ROOT.position.set(cx, 0, 0); cat.position.set(-.2, -.5 + BOB, 0);
    buildLegs(ph); CAT.rotation.z = .012 * Math.sin(ph * TAU);
    TAILP.rotation.x = .16 * Math.sin(ph * TAU * .5); TAILP.rotation.z = .05 * Math.sin(ph * TAU * .5 + 1.2); }
  const dfPos = u => { const c = (S.cat ?? 0) + (V * GS * u) % LOOP; return [c + 5.6 + 1.3 * Math.sin(u * .9) + .5 * Math.sin(u * 2.3), 4.3 + .9 * Math.sin(u * 1.7 + .5) + .3 * Math.sin(u * 4.1), 1.9 * Math.sin(u * .63) + .6 * Math.sin(u * 2.1 + 1)]; };
  if (S.df) { const p = dfPos(t), p2 = dfPos(t + .05); DF.position.set(...p);
    DF.rotation.set(0, -Math.atan2(p2[2] - p[2], p2[0] - p[0]), .15 * Math.sin(t * 1.7) + .1);
    for (const w of DFW) w.piv.rotation.x = w.s * (.1 + .55 * Math.sin(t * 52 + w.ph));
    const P = trail.geometry.attributes.position; for (let i = 0; i < TRN; i++) { const q = dfPos(t - i * .035); P.setXYZ(i, q[0] - .9 + (hash(i * 3.1 + Math.floor(t * 30)) - .5) * .2, q[1] - .05 - i * .012, q[2]); } P.needsUpdate = true;
    const hx = p[0] - (cx + 2.2), hy = p[1] - 3.8 * GS, hz = p[2];
    head.rotation.z = head0 + .55 * Math.atan2(hy, Math.max(1, hx)) - .05 + .03 * Math.sin(ph * TAU * 2 + 2.2); head.position.y = headY0 - BOB * .6;
    head.rotation.y = headRY0 - .6 * Math.atan2(hz, Math.max(1, hx)); }
  FF.visible = !!S.ff; if (S.ff) { const fp = u => { const c = (S.cat ?? 0) + (V * GS * u) % LOOP; return [c + 3.2 + 1.1 * Math.sin(u * 1.3 + 2) + .4 * Math.sin(u * 3.7), 2.6 + .7 * Math.sin(u * 2.1 + 1) + .25 * Math.sin(u * 5.3), -2.4 + 1.2 * Math.sin(u * .8 + 1.5)]; };
    const p = fp(t), p2 = fp(t + .05); FF.position.set(...p); FF.rotation.set(0, -Math.atan2(p2[2] - p[2], p2[0] - p[0]), .1 * Math.sin(t * 2));
    for (const w of FFW) w.piv.rotation.y = w.s * .6 * Math.sin(t * 60);
    const pl = .55 + .45 * Math.sin(t * TAU * 129 / 60); FFL.scale.setScalar(.7 + .5 * pl); FFL.material.opacity = .55 + .45 * pl; }     // la luz late al pulso
  for (const G of GEARS) G.g.rotation.z = G.rz + t * 2.2 * (18 / G.n) * (G.n % 2 ? -1 : 1);
  VGLOW.material.opacity = .42 + .12 * Math.sin(t * 1.3);
  for (const Q of PLUME) { const f = (t * .03 + Q.ph) % 1, q = plumeAt(f, Q.j), sc = 12 + f * 80 + Q.j * 12, fo = Math.min(1, f * 10) * (1 - f) ** .7;
    Q.w.position.set(...q); Q.w.scale.setScalar(sc * .5); Q.w.rotation.set(f * 2 + Q.j * 5, f * 3, Q.j); Q.wm.opacity = .3 * fo; Q.fm.opacity = .85 * Math.min(1, f * 3) * (1 - f) ** .7; }
  for (const G of GHOSTS) { const x = 96 + ((((G.x0 - 96) + G.v * t) % 234) + 234) % 234, w = t * Math.abs(G.v) * 2.2 + G.ph, e = Math.min(1, (x - 96) / 12, (330 - x) / 12);
    const vis = e * (.55 + .45 * Math.sin(t * .4 + G.ph)); G.g.position.set(x, .04 * Math.abs(Math.sin(w)), G.z);
    G.legs[0].rotation.z = .45 * Math.sin(w); G.legs[1].rotation.z = -.45 * Math.sin(w); G.arms[0].rotation.z = -.35 * Math.sin(w); G.arms[1].rotation.z = .35 * Math.sin(w);
    G.M.fill.opacity = .3 * vis; G.M.line.opacity = .38 * vis; }
  for (const Sh of SHIPS) Sh.g.position.set(-60 + (((Sh.x + Sh.v * t + 60) % 520) + 520) % 520, Sh.y + .6 * Math.sin(t * .5 + Sh.x), Sh.z);
  if (S.clockBack) { const b = t / BEAT, tf = 0; let back = 0;
      for (let i = 0; i < 4; i++) { const u = clamp((b - i) / .45); back += 1 - (1 - u) ** 3; }      // 4 saltos hacia atrás, uno en cada pulso
      for (const h of CLOCK.hands) h.rotation.z = -tf * .4 + back * TAU;                                 // el minutero da una vuelta atrás por pulso
      for (const h of CLOCK.hours) h.rotation.z = -1.1 + back * TAU / 12; }                             // y la aguja de la hora retrocede una hora por pulso
  else for (const h of CLOCK.hands) h.rotation.z = -t * .4;
  TRAM.visible = !!S.tram; if (S.tram) TRAM.position.x = 330 - (((330 - S.tram[0]) - S.tram[1] * t) % 270 + 270) % 270;
  window.CAMHOOK(t, cx);
  if ((window.FR = (window.FR || 0) + 1) % 3 === 1) drawBG(t); scene.updateMatrixWorld(true); try { composer.render(); } catch (e) { if (composer === PLAIN) throw e; composer = PLAIN; composer.render(); }
};


// ---------------- recorrido web: cámara libre, seguir a Grace, vistas ----------------
{
  const V3 = THREE.Vector3;
  const ctr = new OrbitControls(camera, renderer.domElement);
  ctr.enableDamping = true; ctr.dampingFactor = .08; ctr.maxPolarAngle = Math.PI / 2 - .03; ctr.minDistance = 2.5; ctr.maxDistance = 280;
  ctr.screenSpacePanning = false; ctr.zoomSpeed = .9;
  camera.position.set(64, 62, 150); ctr.target.set(196, 27, -6); camera.fov = 40; camera.far = 1500; camera.updateProjectionMatrix();
  const VIEWS = {
    skyline: [[64, 62, 150], [196, 27, -6]],
    torre: [[230, 58, 24], [200, 56, 0]],
    arriba: [[150, 170, 95], [160, 0, 0]],
    avenida: [[94, 2.6, 2.6], [150, 4, 0]],
  };
  let mode = 'skyline', fly = null, lastCx = null, follow = false;
  const btns = [...document.querySelectorAll('[data-v]')];
  const dial = document.querySelector('.dial'), ptr = dial && dial.querySelector('.ptr'), teeth = dial && dial.querySelector('.teeth'); let cur = 0, spin = 0;
  const mark = v => { btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); const k = btns.findIndex(b => b.dataset.v === v);
    if (dial) { dial.classList.toggle('free', k < 0); if (k >= 0) { spin += (k - cur) * 45; cur = k; ptr.style.transform = `rotate(${btns[k].dataset.a}deg)`; teeth.style.transform = `rotate(${spin}deg)`; } } };
  function go(v) {
    mode = v; mark(v); follow = v === 'grace';
    const to = follow ? null : VIEWS[v];
    fly = { t0: performance.now(), p0: camera.position.clone(), q0: ctr.target.clone(), p1: to ? new V3(...to[0]) : null, q1: to ? new V3(...to[1]) : null };
  }
  btns.forEach(b => b.addEventListener('click', () => go(b.dataset.v)));
  if (dial) { dial.querySelector('.knob').addEventListener('click', () => go(btns[(cur + 1) % btns.length].dataset.v)); mark('skyline'); }
  ctr.addEventListener('start', () => { if (fly && !follow) { fly = null; } if (!follow) mark(''); });
  // caminar con WASD / flechas, en el plano del suelo
  const K = {};
  addEventListener('keydown', e => { if (e.target.closest && e.target.closest('button')) return; K[e.key.toLowerCase()] = 1; });
  addEventListener('keyup', e => { K[e.key.toLowerCase()] = 0; });
  addEventListener('blur', () => { for (const k in K) K[k] = 0; });
  let last = performance.now();
  window.CAMHOOK = (t, cx) => {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    if (follow) {
      const tg = new V3(cx + 1.3, 1.9, 0);
      if (fly) { const k = Math.min(1, (now - fly.t0) / 1400), e = k * k * (3 - 2 * k);
        fly.p1 = new V3(cx - 7.5, 3.6, 4.8); camera.position.lerpVectors(fly.p0, fly.p1, e); ctr.target.lerpVectors(fly.q0, tg, e); if (k >= 1) fly = null; }
      else if (lastCx !== null) { const d = cx - lastCx; camera.position.x += d; ctr.target.x += d; ctr.target.y += (1.9 - ctr.target.y) * .1; ctr.target.z += (0 - ctr.target.z) * .1; }
      lastCx = cx;
    } else {
      lastCx = null;
      if (fly) { const k = Math.min(1, (now - fly.t0) / 1800), e = k * k * (3 - 2 * k);
        camera.position.lerpVectors(fly.p0, fly.p1, e); ctr.target.lerpVectors(fly.q0, fly.q1, e); if (k >= 1) fly = null; }
    }
    const f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), r = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0);
    if ((f || r) && !follow) { fly = null; mark('');
      const dir = new V3().subVectors(ctr.target, camera.position); dir.y = 0; dir.normalize(); const side = new V3(-dir.z, 0, dir.x);
      const sp = (K.shift ? 60 : 22) * dt * Math.max(.6, camera.position.y / 20), mv = dir.multiplyScalar(f * sp).add(side.multiplyScalar(r * sp));
      camera.position.add(mv); ctr.target.add(mv); }
    camera.position.y = Math.max(camera.position.y, 1.2);
    ctr.update();
  };
  function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', size); size();
  const t0 = performance.now(); let started = false;
  function tick() { window.render((performance.now() - t0) / 1000);
    if (!started) { started = true; document.body.classList.add('ready'); }
    requestAnimationFrame(tick); }
  tick();
}

// ---------------- música: loop de las dos primeras partes (instrumental) ----------------
{
  const btn = document.querySelector('.snd'), B0 = .1045, BAR = 4 * 60 / 129.2, LS = B0, LE = B0 + 28 * BAR;
  let ctx = null, buf = null, src = null, gain = null, loading = null;
  const load = () => loading || (loading = fetch('musica.mp3').then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => (buf = b)));
  async function on() {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); gain = ctx.createGain(); gain.connect(ctx.destination); }
    await ctx.resume(); await load();
    src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = LS; src.loopEnd = Math.min(LE, buf.duration); src.connect(gain);
    gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(.85, ctx.currentTime + 1.2);
    src.start(0, LS);
  }
  function off() { if (!src) return; const s = src; src = null; const n = ctx.currentTime;
    gain.gain.cancelScheduledValues(n); gain.gain.setValueAtTime(gain.gain.value, n); gain.gain.linearRampToValueAtTime(0, n + .5); s.stop(n + .55); }
  btn.addEventListener('click', async () => { const play = btn.getAttribute('aria-pressed') !== 'true'; btn.setAttribute('aria-pressed', play);
    try { play ? await on() : off(); } catch (e) { btn.setAttribute('aria-pressed', false); console.warn(e); } });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
}
