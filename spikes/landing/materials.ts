import * as T from "three/webgpu"
import { mix, positionWorld, texture, uv, vec2, vec3 } from "three/tsl"
import { put, rand, range, surface, V, type Point } from "./geometry"

const relief=new Map<T.Material,Uint8ClampedArray>()
const loader=new T.TextureLoader()
async function scan(id:string,tint:number,gain:number,strength:number,roughness:number,metal=0) {
  async function load(kind:string){
    const t=await loader.loadAsync(`assets/${id}-${kind}-4k.jpg`)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=8
    return t
  }
  const m=surface(tint,roughness,metal)
  const [map,normal,rough]=await Promise.all(["diff","nor_gl","rough"].map(load))
  const tex=texture(map,id==="steel"?uv().mul(vec2(.46,3.2)):uv()).rgb
  const base=vec3(...new T.Color(tint).toArray())
  if(id==="door"){
    const worn=tex.r.sub(tex.b).smoothstep(.112,.31)
    m.colorNode=mix(base.mul(tex.g.mul(3.8)),vec3(.295,.148,.068).mul(tex.r.mul(2.2)),worn)
  } else if(id==="cast"){
    const run=texture(map,uv().mul(vec2(5.8,.36))).g
    const z=positionWorld.z
    const below=z.add(2.4).max(0).mul(.444).sub(.796).sub(positionWorld.y)
    const rivulet=run.smoothstep(.23,.43).oneMinus().mul(below.smoothstep(.01,.25)).mul(below.smoothstep(.59,1.2).oneMinus())
    m.colorNode=base.mul(tex.g.mul(gain).pow(1.7)).mul(mix(vec3(1),vec3(.54,.34,.19),rivulet))
  } else if(id==="stone"){
    const aggregate=texture(map,uv().mul(3.7)).g.mul(gain)
    m.colorNode=base.mul(tex.g.mul(gain).pow(1.27)).mul(aggregate.pow(.41))
  } else {
    m.colorNode=base.mul(tex.g.mul(gain).pow(id==="steel"?1.35:1.7))
  }
  m.roughnessNode=texture(rough).g.mul(roughness).add(.09)
  m.map=map
  m.normalMap=normal
  m.normalScale.setScalar(strength)
  if(["cast","dust","stone"].includes(id)){
    const disp=await load("disp")
    const c=new OffscreenCanvas(1024,1024).getContext("2d")!
    c.drawImage(disp.image,0,0,1024,1024)
    relief.set(m,c.getImageData(0,0,1024,1024).data)
    m.vertexColors=true
    disp.dispose()
  }
  return m
}
export async function materials(){
  const [cast,stone,dust,wood,steel,linen]=await Promise.all([
    scan("cast",0xa1988a,2.36,.97,1),
    scan("stone",0xb3a596,3.74,1.2,.95),
    scan("dust",0xc3af99,1.98,1.13,.97),
    scan("door",0x365e5e,1,.72,.85),
    scan("steel",0x67554b,3.55,.39,.73,.66),
    scan("linen",0xf1e7d2,2.23,.34,1),
  ])
  return {cast,stone,dust,wood,steel,linen}
}
export type Palette=Awaited<ReturnType<typeof materials>>

// Contract the sharp box onto a rounded core. The same displacement and
// chips meet on both sides of each seam, including the ends of each tread.
export function slab(m:T.Material,center:Point,dims:Point,bevel=.016,slope=0,spacing=.027) {
  const steps=dims.map(d=>Math.ceil(d/spacing)+4) as Point
  const g=new T.BoxGeometry(...dims,...steps)
  const {position,normal,uv}=g.attributes
  const tint=new Float32Array(position.count*3)
  const map=relief.get(m)!
  const p=new V(),n=new V(),core=new V()
  const half=dims.map(d=>d/2) as Point
  const scale=spacing>.03?3.5:2.45
  const u0=rand(),v0=rand(),phase=range(0,200)
  function grid(value:number,k:number) {
    const h=half[k],count=steps[k],edge=Math.round((h-Math.abs(value))*count/(2*h))
    return Math.sign(value)*(edge<2?h-edge*bevel*.5:(h-bevel)*(count-2*edge)/(count-4))
  }
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    p.set(grid(p.x,0),grid(p.y,1),grid(p.z,2))
    const {x,y,z}=p
    n.fromBufferAttribute(normal,i)
    const u=(n.x?z:x)/scale+u0,v=(n.y?-z:y)/scale+v0
    uv.setXY(i,u,v)
    core.set(...half).subScalar(bevel)
    core.set(Math.min(core.x,Math.max(-core.x,x)),Math.min(core.y,Math.max(-core.y,y)),Math.min(core.z,Math.max(-core.z,z)))
    n.subVectors(p,core).normalize()
    const edge=Math.max(0,1-Math.min(Math.hypot(half[0]-Math.abs(x),half[1]-Math.abs(y)),Math.hypot(half[2]-Math.abs(z),half[1]-Math.abs(y)),Math.hypot(half[0]-Math.abs(x),half[2]-Math.abs(z)))/.055)
    const h=(a:number,b:number)=>map[4*((Math.floor((a/scale+u0)*1024)&1023)+1024*(Math.floor((1-b/scale-v0)*1024)&1023))]/255
    const d=(h(x,z)+h(z,y)+h(x,y)-1.5)*.008
    const l=x+z+y+phase
    const chip=Math.max(0,Math.sin(23*l)+Math.sin(79*l)*.55+Math.sin(326*l)*.3-1.07)
    p.copy(core).addScaledVector(n,bevel+d-edge*bevel*chip)
    position.setXYZ(i,p.x,p.y+slope*z,p.z)
    const runoff=Math.pow(Math.max(0,Math.sin((x+z+phase)*14)+.27*Math.sin(l*58))*.71,4)
    const vertical=1-Math.abs(n.y)
    const base=Math.exp(-13*(y+half[1]))
    const top=Math.exp(-6*(half[1]-y))
    const streak=Math.pow(.5+.5*Math.sin(34*(x+z)+phase+Math.sin(87*(x+z))),4)
    const grime=vertical*(.57*base+.42*top+.38*runoff+.33*streak*top)
    const joint=.39*Math.exp(-65*Math.min(half[0]-Math.abs(x),half[2]-Math.abs(z)))
    const side=1.27-Math.abs(center[0]+x)
    const debris=center[1]<-.21 && side>0?.68*Math.exp(-14*side):0
    const dirt=(1-Math.min(.83,grime))*(1-.23*edge*chip)*(1-joint*(1-vertical))*(1-debris)
    tint.set([dirt,dirt**1.1,dirt**1.24],i*3)
  }
  g.setAttribute("color",new T.BufferAttribute(tint,3))
  g.computeVertexNormals()
  put(g,m,center)
}
