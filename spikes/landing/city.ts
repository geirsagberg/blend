import { crown, canopy } from "./garden"
import {scene, ball, box, curve, flush, glow, put, rand, range, rod, surface, type Point} from "./geometry"
import {BoxGeometry, PointLight, CylinderGeometry} from "three/webgpu"

export function city() {
  const trainGlass=glow(0xff9e39,.81)
  const plaster=surface(0x958574), dark=surface(0x322732), window=glow(0xffa34c,1.48)
  const olive=surface(0x565537), timber=surface(0x694133), red=surface(0x882f21)
  function tree(x:number,y:number,z:number,h:number){
    rod(timber,[x,y,z],[x+.16,y+h,z],h*.04,h*.013,7)
    for(let i=0;i<13;i++) {
      const a=range(0,6.28),r=rand()*h*.38
      const p:Point=[x+.16+Math.cos(a)*r,y+h-r*.35,z+Math.sin(a)*r]
      if(i%3===0) rod(timber,[x,y+h*.52,z],p,h*.02,.018,6)
      crown(p,h*.155,h*.103,Math.round(h*26))
    }
  }
  for(let y=-9.35;y<4;y+=3.2){
    if(y>0){
      const readingLamp=new PointLight(0xffb04a,2.57,3.7)
      readingLamp.position.set(.57,y-1.5,-9.35)
      scene.add(readingLamp)
    }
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
    for(let i=0;i<28;i++)crown([range(-1,7),y+range(-.13,.3),-8],.34,.23,88)
  }
  for(let i=0;i<7;i++)tree(range(-.7,6),3.45,range(-11,-8.8),range(1,3.1))
  for(let i=0;i<24;i++)tree(range(-2.43,5),-4,range(-14,-6),range(1.75,3.82))
  for(let z=-12;z>-160;z-=16) {
    const x=-31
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
    if(z>-37) {
      box(red,[x,6.13,z-8],[2.5,2.3,15.91])
      box(dark,[x,7.34,z-8],[2.56,.24,15.9])
      for(let j=0;j<13;j++){
        const at=z-.8-1.17*j
        box(dark,[x+1.263,6.35,at],[.062,.97,.92])
        box(trainGlass,[x+1.31,6.35,at],[.042,.81,.78])
        box(red,[x+1.34,6.45,at],[.039,.049,.78])
        if(j%4===1)box(timber,[x+1.337,6.09,at+.11],[.043,.3,.37])
      }
      for(const y of [5.53,6.98])box(timber,[x+1.26,y,z-8],[.046,.062,15.91])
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
  for(let i=0;i<100;i++) {
    const x=range(-160,28)
    ball(dark,[x,-19,-156],[range(9,29),16+Math.sin(x*.128)*2+rand()*3,28],14)
  }

  for(let i=0;i<42;i++){
    const x=range(-36,-6), z=range(-63,-23), y=range(-14,-6)
    box(roofs[i%3],[x,y-6,z],[4.68,12,5.43])
    put(new CylinderGeometry(.01,3.65,2.3,4).rotateY(.785),timber,[x,y+1.11,z])
    for(let k=0;k<3;k++)for(let j=0;j<4;j++)
      box(rand()>.59?window:dark,[x+k*1.33-1.39,y-j*2.5-1.55,z+2.74],[.72,1.21,.06])
    box(timber,[x+.85,y+1.32,z+.62],[.53,2.89,.46])
  }
  for(let i=0;i<3;i++){
    const x=-17+i*6,y=5.7+i*1.3
    rod(plaster,[x,-15,-74],[x,y,-74],1.32,.58)
    rod(dark,[x,y,-74],[x,y+1.04,-74],.13,2.67,24)
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6
      rod(timber,[x,y-.57,-74],[x+2.88*Math.cos(a),y+1.21,-74+2.88*Math.sin(a)],.064)
    }
  }
  const glass=surface(0xc2aa92,.14)
  glass.transparent=true
  glass.opacity=.51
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
    tree(x,-1.6,-7.81,range(.56,1.41))
  }
  for(const x of [-7.55,-3.95]){
    box(glass,[x,-.77,-8.2],[.012,1.65,3.2])
    for(const z of [-9,-8.2,-7.4])rod(dark,[x,-1.61,z],[x,z===-8.2?1.05:.55,z],.024)
  }
  for(const z of [-9.8,-8.2,-6.6])box(dark,[-5.75,z===-8.2?1.06:.05,z],[3.78,.08,.08])

  for(let i=0;i<4;i++) {
    const z=-7.3-i*.62
    box(timber,[-5.72,-1.06,z],[3.51,.113,.413])
    for(let j=0;j<6;j++) {
      const x=-7.21+.58*j
      rod(red,[x,-1.01,z],[x,-.71,z],.128,.177)
      crown([x,-.62,z],.174,.21,23)
    }
  }
  const bulbs=glow(0xffc065,8)
  for(let i=0;i<3;i++){
    const x=-7+i*1.24
    rod(dark,[x,.97,-8.2],[x,.03,-8.2],.014)
    ball(bulbs,[x,.03,-8.2],[.092,.11,.092])
    const light=new PointLight(0xffb352,4.76,2.7)
    light.position.set(x,.04,-8.2)
    scene.add(light)
  }
  for(let i=0;i<32;i++){
    crown([range(-7.3,-4),-.84,range(-8.6,-6.7)],.39,.33,55)
  }
  for(let i=0;i<35;i++){
    crown([range(1.76,2.58),range(-.16,.57),range(-4.6,-.81)],.52,.32,103)
    crown([range(-2.88,-1.83),range(-1.19,-.65),range(-5.1,-1.1)],.5,.27,75)
  }
  canopy.finish()
  flush(false)
}
