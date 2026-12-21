// Sahnenin tamamı ve kamera yolu. s: kesirli durak numarası (0 açılış ... 10 iletişim)
import * as THREE from 'three'
import { U, shader, textTexture, lerp, clamp, sm } from './common.js'
import { makeSky } from './sky.js'
import { makeWater, Mirror } from './water.js'
import { makeCity } from './city.js'
import { makeBridge, DECK, TOP, TX } from './bridge.js'
import { makeFerry, makeBoat, makeGulls } from './ferry.js'
import { makeSea, BED } from './sea.js'
import { makeAvatar } from './avatar.js'
import { Post } from './post.js'

const FERRY = [
  { x: -150, z: 400, a: 0.42 },
  { x: 30, z: 262, a: Math.PI - 0.36 },
  { x: 118, z: 84, a: 0.3 },
  { x: -96, z: -66, a: Math.PI + 0.34 },
]
const BOATS = [[36, -196, 0.5], [52, -207, 2.3], [27, -212, 1.2], [47, -188, -0.5]]
const AV = new THREE.Vector3(-TX - 3.0, TOP + 1.1, -17.7)
const AV_YAW = Math.atan2(-0.97, -0.24)

const K = (s, pos, look, fov, o = [0, 0], m = [0, 0]) => ({ s, pos, look, fov, o, m })
const by = (i, az, dist, h, lookY, fov, o, m, s) => {
  const f = FERRY[i]
  return K(s, [f.x + Math.sin(az) * dist, h, f.z + Math.cos(az) * dist], [f.x, lookY, f.z], fov, o, m)
}
// Mobil düzende metin altta, özne üstte
const KEYS = [
  K(0, [-8, 9, 900], [0, 86, 0], 34, [0, 0], [0, 0.16]),
  K(0.45, [14, 5, 560], [30, 10, 200], 38),
  K(0.62, [28, -2, 440], [36, -14, 240], 44),
  K(1, [36, -46.5, 262], [54, -50.5, 224], 44, [0.3, 0], [0, 0.3]),
  K(1.42, [-20, -12, 352], [-70, 4, 380], 44),
  K(1.6, [-70, 5, 470], [-140, 9, 400], 40),
  by(0, 0.16, 104, 11, 8.5, 33, [0.36, 0], [0, 0.34], 2),
  K(2.5, [-70, 17, 430], [0, 10, 290], 38),
  by(1, -0.3, 116, 8, 8.5, 33, [-0.45, 0], [0, 0.34], 3),
  K(3.5, [96, 15, 268], [110, 10, 110], 38),
  by(2, 0.42, 100, 15, 8.5, 33, [0.36, 0], [0, 0.34], 4),
  K(4.5, [60, 9, 90], [-40, 14, -30], 40),
  by(3, 0.12, 112, 6, 11, 34, [-0.45, 0], [0, 0.34], 5),
  K(5.5, [-30, 16, -30], [10, 6, -150], 38),
  K(6, [33, 30, -152], [40, 1, -200], 36, [0.34, 0], [0, 0.34]),
  K(6.45, [30, 100, -120], [60, 62, 0], 42),
  K(7, [-30, 73.5, -0.4], [120, 66, 0], 44, [0.24, 0], [0, 0.2]),
  K(7.9, [-318, 75, -0.4], [-150, 69, 0], 44, [0.24, 0], [0, 0.2]),
  K(8.3, [-436, 84, -20], [-340, 98, 0], 44, [0.2, 0], [0, 0.2]),
  K(8.7, [-458, 112, -58], [-356, 126, -2], 40, [0.32, 0], [0, 0.22]),
  K(9.4, [-420, 160, -64], [-356, 150, -8], 38, [0.32, 0], [0, 0.22]),
  K(10, [AV.x - 4.5, AV.y + 0.95, AV.z - 1.75], [AV.x, AV.y + 0.42, AV.z], 34, [0.42, -0.17], [0.05, -0.4]),
]
const DAWN = [[0, 0.06], [1, 0.1], [2, 0.14], [5, 0.34], [7, 0.5], [8, 0.68], [9, 0.9], [10, 1]]
const track = (T, s) => {
  for (let i = 1; i < T.length; i++) if (s <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (s - T[i - 1][0]) / (T[i][0] - T[i - 1][0]))
  return T[T.length - 1][1]
}
const flat = KEYS.map((k) => [...k.pos, ...k.look, k.fov, ...k.o, ...k.m])
function camAt(s, out) {
  let i = 0
  while (i < KEYS.length - 2 && s > KEYS[i + 1].s) i++
  const a = KEYS[i], b = KEYS[i + 1], h = b.s - a.s, t = clamp((s - a.s) / h)
  const t2 = t * t, t3 = t2 * t
  const slope = (j, c) => {
    if (j <= 0 || j >= KEYS.length - 1) return 0
    const l = (flat[j][c] - flat[j - 1][c]) / (KEYS[j].s - KEYS[j - 1].s), r = (flat[j + 1][c] - flat[j][c]) / (KEYS[j + 1].s - KEYS[j].s)
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r) // taşma yapmayan eğim
  }
  for (let c = 0; c < flat[0].length; c++)
    out[c] = (2 * t3 - 3 * t2 + 1) * flat[i][c] + (t3 - 2 * t2 + t) * h * slope(i, c) + (-2 * t3 + 3 * t2) * flat[i + 1][c] + (t3 - t2) * h * slope(i + 1, c)
  return out
}

export async function createEngine(canvas, { projects, small, fontFamily, onFrame, onReady, reduced }) {
  const low = matchMedia('(pointer: coarse)').matches || innerWidth < 760
  const Q = new URLSearchParams(location.search)
  let frozen = Q.has('t') ? parseFloat(Q.get('t')) : null
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false })
  renderer.autoClear = false
  renderer.setClearColor(0x050b16, 1)
  renderer.shadowMap.enabled = true
  renderer.toneMapping = THREE.NoToneMapping
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.6)

  const font = (px) => `800 ${px}px ${fontFamily}`
  const scene = new THREE.Scene()
  const cam = new THREE.PerspectiveCamera(34, 1, 0.25, 9500)

  const sky = makeSky({ low })
  const water = makeWater(renderer)
  const city = makeCity({ low })
  const bridge = makeBridge()
  const sea = makeSea({ low })
  scene.add(sky, water.mesh, city, bridge, sea.group)

  const hues = ['#ff9b2f', '#19d9a8', '#ffd23f', '#ff5a3c']
  const ferries = projects.map((p, i) => {
    const f = makeFerry({ id: p.id, title: p.title, accent: hues[i % 4] }, font)
    f.position.set(FERRY[i].x, 0, FERRY[i].z)
    f.rotation.y = FERRY[i].a
    scene.add(f)
    water.uniforms.uBoats.value[i].set(FERRY[i].x, FERRY[i].z, 29, FERRY[i].a)
    return f
  })
  const boats = small.slice(0, 4).map((_, i) => {
    const b = makeBoat(i)
    b.position.set(BOATS[i][0], 0, BOATS[i][1])
    b.rotation.y = BOATS[i][2]
    scene.add(b)
    return b
  })
  const gulls = makeGulls(low ? 16 : 30)
  scene.add(gulls.mesh)

  // İsim: köprünün arkasında, sisin içinde
  const uName = { uIn: { value: 0 } }
  const nameMesh = (lines, w, y) => {
    const t = textTexture(lines, { font, size: 260, pad: 0.1, leading: 0.86, spacing: 4, stretch: 'expanded' })
    const h = w / t.userData.aspect
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shader({
      transparent: true, depthWrite: false,
      uniforms: { ...uName, tT: { value: t } },
      vert: `varying vec3 vP; varying vec2 vQ; void main(){ vQ=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      frag: `varying vec3 vP; varying vec2 vQ; uniform sampler2D tT; uniform float uIn; void main(){ float a=texture2D(tT,vQ).a; 
        float on=smoothstep(0.,.18,uIn*1.25-vQ.x); vec3 c=mix(vec3(1.0,.50,.28),vec3(.86,.82,.85),smoothstep(.16,.62,vQ.y)); if(uMirror>.5) c*=.42;
        gl_FragColor=vec4(c*mix(.9,1.0,vn(vec2(vQ.x*40.,uTime*.3))),a*on); }`,
    }))
    m.position.set(0, y, -500)
    m.renderOrder = -5
    scene.add(m)
    return m
  }
  const nameWide = nameMesh(['TAHA ÖZCAN'], 880, 176)
  const nameTall = nameMesh(['TAHA', 'ÖZCAN'], 620, 260)

  const avatar = makeAvatar(font)
  avatar.group.scale.setScalar(0.62)
  avatar.group.position.copy(AV)
  avatar.group.position.y -= 0.53
  avatar.group.rotation.y = AV_YAW
  scene.add(avatar.group)
  const face = new THREE.PointLight('#ffe2cc', 9, 12, 2)
  face.position.copy(AV).add(new THREE.Vector3(-2.8, 1.7, -2.4))
  scene.add(face)

  const hemi = new THREE.HemisphereLight()
  const sun = new THREE.DirectionalLight()
  sun.castShadow = true
  renderer.shadowMap.needsUpdate = true
  sun.shadow.mapSize.setScalar(low ? 1024 : 2048)
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 60 })
  sun.target.position.copy(AV)
  scene.add(hemi, sun, sun.target)

  // Ortam yansıması kendi göğümüzden
  const pm = new THREE.PMREMGenerator(renderer)
  const envAt = (dawn) => {
    U.uDawn.value = dawn
    const s = new THREE.Scene().add(sky.clone())
    return pm.fromScene(s, 0.02, 1, 20000).texture
  }
  const envA = envAt(0.12), envB = envAt(0.95)

  const post = new Post(renderer, { low })
  const mirror = new Mirror(new THREE.Vector2(256, 256), low ? 0.36 : 0.6)
  water.uniforms.tRefl.value = mirror.rt.texture

  let W = 1, H = 1, sized = ''
  const resize = () => {
    W = canvas.clientWidth || innerWidth
    H = canvas.clientHeight || innerHeight
    // Telefonda adres çubuğu açılıp kapandıkça resize gelir; boyut aynıysa tuvale dokunma
    const key = `${W}x${H}@${dpr}`
    if (key === sized) return
    sized = key
    renderer.setPixelRatio(dpr)
    renderer.setSize(W, H, false)
    const w = Math.round(W * dpr), h = Math.round(H * dpr)
    post.size(w, h)
    mirror.resize(w, h)
    bridge.userData.lights.material.uniforms.uPx.value = h * 1.7
  }
  resize()
  addEventListener('resize', resize)

  const ptr = { x: 0, y: 0, sx: 0, sy: 0 }
  addEventListener('pointermove', (e) => { ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = 1 - (e.clientY / innerHeight) * 2 }, { passive: true })

  const st = { target: 0, s: 0, first: true, alive: true }
  const v = [], look = new THREE.Vector3(), foc = new THREE.Vector4(0, 16, 500, 40), proj = new THREE.Vector3()
  const setCam = (s, t) => {
    camAt(s, v)
    const asp = W / H, tall = asp < 0.95
    const near = sm(9.5, 10, s) // finalde nefes payı küçülür
    const amp = lerp(1, 0.035, near) * (reduced ? 0 : 1)
    ptr.sx += (ptr.x - ptr.sx) * 0.05
    ptr.sy += (ptr.y - ptr.sy) * 0.05
    const reach = amp * lerp(5, 1.6, sm(0, 0.6, s))
    cam.position.set(v[0] + Math.sin(t * 0.23) * 0.7 * amp + ptr.sx * reach, v[1] + Math.sin(t * 0.31 + 1) * 0.3 * amp + ptr.sy * reach * 0.25, v[2])
    look.set(v[3], v[4], v[5])
    cam.up.set(0, 1, 0)
    cam.lookAt(look)
    const k = clamp(1.6 / asp, 1, 4)
    cam.fov = Math.min(74, (2 * Math.atan(Math.tan((v[6] * Math.PI) / 360) * Math.pow(k, 0.58)) * 180) / Math.PI)
    cam.aspect = asp
    cam.near = cam.position.y > 160 ? 0.12 : 0.3
    cam.updateProjectionMatrix()
    const e = cam.projectionMatrix.elements
    const wide = sm(0.95, 1.35, asp)
    e[8] = -(tall ? v[9] : v[7] * lerp(0.6, 1, wide))
    e[9] = -(tall ? v[10] : v[8])
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    cam.updateMatrixWorld()
    nameWide.visible = !tall
    nameTall.visible = tall
  }

  const draw = (t, dt) => {
    const s = st.s
    U.uTime.value = t
    const dawn = (U.uDawn.value = track(DAWN, s))
    const az = lerp(-0.44, 0.2, sm(0.3, 1, dawn)), el = lerp(-0.05, 0.115, sm(0.4, 1, dawn))
    U.uSun.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el))
    setCam(s, t)
    const y = cam.position.y, under = y < 0
    U.uUnder.value = under ? 1 : 0
    U.uHaze.value = lerp(1, 0.75, dawn)
    uName.uIn.value = clamp((t - (st.t0 ?? t) - 0.5) / 2.2)
    if (frozen !== null || reduced) uName.uIn.value = 1

    const hi = sm(0.35, 1, dawn)
    hemi.color.setRGB(lerp(0.16, 0.62, dawn), lerp(0.24, 0.64, dawn), lerp(0.48, 0.86, dawn))
    hemi.groundColor.setRGB(lerp(0.05, 0.55, dawn), lerp(0.05, 0.42, dawn), lerp(0.1, 0.44, dawn))
    hemi.intensity = under ? 2.4 : lerp(1.15, 1.5, dawn)
    if (under) { hemi.color.setRGB(0.25, 0.8, 0.8); hemi.groundColor.setRGB(0.03, 0.2, 0.22) }
    sun.color.setRGB(1, 0.62, 0.36)
    sun.intensity = under ? 0 : lerp(0.35, 4.2, hi)
    sun.position.copy(AV).addScaledVector(U.uSun.value, 30)
    if (dawn < 0.5) sun.position.y = AV.y + 5
    // Işık düzeni hiç değişmez, yalnız değerleri: yoksa bütün gölgelendiriciler kaydırırken yeniden derlenir
    renderer.shadowMap.autoUpdate = s > 9.2
    scene.environment = dawn > 0.6 ? envB : envA
    scene.environmentIntensity = under ? 0 : lerp(0.5, 0.55, dawn)
    face.intensity = 11 * sm(9, 10, s)

    ferries.forEach((f, i) => {
      f.visible = !under && s < 7.6
      f.position.y = Math.sin(t * 0.7 + i * 2) * 0.16
      f.rotation.x = Math.sin(t * 0.55 + i) * 0.012
      f.rotation.z = Math.sin(t * 0.43 + i * 1.7) * 0.006
    })
    boats.forEach((b, i) => {
      b.visible = s > 4.6 && s < 7
      b.position.y = 0.12 + Math.sin(t * 1.1 + i * 1.9) * 0.1
      b.rotation.x = Math.sin(t * 0.9 + i) * 0.06
      b.rotation.z = Math.sin(t * 1.2 + i * 2.4) * 0.035
    })
    const fi = clamp(Math.round(s) - 2, 0, 3)
    const G = s < 1.2 ? [70, 26, 640, 46] : s < 5.6 ? [FERRY[fi].x, 22, FERRY[fi].z, 24] : s < 8 ? [62, 7, -214, 15] : [-318, 150, 26, 26]
    const j = st.first || Math.abs(foc.x - G[0]) + Math.abs(foc.z - G[2]) > 380 ? 1 : 1 - Math.exp(-dt * 1.4)
    foc.set(lerp(foc.x, G[0], j), lerp(foc.y, G[1], j), lerp(foc.z, G[2], j), lerp(foc.w, G[3], j))
    gulls.uF.value.copy(foc)
    gulls.mesh.visible = !under

    sea.group.visible = under
    if (under) sea.update(t)
    city.visible = bridge.visible = !under
    nameWide.visible &&= !under && s < 0.8
    nameTall.visible &&= !under && s < 0.8
    avatar.group.visible = s > 8 || s < 0.7
    if (s > 8) avatar.update(t, dt, { x: ptr.sx * 0.8 - 0.3, y: ptr.sy })
    post.uCloud.value = sm(7.55, 8.5, s)
    post.bloom.strength = lerp(0.42, 0.16, dawn)
    post.bloom.threshold = lerp(0.82, 1.7, sm(0.4, 1, dawn))
    post.mFinal.uniforms.uY.value = y
    post.mFinal.uniforms.uExp.value = lerp(1.25, 0.92, dawn)

    // Telefonda yansıma iki karede bir yenilenir: matrisi dokusuyla birlikte saklandığı için kaymaz
    if (!under && s < 8.6 && (!low || st.first || frozen !== null || (st.odd = !st.odd))) {
      water.mesh.visible = false
      city.userData.trees.visible = !low
      mirror.render(renderer, scene, cam, water.uniforms.uRefl)
      water.mesh.visible = city.userData.trees.visible = true
    }
    post.render(scene, cam)

    // avatarın ekrandaki yeri (konuşma balonu için)
    avatar.head.getWorldPosition(proj)
    proj.y += 0.32
    proj.project(cam)
    onFrame?.({ s, y, dawn, ax: (proj.x * 0.5 + 0.5) * W, ay: (0.5 - proj.y * 0.5) * H, t })
    st.first = false
  }

  // Bütün gölgelendiriciler ilk karede hazır olsun
  // (derleme anahtarı hedefe ve ışık düzenine bağlı: ikisi de çizimdekiyle aynı olmalı)
  scene.environment = envA
  renderer.setRenderTarget(post.scene)
  const ready = [renderer.compileAsync(scene, cam), renderer.compileAsync(post.warm(false), post.cam)]
  renderer.setRenderTarget(null)
  ready.push(renderer.compileAsync(post.warm(true), post.cam))
  await Promise.all(ready).catch(() => {})
  const t00 = performance.now()
  let last = t00, acc = 0, n = 0, slow = 0, before = 0
  const loop = (now) => {
    if (!st.alive) return
    requestAnimationFrame(loop)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    const t = frozen ?? (reduced ? 20 : 20 + (now - t00) / 1000)
    st.t0 ??= t
    st.s = st.first || reduced || frozen !== null ? st.target : st.s + (st.target - st.s) * (1 - Math.exp(-dt * 5.5))
    if (Math.abs(st.s - st.target) < 1e-5) st.s = st.target
    const wasFirst = st.first
    draw(t, dt)
    if (wasFirst) onReady?.()
    // kare hızı düşerse çözünürlüğü kademeli indir
    if (now - t00 > 2500 && dt < 0.1) {
      acc += dt
      if (++n === (low ? 24 : 45)) {
        const ms = (acc / n) * 1000
        engine.fps = 1000 / ms
        slow = ms > 20 ? slow + 1 : 0
        if (slow >= 2 && dpr > 0.75 && frozen === null && before !== -1) {
          // Küçültmek hızlandırmadıysa kare hızını sistem sınırlıyordur (düşük güç modu): bırak, bulanıklaştırma
          if (before && ms > before * 0.93) before = -1
          else { before = ms; dpr = Math.max(0.75, dpr * 0.8); resize() }
          slow = 0
        }
        acc = n = 0
      }
    }
  }
  const engine = {
    fps: 0,
    get dpr() { return dpr },
    renderer,
    setTarget(s) { st.target = clamp(s, 0, 10) },
    wave(sec = 2.2) { avatar.waveUntil = U.uTime.value + sec },
    seek(t) { frozen = t }, // kare kare çekim için
    snap(s) { st.target = st.s = s },
    start() { requestAnimationFrame(loop) },
    dispose() { st.alive = false; removeEventListener('resize', resize); renderer.dispose() },
  }
  return engine
}
export { BED, DECK, TOP }
