import * as T from "three/webgpu"
import { abs, attribute, mix, positionLocal, sin, texture, uniform, uv, vec3 } from "three/tsl"
import { ball, curve, flush, put, rand, range, rod, surface, V, type Point } from "./geometry"
import type { Palette } from "./materials"

export const seconds=uniform(0)
const breeze=sin(seconds.mul(1.7).add(positionLocal.x.mul(2.3)).add(positionLocal.z)).add(
  sin(seconds.mul(3.58).sub(positionLocal.y.mul(5.1)).add(positionLocal.z.mul(3))).mul(.34))
const stem=surface(0x595928)
const bark=surface(0x66492b)
const straw=surface(0xac7847)
const green=[0x5c7635,0x667638,0x698140,0x535d29,0x3b5225,0x50662d]
const pick=(a:number[])=>a[Math.floor(rand()*a.length)]
const tau=Math.PI*2

// Ribs are folded into the mesh. Finer lateral veins follow the same coordinates.
class Leaves {
  vertices:number[]=[]
  indices:number[]=[]
  coords:number[]=[]
  colors:number[]=[]
  constructor(readonly coarse=false) {}
  blade(origin:Point,angle:number,length:number,width:number,rise:number,tint:number,serration=0) {
    const base=this.vertices.length/3,rows=this.coarse?2:12,cols=this.coarse?2:4
    const color=new T.Color(tint).multiplyScalar(range(.7,1.31))
    const bend=range(.1,.42),twist=range(-.59,.59),c=Math.cos(angle),s=Math.sin(angle)
    for(let j=0;j<=rows;j++) {
      const v=j/rows
      const spread=Math.sin(Math.PI*v**.84)**.77*(1-(j%2)*serration)
      for(let i=0;i<=cols;i++) {
        const u=i/cols*2-1
        const side=u*width*(.006+spread)*(1+.083*Math.sin(12*v+angle))
        const mid=length*v
        const y=rise*v+length*bend*Math.sin(v*Math.PI)+Math.abs(side)*.32+twist*side*(.3+v)
        this.vertices.push(origin[0]+c*mid-s*side,origin[1]+y,origin[2]+s*mid+c*side)
        this.coords.push(i/cols,v)
        const k=.57+.43*v+.14*Math.abs(u)
        this.colors.push(color.r*k,color.g*k,color.b*k)
        if(i&&j) {
          const q=base+j*(cols+1)+i
          this.indices.push(q-cols-2,q-1,q,q-cols-2,q,q-cols-1)
        }
      }
    }
  }
  finish() {
    const g=new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute("position",new T.Float32BufferAttribute(this.vertices,3))
    g.setAttribute("uv",new T.Float32BufferAttribute(this.coords,2))
    g.setAttribute("leaf",new T.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    const m=surface(0xffffff,.56)
    m.side=T.DoubleSide
    const u=abs(uv().x.sub(.5)),v=uv().y
    const vein=v.sub(u.pow(1.55).mul(.67)).mul(26)
    const veins=sin(vein).abs().smoothstep(.02,.21).oneMinus().mul(.72).add(u.smoothstep(.003,.031).oneMinus().mul(1.13))
    const color=attribute("leaf","vec3")
    m.colorNode=this.coarse?color:color.mul(veins.add(.85))
    m.emissiveNode=color.mul(vec3(.46,.36,.13)).mul(v.add(.48))
    m.positionNode=positionLocal.add(vec3(.005,.002,.009).mul(breeze).mul(v))
    put(g,m)
  }
}

export const canopy=new Leaves(true)
export function crown(p:Point,w:number,h:number,n:number) {
  for(let i=0;i<n;i++){
    const a=rand()*tau,r=Math.sqrt(rand()),y=range(-1,1)*Math.sqrt(1-r*r)
    canopy.blade([p[0]+w*r*Math.cos(a),p[1]+y*h,p[2]+w*r*Math.sin(a)],a,range(.09,.21),.062,range(-.09,.13),pick(green))
  }
}

function flower(p:Point) {
  const petal=surface(0xfff4ce,.69)
  petal.side=T.DoubleSide
  petal.emissive.setHex(0x746646)
  const center=surface(0xb29855)
  for(let i=0;i<81;i++) {
    const a=i*2.39996,h=1-i/72,r=Math.sqrt(1-h*h)
    const up=new V(r*Math.sin(a),h,r*Math.cos(a))
    const rot=new T.Quaternion().setFromUnitVectors(new V(0,1,0),up)
    const at=new V(...p).addScaledVector(up,range(.111,.144))
    for(let k=0;k<4;k++){
      const g=new T.SphereGeometry(1,6,4).scale(.014,.003,.017)
      g.translate(0,.002,.013).rotateX(-.29).rotateY(a+k*Math.PI/2)
      put(g.applyQuaternion(rot),petal,at.toArray())
    }
    ball(center,at.clone().addScaledVector(up,.005).toArray(),[.004,.005,.004],6)
  }
}

export function garden({dust}:Palette) {
  const leaves=new Leaves()
  for(let i=0;i<25;i++)crown([2.97,3.71,range(-4.21,2.11)],.218,.129,44)
  const soil=surface(0x322017),fruit=surface(0xda310b,.31)
  fruit.emissive.setHex(0x510d01)
  const clay=surface(0xffffff,.83)
  const dirt=texture(dust.map!,uv().mul(1.4)).r
  const pigment=texture(dust.map!,uv().mul(2.3)).g
  const lime=positionLocal.y.add(pigment.mul(.031)).mul(76).sin().mul(.117).add(dirt).smoothstep(.57,.81)
  clay.colorNode=mix(vec3(.399,.137,.069).mul(pigment.mul(1.7).add(.24)),vec3(.55,.383,.237),lime)
  clay.normalMap=dust.normalMap
  clay.normalScale.setScalar(.48)
  function pot(x:number,z:number,s:number) {
    const profile=[[.03,.004],[.173,.005],[.191,.016],[.194,.041],[.19,.049],[.18,.05],[.175,.029],[.144,.024],[.148,.053],[.204,.315],[.209,.32],[.226,.326],[.231,.378],[.229,.392],[.222,.398],[.204,.398],[.196,.387],[.192,.347],[.025,.343]]
    put(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r*s,y*s)),72),clay,[x,0,z])
    rod(soil,[x,.332*s,z],[x,.356*s,z],.196*s,.196*s,48)
    for(let i=0;i<68;i++){
      const a=rand()*tau,r=Math.sqrt(rand())*.187*s
      ball(rand()>.23?soil:bark,[x+r*Math.cos(a),.357*s,z+r*Math.sin(a)],[.009,.006,.012],5)
    }
  }
  pot(2.545,-.115,1.15)
  pot(2.197,.319,.84)
  for(let j=0;j<3;j++){
    const x=2.52+.115*Math.cos(j*tau/3),z=-.11+.116*Math.sin(j*tau/3)
    rod(straw,[x,.37,z],[x-.07,1.84-j*.11,z+.06],.011,.008)
    const points:Point[]=[]
    for(let i=0;i<12;i++){
      const y=.409+i*.114-j*.006,a=2.4*i+j
      const p:Point=[x-.036*i/11+.039*Math.sin(a),y,z+.051*Math.cos(a)]
      points.push(p)
      if(i%3===1)rod(bark,[x-.044,y,z-.012],[x+.031,y,z+.044],.009)
      const end:Point=[p[0]+.25*Math.cos(a),y+range(-.065,.139),p[2]+.25*Math.sin(a)]
      rod(stem,p,end,.005,.002,7)
      for(let k=0;k<7;k++){
        const q=new V(...p).lerp(new V(...end),.19+k*.133)
        leaves.blade(q.toArray(),a+(k===6?0:1.15*(k%2?1:-1)),range(.108,.18),range(.031,.055),range(-.098,.03),pick(green),.32)
      }
      if(i%4===2){
        const branch=new V(...p).lerp(new V(...end),.77)
        for(let f=0;f<3;f++){
          const angle=a+f*2.09,R=range(.044,.073)
          const q:Point=[branch.x+.077*Math.cos(angle),y-.083-.04*f,branch.z+.077*Math.sin(angle)]
          rod(stem,branch.toArray(),q,.004,.002)
          const tomato=new T.SphereGeometry(1,32,24)
          const pos=tomato.attributes.position
          for(let n=0;n<pos.count;n++) {
            const x=pos.getX(n),y=pos.getY(n),z=pos.getZ(n)
            const lobe=R*(1+.057*Math.sin(5*Math.atan2(z,x)+angle)*Math.max(0,y+.25))
            pos.setXYZ(n,x*lobe,(y*.92-.157*Math.max(0,y)**16)*R,z*lobe)
          }
          tomato.computeVertexNormals()
          put(tomato,i===10&&f===2?stem:fruit,q)
          for(let k=0;k<6;k++) leaves.blade([q[0],q[1]+R*.87,q[2]],k*1.047,.034,.006,-.009,0x374222)
        }
      }
    }
    curve(stem,points,.009)
  }
  for(let j=0;j<11;j++){
    const a=j*2.4,h=range(.194,.394)
    const p:Point=[2.16+.157*Math.cos(a),.295+h,.336+.157*Math.sin(a)]
    rod(stem,[2.16,.29,.336],p,.005)
    for(let k=0;k<10;k++) leaves.blade([p[0],p[1]-k*.019,p[2]],k*2.4+a,range(.104,.17),.049,range(-.061,.073),pick(green))
  }
  for(let i=0;i<11;i++) {
    const x=-2.09-i%4*.42,z=.89-Math.floor(i/4)*.4,h=range(.79,1.016)
    const end:Point=[x,h+.045,z]
    rod(stem,[x,.415,z],end,.009)
    for(let j=0;j<23;j++){
      const a=j*2.4
      leaves.blade([x,h-.016*j,z],a,range(.185,.353),range(.07,.118),range(-.116,.082),pick(green),.094)
    }
    if(i%3!==2) flower(end)
  }
  for(let i=0;i<16;i++){
    const wall=i<11
    const x=wall?2.917:range(-3.68,-2.04),z=wall?range(-3.9,1.83):1.226
    const h=wall?3.74:.72,len=wall?range(.43,1.91):range(.28,.68)
    const path:Point[]=[]
    for(let j=0;j<19;j++) {
      const v=j/18,sway=.133*Math.sin(v*5+i)+.039*Math.cos(v*13)+.15*v*Math.sin(i*4)
      const p:Point=wall?[x-.17*Math.exp(-7*v)-.027*Math.cos(j*.43),h-len*v,z+sway]:[x+sway,h-len*v,z]
      path.push(p)
      leaves.blade(p,wall?Math.PI+(.82+rand()*.65)*(j%2?1:-1):Math.PI*.5+(.99+rand()*.52)*(j%2?1:-1),range(.063,.146),range(.034,.064),range(-.088,-.011),pick(green))
    }
    curve(bark,path,.004)
  }
  for(let i=0;i<670;i++){
    const side=rand()>.5?1:-1
    const z=range(-4.42,1.15)
    const y=-.16*Math.min(10,Math.ceil((1.2-z)/.36))
    const x=side*(1.265-rand()**2*.114)
    const r=range(.002,.013)
    if(i%4===0)leaves.blade([x,y,z],rand()*tau,r*1.5,r*.28,r*1.47,0x777041)
    else ball(i%3===0?bark:soil,[x,y+.001,z],[r,r*.56,r*.8],5)
  }
  leaves.finish()
  flush()
}
