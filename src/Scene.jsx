import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Float, Html, PerformanceMonitor, RoundedBox, Sparkles } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { world, say, wave, isNight } from './world.js'
import { quips } from './content.js'

const C = {
  bg: '#050505',
  l1: '#0f0f0f',
  l2: '#141414',
  l3: '#1a1a1a',
  mint: '#00ffc8',
  orange: '#ff4400',
  skin: '#d6a07a',
  hair: '#4a2f1f', // kahverengi
  beard: '#3f2819',
  iris: '#8a6a34', // ela
  shirt: '#2b3038', // koyu antrasit tişört
}

const damp = THREE.MathUtils.damp
// Geliştirirken ?face (önden) ve ?side (yandan) ile avatara yakın çekim
const view = import.meta.env.DEV ? (location.search.includes('side') ? 'side' : location.search.includes('face') ? 'face' : null) : null
const CAMS = {
  face: { pos: [0.3, 2.1, 3.4], look: [0, 1.75, -0.4] },
  side: { pos: [3.2, 2.2, -0.3], look: [0, 2.05, -0.5] },
}
const closeUp = view ? CAMS[view] : null
// İmleç tüm sayfada izlenir; sahne dışındayken değerler büyür, sınırla.
const ptr = (p) => ({ x: THREE.MathUtils.clamp(p.x, -1.3, 1), y: THREE.MathUtils.clamp(p.y, -1, 1) })

/* ---------- Monitör ekranı: canvas'a çizilen terminal ---------- */
function useScreenTexture() {
  const { canvas, ctx, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 320
    const ctx = canvas.getContext('2d')
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return { canvas, ctx, texture }
  }, [])

  const state = useRef({ last: 0, key: '', chars: 0 })

  const idle = useMemo(
    () => [
      '$ whoami',
      'taha · systems / network / cloud',
      '$ uptime',
      'coffee: 2 · tickets: 0',
      '$ ping portfolio',
      '64 bytes: time=8ms',
    ],
    []
  )

  const draw = (now) => {
    const s = state.current
    if (now - s.last < 60) return
    s.last = now

    const p = world.hoverProject
    const lines = p ? p.screen : world.section === 'contact' ? ['$ say hello', '→ links on the left', '', 'waiting…'] : idle
    const key = p ? p.id : world.section === 'contact' ? 'contact' : 'idle'
    if (key !== s.key) {
      s.key = key
      s.chars = 0
    }
    const total = lines.join('\n').length
    s.chars = Math.min(total + 40, s.chars + (p ? 3 : 1))
    if (!p && key === 'idle' && s.chars >= total + 40) s.chars = 0 // döngü

    ctx.fillStyle = '#050505'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // ince tarama çizgileri
    ctx.fillStyle = 'rgba(255,255,255,0.025)'
    for (let y = 0; y < canvas.height; y += 4) ctx.fillRect(0, y, canvas.width, 1)

    ctx.font = '22px "Fragment Mono", monospace'
    ctx.fillStyle = '#666'
    ctx.fillText(p ? p.title.toLowerCase() : 'taha@portfolio', 24, 40)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fillRect(24, 54, canvas.width - 48, 1)

    let left = s.chars
    let y = 96
    for (const line of lines) {
      if (left <= 0) break
      const shown = line.slice(0, left)
      left -= line.length + 1
      ctx.fillStyle = line.startsWith('$') ? '#00ffc8' : line.startsWith('→') ? '#ff4400' : '#e0e0e0'
      ctx.fillText(shown, 24, y)
      y += 38
    }
    if (Math.floor(now / 500) % 2 === 0) {
      ctx.fillStyle = '#00ffc8'
      ctx.fillRect(24, y - 24, 12, 26)
    }
    texture.needsUpdate = true
  }

  return { texture, draw }
}

/* ---------- Kol: omuz → dirsek → el, iki kemikli IK ---------- */
const UP = new THREE.Vector3(0, 1, 0)
const L1 = 0.4 // üst kol
const L2 = 0.47 // ön kol

function place(mesh, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a)
  mesh.position.copy(a).addScaledVector(dir, 0.5)
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize())
}

function Arm({ side, shoulder, getTarget, shirt, skin }) {
  const upper = useRef()
  const sleeve = useRef()
  const fore = useRef()
  const elbow = useRef()
  const hand = useRef()
  const v = useMemo(
    () => ({ S: new THREE.Vector3(...shoulder), H: new THREE.Vector3(), E: new THREE.Vector3(), d: new THREE.Vector3(), n: new THREE.Vector3(), pole: new THREE.Vector3(side * 1, -0.8, -0.4), mid: new THREE.Vector3() }),
    [side, shoulder]
  )

  useFrame((state, dt) => {
    const { S, H, E, d, n, pole, mid } = v
    const goal = getTarget(state, side)
    if (!v.ready) {
      H.copy(goal)
      v.ready = true
    }
    H.x = damp(H.x, goal.x, 10, dt)
    H.y = damp(H.y, goal.y, 10, dt)
    H.z = damp(H.z, goal.z, 10, dt)

    d.subVectors(H, S)
    let dist = d.length()
    const max = L1 + L2 - 0.002
    if (dist > max) {
      d.setLength(max)
      H.copy(S).add(d)
      dist = max
    }
    d.normalize()
    const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist)
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a))
    n.copy(pole).addScaledVector(d, -pole.dot(d)).normalize()
    E.copy(S).addScaledVector(d, a).addScaledVector(n, h)

    place(upper.current, S, E)
    mid.lerpVectors(S, E, 0.42)
    place(sleeve.current, S, mid)
    sleeve.current.scale.y = S.distanceTo(mid)
    place(fore.current, E, H)
    elbow.current.position.copy(E)
    hand.current.position.copy(H)
  })

  return (
    <group>
      <mesh position={shoulder} castShadow>
        <sphereGeometry args={[0.09, 20, 20]} />
        {shirt}
      </mesh>
      <mesh ref={sleeve} castShadow>
        <cylinderGeometry args={[0.09, 0.086, 1, 20]} />
        {shirt}
      </mesh>
      <mesh ref={upper} castShadow scale={[1, 1, 1]}>
        <cylinderGeometry args={[0.068, 0.062, L1, 16]} />
        {skin}
      </mesh>
      <mesh ref={elbow}>
        <sphereGeometry args={[0.062, 14, 14]} />
        {skin}
      </mesh>
      <mesh ref={fore} castShadow>
        <cylinderGeometry args={[0.06, 0.05, L2, 16]} />
        {skin}
      </mesh>
      <mesh ref={hand} castShadow scale={[1, 0.75, 1.15]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        {skin}
      </mesh>
    </group>
  )
}

function useStubble() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 256
    const ctx = c.getContext('2d')
    // üst kenar (yanak/burun altı) şeffaf, çene tarafı dolu
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#000')
    g.addColorStop(0.22, '#000')
    g.addColorStop(0.5, '#808080')
    g.addColorStop(1, '#b4b4b4')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
    // kıl noktaları
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * 256
      const y = 40 + Math.random() * 216
      const k = Math.min(1, (y - 40) / 120)
      ctx.fillStyle = `rgba(255,255,255,${0.25 * k})`
      ctx.fillRect(x, y, 1.5, 1.5)
    }
    const t = new THREE.CanvasTexture(c)
    return t
  }, [])
}

// Saç çizgisi: (t, y) noktaları; t 0 = ön, 0.5 = kulak, 1 = arka
const HAIRLINE = [
  [0, 0.6], [0.18, 0.6], [0.36, 0.34], // alın → şakak
  [0.415, 0.02], [0.44, -0.06], // kulak önünde favori
  [0.46, 0.1], [0.5, 0.17], [0.55, 0.13], // kulağın üstünden geçer
  [0.6, -0.12], [0.75, -0.3], [1, -0.38], // kulak arkası → ense
]
function hairline(t) {
  for (let i = 1; i < HAIRLINE.length; i++) {
    const [t1, h1] = HAIRLINE[i]
    if (t <= t1) {
      const [t0, h0] = HAIRLINE[i - 1]
      const k = (t - t0) / (t1 - t0)
      return h0 + (h1 - h0) * k * k * (3 - 2 * k)
    }
  }
  return HAIRLINE[HAIRLINE.length - 1][1]
}

// Saç kabuğu: kafayı saran küre, saç çizgisinin altındaki noktalar deri içine çekilir.
// Böylece kenar düz bir kesik yerine kafanın etrafında yumuşak bir çizgi olur.
function useHairGeometry() {
  return useMemo(() => {
    const g = new THREE.SphereGeometry(1, 96, 72)
    const pos = g.attributes.position
    const v = new THREE.Vector3()
    const sm = (e0, e1, x) => {
      const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
      return t * t * (3 - 2 * t)
    }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i) // birim küre
      const a = Math.atan2(v.x, v.z) // 0 = ön, ±π = arka
      const t = Math.abs(a) / Math.PI
      // saç çizgisi yüksekliği (birim küre, y): öndeki alından arkadaki enseye.
      // Kulak t≈0.5'te; saç kulağın hemen üstünden geçer, önünde favori iner,
      // arkasından enseye dolanır. Böylece kulakla saç arasında boşluk kalmaz.
      const h = hairline(t)
      const u = v.y - h
      const top = Math.max(0, v.y)
      // ön saç: alından yukarı ve öne kalkan kabarıklık (quiff)
      // yalnız alnın üstü: öne bakan noktalar (z büyük), tepe hariç
      const front = (1 - sm(0.08, 0.3, t)) * sm(0.25, 0.7, v.z)
      const lift = front * sm(h - 0.02, h + 0.3, v.y)
      const lump = 0.006 * Math.sin(a * 7 + v.y * 9) * top
      const base = 0.37 + 0.06 * top * top + 0.085 * lift + lump
      const r = THREE.MathUtils.lerp(0.35, base, sm(-0.05, 0.05, u))
      const yLift = 0.055 * front * sm(0.45, 0.8, v.y) * sm(-0.05, 0.05, u)
      v.multiplyScalar(r)
      pos.setXYZ(i, v.x, v.y + yLift, v.z)
    }
    g.computeVertexNormals()
    return g
  }, [])
}

// Saça tel tel doku: açık zemin üstüne ince koyu ve açık çizgiler (renk ile çarpılır)
function useHairTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 512
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#d8d8d8'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * 512
      const y = Math.random() * 512
      const len = 20 + Math.random() * 60
      const dark = Math.random() < 0.6
      ctx.strokeStyle = dark ? `rgba(0,0,0,${0.12 + Math.random() * 0.2})` : `rgba(255,255,255,${0.15 + Math.random() * 0.25})`
      ctx.lineWidth = 0.6 + Math.random() * 1.2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 14, y + len / 2, x + (Math.random() - 0.5) * 10, y + len)
      ctx.stroke()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 2)
    return t
  }, [])
}

function useShirtPrint() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 128
    const ctx = c.getContext('2d')
    ctx.font = '700 84px "Fragment Mono", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#00ffc8'
    ctx.fillText('</>', 128, 68)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
}

const MOUSE = { x: 0.56, z: 0.06 } // masadaki mouse'un dinlenme yeri

/* ---------- Avatar ---------- */
function Avatar({ monitorPos }) {
  const head = useRef()
  const eyes = useRef()
  const pupils = useRef([])
  const body = useRef()
  const print = useShirtPrint()
  const stubble = useStubble()
  const hairTex = useHairTexture()
  const hairGeo = useHairGeometry()
  const torsoGeo = useMemo(() => {
    const pts = [
      [0.3, 0], [0.335, 0.12], [0.355, 0.35], [0.37, 0.55], [0.365, 0.66],
      [0.33, 0.74], [0.25, 0.81], [0.16, 0.855], [0.12, 0.87], [0.104, 0.876], [0.0, 0.88],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    const g = new THREE.LatheGeometry(pts, 40)
    g.computeVertexNormals()
    return g
  }, [])
  // Kolların el hedefi: klavyede yazar, sağ el sallar
  const goal = useMemo(() => new THREE.Vector3(), [])
  const getTarget = (state, side) => {
    const t = state.clock.elapsedTime
    const now = performance.now()
    if (side > 0 && now < world.waveUntil) {
      return goal.set(0.62 + Math.sin(t * 13) * 0.1, 2.38, -0.3)
    }
    const busy = world.hoverProject ? 1 : 0.35
    if (side > 0) {
      // sağ el mouse'u gezdirir; mouse da elle birlikte kayar
      const mx = MOUSE.x + Math.sin(t * 0.9) * 0.03 * busy + Math.sin(t * 4.3) * 0.012 * busy
      const mz = MOUSE.z + Math.cos(t * 0.7) * 0.025 * busy
      world.mouse.x = mx
      world.mouse.z = mz
      return goal.set(mx + 0.01, 1.16, mz - 0.065)
    }
    const bob = Math.abs(Math.sin(t * 11 + side)) * 0.035 * busy
    return goal.set(-0.2, 1.17 + bob, 0.02)
  }
  const blink = useRef({ next: 2500, until: 0 })
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dt) => {
    const now = performance.now()
    const t = state.clock.elapsedTime

    // Nereye bakıyor: proje üstündeyse monitöre, değilse imlece
    let yaw, pitch
    if (world.hoverProject) {
      target.copy(monitorPos)
      const headWorld = new THREE.Vector3(0, 2.17, -0.5)
      const d = target.sub(headWorld)
      yaw = Math.atan2(d.x, d.z)
      pitch = -Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.6
    } else {
      const p = ptr(state.pointer)
      yaw = p.x * 0.55
      pitch = -p.y * 0.25
    }
    head.current.rotation.y = damp(head.current.rotation.y, yaw, 6, dt)
    head.current.rotation.x = damp(head.current.rotation.x, pitch, 6, dt)
    head.current.rotation.z = Math.sin(t * 0.8) * 0.03

    // Göz bebekleri
    const pp = ptr(state.pointer)
    const px = world.hoverProject ? -0.02 : pp.x * 0.022
    const py = world.hoverProject ? -0.01 : pp.y * 0.018
    for (const p of pupils.current) {
      if (!p) continue
      p.position.x = damp(p.position.x, px, 10, dt)
      p.position.y = damp(p.position.y, py, 10, dt)
    }

    // Göz kırpma
    const b = blink.current
    if (now > b.next) {
      b.until = now + 130
      b.next = now + 2200 + Math.random() * 3200
    }
    eyes.current.scale.y = damp(eyes.current.scale.y, now < b.until ? 0.08 : 1, 30, dt)

    // Nefes
    body.current.scale.y = 1.02 + Math.sin(t * 1.6) * 0.012

  })

  const skin = <meshStandardMaterial color={C.skin} roughness={0.65} />
  const hair = <meshStandardMaterial color={C.hair} map={hairTex} roughness={0.72} />
  const shirt = <meshStandardMaterial color={C.shirt} roughness={0.9} />

  return (
    <group>
      {/* Gövde: tişört. Yandan profil döndürülerek yapıldı: bel → göğüs → eğimli omuz → yaka */}
      <group ref={body} position={[0, 0.9, -0.55]}>
        <mesh castShadow geometry={torsoGeo} scale={[1.12, 1, 0.72]}>
          {shirt}
        </mesh>
        {/* göğüs baskısı */}
        <mesh position={[0.12, 0.6, 0.262]} rotation={[-0.05, 0.28, 0]}>
          <planeGeometry args={[0.15, 0.075]} />
          <meshBasicMaterial map={print} transparent toneMapped={false} />
        </mesh>
      </group>
      {/* boyun */}
      <mesh position={[0, 1.84, -0.53]}>
        <cylinderGeometry args={[0.092, 0.1, 0.18, 18]} />
        {skin}
      </mesh>

      <Arm side={-1} shoulder={[-0.33, 1.64, -0.55]} getTarget={getTarget} shirt={shirt} skin={skin} />
      <Arm side={1} shoulder={[0.33, 1.64, -0.55]} getTarget={getTarget} shirt={shirt} skin={skin} />

      {/* Kafa */}
      <group ref={head} position={[0, 2.17, -0.5]}>
        <mesh castShadow>
          <sphereGeometry args={[0.36, 32, 32]} />
          {skin}
        </mesh>
        {/* saç: tek parça kabuk; saç çizgisi alında yüksek, kulak üstünden enseye yumuşakça iner */}
        <mesh geometry={hairGeo} castShadow>
          {hair}
        </mesh>
        {/* kulaklar */}
        <mesh position={[-0.355, -0.02, 0]} scale={[0.5, 1, 0.8]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          {skin}
        </mesh>
        <mesh position={[0.355, -0.02, 0]} scale={[0.5, 1, 0.8]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          {skin}
        </mesh>
        {/* gözler */}
        <group ref={eyes} position={[0, 0.03, 0.3]}>
          {[-0.12, 0.12].map((x, i) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh>
                <sphereGeometry args={[0.058, 16, 16]} />
                <meshStandardMaterial color="#f4f4f4" roughness={0.3} />
              </mesh>
              <group ref={(el) => (pupils.current[i] = el)} position={[0, 0, 0.04]}>
                {/* ela iris */}
                <mesh>
                  <sphereGeometry args={[0.034, 20, 20]} />
                  <meshStandardMaterial color={C.iris} roughness={0.35} />
                </mesh>
                <mesh position={[0, 0, 0.012]}>
                  <sphereGeometry args={[0.025, 16, 16]} />
                  <meshStandardMaterial color="#6f7a3e" roughness={0.35} transparent opacity={0.45} />
                </mesh>
                <mesh position={[0, 0, 0.02]}>
                  <sphereGeometry args={[0.016, 16, 16]} />
                  <meshStandardMaterial color="#0a0a0a" roughness={0.2} />
                </mesh>
                <mesh position={[0.01, 0.012, 0.034]}>
                  <sphereGeometry args={[0.005, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            </group>
          ))}
        </group>
        {/* kaşlar */}
        {[-1, 1].map((d) => (
          <mesh key={d} position={[d * 0.12, 0.125, 0.325]} rotation={[-0.2, d * 0.3, Math.PI / 2 - d * 0.1]}>
            <capsuleGeometry args={[0.015, 0.075, 4, 10]} />
            <meshStandardMaterial color={C.beard} roughness={1} />
          </mesh>
        ))}
        {/* yanak kızarıklığı */}
        {[-1, 1].map((d) => (
          <mesh key={`c${d}`} position={[d * 0.2, -0.05, 0.29]}>
            <sphereGeometry args={[0.05, 14, 14]} />
            <meshStandardMaterial color="#e08a72" transparent opacity={0.25} depthWrite={false} />
          </mesh>
        ))}
        {/* burun */}
        <mesh position={[0, -0.035, 0.355]}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial color="#c98f69" roughness={0.6} />
        </mesh>
        {/* kirli sakal: alt yüzü saran yarı saydam kabuk */}
        {/* kirli sakal: yukarıdan aşağı koyulaşan, noktalı doku */}
        <mesh>
          <sphereGeometry args={[0.363, 48, 48, Math.PI / 2 - 1.55, 3.1, Math.PI * 0.5, Math.PI * 0.47]} />
          <meshStandardMaterial color={C.beard} roughness={1} transparent alphaMap={stubble} depthWrite={false} />
        </mesh>
        {/* bıyık */}
        {[-1, 1].map((d) => (
          <mesh key={d} position={[d * 0.038, -0.088, 0.348]} rotation={[0, d * 0.25, Math.PI / 2 + d * 0.22]}>
            <capsuleGeometry args={[0.016, 0.05, 4, 10]} />
            <meshStandardMaterial color={C.beard} roughness={1} />
          </mesh>
        ))}
        {/* gülümseme */}
        <mesh position={[0, -0.13, 0.337]} rotation={[-0.2, 0, Math.PI]}>
          <torusGeometry args={[0.05, 0.011, 8, 24, Math.PI]} />
          <meshStandardMaterial color="#8a4534" />
        </mesh>
        {/* AirPods: kulakta beyaz kulaklık + aşağı inen sap */}
        {[-1, 1].map((d) => (
          <group key={d} position={[d * 0.372, -0.015, 0.035]} rotation={[0.15, d * 0.35, d * -0.12]}>
            <mesh>
              <sphereGeometry args={[0.03, 20, 20]} />
              <meshStandardMaterial color="#f7f7f7" roughness={0.18} metalness={0.05} />
            </mesh>
            <mesh position={[d * 0.004, -0.045, 0.012]} rotation={[0.18, 0, 0]}>
              <capsuleGeometry args={[0.0095, 0.05, 6, 12]} />
              <meshStandardMaterial color="#f7f7f7" roughness={0.18} metalness={0.05} />
            </mesh>
            <mesh position={[d * 0.004, -0.078, 0.018]}>
              <sphereGeometry args={[0.0065, 10, 10]} />
              <meshStandardMaterial color="#c9c9c9" roughness={0.3} metalness={0.6} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/* ---------- Masadaki telefon: kilit ekranı, ara sıra bildirim gelir ---------- */
function Phone({ position, rotation }) {
  const screen = useRef()
  const { texture, draw } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 180
    c.height = 360
    const ctx = c.getContext('2d')
    const texture = new THREE.CanvasTexture(c)
    texture.colorSpace = THREE.SRGBColorSpace
    const draw = (notify) => {
      const g = ctx.createLinearGradient(0, 0, 0, 360)
      g.addColorStop(0, '#1f7a6a')
      g.addColorStop(0.6, '#0e2f2a')
      g.addColorStop(1, '#070d0c')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 180, 360)
      const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(new Date())
      ctx.fillStyle = '#fafafa'
      ctx.textAlign = 'center'
      ctx.font = '700 54px Inter, sans-serif'
      ctx.fillText(time, 90, 100)
      ctx.font = '13px "Fragment Mono", monospace'
      ctx.fillStyle = '#999'
      ctx.fillText('istanbul', 90, 116)
      if (notify) {
        ctx.fillStyle = 'rgba(255,255,255,0.1)'
        ctx.beginPath()
        ctx.roundRect(14, 150, 152, 54, 12)
        ctx.fill()
        ctx.fillStyle = '#00ffc8'
        ctx.beginPath()
        ctx.arc(34, 177, 8, 0, Math.PI * 2)
        ctx.fill()
        ctx.textAlign = 'left'
        ctx.fillStyle = '#fafafa'
        ctx.font = '600 13px Inter, sans-serif'
        ctx.fillText('build passed ✓', 50, 172)
        ctx.fillStyle = '#999'
        ctx.font = '11px Inter, sans-serif'
        ctx.fillText('main · 42s', 50, 190)
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)'
      ctx.fillRect(65, 340, 50, 4)
      texture.needsUpdate = true
    }
    draw(false)
    return { texture, draw }
  }, [])
  const st = useRef({ next: 4000, until: 0, on: false })

  useFrame(() => {
    const now = performance.now()
    const k = st.current
    if (now > k.next) {
      k.until = now + 3500
      k.next = now + 11000 + Math.random() * 6000
    }
    const on = now < k.until
    if (on !== k.on) {
      k.on = on
      draw(on)
    }
    const m = screen.current.material
    m.color.setScalar(damp(m.color.r, on ? 1.15 : 0.75, 6, 1 / 60))
  })

  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.12, 0.012, 0.24]} radius={0.005} castShadow>
        <meshStandardMaterial color="#1b1b1d" roughness={0.3} metalness={0.6} />
      </RoundedBox>
      <mesh ref={screen} position={[0, 0.0075, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.108, 0.224]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------- Masa ve etrafı ---------- */
function Desk({ night }) {
  const { texture, draw } = useScreenTexture()
  const leds = useRef([])
  const steam = useRef([])
  const mouse = useRef()
  const monitorPos = useMemo(() => new THREE.Vector3(-0.8, 1.45, 0.15), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    draw(performance.now())
    leds.current.forEach((m, i) => {
      if (!m) return
      const on = Math.sin(t * (2 + i * 1.7) + i) > (i === 3 ? 0.85 : -0.2)
      m.material.emissiveIntensity = on ? 2.2 : 0.15
    })
    if (mouse.current) {
      mouse.current.position.x = world.mouse.x
      mouse.current.position.z = world.mouse.z
    }
    steam.current.forEach((m, i) => {
      if (!m) return
      const k = (t * 0.35 + i / 3) % 1
      m.position.y = 1.2 + k * 0.45
      m.position.x = 0.98 + Math.sin(t * 2 + i * 2) * 0.03
      m.material.opacity = Math.sin(k * Math.PI) * 0.25
      m.scale.setScalar(0.5 + k)
    })
  })

  const dark = <meshStandardMaterial color={C.l3} roughness={0.7} />

  return (
    <group>
      <Avatar monitorPos={monitorPos} />

      {/* sandalye sırtı */}
      <RoundedBox args={[0.8, 0.9, 0.1]} radius={0.05} position={[0, 1.35, -1.0]}>
        <meshStandardMaterial color="#101010" roughness={0.8} />
      </RoundedBox>

      {/* masa */}
      <RoundedBox args={[2.6, 0.08, 1.2]} radius={0.03} position={[0, 1.04, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1c1c1c" roughness={0.55} />
      </RoundedBox>
      {[[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.55, z]}>
          <boxGeometry args={[0.05, 0.9, 0.05]} />
          {dark}
        </mesh>
      ))}

      {/* klavye */}
      <RoundedBox args={[0.8, 0.035, 0.26]} radius={0.01} position={[-0.1, 1.1, 0.08]}>
        <meshStandardMaterial color="#0d0d0d" roughness={0.5} />
      </RoundedBox>
      <mesh position={[-0.1, 1.12, 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.72, 0.2]} />
        <meshStandardMaterial color={C.mint} emissive={C.mint} emissiveIntensity={0.08} transparent opacity={0.25} />
      </mesh>

      {/* monitör: avatar ile kameranın arasına açılı */}
      <group position={monitorPos} rotation={[0, 0.62, 0]}>
        <RoundedBox args={[1.05, 0.68, 0.05]} radius={0.02}>
          <meshStandardMaterial color="#0b0b0b" roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0, 0.027]}>
          <planeGeometry args={[0.98, 0.61]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.44, -0.02]}>
          <boxGeometry args={[0.06, 0.25, 0.04]} />
          {dark}
        </mesh>
        <mesh position={[0, -0.56, 0]}>
          <boxGeometry args={[0.32, 0.02, 0.2]} />
          {dark}
        </mesh>
        <pointLight color={C.mint} intensity={1.2} distance={2} position={[0, 0, 0.4]} />
      </group>

      {/* telefon: masanın sol önünde */}
      <group position={[-0.42, 1.08, 0.36]} rotation={[0, 0.3, 0]}>
        {/* stand */}
        <mesh position={[0, 0.05, -0.05]} rotation={[-0.35, 0, 0]}>
          <boxGeometry args={[0.09, 0.1, 0.02]} />
          <meshStandardMaterial color="#202020" roughness={0.5} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.006, 0.0]}>
          <boxGeometry args={[0.1, 0.012, 0.1]} />
          <meshStandardMaterial color="#202020" roughness={0.5} metalness={0.4} />
        </mesh>
        <Phone position={[0, 0.125, 0.0]} rotation={[1.22, 0, 0]} />
      </group>

      {/* mouse pad + mouse */}
      <RoundedBox args={[0.36, 0.008, 0.3]} radius={0.004} position={[MOUSE.x, 1.084, MOUSE.z + 0.02]}>
        <meshStandardMaterial color="#0c0c0c" roughness={0.95} />
      </RoundedBox>
      <group ref={mouse} position={[MOUSE.x, 1.1, MOUSE.z]}>
        <mesh castShadow scale={[0.66, 0.36, 1.08]}>
          <sphereGeometry args={[0.08, 28, 28]} />
          <meshStandardMaterial color="#eeeeee" roughness={0.22} metalness={0.05} />
        </mesh>
        {/* sol-sağ tuş ayrımı */}
        <mesh position={[0, 0.026, 0.045]} rotation={[-0.35, 0, 0]}>
          <boxGeometry args={[0.003, 0.004, 0.05]} />
          <meshStandardMaterial color="#9a9a9a" />
        </mesh>
        <mesh position={[0, 0.027, 0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.008, 0.008, 0.006, 12]} />
          <meshStandardMaterial color={C.mint} emissive={C.mint} emissiveIntensity={2.5} toneMapped={false} />
        </mesh>
      </group>

      {/* kupa ve buhar */}
      <group position={[0.98, 1.16, 0.22]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.08, 0.07, 0.17, 24]} />
          <meshStandardMaterial color="#e9e9e9" roughness={0.4} />
        </mesh>
        <mesh position={[0.085, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.045, 0.014, 8, 16]} />
          <meshStandardMaterial color="#e9e9e9" roughness={0.4} />
        </mesh>
      </group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => (steam.current[i] = el)} position={[0.98, 1.3, 0.22]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}

      {/* bitki */}
      <group position={[1.05, 1.08, -0.35]}>
        <mesh>
          <cylinderGeometry args={[0.1, 0.08, 0.18, 20]} />
          <meshStandardMaterial color="#2a2a2a" roughness={0.9} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos(i * 1.3) * 0.06, 0.22 + i * 0.03, Math.sin(i * 1.3) * 0.06]} rotation={[Math.cos(i) * 0.6, i, Math.sin(i) * 0.6]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial color={i % 2 ? '#1f7a5c' : '#2c9c74'} roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* masa lambası: gece yanar */}
      <group position={[-1.1, 1.08, -0.4]}>
        <mesh>
          <cylinderGeometry args={[0.1, 0.12, 0.03, 20]} />
          {dark}
        </mesh>
        <mesh position={[0.08, 0.25, 0.05]} rotation={[0.2, 0, -0.35]}>
          <cylinderGeometry args={[0.012, 0.012, 0.5]} />
          {dark}
        </mesh>
        <mesh position={[0.2, 0.48, 0.12]} rotation={[0.6, 0, -0.9]}>
          <coneGeometry args={[0.1, 0.14, 20, 1, true]} />
          <meshStandardMaterial color={C.l3} side={THREE.DoubleSide} emissive={C.orange} emissiveIntensity={night ? 0.4 : 0} />
        </mesh>
        {night && <pointLight color="#ff8a4c" intensity={3} distance={3} position={[0.25, 0.4, 0.2]} />}
      </group>

      {/* mini sunucu kulesi: küçük network selamı */}
      <group position={[1.55, 0.58, -0.85]}>
        <RoundedBox args={[0.42, 0.9, 0.5]} radius={0.03} castShadow>
          <meshStandardMaterial color="#0c0c0c" roughness={0.5} metalness={0.3} />
        </RoundedBox>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} ref={(el) => (leds.current[i] = el)} position={[-0.12 + (i % 2) * 0.08, 0.3 - Math.floor(i / 2) * 0.14, 0.252]}>
            <boxGeometry args={[0.035, 0.035, 0.01]} />
            <meshStandardMaterial color={i === 3 ? C.orange : C.mint} emissive={i === 3 ? C.orange : C.mint} />
          </mesh>
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={`v${i}`} position={[0.08, 0.3 - i * 0.12, 0.252]}>
            <boxGeometry args={[0.14, 0.012, 0.005]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ---------- Konuşma balonu ---------- */
function Bubble() {
  const [text, setText] = useState(null)
  useFrame(() => {
    const show = performance.now() < world.bubbleUntil ? world.bubble : null
    if (show !== text) setText(show)
  })
  return (
    <Html position={[0.25, 2.75, -0.5]} center zIndexRange={[10, 0]}>
      <div className={`bubble ${text ? 'is-on' : ''}`}>{text}</div>
    </Html>
  )
}

/* ---------- Sahne kökü ---------- */
function Rig({ children }) {
  const g = useRef()
  useFrame((state, dt) => {
    // imleçle hafif parallax + bölüme göre çerçeve
    const sec = world.section
    const baseY = sec === 'work' ? 0.35 : sec === 'contact' ? -0.35 : 0
    const p = ptr(state.pointer)
    g.current.rotation.y = damp(g.current.rotation.y, baseY + p.x * 0.12, 3, dt)
    g.current.rotation.x = damp(g.current.rotation.x, -p.y * 0.04, 3, dt)
  })
  return <group ref={g}>{children}</group>
}

const small = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches

// Sahne ekranda değilse ya da sekme gizliyse çizimi durdurur (pil ve fan için).
function useVisible() {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const stage = document.querySelector('.stage')
    let inView = true
    const update = () => setVisible(inView && !document.hidden)
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting
      update()
    })
    if (stage) io.observe(stage)
    document.addEventListener('visibilitychange', update)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return visible
}

export default function Scene() {
  const [night] = useState(isNight)
  const clicks = useRef(0)
  const visible = useVisible()
  const [dpr, setDpr] = useState(small ? 1.25 : 1.75)
  const [lowFx, setLowFx] = useState(small)

  useEffect(() => {
    const t = setTimeout(() => {
      wave()
      say(night ? 'Gece vardiyası… ☕ Selam!' : 'Selam! Ben Taha 👋', 3200)
    }, 900)
    return () => clearTimeout(t)
  }, [night])

  const onAvatarClick = (e) => {
    e.stopPropagation()
    wave()
    say(quips[clicks.current % quips.length])
    clicks.current += 1
  }

  return (
    <Canvas
      shadows
      dpr={dpr}
      frameloop={visible ? 'always' : 'never'}
      camera={{ position: closeUp ? closeUp.pos : [0, 3.3, 8.4], fov: 30 }}
      onCreated={({ camera }) => {
        if (closeUp) camera.lookAt(...closeUp.look)
        else camera.lookAt(0, 1.2, 0)
        requestAnimationFrame(() => window.dispatchEvent(new Event('scene-ready')))
      }}
      eventSource={document.getElementById('root')}
      eventPrefix="client"
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      {/* kare hızı düşerse çözünürlüğü ve efekt kalitesini indirir */}
      <PerformanceMonitor
        onDecline={() => {
          setDpr(1)
          setLowFx(true)
        }}
      />
      <color attach="background" args={[C.bg]} />
      <fog attach="fog" args={[C.bg, 9, 16]} />
      <ambientLight intensity={night ? 0.5 : 0.7} />
      <directionalLight position={[-1, 3, 6]} intensity={night ? 0.5 : 0.8} />
      <directionalLight position={[3, 6, 4]} intensity={night ? 0.6 : 1.4} castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-2.5, 2.5, -2]} color={C.mint} intensity={6} distance={6} />
      <pointLight position={[2.5, 1, -2.5]} color={C.orange} intensity={2} distance={5} />

      <Rig>
        <Float speed={1.2} rotationIntensity={0.08} floatIntensity={0.25}>
          <group onClick={onAvatarClick} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
            <Desk night={night} />
          </group>
          {/* zemin diski */}
          <mesh position={[0, 0.06, 0]} receiveShadow>
            <cylinderGeometry args={[2.4, 2.4, 0.12, 64]} />
            <meshStandardMaterial color={C.l1} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.36, 2.4, 96]} />
            <meshBasicMaterial color={C.mint} transparent opacity={0.5} toneMapped={false} />
          </mesh>
          <Bubble />
        </Float>
        <Sparkles count={small ? 20 : 40} scale={[7, 4, 5]} position={[0, 2, 0]} size={2} speed={0.25} color={C.mint} opacity={0.5} />
      </Rig>
      <ContactShadows position={[0, -0.35, 0]} opacity={0.5} scale={8} blur={2.6} far={2} />
      {/* portre ışığı: yüzü öne çıkarır */}
      <spotLight position={[0.5, 5, 4]} angle={0.35} penumbra={0.8} intensity={night ? 12 : 18} target-position={[0, 2, -0.5]} />
      <EffectComposer multisampling={lowFx ? 0 : 4}>
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.7} radius={0.7} />
        <Vignette offset={0.25} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  )
}
