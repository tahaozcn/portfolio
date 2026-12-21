import * as THREE from 'three'
import { shader, U } from './common.js'

// Kusursuz döşenen dalga dokusu: tam sayı dalga vektörlü sinüs toplamı (yükseklik, eğim x, eğim z)
export function waveTexture(renderer) {
  const S = 512
  const rt = new THREE.WebGLRenderTarget(S, S, {
    type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false,
  })
  rt.texture.anisotropy = 8
  const q = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 v;
      float h(float n){ return fract(sin(n*91.17)*4375.85); }
      void main(){ vec3 s=vec3(0.);
        for(int i=0;i<90;i++){ float f=float(i);
          float k=2.+pow(h(f+1.),1.7)*34.; float a=(h(f+40.)-.5)*3.6+.6;
          vec2 K=floor(vec2(cos(a),sin(a))*k+.5); float L=max(length(K),1.);
          float A=.95/pow(L,1.35); float ph=6.2831853*(dot(K,v)+h(f+80.));
          s+=vec3(A*sin(ph),A*cos(ph)*K*.30); }
        gl_FragColor=vec4(s,1.); }`,
    })
  )
  const sc = new THREE.Scene().add(q)
  renderer.setRenderTarget(rt)
  renderer.render(sc, new THREE.Camera())
  renderer.setRenderTarget(null)
  return rt.texture
}

export function makeWater(renderer) {
  const uniforms = {
    tWave: { value: waveTexture(renderer) },
    tRefl: { value: null },
    uRefl: { value: new THREE.Matrix4() },
    uBoats: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)) }, // x, z, yarı boy, açı
  }
  const mat = shader({
    side: THREE.DoubleSide,
    uniforms,
    vert: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    frag: /* glsl */ `varying vec3 vP; uniform sampler2D tWave,tRefl; uniform mat4 uRefl; uniform vec4 uBoats[8];
    vec3 waves(vec2 p){
      float t=uTime;
      vec3 a=texture2D(tWave,p/210.+t*vec2(.0052,.0031)).xyz;
      vec3 b=texture2D(tWave,mat2(.8,.6,-.6,.8)*p/61.+t*vec2(-.011,.015)).xyz;
      vec3 c=texture2D(tWave,mat2(.5,-.866,.866,.5)*p/17.+t*vec2(.031,-.022)).xyz;
      return a*vec3(1.,.5,.5)+b*.8+c*.75;
    }
    void main(){
      vec3 V=cameraPosition-vP; float d=length(V); V/=d;
      vec3 w=waves(vP.xz);
      if(uUnder>.5){
        // Snell penceresi
        vec3 n=normalize(vec3(-w.y*.55,-1.,-w.z*.55)); float c=dot(n,-V)*-1.;
        float up=abs(dot(V,n));
        float win=smoothstep(.62,.80,up);
        vec3 col=mix(vec3(.004,.045,.055),vec3(.10,.30,.36)+vec3(.30,.16,.08)*max(dot(normalize(V.xz+1e-4),-normalize(uSun.xz)),0.),win);
        col+=vec3(.30,.42,.40)*pow(clamp(w.x*.5+.5,0.,1.),5.)*win;
        gl_FragColor=vec4(atmos(col,vP),1.); return;
      }
      float amp=mix(.16,.035,smoothstep(40.,900.,d));
      vec3 n=normalize(vec3(-w.y*amp,1.,-w.z*amp));
      float nv=max(dot(n,V),0.); float F=.022+.978*pow(1.-nv,5.);
      vec4 rp=uRefl*vec4(vP,1.); vec2 uv=rp.xy/rp.w;
      vec2 off=n.xz*vec2(.55,1.)*mix(.55,.22,smoothstep(20.,500.,d));
      vec3 r=vec3(0.); float ws=0.;
      float j=(h21(gl_FragCoord.xy)-.5)*.8;
      for(int i=0;i<7;i++){ float f=(float(i)-3.+j)/3.; float g=exp(-f*f*1.6);
        vec2 u=uv+off*vec2(.35,.20)+vec2(off.x*f*.20,(abs(off.y)*.35+.022)*f);
        r+=min(texture2D(tRefl,clamp(u,.002,.998)).rgb,vec3(2.2))*g; ws+=g; }
      r/=ws;
      vec3 body=mix(vec3(.0035,.016,.026),vec3(.03,.075,.095),uDawn);
      body+=skyCol(vec3(0.,1.,0.))*.04*(w.x*.5+.5);
      vec3 col=mix(body,r,clamp(F*1.05+.02,0.,1.));
      // dümen suyu: köpük, dalga dokusundan kırılır
      float foam=0.;
      for(int i=0;i<8;i++){ vec4 b=uBoats[i]; if(b.z<=0.) continue;
        vec2 q=vP.xz-b.xy; if(dot(q,q)>b.z*b.z*90.) continue;
        vec2 f=vec2(cos(b.w),-sin(b.w)); float x=dot(q,f), z=dot(q,vec2(-f.y,f.x));
        float back=-(x-b.z*.8); float az=abs(z);
        float arm=back*.24+b.z*.10;
        float v=exp(-pow((az-arm)/(b.z*.05+back*.045),2.))*smoothstep(0.,b.z*.4,back)*exp(-back/(b.z*3.2));
        float tail=smoothstep(b.z*1.6,b.z*2.2,back)*exp(-pow(z/(b.z*.16+back*.05),2.))*exp(-(back-b.z*1.8)/(b.z*2.6));
        float hullF=smoothstep(b.z*.30,b.z*.16,az)*step(abs(x),b.z*1.02)*.55;
        vec2 fp=vP.xz+f*uTime*b.z*.12;
        float nn=vn(fp*1.6)*.6+vn(fp*4.1)*.4;
        foam+=(v*1.1+tail*1.0+hullF)*smoothstep(.30,.85,nn+w.x*.12);
      }
      foam=clamp(foam,0.,1.);
      col=mix(col,shade(vec3(.85,.9,.93),vec3(0.,1.,0.))*1.5,foam*.85);
      // güneş yolu
      vec3 h=normalize(V+uSun); float sp=pow(max(dot(n,h),0.),420.);
      col+=sunCol()*sp*2.2*smoothstep(.0,.08,uSun.y);
      gl_FragColor=vec4(atmos(col,vP),1.);
    }`,
  })
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(8000, 64), mat)
  mesh.rotation.x = -Math.PI / 2
  return { mesh, uniforms }
}

// Düzlemsel yansıma kamerası (y = 0)
export class Mirror {
  constructor(size, scale) {
    this.scale = scale
    this.rt = new THREE.WebGLRenderTarget(size.x * scale, size.y * scale, { type: THREE.HalfFloatType, samples: 0 })
    this.cam = new THREE.PerspectiveCamera()
    this.t = new THREE.Vector3()
  }
  resize(w, h) {
    this.rt.setSize(Math.max(2, (w * this.scale) | 0), Math.max(2, (h * this.scale) | 0))
  }
  render(renderer, scene, cam, uRefl) {
    const c = this.cam
    cam.getWorldDirection(this.t)
    c.position.copy(cam.position)
    c.position.y *= -1
    c.up.set(0, -1, 0)
    this.t.y *= -1
    c.lookAt(this.t.add(c.position))
    c.near = cam.near
    c.far = cam.far
    c.projectionMatrix.copy(cam.projectionMatrix)
    c.projectionMatrix.elements[8] *= -1
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    c.updateMatrixWorld()
    uRefl.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    uRefl.value.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
    U.uMirror.value = 1
    renderer.setRenderTarget(this.rt)
    renderer.clear()
    renderer.render(scene, c)
    renderer.setRenderTarget(null)
    U.uMirror.value = 0
  }
}
