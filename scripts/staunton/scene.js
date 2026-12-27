// Modelliert und rendert die Staunton-Figuren. Läuft im Browser, gestartet von ../build-staunton.mjs.
import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

// Drehprofile: [Radius, Höhe], von unten nach oben. Ein dritter Wert markiert eine scharfe Kante.
const foot = (r, h = 0) => [[0, 0, 1], [r * .97, 0, 1], [r, .012], [r, .045], [r * .965, .062, 1], [r * .9, .066, 1], [r * .925, .085], [r * .88, .115], [r * .74, .142 + h], [r * .66, .152 + h, 1], [r * .68, .163 + h], [r * .64, .176 + h, 1]]
const collar = (y, r, n) => [[n, y - .012, 1], [r * .8, y - .006], [r, y + .004], [r, y + .012], [r * .82, y + .022], [n * 1.02, y + .026, 1], [n * 1.22, y + .034], [n * 1.22, y + .044], [n * .98, y + .052, 1]]
const LATHE = {
  P: [...foot(.205), [.105, .2], [.074, .255], [.06, .32], [.055, .372], ...collar(.392, .108, .056), ...ball(.532, .102, .052)],
  B: [...foot(.222), [.112, .215], [.078, .3], [.062, .4], [.057, .492], ...collar(.512, .118, .058), [.066, .572], [.1, .612], [.114, .655], [.107, .705], [.08, .765], [.048, .81], [.026, .833, 1], ...ball(.858, .03, .02)],
  R: [...foot(.228), [.132, .2], [.112, .26], [.1, .34], [.096, .42], [.1, .475], [.108, .5, 1], [.135, .512], [.142, .526], [.135, .54], [.122, .545, 1], [.132, .565], [.156, .592], [.16, .61, 1], [.16, .7, 1], [.152, .708, 1], [.118, .708, 1], [.114, .7, 1], [.114, .64, 1], [0, .64, 1]],
  Q: [...foot(.235), [.122, .215], [.086, .31], [.067, .43], [.062, .555], ...collar(.578, .128, .064), [.07, .645], [.078, .7], [.1, .765], [.133, .822], [.143, .838, 1], [.137, .848, 1], [.105, .838, 1], [.1, .85], [.078, .88], [.045, .9], [.026, .908, 1], ...ball(.934, .032, .02)],
  K: [...foot(.24), [.126, .215], [.09, .32], [.071, .445], [.065, .575], ...collar(.6, .134, .067), [.073, .668], [.081, .725], [.1, .79], [.126, .846], [.13, .856, 1], [.124, .868, 1], [.1, .882], [.062, .9], [.034, .908, 1], [.034, .92, 1], [.026, .926, 1], [0, .926, 1]],
  N: [...foot(.23), [.158, .19], [.15, .21], [.152, .225], [.146, .24, 1], [0, .24, 1]],
}
function ball(y, r, neck) { const a0 = Math.asin(Math.min(1, neck / r)), out = []; for (let i = 0; i <= 14; i++) { const a = a0 + (Math.PI - a0) * i / 14; out.push([Math.max(0, Math.sin(a) * r), y - Math.cos(a) * r]) } return out }

function profile(p) {
  // Zwischen scharfen Kanten weich verbinden.
  const out = []; let run = [p[0]]
  const flush = () => { if (run.length < 2) return; const c = run.length === 2 ? run.map(([x, y]) => new T.Vector2(x, y)) : new T.SplineCurve(run.map(([x, y]) => new T.Vector2(x, y))).getPoints(run.length * 9); for (const v of c) { v.x = Math.max(0, v.x); out.push(v) } }
  for (let i = 1; i < p.length; i++) { run.push(p[i]); if (p[i][2] || i === p.length - 1) { flush(); run = [p[i]] } }
  return out
}
/** Kräftigerer Hals und größerer Kopf, damit die Figuren auch auf dem Handy lesbar bleiben. */
const WIDE = { P: [1.14, 1.22], B: [1.12, 1.22], Q: [1.12, 1.3], K: [1.12, 1.3], R: [1.12, 1.12], N: [1.12, 1.12] }
function lathe(p, kind) { const [foot, head] = WIDE[kind], pts = profile(p).map((v) => { const t = Math.max(0, Math.min(1, (v.y - .13) / .2)); v.x *= foot + (head - foot) * t; return v }), g = new T.LatheGeometry(pts, 160); return g }

// Springerkopf: Umriss wird aufgeblasen, Mähne, Auge, Nüstern und Maul werden eingeschnitten.
const HORSE = [[-.128, .235], [-.158, .3], [-.166, .37], [-.142, .45], [-.1, .515], [-.075, .56], [-.1, .583], [-.15, .572], [-.2, .553], [-.243, .553], [-.268, .582], [-.276, .625], [-.258, .672], [-.218, .72], [-.175, .772], [-.138, .826], [-.106, .866], [-.092, .9], [-.066, .968], [-.034, .925], [-.012, .895], [.045, .878], [.1, .832], [.14, .762], [.165, .67], [.174, .565], [.168, .455], [.152, .345], [.14, .235]]
function horse() {
  const curve = new T.CatmullRomCurve3(HORSE.map(([x, y]) => new T.Vector3(x, y, 0)), true, 'centripetal'), poly = curve.getPoints(420).map((v) => [v.x, v.y])
  const N = 340, x0 = -.3, y0 = .225, w = .5, h = .76, H = Math.round(N * h / w), D = new Float32Array((N + 1) * (H + 1)), Z = new Float32Array(D.length)
  const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) }
  const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
  const g = (d, s) => Math.exp(-d * d / (2 * s * s)), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  const back = HORSE.slice(18), line = (x, y, pts) => Math.min(...pts.slice(1).map((b, i) => seg(x, y, pts[i], b)))
  const mane = [[-.052, .9], [.0, .835], [.05, .772], [.082, .69], [.096, .6], [.098, .5], [.1, .4], [.108, .3], [.115, .23]]
  const jaw = [[-.012, .79], [.014, .73], [.012, .665], [-.018, .605], [-.065, .572]], mouth = [[-.27, .588], [-.235, .598], [-.198, .598], [-.176, .59]]
  for (let j = 0; j <= H; j++) for (let i = 0; i <= N; i++) {
    const x = x0 + w * i / N, y = y0 + h * j / H, k = j * (N + 1) + i, s = inside(x, y); let d = 1e9
    for (let q = 0; q < poly.length - 1; q++) d = Math.min(d, seg(x, y, poly[q], poly[q + 1]))
    D[k] = s ? d : -d; if (!s) continue
    const R = .085, r = Math.min(1, d / R); let z = .105 * Math.sqrt(1 - (1 - r) ** 2)
    z *= 1 - .42 * sm(-.12, -.25, x) * sm(.5, .56, y)                    // schmale Schnauze
    z *= 1 - .45 * sm(.87, .95, y)                                       // Ohr
    z += .018 * g(Math.hypot(x + .045, (y - .685) * .9), .05)            // Backe
    z -= .02 * g(line(x, y, jaw), .008)                                  // Kante des Unterkiefers
    const toBack = line(x, y, back), m = line(x, y, mane), onMane = x > -.05 && toBack < .085 && (x > .1 || m < .09) && toBack < m + .07
    z -= .021 * g(m, .0065)
    if (onMane) { const along = Math.atan2(y - .45, x + .22), wave = Math.sin(along * 34 + toBack * 26); z += .0085 * wave * sm(0, .02, m) * sm(0, .018, toBack) * (sm(.0, .05, x + .05)) * (toBack < m + .02 ? 1 : 0) }
    z -= .022 * g(line(x, y, mouth), .0045)
    z -= .02 * g(Math.hypot((x + .245), (y - .637) * 1.35), .0085)       // Nüster
    const ex = x + .118, ey = y - .772, u = ex * .8 - ey * .6, v = ex * .6 + ey * .8
    z -= .02 * g(Math.hypot(u * .62, v), .0135); z += .021 * g(Math.hypot(u * .8, v), .0082); z += .011 * g(seg(x, y, [-.15, .775], [-.1, .806]), .007)
    z -= .016 * g(seg(x, y, [-.068, .945], [-.06, .885]), .0065)
    Z[k] = Math.max(.002, z)
  }
  for (let n = 0; n < 2; n++) { const c = Z.slice(); for (let j = 1; j < H; j++) for (let i = 1; i < N; i++) { const k = j * (N + 1) + i; if (D[k] > .004) Z[k] = (c[k] * 4 + c[k - 1] + c[k + 1] + c[k - N - 1] + c[k + N + 1]) / 8 } }
  const pos = [], idx = []
  for (const side of [1, -1]) {
    const o = pos.length / 3
    for (let j = 0; j <= H; j++) for (let i = 0; i <= N; i++) { const k = j * (N + 1) + i; pos.push(x0 + w * i / N, y0 + h * j / H, side * Z[k]) }
    for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) { const a = o + j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if ([a, b, c, d].some((q) => D[q - o] <= 0)) continue; side > 0 ? idx.push(a, b, d, a, d, c) : idx.push(a, d, b, a, c, d) }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo
}

const WOOD = {
  w: { a: '#e6bd80', b: '#bf8a4a', rough: .38, coat: .5, env: .5 },
  b: { a: '#33201a', b: '#1b100d', rough: .4, coat: .55, env: .95 },
}
function material(c, cut) {
  const o = WOOD[c], m = new T.MeshPhysicalMaterial({ color: '#fff', roughness: o.rough, clearcoat: o.coat, clearcoatRoughness: .22, envMapIntensity: o.env, side: T.DoubleSide })
  // Maserung im Raum: gestreckte Jahresringe statt aufgeklebter Textur.
  m.customProgramCacheKey = () => 'holz' + cut
  m.onBeforeCompile = (s) => {
    s.uniforms.ca = { value: new T.Color(o.a) }; s.uniforms.cb = { value: new T.Color(o.b) }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vObj; uniform vec3 ca, cb;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${cut ? 'vec2 k=vObj.xy-vec2(.035,.668); if(vObj.y>.6 && dot(k,vec2(.64,.768))>0. && abs(dot(k,vec2(.768,-.64)))<.0105) discard; if(!gl_FrontFacing) diffuseColor.rgb*=.12;' : ''}
vec3 q=vObj+vec3(.31,0.,.17); float ring=length(q.xz+.03*vec2(n3(q*vec3(6.,1.6,6.)),n3(q*vec3(6.,1.6,6.)+9.)))*46.+n3(q*vec3(9.,1.5,9.))*2.2;
float g=smoothstep(.15,.95,fract(ring)); float fine=n3(q*vec3(160.,7.,160.)); diffuseColor.rgb*=mix(ca,cb,.42*g+.25*fine);`)
  }
  return m
}

function build(kind, c) {
  const g = new T.Group(), m = material(c, kind === 'B'), add = (geo) => { const x = new T.Mesh(geo, m); x.castShadow = x.receiveShadow = true; g.add(x); return x }
  add(lathe(LATHE[kind], kind))
  if (kind === 'N') { const x = add(horse()); x.scale.set(1.17, 1, 1.12); x.position.x = .012 }
  if (kind === 'R') { // Zinnen: sechs Aufsätze auf dem Rand
    for (let i = 0; i < 6; i++) { const s = new T.Shape(), a = i * Math.PI / 3 + Math.PI / 6 - .33, e = a + .66; s.absarc(0, 0, .179, a, e, false); s.absarc(0, 0, .13, e, a, true); const x = add(new T.ExtrudeGeometry(s, { depth: .052, bevelEnabled: true, bevelSize: .003, bevelThickness: .004, bevelSegments: 3, curveSegments: 16 })); x.rotation.x = -Math.PI / 2; x.position.y = .702 }
  }
  if (kind === 'Q') for (let i = 0; i < 9; i++) { const a = i * Math.PI * 2 / 9 + Math.PI / 2, x = add(new T.SphereGeometry(.029, 32, 24)); x.position.set(Math.cos(a) * .166, .85, Math.sin(a) * .166) }
  if (kind === 'K') { const s = new T.Shape(), u = [[-.013, 0], [-.019, .034], [-.05, .028], [-.05, .072], [-.019, .066], [-.024, .108], [.024, .108], [.019, .066], [.05, .072], [.05, .028], [.019, .034], [.013, 0]]; u.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const x = add(new T.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .005, bevelThickness: .006, bevelSegments: 4 })); x.scale.set(1.25, 1.08, 1); x.position.set(0, .925, -.015) }
  return g
}
const SCALE = { K: .95, Q: .98, B: 1.02, N: .97, R: 1.12, P: 1.14 }

window.render = async (kind, c, size) => {
  const W = size * 3, r = window.R ??= new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  r.setSize(W, W, false); r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = c === 'w' ? 1.0 : 1.2
  const scene = new T.Scene(); scene.environment = window.ENV ??= new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture
  const p = build(kind, c); p.scale.setScalar(SCALE[kind]); scene.add(p)
  const key = new T.DirectionalLight('#fff3e0', 2.5); key.position.set(-1.6, 2.6, 2.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .004; Object.assign(key.shadow.camera, { left: -.7, right: .7, top: 1.2, bottom: -.7, near: .5, far: 7 }); scene.add(key)
  const rim = new T.DirectionalLight('#dfe9ff', c === 'w' ? 1 : 3.4); rim.position.set(2.4, 1.6, -1.6); scene.add(rim)
  const fill = new T.DirectionalLight('#fff', c === 'w' ? .35 : .9); fill.position.set(2, .6, 2); scene.add(fill)
  const el = 17 * Math.PI / 180, cam = new T.OrthographicCamera(-.56, .56, .56, -.56, .1, 10), mid = { K: .47, Q: .45, B: .415, N: .44, R: .38, P: .335 }[kind]
  cam.position.set(0, mid + Math.sin(el) * 4, Math.cos(el) * 4); cam.lookAt(0, mid, 0)
  if (kind === 'N') p.rotation.y = -.16
  if (kind === 'B') p.rotation.y = 0
  r.render(scene, cam)
  // Auf ein Drittel verkleinern, feine dunkle Kante und weicher Schatten am Fuß.
  const out = document.createElement('canvas'); out.width = out.height = size; const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'
  const small = document.createElement('canvas'); small.width = small.height = size; const y = small.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(r.domElement, 0, 0, size, size)
  const b = y.getImageData(0, 0, size, size).data; let low = 0; for (let j = size - 1; j > 0 && !low; j--) for (let i = 0; i < size; i++) if (b[(j * size + i) * 4 + 3] > 128) { low = j; break }
  const want = size * .955, dy = want - low
  x.save(); x.translate(size * .53, want - size * .05); x.scale(1, .24); const sh = x.createRadialGradient(0, 0, size * .1, 0, 0, size * .31); sh.addColorStop(0, '#0009'); sh.addColorStop(1, '#0000'); x.fillStyle = sh; x.fillRect(-size, -size, size * 2, size * 2); x.restore()
  x.save(); x.shadowColor = c === 'w' ? '#3a2412' : '#0d0705'; x.shadowBlur = size * .012; x.drawImage(small, 0, dy); x.drawImage(small, 0, dy); x.restore()
  scene.traverse((o) => o.geometry?.dispose())
  return out.toDataURL('image/webp', .9)
}

/** Holzbretter: jedes Feld bekommt einen eigenen Ausschnitt mit eigener Faserrichtung. */
window.board = (light, dark, size) => {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size), q = size / 8, rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }, noise = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, f = (t) => t * t * (3 - 2 * t), m = (p, r, t) => p + (r - p) * t; return m(m(hash(i, j), hash(i + 1, j), f(u)), m(hash(i, j + 1), hash(i + 1, j + 1), f(u)), f(v)) }
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const f = Math.floor(px / q), r = Math.floor(py / q), l = (f + r) % 2 === 0, u = px / q - f, v = py / q - r, o = hash(f + 3, r + 7) * 50
    const a = l ? u : v, b = l ? v : u, along = b * 1.3 + o, across = a * 7 + noise(a * 2.4 + o, along * 1.1) * 3.4 + o
    const ring = noise(across * 1.7, along * .35), fine = noise(a * 95 + o, b * 5 + o), pore = noise(a * 60 + o, b * 9) > .8 ? 1 : 0, tone = (hash(f * 5 + 1, r * 3 + 2) - .5) * .07
    const e = Math.min(u, v, 1 - u, 1 - v) * q, edge = e < 1.2 ? .9 : 1, k = (1 + tone + (ring - .5) * (l ? .16 : .3) + (fine - .5) * (l ? .06 : .13) - pore * (l ? .02 : .07)) * edge, col = rgb(l ? light : dark), n = (py * size + px) * 4
    for (let i = 0; i < 3; i++) im.data[n + i] = Math.max(0, Math.min(255, col[i] * k)); im.data[n + 3] = 255
  }
  x.putImageData(im, 0, 0); return c.toDataURL('image/webp', .82)
}
