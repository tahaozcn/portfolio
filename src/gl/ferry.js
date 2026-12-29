// Şehir hatları tipi vapurlar. Her proje bir vapur; güvertedeki yük projeyi anlatır.
import * as THREE from 'three'
import { shader, patch, Kit, rng, textTexture, lerp } from './common.js'

// Gövde: seviye seviye renk bantlı kabuk. x ileri (pruva)
function hull(k, L, B, rows, power = 0.42) {
  const N = 44
  const half = (t, y01) => {
    const s = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), power)
    return (B / 2) * s * lerp(0.78, 1, y01)
  }
  const yMin = rows[0][0], yMax = rows[rows.length - 1][0]
  for (let r = 0; r < rows.length - 1; r++) {
    const [ya] = rows[r], [yb, col, e = 0] = rows[r + 1]
    const pos = []
    const P = (t, y, s) => {
      const u = (y - yMin) / (yMax - yMin)
      const rake = lerp(-0.035, 0.02, u) // pruva öne yatık
      return [(t - 0.5) * L * (1 + 2 * rake * (t > 0.5 ? 1 : 0.6)), y + (t > 0.72 ? Math.pow((t - 0.72) / 0.28, 2) * 0.9 * u : 0), s * half(t, u)]
    }
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
      const a = P(i / N, ya, s), b = P((i + 1) / N, ya, s), c = P((i + 1) / N, yb, s), d = P(i / N, yb, s)
      s > 0 ? pos.push(...a, ...b, ...c, ...a, ...c, ...d) : pos.push(...a, ...c, ...b, ...a, ...d, ...c)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    k.add(g, col, { e })
  }
  // güverte kapağı
  const top = yMax - 0.45
  const s = new THREE.Shape()
  for (let i = 0; i <= N; i++) { const x = (i / N - 0.5) * L; i ? s.lineTo(x, half(i / N, 0.95)) : s.moveTo(x, half(0, 0.95)) }
  for (let i = N; i >= 0; i--) s.lineTo((i / N - 0.5) * L, -half(i / N, 0.95))
  k.add(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), '#7a5f47', { at: [0, top, 0] })
}

const stadium = (L, W) => {
  const r = W / 2, a = L / 2 - r
  const s = new THREE.Shape()
  s.moveTo(-a, -r); s.lineTo(a, -r); s.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2); s.lineTo(-a, r); s.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5)
  return s
}
const slab = (k, L, W, h, y, col, x = 0, e = 0) => k.add(new THREE.ExtrudeGeometry(stadium(L, W), { depth: h, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2), col, { at: [x, y, 0], e })

function deckWindows(k, R, L, W, y, h, x0 = 0) {
  const a = L / 2 - W / 2
  const n = Math.floor((a * 2) / 1.95)
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const x = x0 + (i + 0.5 - n / 2) * 1.95
    const warm = R()
    k.box(1.42, h, 0.1, warm < 0.5 ? '#ffbe73' : '#ffd29a', { at: [x, y, s * (W / 2 + 0.01)], e: 0.75 + R() * 0.7 })
    k.box(1.42, 0.07, 0.16, '#5a4a3a', { at: [x, y + h * 0.18, s * (W / 2 + 0.02)] })
  }
  for (const d of [-1, 1]) for (let i = 0; i < 6; i++) {
    const t = ((i + 0.5) / 6 - 0.5) * Math.PI * 0.86
    k.box(0.1, h, W * 0.19, '#ffcb88', { at: [x0 + d * (a + Math.cos(t) * (W / 2 + 0.01)), y, Math.sin(t) * (W / 2 + 0.01)], rot: [0, d > 0 ? -t : t, 0], e: 0.9 })
  }
}

function rail(k, L, W, y, x0 = 0) {
  const a = L / 2 - W / 2
  for (const s of [-1, 1]) {
    for (const h of [0.55, 1.05]) k.box(a * 2, 0.06, 0.06, '#e9edf0', { at: [x0, y + h, s * (W / 2 - 0.15)] })
    for (let x = -a; x <= a; x += 1.6) k.box(0.05, 1.05, 0.05, '#e9edf0', { at: [x0 + x, y + 0.52, s * (W / 2 - 0.15)] })
  }
}

// ---- yükler ----
const cargo = {
  calorieto(k) {
    // dev simit
    const R0 = rng(3)
    const tor = new THREE.TorusGeometry(3.5, 1.15, 14, 60)
    const p = tor.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x)
      const t = Math.atan2(z, Math.hypot(x, y) - 3.5)
      const s = 1 + 0.13 * Math.sin(a * 9 + t * 2)
      const cx = Math.cos(a) * 3.5, cy = Math.sin(a) * 3.5
      p.setXYZ(i, cx + (x - cx) * s, cy + (y - cy) * s, z * s)
    }
    tor.computeVertexNormals()
    k.add(tor, '#b5652a', { at: [-9.5, 14.3, 0], e: 0.22 })
    const seed = new THREE.OctahedronGeometry(0.13).scale(1.7, 1, 0.7)
    for (let i = 0; i < 420; i++) {
      const a = R0() * 6.283, t = R0() * 6.283, s = 1.15 * (1 + 0.13 * Math.sin(a * 9 + t * 2)) + 0.04
      k.add(seed, R0() < 0.7 ? '#ffe3ad' : '#f3c987', { at: [-9.5 + Math.cos(a) * (3.5 + Math.cos(t) * s), 14.3 + Math.sin(a) * (3.5 + Math.cos(t) * s), Math.sin(t) * s], rot: [R0() * 3, R0() * 3, R0() * 3], e: 0.35 })
    }
    for (const x of [-12, -7]) k.box(0.7, 1.7, 3.4, '#6b4a30', { at: [x, 10.4, 0] })
  },
  categorizer(k) {
    // renge göre dizilmiş ürün kutuları
    const cols = ['#ff7a45', '#ffc24a', '#19d9a8', '#5aa7ff']
    const R0 = rng(11)
    cols.forEach((c, i) => {
      const n = [3, 5, 4, 2][i]
      for (let j = 0; j < n; j++) k.box(2.5 + R0() * 0.3, 1.58, 2.7 + R0() * 0.8, new THREE.Color(c).multiplyScalar(0.72 + R0() * 0.5), { at: [-17 + i * 3.7 + (R0() - 0.5) * 0.2, 10.4 + j * 1.75, (R0() - 0.5) * 0.4], rot: [0, (R0() - 0.5) * 0.3, 0], e: 0.3 })
      for (let j = 0; j < n; j++) k.box(2.76, 0.18, 0.5, '#fff3dd', { at: [-17 + i * 3.7, 10.4 + j * 1.75, 0], e: 0.35 })
    })
  },
  tender(k) {
    // dev belge yığını ve hatanın bulunduğu satır
    const R0 = rng(17)
    for (let i = 0; i < 16; i++) k.box(8.6, 0.17, 6.4, i % 5 === 2 ? '#d9cdb5' : '#f2ead8', { at: [-11 + (R0() - 0.5) * 0.7, 9.8 + i * 0.24, (R0() - 0.5) * 0.6], rot: [0, (R0() - 0.5) * 0.22, 0], e: 0.24 })
    const tilt = -0.16
    k.box(6.2, 8.4, 0.16, '#fff8ea', { at: [-11, 18, 0], rot: [0, 0, tilt], e: 0.55 })
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
      const y = 3.1 - i * 0.86, hit = i === 4, w = hit ? 4.9 : 4.6 - (i % 3) * 0.8
      const lx = (hit ? 0 : (w - 4.6) / 2) * 1
      k.box(w, hit ? 0.62 : 0.2, 0.05, hit ? '#19e0ac' : '#6d675e', { at: [-11 + Math.cos(tilt) * lx - Math.sin(tilt) * y, 18 + Math.sin(tilt) * lx + Math.cos(tilt) * y, s * 0.11], rot: [0, 0, tilt], e: hit ? 2.2 : 0.1 })
    }
  },
  lab(k) {
    // sunucu dolapları ve bir penguen
    const R0 = rng(23)
    for (let i = 0; i < 3; i++) {
      const x = -17.5 + i * 3.5, h = 6.6
      k.box(3, h, 3.6, '#1a2029', { at: [x, 9.6 + h / 2, 0] })
      for (const s of [-1, 1]) for (let j = 0; j < 9; j++) {
        k.box(2.6, 0.5, 0.06, '#2d3743', { at: [x, 10.2 + j * 0.66, s * 1.82] })
        for (let l = 0; l < 4; l++) if (R0() < 0.8) k.box(0.17, 0.17, 0.05, R0() < 0.84 ? '#19ffb8' : '#ff9d3c', { at: [x - 1 + l * 0.33, 10.2 + j * 0.66, s * 1.87], e: 5 })
        k.box(0.8, 0.09, 0.05, '#7f8c9a', { at: [x + 0.75, 10.2 + j * 0.66, s * 1.87], e: 0.3 })
      }
    }
    const x = -5.4, y = 9.6
    const body = new THREE.LatheGeometry([[0, 0], [1.25, 0.05], [1.62, 0.9], [1.5, 2.1], [1.02, 3.1], [0.98, 3.6], [0.9, 4.2], [0.52, 4.72], [0, 4.86]].map(([a, b]) => new THREE.Vector2(a, b)), 26)
    k.add(body, '#141a22', { at: [x, y, 0], e: 0.05 })
    for (const s of [-1, 1]) {
      k.add(new THREE.SphereGeometry(1.2, 20, 14).scale(0.98, 1.28, 0.5), '#f4f1ea', { at: [x, y + 1.55, s * 1.02], e: 0.3 })
      k.add(new THREE.SphereGeometry(0.2, 10, 8), '#ffffff', { at: [x + 0.33, y + 3.95, s * 0.84], e: 0.4 })
      k.add(new THREE.SphereGeometry(0.2, 10, 8), '#ffffff', { at: [x - 0.33, y + 3.95, s * 0.84], e: 0.4 })
      for (const o of [-0.3, 0.3]) k.add(new THREE.SphereGeometry(0.1, 8, 8), '#05070a', { at: [x + o, y + 3.94, s * 1.0] })
      k.add(new THREE.ConeGeometry(0.33, 0.85, 10).rotateX((s * Math.PI) / 2), '#ff9a2e', { at: [x, y + 3.55, s * 1.2], e: 0.4 })
      for (const o of [-0.6, 0.6]) k.box(0.8, 0.22, 1.2, '#ff9a2e', { at: [x + o, y + 0.05, s * 1.1], e: 0.3 })
      k.add(new THREE.SphereGeometry(0.5, 12, 10).scale(0.5, 2.6, 1), '#141a22', { at: [x + s * 1.6, y + 1.9, 0], rot: [0, 0, s * 0.28] })
    }
  },
}

export function makeFerry({ id, title, accent }, font) {
  const R = rng(id.length * 31 + 5)
  const g = new THREE.Group()
  const k = new Kit()
  hull(k, 60, 11.5, [[-1.6], [0.35, '#5a2018'], [0.6, '#d7dbe0'], [2.35, '#141c29'], [2.62, accent, 0.5], [3.9, '#eef0f1', 0.03]])
  slab(k, 45, 9.8, 2.75, 3.3, '#f0f1ef', -2, 0.03)
  deckWindows(k, R, 45, 9.8, 4.95, 1.35, -2)
  slab(k, 48, 11, 0.22, 6.05, '#dfe3e6', -2)
  rail(k, 47, 10.8, 6.2, -2)
  slab(k, 37, 8.6, 2.75, 6.27, '#f0f1ef', -2.5, 0.03)
  deckWindows(k, R, 37, 8.6, 7.9, 1.3, -2.5)
  slab(k, 42, 10.4, 0.24, 9.02, '#dfe3e6', -2)
  rail(k, 41, 10.2, 9.2, -2)
  slab(k, 41, 10.0, 0.05, 9.27, '#8a745c', -2)
  // dümen köşkü
  slab(k, 7.4, 6.4, 2.7, 9.3, '#f3f4f2', 13, 0.03)
  for (let i = 0; i < 7; i++) {
    const t = ((i + 0.5) / 7 - 0.5) * Math.PI
    k.box(0.1, 1.15, 1.25, '#9fd0e6', { at: [13.5 + Math.cos(t) * 3.24, 11, Math.sin(t) * 3.24], rot: [0, -t, 0], e: 0.5 })
  }
  slab(k, 8.4, 7.2, 0.22, 12, '#dfe3e6', 13)
  k.cyl(0.1, 0.16, 7, '#e9edf0', { at: [11.4, 15.4, 0] }, 8)
  k.box(0.1, 0.1, 3.4, '#e9edf0', { at: [11.4, 16.8, 0] })
  k.add(new THREE.SphereGeometry(0.24, 10, 8), '#ffffff', { at: [11.4, 19, 0], e: 8 })
  k.add(new THREE.SphereGeometry(0.22, 10, 8), '#ff2c1c', { at: [15.4, 12.5, -3.4], e: 7 })
  k.add(new THREE.SphereGeometry(0.22, 10, 8), '#1cff7a', { at: [15.4, 12.5, 3.4], e: 7 })
  // baca
  for (const [y, h, c, e] of [[9.3, 3.6, accent, 0.3], [12.9, 0.5, '#f3f4f2', 0.1], [13.4, 1.5, '#11161e', 0]]) k.add(new THREE.CylinderGeometry(1.35, 1.45, h, 22).scale(1.35, 1, 1), c, { at: [3.6 - (y - 9.3) * 0.09, y + h / 2, 0], rot: [0, 0, 0.09], e })
  // can simitleri
  for (const s of [-1, 1]) for (const x of [-17, -6, 6, 15]) k.add(new THREE.TorusGeometry(0.42, 0.13, 8, 18), '#ff6a2a', { at: [x, 6.85, s * 5.42], e: 0.25 })
  // üst güverte ampulleri
  for (const s of [-1, 1]) for (let x = -22; x <= 18; x += 2.5) k.add(new THREE.SphereGeometry(0.11, 6, 5), '#ffd08a', { at: [x, 8.86, s * 5.1], e: 6 })
  cargo[id]?.(k)
  g.add(k.mesh())
  // borda tabelası
  const tex = textTexture([title], { font, size: 150, pad: 0.12, spacing: 2 })
  const w = Math.min(21, 2.5 * tex.userData.aspect), h = w / tex.userData.aspect
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch(new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.35, 1.2, 1.0), transparent: true, depthWrite: false })))
    m.position.set(lerp(-1, 2, 0.5), 1.52, s * 5.86)
    if (s < 0) m.rotation.y = Math.PI
    m.scale.setScalar(0.74)
    g.add(m)
  }
  return g
}

export function makeBoat(i) {
  const k = new Kit()
  const col = ['#c8452f', '#2f7fb8', '#e0a63a', '#2f9a78'][i % 4]
  hull(k, 8.4, 2.7, [[-0.5], [0.1, '#3a2a22'], [0.75, '#f0eee6', 0.04], [1.15, col, 0.18]], 0.5)
  for (const x of [-1.8, 0.2, 2]) k.box(0.5, 0.1, 2.0, '#a9855c', { at: [x, 0.86, 0] })
  k.cyl(0.05, 0.05, 2.5, '#6b4a30', { at: [-2.6, 1.9, 0] }, 6)
  k.add(new THREE.SphereGeometry(0.24, 12, 10), '#ffc06a', { at: [-2.6, 3.1, 0], e: 7 })
  k.box(0.12, 0.08, 6, '#8a6a48', { at: [0.4, 1.2, 0], rot: [0, 0.35, 0] })
  const g = new THREE.Group()
  g.add(k.mesh())
  const glow = new THREE.PointLight('#ffb060', 26, 14, 2)
  glow.position.set(-1.8, 3, 0)
  return g
}

// Martılar: bir odak noktasının çevresinde döner, kanat köşe gölgelendiricide çırpılır
export function makeGulls(n) {
  const p = [], u = [], c = []
  const T = (a, b, d, col) => [a, b, d].forEach((v) => { p.push(...v); u.push(Math.abs(v[2])); c.push(col) })
  for (const s of [-1, 1]) {
    T([0.28, 0, 0], [-0.22, 0, 0], [0.12, 0, s * 0.75], 1)
    T([-0.22, 0, 0], [-0.2, 0, s * 0.72], [0.12, 0, s * 0.75], 1)
    T([0.12, 0, s * 0.75], [-0.2, 0, s * 0.72], [-0.28, 0, s * 1.55], 0.45)
  }
  T([0.62, 0, 0], [0, 0.1, 0.1], [0, 0.1, -0.1], 1)
  T([0.62, 0, 0], [0, -0.1, 0], [0, 0.1, 0.1], 0.9)
  T([-0.6, 0, 0.16], [0, 0.1, 0], [-0.6, 0, -0.16], 1)
  T([-0.6, 0, 0], [0, -0.1, 0], [0, 0.1, 0], 0.9)
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 1))
  g.setAttribute('aK', new THREE.Float32BufferAttribute(c, 1))
  const R = rng(77)
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, () => R())), 4))
  g.instanceCount = n
  const uF = { value: new THREE.Vector4(0, 16, 0, 22) }
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide,
    uniforms: { uF },
    vert: /* glsl */ `attribute float aU,aK; attribute vec4 aI; uniform float uTime; uniform vec4 uF; varying vec3 vP; varying float vK;
      void main(){ float t=uTime*(.22+.16*aI.x)*(aI.w>.5?1.:-1.)+aI.y*6.28; float r=uF.w*(.45+aI.z*1.1);
        vec3 c=uF.xyz+vec3(cos(t)*r*1.25,(aI.x-.35)*uF.w*.55+sin(t*2.3+aI.y*9.)*1.6,sin(t)*r);
        float d=(aI.w>.5?1.:-1.); vec3 f=normalize(vec3(-sin(t)*1.25*d,0.,cos(t)*d)); vec3 s=vec3(-f.z,0.,f.x);
        float glide=smoothstep(-.2,.6,sin(uTime*.7+aI.y*30.)); float fl=sin(uTime*(8.+3.*aI.x)+aI.y*20.)*glide*.62+.16;
        vec3 q=position*.8; float bank=.42*d; q.y+=aU*aU*fl*.55+aU*fl*.25; 
        vec3 up=normalize(vec3(0.,1.,0.)+s*bank); vec3 s2=normalize(cross(f,up)); 
        vP=c+f*q.x+up*q.y+s2*q.z; vK=aK; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    frag: `varying vec3 vP; varying float vK; void main(){ if(uMirror>.5&&vP.y<0.) discard; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); n.y=abs(n.y);
      vec3 c=shade(vec3(.95,.95,.94)*vK,n)*2.6; gl_FragColor=vec4(atmos(c,vP),1.); }`,
  }))
  m.frustumCulled = false
  return { mesh: m, uF }
}
