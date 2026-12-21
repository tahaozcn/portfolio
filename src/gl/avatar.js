// Taha: önceki sitedeki avatarın aynısı (saç, sakal, AirPods, </> tişört); bu kez kulenin tepesinde oturuyor.
import * as THREE from 'three'
import { patch, clamp } from './common.js'

const C = { skin: '#d6a07a', hair: '#4a2f1f', beard: '#3f2819', iris: '#8a6a34', shirt: '#2b3038', jeans: '#33455f' }
const std = (color, roughness = 0.7, o = {}) => patch(new THREE.MeshStandardMaterial({ color, roughness, ...o }))
const damp = THREE.MathUtils.damp

const HAIRLINE = [[0, 0.6], [0.18, 0.6], [0.36, 0.34], [0.415, 0.02], [0.44, -0.06], [0.46, 0.1], [0.5, 0.17], [0.55, 0.13], [0.6, -0.12], [0.75, -0.3], [1, -0.38]]
const hairline = (t) => {
  for (let i = 1; i < HAIRLINE.length; i++) {
    const [t1, h1] = HAIRLINE[i]
    if (t <= t1) {
      const [t0, h0] = HAIRLINE[i - 1], k = (t - t0) / (t1 - t0)
      return h0 + (h1 - h0) * k * k * (3 - 2 * k)
    }
  }
  return -0.38
}
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

function hairGeometry() {
  const g = new THREE.SphereGeometry(1, 96, 72)
  const pos = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const a = Math.atan2(v.x, v.z), t = Math.abs(a) / Math.PI, h = hairline(t), u = v.y - h, top = Math.max(0, v.y)
    const front = (1 - sm(0.08, 0.3, t)) * sm(0.25, 0.7, v.z)
    const lift = front * sm(h - 0.02, h + 0.3, v.y)
    const base = 0.37 + 0.06 * top * top + 0.085 * lift + 0.006 * Math.sin(a * 7 + v.y * 9) * top
    const y = 0.055 * front * sm(0.45, 0.8, v.y) * sm(-0.05, 0.05, u)
    v.multiplyScalar(THREE.MathUtils.lerp(0.35, base, sm(-0.05, 0.05, u)))
    pos.setXYZ(i, v.x, v.y + y, v.z)
  }
  g.computeVertexNormals()
  return g
}
const canvas = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function makeAvatar(displayFont) {
  const root = new THREE.Group()
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = root) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const skin = std(C.skin, 0.62), shirt = std(C.shirt, 0.9), jeans = std(C.jeans, 0.95), white = std('#f2f2f0', 0.5), beard = std(C.beard, 1)

  // gövde
  const body = new THREE.Group()
  body.position.set(0, 0.9, -0.55)
  root.add(body)
  const torso = mesh(new THREE.LatheGeometry([[0.3, 0], [0.335, 0.12], [0.355, 0.35], [0.37, 0.55], [0.365, 0.66], [0.33, 0.74], [0.25, 0.81], [0.16, 0.855], [0.12, 0.87], [0.104, 0.876], [0, 0.88]].map(([r, y]) => new THREE.Vector2(r, y)), 40), shirt, 0, 0, 0, body)
  torso.scale.set(1.12, 1, 0.72)
  const print = canvas(256, 128, (x) => {
    x.font = displayFont(84); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#19ffc0'; x.fillText('</>', 128, 68)
  })
  const pm = mesh(new THREE.PlaneGeometry(0.17, 0.085), patch(new THREE.MeshBasicMaterial({ map: print, transparent: true, depthWrite: false })), 0.12, 0.62, 0.266, body)
  pm.rotation.set(-0.05, 0.28, 0)
  pm.castShadow = false
  mesh(new THREE.CylinderGeometry(0.092, 0.1, 0.18, 18), skin, 0, 1.84, -0.53)

  // bacaklar: kulenin kenarından sarkar
  mesh(new THREE.SphereGeometry(0.34, 24, 16), jeans, 0, 0.98, -0.52).scale.set(1.05, 0.52, 0.8)
  const shins = []
  for (const s of [-1, 1]) {
    const th = mesh(new THREE.CapsuleGeometry(0.135, 0.52, 8, 18), jeans, s * 0.19, 1.0, -0.2)
    th.rotation.set(Math.PI / 2 - 0.03, 0, -s * 0.05)
    const sh = new THREE.Group()
    sh.position.set(s * 0.21, 0.98, 0.13)
    root.add(sh)
    mesh(new THREE.CapsuleGeometry(0.115, 0.5, 8, 18), jeans, 0, -0.3, 0.02, sh)
    mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 14), skin, 0, -0.66, 0.02, sh)
    const shoe = mesh(new THREE.CapsuleGeometry(0.1, 0.19, 8, 16), white, 0, -0.76, 0.09, sh)
    shoe.rotation.x = Math.PI / 2
    shoe.scale.set(1, 1, 0.82)
    const sole = mesh(new THREE.CapsuleGeometry(0.102, 0.2, 6, 18), std('#19c998', 0.6), 0, -0.815, 0.09, sh)
    sole.rotation.x = Math.PI / 2
    sole.scale.set(1, 1, 0.42)
    shins.push(sh)
  }

  // dizüstü
  const lap = new THREE.Group()
  lap.position.set(0, 1.155, -0.02)
  root.add(lap)
  const alu = std('#aeb6bf', 0.32, { metalness: 0.7 })
  mesh(new THREE.BoxGeometry(0.66, 0.022, 0.44), alu, 0, 0, 0, lap)
  mesh(new THREE.BoxGeometry(0.58, 0.004, 0.2), std('#1a1e24', 0.8), 0, 0.013, -0.02, lap)
  const lid = new THREE.Group()
  lid.position.set(0, 0.01, 0.22)
  lid.rotation.x = 0.42
  lap.add(lid)
  mesh(new THREE.BoxGeometry(0.66, 0.43, 0.018), alu, 0, 0.215, 0, lid)
  const scr = mesh(new THREE.PlaneGeometry(0.62, 0.39), patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.1, 0.95) })), 0, 0.215, -0.011, lid)
  scr.rotation.y = Math.PI
  const mark = canvas(256, 128, (x) => { x.font = displayFont(92); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('T.Ö', 128, 66) })
  const lg = mesh(new THREE.PlaneGeometry(0.2, 0.1), patch(new THREE.MeshBasicMaterial({ map: mark, color: new THREE.Color(0.3, 2.2, 1.7), transparent: true, depthWrite: false })), 0, 0.215, 0.0105, lid)
  lg.castShadow = false
  const glow = new THREE.PointLight('#b8ffee', 0.1, 2.4, 2)
  glow.position.set(0, 1.5, 0.02)
  root.add(glow)

  // kollar: iki kemikli IK
  const L1 = 0.4, L2 = 0.47
  const UP = new THREE.Vector3(0, 1, 0)
  const place = (m, a, b) => { const d = b.clone().sub(a); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()) }
  const arms = [-1, 1].map((side) => {
    const S = new THREE.Vector3(side * 0.33, 1.64, -0.55)
    mesh(new THREE.SphereGeometry(0.09, 20, 20), shirt, S.x, S.y, S.z)
    return {
      side, S, H: new THREE.Vector3(side * 0.17, 1.2, -0.05), E: new THREE.Vector3(), pole: new THREE.Vector3(side, -0.8, -0.4),
      sleeve: mesh(new THREE.CylinderGeometry(0.09, 0.086, 1, 20), shirt), upper: mesh(new THREE.CylinderGeometry(0.068, 0.062, L1, 16), skin),
      elbow: mesh(new THREE.SphereGeometry(0.062, 14, 14), skin), fore: mesh(new THREE.CylinderGeometry(0.06, 0.05, L2, 16), skin),
      hand: (() => { const h = mesh(new THREE.SphereGeometry(0.075, 16, 16), skin); h.scale.set(1, 0.85, 1.15); return h })(),
    }
  })

  // kafa
  const head = new THREE.Group()
  head.position.set(0, 2.17, -0.5)
  root.add(head)
  const H = (g, m, x, y, z) => mesh(g, m, x, y, z, head)
  H(new THREE.SphereGeometry(0.36, 40, 32), skin)
  const strands = canvas(512, 512, (x) => {
    x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 1800; i++) {
      const a = Math.random() * 512, b = Math.random() * 512, l = 20 + Math.random() * 60
      x.strokeStyle = Math.random() < 0.6 ? `rgba(0,0,0,${0.12 + Math.random() * 0.2})` : `rgba(255,255,255,${0.15 + Math.random() * 0.25})`
      x.lineWidth = 0.6 + Math.random() * 1.2
      x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + (Math.random() - 0.5) * 14, b + l / 2, a + (Math.random() - 0.5) * 10, b + l); x.stroke()
    }
  })
  strands.wrapS = strands.wrapT = THREE.RepeatWrapping
  strands.repeat.set(3, 2)
  H(hairGeometry(), std(C.hair, 0.72, { map: strands }))
  for (const d of [-1, 1]) H(new THREE.SphereGeometry(0.08, 14, 14), skin, d * 0.355, -0.02, 0).scale.set(0.5, 1, 0.8)
  const eyes = new THREE.Group()
  eyes.position.set(0, 0.03, 0.3)
  head.add(eyes)
  const pupils = [-0.12, 0.12].map((x) => {
    const e = new THREE.Group()
    e.position.x = x
    eyes.add(e)
    mesh(new THREE.SphereGeometry(0.058, 18, 18), std('#f4f4f4', 0.3), 0, 0, 0, e)
    const p = new THREE.Group()
    p.position.z = 0.04
    e.add(p)
    mesh(new THREE.SphereGeometry(0.034, 20, 20), std(C.iris, 0.35), 0, 0, 0, p)
    mesh(new THREE.SphereGeometry(0.018, 16, 16), std('#0a0a0a', 0.2), 0, 0, 0.019, p)
    mesh(new THREE.SphereGeometry(0.006, 8, 8), patch(new THREE.MeshBasicMaterial({ color: '#fff' })), 0.01, 0.013, 0.036, p)
    return p
  })
  const cheek = std('#e08a72', 0.8, { transparent: true, opacity: 0.25, depthWrite: false })
  for (const d of [-1, 1]) {
    const b = H(new THREE.CapsuleGeometry(0.015, 0.075, 4, 10), beard, d * 0.12, 0.125, 0.325)
    b.rotation.set(-0.2, d * 0.3, Math.PI / 2 - d * 0.1)
    H(new THREE.SphereGeometry(0.05, 14, 14), cheek, d * 0.2, -0.05, 0.29).castShadow = false
    const m = H(new THREE.CapsuleGeometry(0.016, 0.05, 4, 10), beard, d * 0.038, -0.088, 0.348)
    m.rotation.set(0, d * 0.25, Math.PI / 2 + d * 0.22)
    const pod = new THREE.Group()
    pod.position.set(d * 0.372, -0.015, 0.035)
    pod.rotation.set(0.15, d * 0.35, d * -0.12)
    head.add(pod)
    mesh(new THREE.SphereGeometry(0.03, 18, 18), white, 0, 0, 0, pod)
    mesh(new THREE.CapsuleGeometry(0.0095, 0.05, 6, 12), white, d * 0.004, -0.045, 0.012, pod).rotation.x = 0.18
  }
  H(new THREE.SphereGeometry(0.035, 14, 14), std('#c98f69', 0.6), 0, -0.035, 0.355)
  const stub = canvas(256, 256, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#000'); g.addColorStop(0.22, '#000'); g.addColorStop(0.5, '#a8a8a8'); g.addColorStop(1, '#d8d8d8')
    x.fillStyle = g; x.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 2600; i++) { const y = 40 + Math.random() * 216; x.fillStyle = `rgba(255,255,255,${0.25 * Math.min(1, (y - 40) / 120)})`; x.fillRect(Math.random() * 256, y, 1.5, 1.5) }
  }, false)
  H(new THREE.SphereGeometry(0.363, 48, 48, Math.PI / 2 - 1.55, 3.1, Math.PI * 0.5, Math.PI * 0.47), std(C.beard, 1, { transparent: true, alphaMap: stub, depthWrite: false })).castShadow = false
  H(new THREE.TorusGeometry(0.05, 0.011, 8, 24, Math.PI), std('#8a4534', 0.6), 0, -0.13, 0.337).rotation.set(-0.2, 0, Math.PI)

  const goal = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), mid = new THREE.Vector3()
  let blinkAt = 2.5
  const api = {
    group: root,
    head,
    waveUntil: 0,
    update(t, dt, ptr) {
      const waving = t < api.waveUntil
      head.rotation.y = damp(head.rotation.y, clamp(ptr.x, -1, 1) * 0.5, 6, dt)
      head.rotation.x = damp(head.rotation.x, -clamp(ptr.y, -1, 1) * 0.24 + (waving ? -0.05 : 0.06), 6, dt)
      head.rotation.z = Math.sin(t * 0.8) * 0.03
      for (const p of pupils) { p.position.x = damp(p.position.x, ptr.x * 0.022, 10, dt); p.position.y = damp(p.position.y, ptr.y * 0.018, 10, dt) }
      if (t > blinkAt + 0.13) blinkAt = t + 2.2 + ((t * 7.3) % 3)
      eyes.scale.y = damp(eyes.scale.y, t > blinkAt ? 0.08 : 1, 30, dt)
      body.scale.y = 1.02 + Math.sin(t * 1.6) * 0.012
      shins[0].rotation.x = 0.12 + Math.sin(t * 1.15) * 0.2
      shins[1].rotation.x = 0.1 + Math.sin(t * 1.15 + 1.9) * 0.2
      for (const a of arms) {
        if (a.side < 0 && waving) goal.set(-0.72 + Math.sin(t * 11) * 0.11, 2.3, -0.32)
        else goal.set(a.side * 0.16 + Math.sin(t * 2.1 + a.side) * 0.02, 1.215 + Math.abs(Math.sin(t * 9 + a.side)) * 0.022, -0.06)
        a.H.x = damp(a.H.x, goal.x, 9, dt); a.H.y = damp(a.H.y, goal.y, 9, dt); a.H.z = damp(a.H.z, goal.z, 9, dt)
        d.subVectors(a.H, a.S)
        const dist = Math.min(d.length(), L1 + L2 - 0.002)
        d.normalize()
        const hand = a.S.clone().addScaledVector(d, dist)
        const q = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist)
        n.copy(a.pole).addScaledVector(d, -a.pole.dot(d)).normalize()
        a.E.copy(a.S).addScaledVector(d, q).addScaledVector(n, Math.sqrt(Math.max(0, L1 * L1 - q * q)))
        place(a.upper, a.S, a.E)
        mid.lerpVectors(a.S, a.E, 0.42)
        place(a.sleeve, a.S, mid)
        a.sleeve.scale.y = a.S.distanceTo(mid)
        place(a.fore, a.E, hand)
        a.elbow.position.copy(a.E)
        a.hand.position.copy(hand)
      }
    },
  }
  return api
}
