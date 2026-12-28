import {ball, box, curve, flush, glow, put, rand, range, rod, surface, type Point} from "./geometry"
import {BoxGeometry} from "three/webgpu"

export function city() {
  const plaster=surface(0x958574), dark=surface(0x322732), window=glow(0xffa34c,1.14)
  const olive=surface(0x565537), timber=surface(0x694133), red=surface(0x882f21)
  const foliage=[surface(0x44492b),surface(0x353a21),surface(0x656332)]
  function tree(x:number,y:number,z:number,h:number){
    rod(timber,[x,y,z],[x+.16,y+h,z],h*.04,h*.013,7)
    for(let i=0;i<13;i++) {
      const a=range(0,6.28),r=rand()*h*.38
      const p:Point=[x+.16+Math.cos(a)*r,y+h-r*.35,z+Math.sin(a)*r]
      if(i%3===0) rod(timber,[x,y+h*.52,z],p,h*.02,.018,6)
      ball(foliage[i%3],p,[h*.18,h*range(.07,.14),h*.17],7)
    }
  }
  for(let y=-9.35;y<4;y+=3.2){
    box(plaster,[3,y,-11],[8,.36,6])
    box(timber,[3,y-1.6,-10.3],[8,3.2,.25])
    for(let x=-.52;x<6;x+=3.6) {
      box(dark,[x+1.4,y-1.53,-10.13],[3.1,2.82,.1])
      for(let i=0;i<3;i++)for(let j=0;j<4;j++)
        box(window,[x+1.4+i*.39,y-.75-j*.57,-10.05],[.35,.54,.06])
      for(let i=0;i<5;i++){
        box(timber,[x+.5,y-.63-i*.46,-9.87],[1.21,.068,.43])
        for(let j=0;j<11;j++)box(rand()>.5?olive:timber,[x+j*.1,y-.77-i*.46,-9.88],[.085,range(.17,.39),.32])
      }
      box(olive,[x-.05,y-1.53,-8.07],[.48,2.73,.15])
      for(let i=0;i<29;i++)box(olive,[x-.05,y-.3-i*.09,-7.97],[.43,.044,.083],0,.4)
      box(plaster,[x-.37,y-1.5,-9.21],[.36,3.2,2.4])
    }
    for(let x=-.9;x<7;x+=.15) rod(dark,[x,y,-8.12],[x,y+1.12,-8.12],.018,.018,6)
    box(dark,[3,y+1.12,-8.12],[8,.064,.064])
    for(let i=0;i<28;i++)ball(foliage[i%3],[range(-1,7),y+range(-.13,.3),-8],[.34,range(.2,.46),.33],8)
  }
  for(let i=0;i<7;i++)tree(range(-.7,6),3.45,range(-11,-8.8),range(1,3.1))
  for(let i=0;i<24;i++)tree(range(-5,5),-4,range(-14,-6),range(2,5))
  for(let z=-24;z>-160;z-=16) {
    const x=-28
    box(dark,[x,4.6,z-8],[3,.65,16])
    for(const dx of [-1.3,1.3]){
      const xx=x+dx
      for(const d of [-.55,.55])rod(dark,[xx,-25,z+d*2],[xx,4.5,z+d],.15,.12,7)
      for(let i=0;i<13;i++){
        const y=4.4-i*2
        for(const d of [-.6,.6])rod(dark,[xx,y,z+d],[xx,y-2,z-d],.07,.07,6)
      }
      for(const off of [0,.51])
        curve(dark,Array.from({length:17},(_,i)=>[xx,-4+Math.sqrt(64-(i-8)**2)+off,z-i]),.16)
      for(let i=0;i<16;i++){
        rod(dark,[xx,-4+Math.sqrt(64-(i-8)**2),z-i],[xx,4.5,z-i],.065,.065,6)
        rod(dark,[xx,4.8,z-i],[xx,5.55,z-i],.04,.04,5)
      }
      rod(dark,[xx,5.55,z],[xx,5.55,z-16],.05)
    }
    if(z>-49) {
      box(red,[x,6.13,z-8],[2.5,2.3,15.91])
      box(dark,[x,7.34,z-8],[2.56,.24,15.9])
      for(let j=0;j<13;j++) box(window,[x+1.26,6.35,z-.8-1.17*j],[.06,.82,.8])
    }
  }
  const roofs=[surface(0x674037),surface(0x92867b),surface(0x52505a)]
  for(let i=0;i<420;i++) {
    const z=range(-160,-24), x=range(-93,32), y=range(-20,-6)+Math.max(0,x+8)*.61
    box(roofs[i%3],[x,y-12,z],[5,24,6])
    box(dark,[x,y,z],[5.3,.24,6.3])
    rod(timber,[x+1,y,z],[x+1,y+range(1,4),z],.4,.25,7)
    for(let j=0;j<12;j++)box(rand()>.86?window:dark,[x-1.8+(j%4)*1.19,y-1.6-2.9*Math.floor(j/4),z+3],[.72,1.28,.12])
  }
  for(let i=0;i<36;i++)ball(dark,[range(-180,140),-19,-155],[range(12,48),range(14,33),23],14)

  const glass=surface(0xc2aa92,.14)
  glass.transparent=true
  glass.opacity=.23
  glass.depthWrite=false
  box(plaster,[-5.75,-5.61,-8.2],[4,8,3.6])
  for(let i=0;i<=6;i++){
    const x=-7.55+i*.6
    for(const d of [-1,1]){
      const z=-8.2+d*1.6
      rod(dark,[x,-1.61,z],[x,.05,z],.034)
      rod(dark,[x,.05,z],[x,1.06,-8.2],.036)
      if(i<6) {
        box(glass,[x+.3,-.78,z],[.6,1.67,.01])
        put(new BoxGeometry(.6,.01,1.89).rotateX(d*.566),glass,[x+.3,.55,-8.2+d*.8])
      }
    }
    tree(x,-1.6,-7.81,range(.55,1.73))
  }
  for(const z of [-9.8,-8.2,-6.6])box(dark,[-5.75,z===-8.2?1.06:.05,z],[3.78,.08,.08])
  for(let i=0;i<3;i++)ball(window,[-7+i*1.24,-.07,-7.07],[.09,.1,.09])
  flush(false)
}
