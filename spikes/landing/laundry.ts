import * as T from "three/webgpu"
import { attribute, dot, normalWorld, positionLocal, sin, vec3 } from "three/tsl"
import { box, flush, put, rod, surface } from "./geometry"
import { seconds } from "./garden"
import { lineHeight, poleZ } from "./landing"
import type { Palette } from "./materials"

export function laundry({linen}:Palette) {
  const peg=surface(0xc89760),spring=surface(0x948479,.36,.6)
  const cloth=surface(0xffffff,.92)
  cloth.side=T.DoubleSide
  cloth.normalMap=linen.normalMap
  cloth.normalScale.setScalar(.29)
  const dye=attribute("dye","vec3")
  cloth.colorNode=dye.mul(vec3(linen.colorNode! as T.Node<"vec3">))
  const through=dot(normalWorld,vec3(-.516,.13,-.846)).abs().pow(1.4)
  cloth.emissiveNode=dye.mul(vec3(.94,.604,.32)).mul(through.mul(.49).add(.428))
  const drop=attribute("drop","float")
  const billow=seconds.mul(1.68).sub(positionLocal.x.mul(2.4)).sub(drop.mul(2.76))
  const wave=sin(billow).mul(.073).add(sin(billow.mul(2.1).add(positionLocal.x.mul(7))).mul(.021)).mul(drop)
  cloth.positionNode=positionLocal.add(vec3(wave.mul(.36),wave.mul(-.15),wave))

  function pin(x:number){
    const y=lineHeight(x)
    for(const d of [-1,1])box(peg,[x,y+.035,poleZ+d*.011],[.022,.114,.016],.003,d*.051)
    rod(spring,[x-.013,y+.041,poleZ],[x+.013,y+.041,poleZ],.009)
    for(const d of [-1,1])box(spring,[x,y+.033,poleZ+d*.019],[.022,.004,.003])
  }
  function drape(center:number,w:number,h:number,shirt:boolean,seed:number) {
    const nx=shirt?72:168,ny=shirt?72:151
    const g=new T.PlaneGeometry(w,h,nx,ny)
    const p=g.attributes.position,uv=g.attributes.uv
    const shoulder=18
    const arm=13
    if(shirt){
      const index=[]
      for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){
        if(j>=shoulder && (i<arm||i>=nx-arm))continue
        const q=j*(nx+1)+i
        index.push(q,q+nx+1,q+1,q+1,q+nx+1,q+nx+2)
      }
      g.setIndex(index)
    }
    const dye=new Float32Array(p.count*3),drop=new Float32Array(p.count)
    const base=new T.Color(shirt?0xfff4e5:0x983e30)
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++) {
      const u=i/nx,v=j/ny,k=j*(nx+1)+i
      const r=2*u-1,b=Math.abs(r),s=Math.sign(r)
      const sleeve=shirt?Math.max(0,1-Math.min(i,nx-i)/arm):0
      const body=shirt?Math.min(1,b*nx/(nx-2*arm)):b
      const fall=v
      const arc=1-body*body
      const a=seed+v*3.7+u*11
      const stress=fall-.329*arc
      const crease=Math.sin(34*stress+Math.sin(a)*1.7)*Math.exp(-fall*3)
      const pleat=Math.sin(r*17+Math.sin(a)*.85+2.2*v*r)+.32*Math.sin(r*34+v*6)+.22*Math.cos(r*57-v*5)
      const edge=Math.min(i,nx-i,j,ny-j)
      const cuff=shirt && sleeve>0 && Math.abs(j-shoulder)<2
      const hem=edge<2||cuff
      const X=shirt ? s*(body*w*.327+sleeve*w*(.213-.219*v)-.016*Math.sin(v*3.5)*body) : r*w*.5
      const x=center+X-fall*fall*(shirt?.062:.124)+.014*Math.sin(a)*fall
      const neck=shirt?.045*Math.max(0,1-(b/.31)**2)*(1-v)**4:0
      const y=lineHeight(x)-neck-h*fall-(shirt?.052:.121)*arc*(1-.42*fall)-.019*Math.sin(a)*fall
        -sleeve*(.101-.19*v)+.018*crease*fall+.031*fall*r
      const z=poleZ+.012+fall*fall*(shirt?.139:.241)+Math.min(1,fall*6+arc*.38)*
        ((shirt?.007:.012)*pleat+.013*crease+.019*Math.sin(18*stress+seed)*arc)+.003*Number(hem)
      p.setXYZ(k,x,y,z)
      uv.setXY(k,u*w*1.72,fall*h*1.72)
      drop[k]=fall
      const seam=shirt&&(Math.abs(b-.64)<.018&&v<.31||j<4&&b<.48)
      const fold=shirt?0:.113*Math.sin(22*stress+3*Math.sin(5*v+r)+seed)
      const tone=(hem||seam?.63:1)*(.81+fold+.052*pleat+.055*crease+.052*Math.sin(stress*18+seed))
      dye.set([base.r*tone,base.g*tone,base.b*tone],3*k)
    }
    g.setAttribute("dye",new T.BufferAttribute(dye,3))
    g.setAttribute("drop",new T.BufferAttribute(drop,1))
    g.computeVertexNormals()
    put(g,cloth)
    for(const d of [-1,1])pin(center+d*w*(shirt?.32:.496))

  }
  drape(-1.345,.451,.641,true,.72)
  drape(-.784,.498,.756,true,2.04)
  drape(-.215,.441,.707,true,3.12)
  drape(1.179,1.119,1.251,false,1.65)
  flush()
}
