import * as THREE from 'three'
import { shader } from './common.js'

export function makeSky({ low }) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(9000, 48, 32),
    shader({
      side: THREE.BackSide,
      depthWrite: false,
      vert: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      frag: /* glsl */ `varying vec3 vD;
      void main(){
        vec3 d=normalize(vD);
        if(uUnder>.5){ gl_FragColor=vec4(underCol(d),1.); return; }
        vec3 c=skyCol(d);
        // ince yüksek bulutlar: güneş tarafı alttan yanar
        float y=max(d.y,.0);
        vec2 q=d.xz/(y+.16);
        q=mat2(.86,.5,-.5,.86)*q;
        float n=fbm(q*vec2(.55,2.3)+vec2(uTime*.004,3.)+${low ? '(vn(q*.8)*.62+vn(q*1.6)*.35)' : 'fbm(q*.8)'}*1.1);
        float n2=${low ? 'vn(q*vec2(2.1,7.)+9.)*.62+vn(q*vec2(4.2,14.))*.35' : 'fbm(q*vec2(2.1,7.)+9.)'};
        float cl=smoothstep(.46,.86,n*.82+n2*.26)*smoothstep(.02,.16,y)*(1.-smoothstep(.55,.95,y));
        float az=dot(normalize(d.xz),normalize(uSun.xz))*.5+.5;
        vec3 lit=mix(mix(vec3(.045,.05,.13),vec3(.62,.16,.12),az*az*az),mix(vec3(.58,.48,.66),vec3(1.25,.66,.48),az*az),uDawn);
        c=mix(c,lit,cl*mix(.62,.7,uDawn));
        // yıldızlar
        vec3 sd=d*240.; vec2 sp=vec2(atan(d.z,d.x)*170.,d.y*230.); vec2 id=floor(sp);
        float r=h21(id); vec2 o=fract(sp)-.5-(vec2(h21(id+7.),h21(id+3.))-.5)*.6;
        float st=step(.972,r)*smoothstep(.13,.0,length(o))*(.55+.45*sin(uTime*(1.+r*3.)+r*90.));
        c+=vec3(.75,.85,1.)*st*smoothstep(.12,.5,y)*(1.-smoothstep(.05,.5,uDawn))*(1.-cl)*(.25+3.*fract(r*77.)*fract(r*77.));
        // güneş
        float m=dot(d,uSun);
        c+=vec3(9.,5.2,2.6)*smoothstep(.99982,.99990,m)*smoothstep(.5,.9,uDawn);
        c+=vec3(1.5,.75,.35)*pow(max(m,0.),1400.)*smoothstep(.5,.9,uDawn);
        gl_FragColor=vec4(c,1.);
      }`,
    })
  )
  m.renderOrder = 10 // en son: yalnız boş kalan pikselleri boyar
  m.frustumCulled = false
  return m
}
