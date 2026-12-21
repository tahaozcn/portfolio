// Ortak uniform'lar, gökyüzü ve hava. Her malzeme aynı havayı paylaşır:
// three'nin fog parçaları değiştirilir, malzemeler patch() ile uniform alır.
import * as THREE from 'three'

export const U = {
  uTime: { value: 0 },
  uDawn: { value: 0 }, // 0 mavi saat, 1 gün doğumu
  uSun: { value: new THREE.Vector3(0.9, 0, -0.43).normalize() },
  uUnder: { value: 0 }, // kamera su altında mı
  uMirror: { value: 0 }, // yansıma çizimi mi
  uHaze: { value: 1 },
}

export const HEAD = /* glsl */ `
uniform float uTime,uDawn,uUnder,uMirror,uHaze; uniform vec3 uSun;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
vec3 skyCol(vec3 d){
  float y=max(d.y,0.);
  vec2 dh=normalize(d.xz+vec2(1e-5)), sh=normalize(uSun.xz);
  float az=dot(dh,sh)*.5+.5, g=mix(az*az*az*az*az,az*az*az,uDawn);
  vec3 zen=mix(vec3(.006,.016,.054),vec3(.15,.30,.56),uDawn);
  vec3 hor=mix(vec3(.030,.062,.150),vec3(.46,.36,.48),uDawn);
  vec3 horS=mix(vec3(.78,.22,.085),vec3(1.10,.56,.30),uDawn);
  vec3 mid=mix(vec3(.034,.046,.135),vec3(.36,.32,.54),uDawn);
  vec3 h=mix(hor,horS,g);
  float f=exp(-y*mix(8.5,5.0,uDawn)*mix(1.15,.75,g));
  vec3 c=mix(zen,mid,exp(-y*3.)*.85);
  c=mix(c,h,f);
  float m=max(dot(d,uSun),0.);
  c+=horS*(pow(m,10.)*.10+pow(m,80.)*.35*uDawn);
  return c;
}
vec3 underCol(vec3 d){
  float u=d.y*.5+.5;
  vec3 c=mix(vec3(.001,.012,.020),vec3(.010,.105,.125),smoothstep(.25,.95,u));
  return c+vec3(.05,.20,.19)*pow(max(d.y,0.),4.);
}
float hazeAmt(vec3 wp){
  vec3 v=wp-cameraPosition; float d=length(v);
  float ty=v.y/75.; float k=mix(.00036,.00050,uDawn)*uHaze*exp(-max(cameraPosition.y,0.)/75.);
  k*=abs(ty)<1e-3?1.:min((1.-exp(-ty))/ty,4.);
  return 1.-exp(-d*(k+.00006*uHaze));
}
vec3 atmos(vec3 c, vec3 wp){
  vec3 v=wp-cameraPosition; float d=length(v); vec3 dir=v/max(d,1e-3);
  if(uUnder>.5){ vec3 T=exp(-d*vec3(.034,.0125,.0118)); return c*T+underCol(dir)*(1.-T); }
  return mix(c,skyCol(normalize(vec3(dir.x,max(dir.y,.015),dir.z))),hazeAmt(wp));
}
float atmosT(vec3 wp){
  if(uUnder>.5) return exp(-length(wp-cameraPosition)*.0125);
  return 1.-hazeAmt(wp);
}
vec3 sunCol(){ return mix(vec3(.10,.035,.02),vec3(3.1,1.75,.95),smoothstep(.25,1.,uDawn)); }
vec3 shade(vec3 alb, vec3 n){
  vec3 up=mix(vec3(.050,.085,.19),vec3(.42,.46,.62),uDawn), dn=mix(vec3(.018,.022,.045),vec3(.20,.17,.18),uDawn);
  vec3 warm=mix(vec3(.22,.075,.04),vec3(.5,.3,.2),uDawn);
  float w=max(dot(n,normalize(vec3(uSun.x,.15,uSun.z))),0.);
  return alb*(mix(dn,up,n.y*.5+.5)+warm*w*w+sunCol()*max(dot(n,uSun),0.));
}
`

THREE.ShaderChunk.fog_pars_vertex = 'varying vec3 vWP;'
THREE.ShaderChunk.fog_vertex = /* glsl */ `
vec4 wpA=vec4(transformed,1.);
#ifdef USE_INSTANCING
wpA=instanceMatrix*wpA;
#endif
vWP=(modelMatrix*wpA).xyz;`
THREE.ShaderChunk.fog_pars_fragment = 'varying vec3 vWP;\n' + HEAD
THREE.ShaderChunk.fog_fragment = /* glsl */ `
if(uMirror>.5 && vWP.y<0.) discard;
gl_FragColor.rgb=atmos(min(gl_FragColor.rgb,vec3(14.)),vWP);`

// Hazır three malzemesini havaya bağlar. emi: köşe başına 'aE' ışıma özniteliği.
export function patch(m, { emi = false, extra } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    if (emi) {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aE; varying float vE;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aE;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vE;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vE*mix(1.,.45,uDawn);')
    }
    extra?.(s)
  }
  m.customProgramCacheKey = () => `atm${emi ? 1 : 0}${extra ? extra.toString() : ''}`
  return m
}

export function shader({ vert, frag, uniforms = {}, ...rest }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...uniforms },
    vertexShader: vert,
    fragmentShader: HEAD + frag,
    ...rest,
  })
}

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const sm = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Birçok parçayı köşe renkli tek geometriye toplar (tek çizim çağrısı).
const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler()
export class Kit {
  constructor() {
    this.p = []
    this.n = []
    this.c = []
    this.e = []
  }
  add(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], e = 0, m } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone()
    if (m) g.applyMatrix4(m)
    else {
      E.set(...rot)
      M.compose(new THREE.Vector3(...at), Q.setFromEuler(E), new THREE.Vector3(...(Array.isArray(scale) ? scale : [scale, scale, scale])))
      g.applyMatrix4(M)
    }
    const col = new THREE.Color(color)
    const P = g.attributes.position.array
    const N = g.attributes.normal.array
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2])
      this.n.push(N[i], N[i + 1], N[i + 2])
      this.c.push(col.r, col.g, col.b)
      this.e.push(e)
    }
    return this
  }
  box(w, h, d, color, o) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, o)
  }
  cyl(r1, r2, h, color, o, seg = 16) {
    return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, o)
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.setAttribute('aE', new THREE.Float32BufferAttribute(this.e, 1))
    return g
  }
  mesh(mat = kitMat) {
    const m = new THREE.Mesh(this.geometry(), mat)
    m.castShadow = m.receiveShadow = true
    return m
  }
}
export const kitMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.0 }), { emi: true })

// Yazı dokusu (tek renk, saydam zemin)
export function textTexture(lines, { font, size = 200, pad = 0.18, leading = 0.92, color = '#fff', align = 'center', spacing = 0, stretch = 'normal' }) {
  const c = document.createElement('canvas')
  const x = c.getContext('2d')
  const set = () => {
    x.font = font(size)
    x.fontStretch = stretch
    x.letterSpacing = `${spacing}px`
    x.textAlign = align
    x.textBaseline = 'alphabetic'
    x.fillStyle = color
  }
  set()
  const w = Math.max(...lines.map((l) => x.measureText(l).width))
  c.width = Math.ceil(w + size * pad * 2)
  c.height = Math.ceil(size * (leading * (lines.length - 1) + 1) + size * pad * 2)
  set()
  lines.forEach((l, i) => x.fillText(l, align === 'center' ? c.width / 2 : size * pad, size * pad + size * 0.86 + i * size * leading))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.userData = { aspect: c.width / c.height }
  return t
}
