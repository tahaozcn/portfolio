// İki yaka: arazi, evler, ağaçlar, camiler, Kız Kulesi, Çamlıca Kulesi
import * as THREE from 'three'
import { shader, Kit, rng, clamp, sm, lerp } from './common.js'

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y)
  let u = x - i, v = y - j
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}

// Boğaz kuzeye doğru sağa kıvrılır
const mid = (z) => 330 * sm(-500, -2300, z) - 60 * sm(300, 1200, z)
const inland = (x, z) => {
  const c = mid(z)
  const w = x < c ? 338 + 34 * Math.sin(z * 0.0042 + 0.6) + 90 * sm(250, 900, z) : 340 + 38 * Math.sin(z * 0.0037 + 2.4) + 120 * sm(300, 1000, z)
  const squeeze = lerp(1, 0.62, sm(-600, -2400, z))
  return Math.abs(x - c) - w * squeeze + 10 * (noise(z * 0.02, x > c ? 9 : 2) - 0.5)
}
export function ground(x, z) {
  const d = inland(x, z)
  if (d < 0) return Math.max(-90, d * 1.6 - 1)
  const n = noise(x * 0.0021 + 4, z * 0.0021) * 0.7 + noise(x * 0.006, z * 0.006 + 8) * 0.3
  return 2.6 + (1 - Math.exp(-d / 330)) * (40 + 150 * n) * sm(0, 90, d) + 1.5 * noise(x * 0.05, z * 0.05)
}

function makeTerrain(low) {
  const W = 4600, D = 5200, nx = low ? 150 : 230, nz = low ? 170 : 260
  const g = new THREE.PlaneGeometry(W, D, nx, nz)
  g.rotateX(-Math.PI / 2)
  g.translate(0, 0, -1100)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)))
  g.computeVertexNormals()
  return new THREE.Mesh(g, shader({
    vert: `varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    frag: `varying vec3 vP,vN; void main(){ if(uUnder<.5 && vP.y<-1.) discard;
      vec3 a=mix(vec3(.030,.050,.032),vec3(.075,.085,.050),vn(vP.xz*.03));
      a=mix(vec3(.16,.15,.14),a,smoothstep(3.4,5.,vP.y));
      gl_FragColor=vec4(atmos(shade(a,normalize(vN)),vP),1.); }`,
  }))
}

// Ev: gövde + kırma çatı. aR: 0 duvar, 1 çatı
function houseGeometry() {
  const p = [], n = [], r = []
  const tri = (a, b, c, roof) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c)
    const N = B.clone().sub(A).cross(C.clone().sub(A)).normalize()
    for (const v of [a, b, c]) { p.push(...v); n.push(N.x, N.y, N.z); r.push(roof) }
  }
  const quad = (a, b, c, d, roof) => { tri(a, b, c, roof); tri(a, c, d, roof) }
  const x = 0.5, z = 0.5, y0 = -0.5, y1 = 1
  quad([-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z], 0)
  quad([x, y0, -z], [-x, y0, -z], [-x, y1, -z], [x, y1, -z], 0)
  quad([x, y0, z], [x, y0, -z], [x, y1, -z], [x, y1, z], 0)
  quad([-x, y0, -z], [-x, y0, z], [-x, y1, z], [-x, y1, -z], 0)
  const e = 0.56, t = 1.24, k = 0.12
  quad([-e, y1, e], [e, y1, e], [k, t, 0.0], [-k, t, 0.0], 1)
  quad([e, y1, -e], [-e, y1, -e], [-k, t, 0], [k, t, 0], 1)
  tri([e, y1, e], [e, y1, -e], [k, t, 0], 1)
  tri([-e, y1, -e], [-e, y1, e], [-k, t, 0], 1)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
  g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 1))
  return g
}

function makeHouses(count) {
  const R = rng(7)
  const list = []
  let guard = 0
  while (list.length < count && guard++ < count * 30) {
    const z = lerp(1000, -2600, Math.pow(R(), 0.85))
    const side = R() < 0.5 ? -1 : 1
    const d = 6 + Math.pow(R(), 1.7) * 1000
    const w0 = 338 * lerp(1, 0.62, sm(-600, -2400, z))
    const x = mid(z) + side * (w0 + d + 40 * (R() - 0.5))
    const inl = inland(x, z)
    if (inl < 7) continue
    if (Math.abs(z) < 34 && inl < 420) continue // köprü ayakları
    if (x < -300 && x > -420 && z > 60 && z < 150) continue // cami meydanı
    const grove = noise(x * 0.004 + 3, z * 0.004 + 1)
    if (grove > 0.62 && R() < 0.93) continue // korular
    list.push([x, z, inl])
  }
  const m = new THREE.InstancedMesh(houseGeometry(), shader({
    vert: /* glsl */ `attribute float aR; varying vec3 vP,vN,vL,vC; varying float vR,vS;
      void main(){ vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vL=position*s; vR=aR; vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz;
        vN=normalize(mat3(instanceMatrix)*(normal/(s*s))); vC=instanceColor; vS=h21i(instanceMatrix[3].xz);
        gl_Position=projectionMatrix*viewMatrix*w; }`.replace('void main', 'float h21i(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54); }\nvoid main'),
    frag: /* glsl */ `varying vec3 vP,vN,vL,vC; varying float vR,vS;
      void main(){ if(uMirror>.5&&vP.y<0.) discard;
        vec3 n=normalize(vN); vec3 a=vR>.5?mix(vec3(.17,.055,.032),vec3(.10,.05,.04),vS):vC;
        vec3 c=shade(a,n);
        if(vR<.5){
          float u=abs(n.x)>abs(n.z)?vL.z+vL.x*.01:vL.x+vL.z*.01;
          vec2 g=vec2(dot(vL,vec3(1.,0.,1.)),vL.y); 
          vec2 cell=vec2(3.1,3.2); vec2 q=g/cell; vec2 id=floor(q); vec2 f=fract(q);
          float px=max(fwidth(q.x),fwidth(q.y));
          float r=h21(id+floor(vS*913.)+floor(n.xz*3.)*7.);
          float on=step(mix(.66,.90,uDawn),r);
          float box=smoothstep(.20,.26,f.x)*smoothstep(.80,.74,f.x)*smoothstep(.22,.28,f.y)*smoothstep(.84,.78,f.y);
          box=step(.23,f.x)*step(f.x,.77)*step(.25,f.y)*step(f.y,.81);
          float k=mix(on*box,.34*.30*mix(1.,.3,uDawn),smoothstep(.35,.9,px));
          vec3 col=mix(vec3(1.,.50,.17),vec3(1.,.80,.52),h21(id*3.+vS));
          col=mix(col,vec3(.55,.8,1.),step(.93,h21(id+vS*5.)));
          c=mix(c,c*.5,box*(1.-on)*(1.-smoothstep(.35,.9,px)));
          c+=col*k*(.9+1.8*h21(id+2.))*mix(1.25,.35,uDawn);
        }
        gl_FragColor=vec4(atmos(c,vP),1.); }`,
  }), list.length)
  const o = new THREE.Object3D()
  const col = new THREE.Color()
  const pal = ['#8d7f72', '#a4978a', '#6f6a68', '#9c7d66', '#b7aa98', '#7d8488', '#a08a80']
  list.forEach(([x, z, inl], i) => {
    const y = ground(x, z)
    const yali = inl < 26
    const tall = !yali && R() < 0.06
    const w = yali ? 14 + R() * 12 : 9 + R() * 9
    const h = yali ? 8 + R() * 5 : tall ? 26 + R() * 18 : 8 + R() * 11
    o.position.set(x, y, z)
    o.rotation.y = yali ? (R() - 0.5) * 0.2 : Math.round(noise(x * 0.01, z * 0.01) * 4) * 0.4 + (R() - 0.5) * 0.35
    o.scale.set(w, h, yali ? 12 : 9 + R() * 7)
    o.updateMatrix()
    m.setMatrixAt(i, o.matrix)
    col.set(pal[(R() * pal.length) | 0])
    if (yali && R() < 0.5) col.set(['#d9d2c4', '#7a2f28', '#c9b38b', '#b9c4c8'][(R() * 4) | 0])
    m.setColorAt(i, col)
  })
  m.frustumCulled = false
  return m
}

function makeTowersFar() {
  // Levent sırtındaki gökdelenler
  const R = rng(21)
  const k = new Kit()
  const g = new THREE.Group()
  for (let i = 0; i < 26; i++) {
    const x = -760 - R() * 640, z = -900 - R() * 900
    const h = 90 + R() * 130, w = 24 + R() * 16
    const y = ground(x, z)
    k.box(w, h, w * 0.9, '#1b2433', { at: [x, y + h / 2, z] })
    for (let f = 0; f < h / 9; f++) if (R() < 0.62) k.box(w * (0.3 + R() * 0.6), 1.7, w * 0.92, R() < 0.7 ? '#ffb566' : '#a9d4ff', { at: [x + (R() - 0.5) * w * 0.25, y + 6 + f * 9, z], e: 0.75 })
    k.box(1.2, 1.2, 1.2, '#ff3b26', { at: [x, y + h + 1, z], e: 4 })
  }
  g.add(k.mesh())
  return g
}

function makeTrees(count) {
  const R = rng(99)
  const g = new THREE.IcosahedronGeometry(1, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const s = 0.82 + 0.36 * hash(Math.round(p.getX(i) * 9), Math.round(p.getY(i) * 9 + p.getZ(i) * 31))
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s)
  }
  g.computeVertexNormals()
  const m = new THREE.InstancedMesh(g, shader({
    vert: `varying vec3 vP,vN,vC; varying float vH; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vH=position.y; vC=instanceColor; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    frag: `varying vec3 vP,vN,vC; varying float vH; void main(){ if(uMirror>.5&&vP.y<0.) discard; vec3 c=shade(vC*(.55+.45*smoothstep(-.8,.8,vH)),normalize(vN)); gl_FragColor=vec4(atmos(c,vP),1.); }`,
  }), count)
  const o = new THREE.Object3D()
  const c = new THREE.Color()
  let i = 0, guard = 0
  while (i < count && guard++ < count * 40) {
    const z = lerp(1000, -2300, Math.pow(R(), 0.8))
    const side = R() < 0.5 ? -1 : 1
    const x = mid(z) + side * (338 * lerp(1, 0.62, sm(-600, -2400, z)) + 6 + Math.pow(R(), 1.5) * 800)
    const inl = inland(x, z)
    if (inl < 5 || (Math.abs(z) < 22 && inl < 300)) continue
    const grove = noise(x * 0.004 + 3, z * 0.004 + 1)
    if (grove < 0.56 && R() < 0.72) continue
    const cyp = R() < 0.22
    const s = 4 + R() * 5
    o.position.set(x, ground(x, z) + s * (cyp ? 1.5 : 0.6), z)
    o.scale.set(cyp ? s * 0.42 : s, cyp ? s * 2 : s * (0.8 + R() * 0.3), cyp ? s * 0.42 : s)
    o.rotation.y = R() * 6
    o.updateMatrix()
    m.setMatrixAt(i, o.matrix)
    // erguvan: Boğaz'ın pembesi, seyrek
    c.set(!cyp && R() < 0.09 ? '#8a3a63' : cyp ? '#16261d' : ['#24402b', '#2d4a2c', '#1f3a30', '#3a4d2a'][(R() * 4) | 0])
    m.setColorAt(i, c)
    i++
  }
  m.count = i
  m.frustumCulled = false
  return m
}

const dome = (r, sy = 1, seg = 28) => new THREE.SphereGeometry(r, seg, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1)
const STONE = '#cbb79a'
const LEAD = '#5b6673'

function minaret(k, x, z, h, r = 1.5, y = 0) {
  const e = 0.3
  k.box(r * 3, h * 0.2, r * 3, STONE, { at: [x, y + h * 0.1, z], e })
  k.cyl(r * 0.88, r, h * 0.66, STONE, { at: [x, y + h * 0.5, z], e }, 14)
  for (const f of [0.5, 0.7]) {
    k.cyl(r * 1.7, r * 1.0, h * 0.022, STONE, { at: [x, y + h * f, z], e: 0.7 }, 14)
    k.cyl(r * 1.75, r * 1.75, h * 0.012, '#ffd8a0', { at: [x, y + h * f + h * 0.017, z], e: 1.6 }, 14)
  }
  k.cyl(0.02, r * 1.05, h * 0.17, LEAD, { at: [x, y + h * 0.915, z] }, 14)
}

function ortakoy() {
  const k = new Kit()
  const e = 0.26
  k.box(58, 3, 44, '#7a746c', { at: [2, 0.6, 0] })
  k.box(24, 19, 24, STONE, { at: [0, 11, 0], e })
  k.box(26, 1.3, 26, '#e7d6ba', { at: [0, 20.6, 0], e: 0.42 })
  k.box(18, 11, 22, STONE, { at: [-19, 7, 0], e })
  k.box(19, 1, 23, '#e7d6ba', { at: [-19, 12.8, 0], e: 0.4 })
  k.cyl(10.6, 11.2, 4, STONE, { at: [0, 22.6, 0], e: 0.34 }, 28)
  k.add(dome(10.4, 0.92), LEAD, { at: [0, 24.4, 0], e: 0.05 })
  k.cyl(0.12, 0.3, 4, '#e8c26a', { at: [0, 35.6, 0], e: 0.6 }, 8)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.cyl(1.6, 1.8, 24, STONE, { at: [sx * 12, 12.5, sz * 12], e }, 10)
    k.add(dome(1.9, 1.2, 12), LEAD, { at: [sx * 12, 24.5, sz * 12] })
  }
  // yüksek kemerli pencereler
  const arch = new THREE.Shape()
  arch.moveTo(-1.35, 0); arch.lineTo(1.35, 0); arch.lineTo(1.35, 6.4); arch.absarc(0, 6.4, 1.35, 0, Math.PI); arch.closePath()
  const ag = new THREE.ShapeGeometry(arch, 10)
  for (let i = 0; i < 4; i++) for (const o of [-6.6, 0, 6.6]) for (const [y, s] of [[2.6, 1], [12.2, 0.72]]) {
    const a = (i * Math.PI) / 2
    k.add(ag, '#ffb866', { at: [Math.sin(a) * 12.08 + Math.cos(a) * o, y, Math.cos(a) * 12.08 - Math.sin(a) * o], rot: [0, a, 0], scale: [1, s, 1], e: 1.5 })
  }
  minaret(k, -13, 13.5, 46, 1.35)
  minaret(k, -13, -13.5, 46, 1.35)
  return k.mesh()
}

function bigMosque(scale) {
  const k = new Kit()
  const e = 0.3
  k.box(60, 20, 60, STONE, { at: [0, 10, 0], e })
  k.cyl(18, 19, 7, STONE, { at: [0, 27, 0], e }, 32)
  k.add(dome(18), LEAD, { at: [0, 30, 0], e: 0.08 })
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    k.add(dome(12), LEAD, { at: [Math.sin(a) * 19, 19, Math.cos(a) * 19], e: 0.08 })
    k.add(dome(5, 1, 14), LEAD, { at: [Math.sin(a + 0.785) * 34, 20, Math.cos(a + 0.785) * 34], e: 0.08 })
  }
  for (const [x, z] of [[-36, -36], [36, -36], [-36, 36], [36, 36], [-36, 74], [36, 74]]) minaret(k, x, z, 92, 2.4)
  const m = k.mesh()
  m.scale.setScalar(scale)
  return m
}

function camlicaTower() {
  const k = new Kit()
  const pts = [[13, 0], [9, 20], [7, 60], [7.5, 118], [12, 132], [16.5, 150], [17, 170], [14.5, 190], [9, 204], [4.2, 214], [2.4, 236], [1.2, 268], [0.2, 300]].map(([r, y]) => new THREE.Vector2(r, y))
  k.add(new THREE.LatheGeometry(pts, 24), '#76808f', { e: 0.04 })
  for (const y of [146, 156, 166, 176]) k.cyl(17.4, 17.4, 1.1, '#bfe8ff', { at: [0, y, 0], e: 1.3 }, 24)
  for (const y of [214, 250, 299]) k.add(new THREE.SphereGeometry(2, 8, 8), '#ff3b26', { at: [0, y, 0], e: 5 })
  return k.mesh()
}

function maidenTower() {
  const k = new Kit()
  const e = 0.36
  const rock = new THREE.CylinderGeometry(25, 31, 5, 26, 2)
  const p = rock.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const s = 1 + 0.09 * Math.sin(a * 5) + 0.05 * Math.sin(a * 11 + 1)
    p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s * 0.74)
  }
  rock.computeVertexNormals()
  k.add(rock, '#6f675c', { at: [0, 0.6, 0], e: 0.05 })
  k.cyl(24, 24.4, 2.4, '#b8a78c', { at: [0, 3.9, 0], e: 0.16, scale: [1, 1, 0.74] }, 26)
  k.box(30, 7.5, 15, '#e2d2b6', { at: [4, 8.6, 0], e })
  k.add(new THREE.CylinderGeometry(0.01, 11, 3.6, 4).rotateY(Math.PI / 4).scale(2.02, 1, 1.05), '#7b3b2a', { at: [4, 14.1, 0] })
  k.box(9, 25, 9, '#ead9bc', { at: [-9, 17, 0], e: 0.42 })
  k.box(11.5, 0.7, 11.5, '#c9b48f', { at: [-9, 24.2, 0], e: 0.6 })
  k.cyl(3.5, 3.8, 5.2, '#ead9bc', { at: [-9, 32, 0], e: 0.55 }, 12)
  k.box(10.6, 0.6, 10.6, '#c9b48f', { at: [-9, 29.6, 0], e: 0.6 })
  k.add(dome(4.1, 1.05, 16), LEAD, { at: [-9, 34.6, 0], e: 0.1 })
  k.cyl(0.1, 0.16, 11, '#d9dde2', { at: [-9, 43.6, 0], e: 0.3 }, 6)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    for (const y of [10, 15, 20, 26.6]) k.box(1.5, 2.4, 0.2, '#ffae55', { at: [-9 + Math.sin(a) * 4.55, y, Math.cos(a) * 4.55], rot: [0, a, 0], e: 1.7 })
    for (const o of [-1.6, 1.6]) k.box(1, 2.2, 0.2, '#ffbf70', { at: [-9 + Math.sin(a) * 3.72, 32, Math.cos(a) * 3.72], rot: [0, a, 0], e: 1.4 })
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(1.7, 3, 0.2, '#ffae55', { at: [-1 + i * 3.6, 8.4, s * 7.6], e: 1.5 })
  // iskele
  k.box(12, 0.7, 4, '#4a4038', { at: [30, 2.2, 0] })
  for (const x of [26, 30, 35]) k.box(0.6, 5, 0.6, '#3a322c', { at: [x, 0.6, 1.8] })
  return k.mesh()
}

export function makeCity({ low }) {
  const g = new THREE.Group()
  const trees = (g.userData.trees = makeTrees(low ? 1100 : 4200))
  g.add(makeTerrain(low), makeHouses(low ? 4200 : 9000), trees, makeTowersFar())
  const o = ortakoy()
  o.position.set(-338, 1.6, 92)
  const cm = bigMosque(1.15)
  cm.position.set(860, ground(860, -420) - 2, -420)
  cm.rotation.y = 0.5
  const hm = bigMosque(0.9)
  hm.position.set(-820, ground(-820, -260) - 2, -260)
  const ct = camlicaTower()
  ct.position.set(1010, ground(1010, -900) - 4, -900)
  const mt = maidenTower()
  mt.position.set(172, 0, 350)
  mt.rotation.y = -0.32
  g.add(o, cm, hm, ct, mt)
  return g
}
