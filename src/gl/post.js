// Görüntü zinciri: sahne (HDR, derinlik) -> sis denizi -> bloom -> son geçiş
import * as THREE from 'three'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { U, HEAD } from './common.js'

const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }'

function noise3D(renderer, S = 64) {
  const rt = new THREE.WebGL3DRenderTarget(S, S, S, { depthBuffer: false })
  const t = rt.texture
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.minFilter = t.magFilter = THREE.LinearFilter
  const mat = new THREE.ShaderMaterial({
    uniforms: { uZ: { value: 0 } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `varying vec2 v; uniform float uZ;
      vec3 h33(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
      float worley(vec3 p,float n){ p*=n; vec3 i=floor(p),f=fract(p); float d=1.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 r=g+h33(mod(i+g,n))-f; d=min(d,dot(r,r)); } return 1.-min(sqrt(d),1.); }
      float val(vec3 p,float n){ p*=n; vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float r=0.; for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){ vec3 g=vec3(x,y,z); vec3 w=mix(1.-f,f,g); r+=w.x*w.y*w.z*h33(mod(i+g,n)).x; } return r; }
      void main(){ vec3 p=vec3(v,uZ); float pe=val(p,4.)*.5+val(p,8.)*.28+val(p,16.)*.22;
        float w=worley(p,4.)*.6+worley(p,8.)*.28+worley(p,16.)*.12; float hi=worley(p,10.)*.6+worley(p,20.)*.4;
        gl_FragColor=vec4(clamp(mix(pe,1.,w)*w*1.25,0.,1.),hi,pe,1.); }`,
  })
  const sc = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat))
  const cam = new THREE.Camera()
  for (let z = 0; z < S; z++) {
    mat.uniforms.uZ.value = (z + 0.5) / S
    renderer.setRenderTarget(rt, z)
    renderer.render(sc, cam)
  }
  renderer.setRenderTarget(null)
  return t
}

export class Post {
  constructor(renderer, { low }) {
    this.r = renderer
    this.low = low
    this.cloudScale = low ? 0.4 : 0.5
    this.scene = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: low ? 2 : 4 })
    this.scene.depthTexture = new THREE.DepthTexture(2, 2, THREE.UnsignedIntType)
    this.cl = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false })
    this.comp = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false })
    this.cam = new THREE.Camera()
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
    this.quad.frustumCulled = false
    this.qs = new THREE.Scene().add(this.quad)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 0.82)
    this.uCloud = { value: 0 }

    this.mCloud = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        ...U, tN: { value: noise3D(renderer, low ? 48 : 64) }, tD: { value: this.scene.depthTexture }, uCloud: this.uCloud,
        uIP: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, uCP: { value: new THREE.Vector3() },
      },
      defines: { STEPS: low ? 34 : 64 },
      vertexShader: VS,
      fragmentShader: `precision highp sampler3D;\n` + HEAD.replaceAll('cameraPosition', 'uCP').replace('uniform vec3 uSun;', 'uniform vec3 uSun; uniform vec3 uCP;') + /* glsl */ `
      varying vec2 v; uniform sampler3D tN; uniform sampler2D tD; uniform mat4 uIP,uCW; uniform float uCloud;
      const float LO=78., HI=150.;
      float dens(vec3 p, bool fine){
        float h=(p.y-LO)/(HI-LO); if(h<0.||h>1.) return 0.;
        vec3 w=vec3(uTime*2.2,0.,uTime*.9);
        float big=texture(tN,vec3((p.xz+w.xz)/2300.,.37).xzy).b;
        float mdl=texture(tN,(p+w)/vec3(620.,420.,620.)).r;
        float top=.30+.62*smoothstep(.30,.68,big*.55+mdl*.5);
        float d=mdl*.85+.42-smoothstep(0.,1.,h/max(top,.05))*1.05;
        if(fine){ float e=texture(tN,(p+w*1.4)/vec3(120.,95.,120.)).g; d-=(1.-e)*mix(.22,.52,h); }
        return clamp(d*1.6,0.,1.)*smoothstep(0.,1.,(h-.09*mdl)/(.08+.20*big));
      }
      float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(k*sqrt(k)); }
      void main(){
        float z=texture2D(tD,v).r; vec4 q=uIP*vec4(v*2.-1.,z*2.-1.,1.); q/=q.w; vec3 wp=(uCW*q).xyz;
        vec4 qf=uIP*vec4(v*2.-1.,1.,1.); vec3 rd=normalize((uCW*vec4(qf.xyz/qf.w,1.)).xyz-uCP); vec3 ro=uCP;
        float tMax=z>=1.?1e5:length(wp-ro);
        float a=(LO-ro.y)/rd.y, b=(HI-ro.y)/rd.y; float t0=min(a,b), t1=max(a,b);
        if(ro.y>LO&&ro.y<HI){ t0=0.; t1=rd.y>0.?b:a; }
        t0=max(t0,0.); t1=min(min(t1,tMax),5200.);
        if(t1<=t0||uCloud<=0.){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
        float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float t=t0, T=1.; vec3 L=vec3(0.); float mu=dot(rd,uSun);
        float ph=hg(mu,.72)*.10+hg(mu,.25)*.55+hg(mu,-.2)*.35;
        vec3 sc=vec3(1.30,.66,.34)*smoothstep(.35,1.,uDawn), up=mix(vec3(.10,.13,.26),vec3(.40,.38,.60),uDawn), dn=mix(vec3(.04,.05,.10),vec3(.20,.14,.24),uDawn);
        float base=max(3.2,(min(t1,1600.)-t0)/float(STEPS)*.55);
        t+=base*ign;
        for(int i=0;i<STEPS;i++){
          if(t>t1||T<.015) break;
          float st=max(base,t*.026); vec3 p=ro+rd*t;
          float d=dens(p,t<1800.)*uCloud;
          if(d>.004){
            float h=(p.y-LO)/(HI-LO);
            float od=0.; od+=dens(p+uSun*9.,true)*10.; od+=dens(p+uSun*28.,false)*24.; od+=dens(p+uSun*70.,false)*48.; od*=.028;
            float li=exp(-od*1.)*.62+exp(-od*.32)*.30+exp(-od*.09)*.12;
            float pw=1.-exp(-d*5.);
            vec3 S=sc*li*ph*mix(.55,1.35,pw)+mix(dn,up,smoothstep(.0,.95,h))*.62;
            S=mix(S,skyCol(normalize(vec3(rd.x,.03,rd.z))),1.-exp(-t*.00042));
            float sg=d*.060; float tr=exp(-sg*st); L+=T*(1.-tr)*S; T*=tr;
          } else st*=1.35;
          t+=st;
        }
        // kalan uzaklık ufka karışır
        gl_FragColor=vec4(L,T);
      }`,
    })

    this.mComp = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      defines: { R0: low ? 0 : 1 },
      uniforms: { tS: { value: this.scene.texture }, tC: { value: this.cl.texture }, uCloud: this.uCloud, uTx: { value: new THREE.Vector2() }, tD: { value: this.scene.depthTexture }, uN: { value: 0.3 } },
      vertexShader: VS,
      // sis yarım çözünürlükte: derinliği uyan örneklerden kenarı koruyarak büyüt
      fragmentShader: `varying vec2 v; uniform sampler2D tS,tC,tD; uniform float uCloud,uN; uniform vec2 uTx;
        float ld(vec2 p){ float z=texture2D(tD,p).r; return uN/max(1.-z,1e-7); }
        void main(){ vec3 c=texture2D(tS,v).rgb; c=min(max(c,vec3(0.)),vec3(30.));
          if(uCloud>0.){ float d0=log(ld(v)); vec2 b=(floor(v/uTx-.5)+.5)*uTx; vec4 k=vec4(0.); float ws=0.;
            for(int y=-R0;y<=R0+1;y++)for(int x=-R0;x<=R0+1;x++){ vec2 p=b+vec2(float(x),float(y))*uTx; vec2 o=(p-v)/uTx; float w=exp(-dot(o,o)*.55)/(1e-3+abs(log(ld(p))-d0)*6.); w=min(w,1e3*exp(-dot(o,o)*.55)); k+=texture2D(tC,p)*w; ws+=w; }
            k/=ws; c=c*k.a+k.rgb; }
          gl_FragColor=vec4(c,1.); }`,
    })

    this.mFinal = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tC: { value: this.comp.texture }, uTime: U.uTime, uDawn: U.uDawn, uY: { value: 10 }, uFade: { value: 1 }, uExp: { value: 1 }, uAsp: { value: 1.6 } },
      vertexShader: VS,
      fragmentShader: /* glsl */ `varying vec2 v; uniform sampler2D tC; uniform float uTime,uDawn,uY,uFade,uExp,uAsp;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(vec2(i,1.)),h(vec2(i+1.,1.)),f); }
        float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
        void main(){
          vec2 uv=v; float x=v.x*uAsp;
          // su çizgisi: yüzey merceği aşar
          float wv=(n1(x*3.+uTime*1.4)-.5)*.10+(n1(x*9.-uTime*2.)-.5)*.03;
          float line=1.12-clamp((uY+.15)/2.6,0.,1.)*1.32+wv; // üstteyken aşağıdan yükselir
          float murk=uY>.0?step(v.y,line):smoothstep(-9.,-.2,uY);
          float edge=uY>.0?exp(-abs(v.y-line)*170.)*step(.02,line):0.;
          if(uY>0.&&uY<2.8) uv+=vec2(0.,-1.)*exp(-abs(v.y-line)*26.)*.05;
          vec3 c=texture2D(tC,uv).rgb*uExp;
          if(murk>.001){
          float bub=0.; for(int i=0;i<3;i++){ float f=float(i); vec2 q=vec2(x*(9.+f*7.),v.y*(7.+f*5.)-uTime*(2.2+f)); vec2 id=floor(q); vec2 o=fract(q)-.5-(vec2(h(id),h(id+9.))-.5)*.5; float r=.03+.15*h(id+3.); float dd=length(o); bub+=(smoothstep(r,r-.05,dd)*.25+smoothstep(.05,.0,abs(dd-r))*.8)*step(.80,h(id+5.)); }
          vec3 mk=mix(vec3(.004,.05,.065),vec3(.03,.24,.27),v.y+.25*n2(vec2(x*2.,v.y*3.-uTime*.6)))+vec3(.35,.7,.68)*bub*.35;
          c=mix(c,mk,murk*(uY>0.?.97:1.)); }
          c+=vec3(.42,.62,.62)*edge*.42;
          float l=dot(c,vec3(.2126,.7152,.0722));
          c*=mix(vec3(.95,1.,1.06),vec3(1.04,1.,.95),smoothstep(.1,.9,l));
          vec2 p=v-.5; c*=1.-dot(p,p)*mix(.62,.28,uDawn);
          c=aces(c*.92);
          c=pow(c,vec3(1./2.2));
          c+=(h(gl_FragCoord.xy+fract(uTime*7.)*91.)-.5)*.022;
          gl_FragColor=vec4(c*uFade,1.);
        }`,
    })
  }
  size(w, h) {
    this.scene.setSize(w, h)
    this.comp.setSize(w, h)
    const cw = Math.ceil(w * this.cloudScale), ch = Math.ceil(h * this.cloudScale)
    this.cl.setSize(cw, ch)
    this.mComp.uniforms.uTx.value.set(1 / cw, 1 / ch)
    this.mFinal.uniforms.uAsp.value = w / h
    const b = this.low ? 0.5 : 1 // telefonda ışıma yarım çözünürlükte
    this.bloom.setSize(Math.round(w * b), Math.round(h * b))
  }
  // Geçiş malzemeleri, önceden derlemek için tek sahnede
  warm(screen) {
    const b = this.bloom
    const list = screen ? [this.mFinal] : [this.mCloud, this.mComp, b.materialHighPassFilter, ...b.separableBlurMaterials, b.compositeMaterial, b.blendMaterial]
    const sc = new THREE.Scene()
    for (const m of list) if (m) sc.add(new THREE.Mesh(this.quad.geometry, m))
    return sc
  }
  pass(mat, target) {
    this.quad.material = mat
    this.r.setRenderTarget(target)
    this.r.render(this.qs, this.cam)
  }
  render(scene, camera) {
    const r = this.r
    r.setRenderTarget(this.scene)
    r.clear()
    r.render(scene, camera)
    if (this.uCloud.value > 0) {
      const u = this.mCloud.uniforms
      u.uIP.value.copy(camera.projectionMatrixInverse)
      u.uCW.value.copy(camera.matrixWorld)
      u.uCP.value.copy(camera.position)
      this.pass(this.mCloud, this.cl)
    }
    this.mComp.uniforms.uN.value = camera.near
    this.pass(this.mComp, this.comp)
    this.bloom.render(r, null, this.comp, 0, false)
    this.pass(this.mFinal, null)
  }
}
