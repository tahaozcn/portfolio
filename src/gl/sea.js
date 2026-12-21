// Deniz tabanı: denizaltı fiber kablosu, ışık huzmeleri, balıklar, yosun
import * as THREE from 'three'
import { shader, patch, Kit, rng, kitMat } from './common.js'

export const BED = -58
const CX = 40, CZ = 250
const bed = (x, z) => BED + 2.2 * Math.sin(x * 0.045) * Math.cos(z * 0.06 + 1) + 1.1 * Math.sin(x * 0.13 + z * 0.11) + 0.35 * Math.sin(x * 0.5) * Math.sin(z * 0.43)

export function makeSea({ low }) {
  const g = new THREE.Group()
  const R = rng(42)
  const pg = new THREE.PlaneGeometry(420, 420, 160, 160).rotateX(-Math.PI / 2).translate(CX, 0, CZ)
  const p = pg.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, bed(p.getX(i), p.getZ(i)))
  pg.computeVertexNormals()
  g.add(new THREE.Mesh(pg, shader({
    vert: `varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    frag: /* glsl */ `varying vec3 vP,vN;
      float ca(vec2 p){ float t=uTime*.7; float s=0.; for(int i=0;i<3;i++){ p=mat2(.8,.6,-.6,.8)*p*1.35+t*.13; vec2 q=p+vec2(sin(p.y+t),cos(p.x*1.1-t*.8)); s+=pow(1.-abs(sin(q.x)*cos(q.y)),7.); } return s/3.; }
      void main(){ vec3 n=normalize(vN); vec2 q=vP.xz;
        float r=fbm(q*.6)*.5+vn(q*4.)*.3+vn(q*13.)*.2; float rip=sin(q.x*2.2+q.y*3.1+fbm(q*.3)*9.)*.5+.5;
        vec3 a=mix(vec3(.10,.12,.10),vec3(.34,.33,.26),r)*(.75+.35*rip);
        vec3 c=a*(vec3(.08,.32,.34)*(n.y*.6+.4)+vec3(.30,.95,.85)*ca(q*.42)*1.3);
        gl_FragColor=vec4(atmos(c,vP),1.); }`,
  })))

  // kablolar
  const ends = []
  const cables = [[0, 1.15, 1], [6.5, 0.55, 0.55], [-7.5, 0.7, 0.75]]
  const uC = []
  cables.forEach(([dz, r, k], ci) => {
    const pts = []
    for (let x = -170; x <= 250; x += 14) {
      const z = CZ - 34 + dz + 9 * Math.sin(x * 0.021 + ci) + 3 * Math.sin(x * 0.07 + ci * 2)
      pts.push(new THREE.Vector3(x, bed(x, z) + r * 0.72 + (ci === 0 ? 1.1 * Math.max(0, Math.sin(x * 0.05)) : 0), z))
    }
    const c = new THREE.CatmullRomCurve3(pts)
    ends.push(c)
    const u = { uK: { value: k }, uOf: { value: ci * 0.37 } }
    uC.push(u)
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 420, r, 14), shader({
      uniforms: u,
      vert: `varying vec3 vP,vN; varying vec2 vQ; void main(){ vP=position; vN=normal; vQ=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      frag: /* glsl */ `varying vec3 vP,vN; varying vec2 vQ; uniform float uK,uOf;
        void main(){ vec3 n=normalize(vN); float s=vQ.x*420.;
          float w=sin(vQ.y*6.2831*5.+s*2.6); float arm=smoothstep(-.2,.5,w);
          vec3 a=mix(vec3(.035,.04,.045),vec3(.13,.14,.13),arm)*(.7+.5*vn(vec2(s*.8,vQ.y*20.)));
          float band=step(fract(s/28.),.055); a=mix(a,vec3(.75,.32,.05),band);
          vec3 c=a*(vec3(.10,.42,.44)*(n.y*.6+.5));
          float gap=1.-arm; float ph=fract(vQ.x*5.-uTime*.16*(.7+uK*.5)+uOf); float p2=fract(ph+.43); float pu=pow(ph,16.)*smoothstep(1.,.955,ph)*1.5+pow(p2,30.)*smoothstep(1.,.97,p2)*1.1;
          c+=vec3(.03,1.,.72)*(gap*(.07+pu*3.4)+pu*.16)*uK*(1.-band);
          float gl=pu*uK; c+=vec3(.03,1.,.72)*gl*.35*pow(1.-abs(dot(n,normalize(cameraPosition-vP))),2.);
          gl_FragColor=vec4(atmos(c,vP),1.); }`,
    })))
  })

  // kablonun kuma vuran ışığı
  const sp = []
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(46, 22).rotateX(-Math.PI / 2), shader({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vert: `varying vec3 vP; varying vec2 vQ; void main(){ vQ=uv*2.-1.; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      frag: `varying vec3 vP; varying vec2 vQ; void main(){ float a=exp(-dot(vQ,vQ)*3.6)*smoothstep(1.,.6,length(vQ)); gl_FragColor=vec4(vec3(.02,.55,.42)*a*.34*atmosT(vP),1.); }`,
    }))
    m.renderOrder = 3
    g.add(m)
    sp.push(m)
  }

  // tekrarlayıcı, amfora, çapa, kayalar
  const k = new Kit()
  const c0 = ends[0]
  for (const t of [0.33, 0.66]) {
    const q = c0.getPointAt(t), d = c0.getTangentAt(t)
    const m = new THREE.Matrix4().compose(q, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), new THREE.Vector3(1, 1, 1))
    k.add(new THREE.CylinderGeometry(1.9, 1.9, 7, 20), '#39444a', { m })
    k.add(new THREE.CylinderGeometry(1.94, 1.94, 0.5, 20).translate(0, 2.4, 0), '#ff8a1f', { m, e: 0.3 })
    k.add(new THREE.CylinderGeometry(1.94, 1.94, 0.5, 20).translate(0, -2.4, 0), '#ff8a1f', { m, e: 0.3 })
    k.add(new THREE.CylinderGeometry(1.96, 1.96, 0.24, 20), '#19ffb8', { m, e: 6 })
  }
  const amph = new THREE.LatheGeometry([[0, 0], [0.3, 0.1], [0.95, 1.1], [1.3, 2.3], [1.15, 3.1], [0.5, 3.7], [0.42, 4.5], [0.66, 4.7], [0.6, 4.8]].map(([a, b]) => new THREE.Vector2(a, b)), 22)
  for (const [x, z, a, b] of [[62, 238, 1.35, 0.4], [66, 235, 1.2, 2.2], [59.5, 233, 0.35, 1]]) k.add(amph, '#8d5a3a', { at: [x, bed(x, z) + 0.5, z], rot: [a, b, 0.2], scale: 0.8 })
  const ax = 8, az = 238, ay = bed(ax, az)
  k.cyl(0.32, 0.32, 9, '#3b3a35', { at: [ax, ay + 3.4, az], rot: [0.2, 0, 0.62] }, 10)
  k.add(new THREE.TorusGeometry(3, 0.36, 8, 24, Math.PI), '#3b3a35', { at: [ax + 2.3, ay + 0.9, az - 0.6], rot: [0.2, 0, 3.76] })
  k.cyl(0.2, 0.2, 4.6, '#3b3a35', { at: [ax - 2, ay + 6.4, az + 0.7], rot: [1.4, 0.2, 0.62] }, 8)
  for (let i = 0; i < 60; i++) {
    const x = CX + (R() - 0.5) * 220, z = CZ + (R() - 0.5) * 220, s = 0.5 + Math.pow(R(), 3) * 5
    if (Math.abs(z - (CZ - 34)) < 14 + s || Math.hypot(x - 45, z - 250) < 26 + s * 3) continue
    const ro = new THREE.IcosahedronGeometry(1, 1)
    k.add(ro, ['#3b423c', '#4a4c42', '#2d3834'][(R() * 3) | 0], { at: [x, bed(x, z) + s * 0.1, z], rot: [R() * 6, R() * 6, 0], scale: [s * 1.3, s * 0.7, s] })
  }
  g.add(k.mesh(kitMat))

  // yosun
  const bl = new THREE.PlaneGeometry(0.42, 1, 1, 6).translate(0, 0.5, 0)
  const ng = low ? 500 : 1500
  const gi = new THREE.InstancedBufferGeometry()
  gi.index = bl.index
  gi.setAttribute('position', bl.attributes.position)
  const ga = new Float32Array(ng * 4)
  for (let i = 0; i < ng; i++) {
    const cl = Math.floor(R() * 34)
    const q = rng(cl + 900)
    const x = CX + (q() - 0.5) * 170 + (R() + R() - 1) * 6, z0 = CZ + (q() - 0.5) * 120, z = z0 + (R() + R() - 1) * 6
    const bad = Math.abs(z - (CZ - 34)) < 11
    ga.set([x, bed(x, z) - (bad ? 50 : 0.1), z, 1.6 + R() * 5], i * 4)
  }
  gi.setAttribute('aI', new THREE.InstancedBufferAttribute(ga, 4))
  gi.instanceCount = ng
  const gr = new THREE.Mesh(gi, shader({
    side: THREE.DoubleSide,
    vert: `attribute vec4 aI; uniform float uTime; varying vec3 vP; varying float vH; void main(){ float h=position.y; vH=h; float a=aI.x*7.+aI.z*3.; 
      vec3 q=vec3(position.x*(1.-h*.85)*cos(a),h*aI.w,position.x*(1.-h*.85)*sin(a)); float s=h*h*aI.w*.34; q.x+=s*sin(uTime*.9+aI.x*.2+h*1.4); q.z+=s*.6*cos(uTime*.7+aI.z*.2+h); vP=q+aI.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    frag: `varying vec3 vP; varying float vH; void main(){ vec3 c=mix(vec3(.004,.028,.020),vec3(.05,.20,.11),vH); gl_FragColor=vec4(atmos(c,vP),1.); }`,
  }))
  gr.frustumCulled = false
  g.add(gr)

  // balık sürüsü
  const nf = low ? 90 : 260
  const fg = new THREE.InstancedBufferGeometry()
  const fb = new THREE.SphereGeometry(1, 8, 6).scale(1, 0.34, 0.14)
  const tail = new THREE.BufferGeometry()
  tail.setAttribute('position', new THREE.Float32BufferAttribute([-0.85, 0, 0, -1.5, 0.36, 0, -1.5, -0.36, 0], 3))
  const f1 = fb.toNonIndexed()
  const fp = new Float32Array(f1.attributes.position.array.length + 9)
  fp.set(f1.attributes.position.array); fp.set(tail.attributes.position.array, fp.length - 9)
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3))
  fg.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: nf * 4 }, () => R())), 4))
  fg.instanceCount = nf
  const fish = new THREE.Mesh(fg, shader({
    side: THREE.DoubleSide,
    vert: /* glsl */ `attribute vec4 aI; uniform float uTime; varying vec3 vP; varying float vY;
      vec3 path(float t){ return vec3(78.+40.*cos(t),-46.5+2.5*sin(t*2.+.5),203.+22.*sin(t)); }
      void main(){ float t=uTime*.085+aI.x*2.6; vec3 c=path(t), d=normalize(path(t+.02)-c); vec3 s=normalize(vec3(-d.z,0.,d.x)); vec3 u=cross(s,d);
        c+=s*(aI.y-.5)*13.+vec3(0.,(aI.z-.5)*9.,0.)+.6*sin(uTime*.8+aI.wxy*20.); float k=.62+aI.w*.5; vec3 q=position*k;
        q.z+=sin(position.x*2.2-uTime*(8.+aI.w*4.)+aI.x*40.)*.16*(1.-smoothstep(-1.4,.6,position.x)); vY=position.y;
        vP=c+d*q.x+u*-q.y+s*q.z; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    frag: `varying vec3 vP; varying float vY; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); vec3 a=mix(vec3(.05,.12,.16),vec3(.62,.74,.74),smoothstep(-.2,.2,vY)); float g=pow(abs(n.y),3.)+pow(abs(dot(n,normalize(cameraPosition-vP))),12.)*.8;
      vec3 c=a*(vec3(.10,.34,.36)+vec3(.35,.8,.75)*g); gl_FragColor=vec4(atmos(c,vP),1.); }`,
  }))
  fish.frustumCulled = false
  g.add(fish)

  // ışık huzmeleri
  for (let i = 0; i < 11; i++) {
    const h = 74, w = 5 + R() * 10
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shader({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uS: { value: R() * 50 } },
      vert: `varying vec3 vP; varying vec2 vQ; void main(){ vQ=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      frag: `varying vec3 vP; varying vec2 vQ; uniform float uS; void main(){ float x=vQ.x; float e=smoothstep(0.,.35,x)*smoothstep(1.,.65,x); float s=.35+.65*vn(vec2(x*5.+uS,uTime*.35+uS)); 
        float a=e*s*pow(vQ.y,1.5)*(.55+.45*sin(uTime*.4+uS)); gl_FragColor=vec4(vec3(.16,.52,.50)*a*.30*exp(-length(vP-cameraPosition)*.009),1.); }`,
    }))
    m.position.set(CX - 70 + i * 15 + R() * 10, -27, CZ - 62 + R() * 46)
    m.rotation.z = -0.3
    m.rotation.y = (R() - 0.5) * 0.7
    m.renderOrder = 4
    g.add(m)
  }

  // asılı parçacıklar
  const np = low ? 350 : 900
  const pp = new Float32Array(np * 3)
  for (let i = 0; i < np * 3; i++) pp[i] = R()
  const ptg = new THREE.BufferGeometry()
  ptg.setAttribute('position', new THREE.BufferAttribute(pp, 3))
  const pts = new THREE.Points(ptg, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vert: `uniform float uTime; varying float vA; void main(){ vec3 b=vec3(44.,30.,44.); vec3 q=position*b+vec3(uTime*.35,-uTime*.22+sin(uTime*.4+position.x*40.)*.4,uTime*.1); q=cameraPosition+mod(q-cameraPosition,b)-b*.5; vec4 m=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(42./-m.z,1.,9.); vA=smoothstep(22.,4.,-m.z)*smoothstep(.4,2.,-m.z); }`,
    frag: `varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.30,.60,.56)*smoothstep(1.,.1,r)*vA*.32,1.); }`,
  }))
  pts.frustumCulled = false
  g.add(pts)

  const update = (t) => {
    // kum üstündeki parıltı ana kablodaki darbeyi izler
    sp.forEach((m, i) => {
      const u = (((t * 0.16 * 1.2 + 0.96 + i) / 5) % 1 + 1) % 1
      const q = c0.getPointAt(u)
      m.position.set(q.x, bed(q.x, q.z) + 0.75, q.z)
    })
  }
  return { group: g, update, bed }
}
