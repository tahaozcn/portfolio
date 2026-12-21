// Köprü: gerçek ölçüye yakın (tabliye 64 m, kule 165 m), açıklık sahne için kısaltıldı
import * as THREE from 'three'
import { shader, patch, Kit, rng, U } from './common.js'

export const TX = 360 // kulelerin x konumu
export const DECK = 64
export const TOP = 165
const CZ = 16 // kablo düzlemleri
const SAG = 71

export const cableY = (x) => {
  const a = Math.abs(x)
  if (a <= TX) return SAG + (TOP - 2 - SAG) * (a / TX) * (a / TX)
  const t = (a - TX) / 250
  return TOP - 2 + (DECK + 1 - (TOP - 2)) * t
}

export function makeBridge() {
  const g = new THREE.Group()
  const k = new Kit()
  const cap = new Kit()
  const steel = '#8f9aa8'
  for (const s of [-1, 1]) {
    for (const z of [-CZ, CZ]) {
      const leg = new THREE.BoxGeometry(7, TOP + 4, 5.4, 1, 1, 1)
      const p = leg.attributes.position
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.72); p.setZ(i, p.getZ(i) * 0.86) }
      leg.computeVertexNormals()
      k.add(leg, steel, { at: [s * TX, (TOP - 4) / 2, z] })
      // panel derzleri
      for (let y = 12; y < TOP; y += 12) k.box(lerpW(y, 7.08, 5.12), 0.28, lerpW(y, 5.48, 4.7), '#6c7683', { at: [s * TX, y, z] })
      k.box(12, 9, 11, '#6d6a66', { at: [s * TX, 2, z] })
      cap.box(5.9, 2.2, 5.6, '#a8b2bf', { at: [s * TX, TOP, z] })
      cap.box(5.2, 0.05, 4.9, '#8d97a5', { at: [s * TX, TOP + 1.1, z] })
      k.cyl(0.05, 0.07, 1.5, '#8b95a1', { at: [s * TX + 2.3, TOP + 1.85, z + 2.1] }, 8)
      k.add(new THREE.SphereGeometry(0.1, 14, 10), '#ff3322', { at: [s * TX + 2.3, TOP + 2.65, z + 2.1], e: 9 })
    }
    for (const y of [55, 106, 157]) {
      k.box(4.6, 5.6, CZ * 2 - 4.6, steel, { at: [s * TX, y, 0] })
      k.box(4.7, 0.4, CZ * 2 - 4.6, '#6c7683', { at: [s * TX, y + 2.4, 0] })
    }
    // kuleyi alttan yıkayan ışık
    for (const z of [-CZ, CZ]) for (const y of [70, 72]) k.box(7.3, 0.35, 5.9, '#ffd9a8', { at: [s * TX, y, z], e: 0.6 })
  }
  // tabliye: aerodinamik kutu kesit
  const L = 1900
  const sh = new THREE.Shape()
  ;[[-17.5, 0], [-14, 1.5], [14, 1.5], [17.5, 0], [9, -1.9], [-9, -1.9]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)))
  const dk = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-L / 2, 0, 0)
  k.add(dk, '#7f8a98', { at: [0, DECK - 1.5, 0] })
  for (const s of [-1, 1]) {
    k.box(L, 0.12, 0.12, '#aeb8c4', { at: [0, DECK + 1.15, s * 13.6] })
    k.box(L, 0.12, 0.12, '#aeb8c4', { at: [0, DECK + 0.7, s * 13.6] })
    k.box(L, 0.5, 0.3, '#79838f', { at: [0, DECK + 0.25, s * 12.1] })
    k.box(L, 0.16, 0.16, '#ffe2b8', { at: [0, DECK - 0.9, s * 17.2], e: 0.28 })
  }
  k.box(L, 0.8, 0.5, '#8b95a1', { at: [0, DECK + 0.4, 0] })
  for (let x = -930; x <= 930; x += 6) for (const s of [-1, 1]) k.box(0.1, 1.2, 0.1, '#aeb8c4', { at: [x, DECK + 0.6, s * 13.6] })
  for (let x = -920; x <= 920; x += 40) for (const s of [-1, 1]) {
    k.cyl(0.09, 0.16, 10, '#737d89', { at: [x, DECK + 5, s * 12.1] }, 6)
    k.box(0.12, 0.12, 2.6, '#737d89', { at: [x, DECK + 10, s * 10.9] })
    k.box(0.9, 0.14, 0.5, '#ffdca6', { at: [x, DECK + 9.86, s * 9.7], e: 5 })
  }
  // yaklaşım viyadüğü ayakları
  for (const s of [-1, 1]) for (const x of [420, 480, 540, 600]) for (const z of [-9, 9]) k.box(2.6, DECK, 2.6, '#79818b', { at: [s * x, DECK / 2 - 3, z] })
  const body = k.mesh(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 }), { emi: true }))
  g.add(body, cap.mesh(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { emi: true })))

  // yol yüzeyi
  const road = new THREE.Mesh(new THREE.PlaneGeometry(L, 24).rotateX(-Math.PI / 2), shader({
    vert: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    frag: /* glsl */ `varying vec3 vP; void main(){
      vec3 a=vec3(.035,.038,.046)*(.8+.4*vn(vP.xz*vec2(.3,3.)));
      float az=abs(vP.z); float dash=step(fract(vP.x/12.),.4);
      float ln=0.; for(int i=0;i<2;i++){ float o=4.1+float(i)*3.7; ln=max(ln,smoothstep(.12,.06,abs(az-o))*dash); }
      ln=max(ln,smoothstep(.12,.06,abs(az-11.4))); ln=max(ln,smoothstep(.12,.06,abs(az-.7)));
      vec3 c=shade(mix(a,vec3(.6),ln),vec3(0.,1.,0.));
      float lx=abs(fract(vP.x/40.+.5)-.5)*40.; // -920'den 40 m arayla lamba havuzu
      float pool=exp(-(lx*lx)/70.)*exp(-pow((az-9.2)/6.,2.));
      c+=vec3(1.,.62,.30)*(a*7.+ln*.8)*pool*mix(1.5,.3,uDawn);
      gl_FragColor=vec4(atmos(c,vP),1.); }`,
  }))
  road.position.y = DECK + 0.03
  g.add(road)

  // ana kablolar
  const cab = patch(new THREE.MeshStandardMaterial({ color: '#97a2b0', roughness: 0.5, metalness: 0.3 }))
  for (const z of [-CZ, CZ]) {
    const pts = []
    for (let x = -610; x <= 610; x += 10) pts.push(new THREE.Vector3(x, cableY(x), z))
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5)
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.46, 8), cab))
  }
  // askılar + ışık noktaları
  const hang = []
  for (let x = -348; x <= 348; x += 12) for (const z of [-CZ, CZ]) hang.push([x, z])
  const hm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 5), patch(new THREE.MeshStandardMaterial({ color: '#8894a3', roughness: 0.5 })), hang.length)
  const o = new THREE.Object3D()
  const lp = [], la = []
  hang.forEach(([x, z], i) => {
    const y0 = DECK + 0.6, y1 = cableY(x)
    o.position.set(x, (y0 + y1) / 2, z)
    o.scale.set(1, y1 - y0, 1)
    o.updateMatrix()
    hm.setMatrixAt(i, o.matrix)
    for (let y = y0 + 1; y < y1; y += 3.2) { lp.push(x, y, z + Math.sign(z) * 0.2); la.push((y - y0) / 95) }
  })
  g.add(hm)
  for (let x = -600; x <= 600; x += 3.6) for (const z of [-CZ, CZ]) { lp.push(x, cableY(x) + 0.7, z); la.push(2) }
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3))
  lg.setAttribute('aK', new THREE.Float32BufferAttribute(la, 1))
  const lights = new THREE.Points(lg, shader({
    uniforms: { uPx: { value: 900 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vert: /* glsl */ `attribute float aK; uniform float uTime,uPx; varying vec3 vC,vP; varying float vA;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec4 m=viewMatrix*w; gl_Position=projectionMatrix*m;
        float s=uPx*.55/-m.z; gl_PointSize=clamp(s,1.6,26.); vA=min(1.,s/1.6); vA*=vA; vA=max(vA,.10);
        // iki yakadan ortaya koşan paketler
        float ph=fract(position.x/240.-sign(position.z)*uTime*.11); float pulse=smoothstep(.80,.985,ph)*step(ph,.99);
        vec3 base=aK>1.5?vec3(1.,.80,.56):mix(vec3(.55,.68,1.),vec3(.80,.86,1.),aK)*.34;
        vC=mix(base,vec3(.10,1.,.76)*2.1,pulse); }`,
    frag: `varying vec3 vC,vP; varying float vA; void main(){ if(uMirror>.5&&vP.y<0.) discard; vec2 q=gl_PointCoord-.5; float r=length(q)*2.; float a=exp(-r*r*4.)*smoothstep(1.,.7,r);
      gl_FragColor=vec4(vC*a*vA*atmosT(vP)*mix(1.9,.35,uDawn),1.); }`,
  }))
  lights.frustumCulled = false
  g.add(lights)
  g.userData.lights = lights
  g.add(makeTraffic())
  return g
}
const lerpW = (y, a, b) => a + ((b - a) * y) / TOP

// Trafik: konum köşe gölgelendiricide, saatin saf fonksiyonu
function makeTraffic() {
  const R = rng(5)
  const N = 230
  const g = new THREE.InstancedBufferGeometry()
  const k = new Kit()
  k.box(4.4, 0.85, 1.85, '#ffffff', { at: [0, 0.75, 0] })
  k.box(2.4, 0.7, 1.6, '#202832', { at: [-0.2, 1.45, 0] })
  for (const z of [-0.62, 0.62]) {
    k.box(0.12, 0.24, 0.42, '#fff1d6', { at: [2.22, 0.8, z], e: 1 })
    k.box(0.12, 0.2, 0.42, '#ff2412', { at: [-2.22, 0.85, z], e: 1 })
  }
  const b = k.geometry()
  // ışık izleri: önde soluk huzme, arkada kırmızı iz
  for (const n of ['position', 'normal', 'color', 'aE']) g.setAttribute(n, b.attributes[n])
  const I = new Float32Array(N * 4), C = new Float32Array(N * 3)
  const lanes = [2.4, 6, 9.6]
  const c = new THREE.Color()
  for (let i = 0; i < N; i++) {
    const dir = i % 2 ? 1 : -1
    const l = (R() * 3) | 0
    I.set([R(), lanes[l] * dir, dir, 19 - l * 2.6], i * 4)
    const pk = R() < 0.09
    c.set(pk ? '#19d9a8' : ['#c9ced4', '#20262e', '#6b7078', '#8c2f28', '#e3e3df', '#31465e'][(R() * 6) | 0])
    C.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(I, 4))
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 3))
  g.instanceCount = N
  const m = new THREE.Mesh(g, shader({
    vert: /* glsl */ `attribute vec4 aI; attribute vec3 aC; attribute float aE; attribute vec3 color; uniform float uTime;
      varying vec3 vP,vN,vC; varying float vE;
      void main(){ float x=(fract(aI.x+aI.z*0.+uTime*aI.w/1800.)-.5)*1800.; vec3 p=position; 
        vec3 q=vec3((p.x+x)*aI.z,p.y+${DECK}.05,p.z*aI.z+aI.y); vN=vec3(normal.x*aI.z,normal.y,normal.z*aI.z);
        vP=q; vC=color.g>.95&&color.b>.95?aC:color; vE=aE; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    frag: `varying vec3 vP,vN,vC; varying float vE; void main(){ vec3 c=mix(shade(vC,normalize(vN)),vC*7.,vE); gl_FragColor=vec4(atmos(c,vP),1.); }`,
  }))
  m.frustumCulled = false
  // izler
  const tg = new THREE.InstancedBufferGeometry()
  const pl = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  tg.index = pl.index
  tg.setAttribute('position', pl.attributes.position)
  tg.setAttribute('aI', g.attributes.aI)
  tg.instanceCount = N
  const t = new THREE.Mesh(tg, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vert: /* glsl */ `attribute vec4 aI; uniform float uTime; varying vec3 vP; varying vec2 vQ;
      void main(){ float x=(fract(aI.x+uTime*aI.w/1800.)-.5)*1800.; vQ=position.xz*2.; 
        vec3 q=vec3((x+position.x*34.)*aI.z,${DECK}.12,position.z*2.6*aI.z+aI.y); vQ.x=position.x*2.; vP=q; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    frag: `varying vec3 vP; varying vec2 vQ; void main(){ float f=vQ.x; float a=exp(-vQ.y*vQ.y*4.);
      vec3 c=f>0.?vec3(1.,.80,.52)*pow(1.-f,2.)*.55*smoothstep(.10,.2,f):vec3(1.,.10,.04)*pow(1.+f,2.)*.8*smoothstep(.10,.2,-f);
      gl_FragColor=vec4(c*a*atmosT(vP)*mix(1.,.35,uDawn),1.); }`,
  }))
  t.frustumCulled = false
  const G = new THREE.Group()
  G.add(m, t)
  return G
}
