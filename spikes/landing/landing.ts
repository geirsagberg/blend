import {BoxGeometry, LatheGeometry, Vector2, MeshStandardNodeMaterial} from "three/webgpu"
import { ball, box, curve, flush, glow, put, rand, rod, surface, type Point } from "./geometry"
import {slab,type Palette} from "./materials"

export const lamp = [2.53,2.17,-.78] as const
export const poleZ=.43
export const lineHeight=(x:number)=>2.97-.14*(1-((x-.066)/1.796)**2)

export function landing({cast,stone,dust,wood,steel}:Palette) {
  const iron=surface(0x685448,.38,.76),brass=surface(0xdb9f56,.32,.79)
  const light=glow(0xffba58,8),black=surface(0x251f20)
  for(let i=-3;i<=3;i++)for(let j=0;j<5;j++)
    slab(stone,[i*1.07,-.15,1.69+j*.98],[1.066,.3,.977],.013)
  for(let d of [-1,1])for(let j=0;j<2;j++)
    slab(stone,[d*2.37,-.15,.72-j*.96],[1.713,.3,.957],.012)
  for(let i=0;i<10;i++)
    slab(stone,[0,-.16*(i+1)-.1,1.02-.36*i],[2.56,.2,.364],.012,0,.014)
  for(let i=-1;i<=1;i++)for(let j=0;j<2;j++)
    slab(stone,[i*.88,-1.77,-2.94-j*1.08],[.877,.34,1.078],.013)
  slab(cast,[0,-1.32,-4.6],[3.1,1.24,.25])
  slab(dust,[0,-.68,-4.6],[3.19,.11,.33])
  const slope=.16/.36
  for(const d of [-1,1]) {
    const x=1.4*d,a=d*1.176
    slab(cast,[x,-.58,-.6],[.25,1.33,3.6],.017,slope)
    slab(dust,[x,.134,-.6],[.291,.108,3.6],.012,slope)
    slab(cast,[x,-1.36,-3.46],[.24,1.32,2.13])
    slab(dust,[x,-.66,-3.46],[.295,.102,2.14])
    slab(cast,[x,.315,1.265],[.244,1.27,.19])
    slab(dust,[x,.99,1.265],[.3,.106,.24],.014)
    curve(iron,[[d*1.277,.831,1.29],[a,.831,1.28],[a,.809,1.18],[a,-.737,-2.31],[a,-.762,-2.5],[a,-.762,-4.4]],.028,42,14)
    for(const z of [-4.16,-2.63,-1.53,-.37,.84]) {
      const y=-.77+Math.max(0,z+2.4)*slope
      curve(steel,[[a,y,z],[a,y-.076,z],[d*1.219,y-.12,z],[d*1.27,y-.12,z]],.013,12)
      rod(steel,[d*1.264,y-.12,z],[d*1.284,y-.12,z],.054,.054,24)
      for(const dz of [-.037,.037])rod(brass,[d*1.257,y-.12,z+dz],[d*1.267,y-.12,z+dz],.007,.007,6)
    }
    const px=d<0?-1.73:1.862
    slab(dust,[d*1.404,-.16,2.4],[.246,.3,2.4])
    box(steel,[px,.014,poleZ],[.295,.026,.29],.005)
    for(const dx of [-.11,.11])for(const dz of [-.11,.11]) {
      rod(iron,[px+dx,.024,poleZ+dz],[px+dx,.034,poleZ+dz],.024)
      rod(steel,[px+dx,.034,poleZ+dz],[px+dx,.055,poleZ+dz],.017,.017,6)
      rod(iron,[px+dx,.052,poleZ+dz],[px+dx,.061,poleZ+dz],.009)
    }
    rod(steel,[px,.026,poleZ],[px,3.03,poleZ],.051,.043,24)
    for (const [y,r,h] of [[.028,.077,.11],[.137,.068,.016],[2.932,.056,.018],[3,.061,.024],[3.027,.052,.015]])
      rod(iron,[px,y,poleZ],[px,y+h,poleZ],r,r*.92,28)
    ball(steel,[px,3.08,poleZ],[.065,.071,.065],24)
  }
  const cord=surface(0xbea683)
  curve(cord,[-1.73,-.9,0,.9,1.862].map(x=>[x,lineHeight(x),poleZ]),.0085)
  for(const x of [-1.73,1.862]){
    for(let i=0;i<3;i++)rod(cord,[x,2.953+i*.014,poleZ],[x,2.967+i*.014,poleZ],.051)
    curve(cord,[[x,2.97,poleZ+.04],[x+.086,2.936,poleZ],[x+.077,2.857,poleZ+.02],[x+.095,2.81,poleZ]],.008)
  }
  for(let i=0;i<13;i++) {
    const x=1.53+i*.12
    rod(steel,[x,0,-.47],[x,1.1,-.47],i%6?.013:.026)
    if(i%6===0)box(steel,[x,.019,-.47],[.105,.038,.105],.007)
  }
  for(const y of [.12,1.1])box(iron,[2.26,y,-.47],[1.51,.048,.06],.012)

  // Soil sits below the rim. The return on the right leaves the anchor exposed.
  slab(cast,[-2.91,.264,1.09],[2.03,.53,.19],.026)
  slab(dust,[-1.993,.262,.12],[.179,.524,1.79])
  box(black,[-3.03,.2,.06],[1.93,.43,1.94])
  slab(cast,[3.24,1,-.5],[.46,7,11],.016,0,.055)
  slab(dust,[2.955,3.52,-.47],[.365,.13,10.8],.018,0,.054)
  for(let i=-3;i<4;i++)slab(cast,[3.025,1.6,1.54*i],[.08,3.2,1.536],.009,0,.037)
  slab(dust,[2.875,.065,.56],[.41,.13,1.33],.012)
  slab(dust,[2.924,2.28,.56],[.238,.15,1.33],.012)
  for(const z of [-.037,1.157])slab(dust,[2.935,1.16,z],[.19,2.14,.129],.012)
  box(black,[2.952,1.172,.56],[.055,2.09,1.07])
  function board(x:number,y:number,z:number,h:number,w:number,depth:number) {
    const g=new BoxGeometry(depth,h,w)
    const uv=g.attributes.uv
    const u=rand(),v=rand()
    for(let i=0;i<uv.count;i++)uv.setXY(i,u+uv.getY(i)*h*.59,v+uv.getX(i)*w*.64)
    put(g,wood,[x,y,z])
  }
  board(2.93,1.18,.56,2.045,1.02,.045)
  for(const z of [.102,.56,1.016]) board(2.892,1.18,z,2.045,.108,.047)
  for(const y of [.22,.82,1.62,2.141])board(2.89,y,.56,.12,.046+.76,.045)
  for(const z of [.33,.79])for(const [y,h] of [[.52,.474],[1.22,.672],[1.88,.39]]){
    board(2.909,y,z,h-.054,.29,.043)
    for(const d of [-1,1]){
      board(2.89,y,z+d*.159,h,.026,.038)
      board(2.89,y+d*(h/2-.013),z,.026,.312,.038)
    }
  }
  box(brass,[2.86,1.08,.11],[.019,.226,.072],.009)
  rod(brass,[2.804,1.113,.11],[2.86,1.113,.11],.024,.036,32)
  ball(brass,[2.789,1.113,.11],[.039,.046,.046],32)
  for(const y of [.989,1.172])rod(iron,[2.846,y,.11],[2.851,y,.11],.006)
  box(black,[2.848,1.029,.11],[.008,.025,.007])
  rod(steel,[2.904,2.365,-.78],[2.99,2.365,-.78],.087,.101,32)
  curve(iron,[[2.921,2.365,-.78],[2.837,2.521,-.78],[2.68,2.54,-.78],[2.57,2.464,-.78],[2.53,2.334,-.78]],.016)
  function spun(m:MeshStandardNodeMaterial,pts:number[][]) {
    put(new LatheGeometry(pts.map(([r,y])=>new Vector2(r,y)),48),m,[...lamp])
  }
  spun(steel,[[0,.105],[.171,.105],[.171,.115],[.154,.117],[.081,.158],[.062,.196],[.042,.198],[.032,.226],[0,.229]])
  spun(brass,[[.173,.107],[.173,.115],[.168,.119]])
  spun(iron,[[0,-.159],[.093,-.15],[.096,-.138],[.084,-.133],[0,-.133]])
  const glass=surface(0xffce83,.19)
  glass.transparent=true
  glass.opacity=.26
  glass.emissive.setHex(0xff941d).multiplyScalar(1.1)
  spun(glass,[[.078,-.135],[.113,.105]])
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    const at=(r:number,y:number):Point=>[2.53+r*Math.cos(a),2.17+y,-.78+r*Math.sin(a)]
    rod(iron,at(.084,-.141),at(.118,.111),.007)
  }
  ball(light,[...lamp],[.033,.072,.033])
  box(steel,[0,-1.04,-4.46],[.37,.21,.09],.02)
  box(light,[0,-1.06,-4.41],[.3,.095,.04],.01)
  flush()
}
