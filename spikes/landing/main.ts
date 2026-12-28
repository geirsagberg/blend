import {profile} from "./profile"
import {garden,seconds} from "./garden"
import { laundry } from "./laundry"
import { materials } from "./materials"
import * as T from "three/webgpu"
import { atan, dot, float, mix, pass, positionLocal, texture, vec2, vec3, vec4, uniform } from "three/tsl"
import { HDRLoader } from "three/addons/loaders/HDRLoader.js"
import { boxBlur } from "three/addons/tsl/display/boxBlur.js"
import { godrays } from "three/addons/tsl/display/GodraysNode.js"
import { ssgi } from "three/addons/tsl/display/SSGINode.js"
import { bloom } from "three/addons/tsl/display/BloomNode.js"
import { city } from "./city"
import { lamp, landing } from "./landing"
import { scene, V } from "./geometry"

const args=new URLSearchParams(location.search)
const view=args.get("view")??"free"
const free=view==="free" && !args.has("capture")
const quality=args.get("quality")??(free || view==="move" ? "33" : "unlimited")
const fast=quality==="16"
const live=free || fast || quality==="33"
const renderer=new T.WebGPURenderer()
await renderer.init()
renderer.frameAutoUpdate=false
if (!("isWebGPUBackend" in renderer.backend)) throw Error("WebGPU required")
const width=1600,height=900
renderer.setSize(width,height,false)
document.body.append(renderer.domElement)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1
const camera=new T.PerspectiveCamera(48,width/height,.04,300)
const sky=await new HDRLoader().loadAsync("assets/sunset.hdr")
sky.mapping=T.EquirectangularReflectionMapping
scene.environment=sky
scene.environmentIntensity=.205
scene.environmentRotation.y=2.6
const direction=new V(-.61,.154,-1).normalize()
const ray=positionLocal.normalize()
const delta=float(1).sub(dot(ray,vec3(direction))).max(0)
const coord=vec2(atan(ray.x,ray.z.negate()).mul(.393).add(.749),ray.y.mul(.90).add(.588).max(.504))
const clouds=texture(sky,coord).rgb
const cloudLevel=dot(clouds,vec3(.28,.52,.2))
const wide=dot(texture(sky,coord).level(float(6)).rgb,vec3(.28,.52,.2)).max(.05)
const level=cloudLevel.div(wide).pow(2.47).mul(wide.pow(.36))
const sunset=ray.y.mul(4.1).oneMinus().clamp().add(level.sub(1).mul(.59))
const warm=mix(vec3(.325,.29,.52),vec3(1.46,.534,.27),sunset.smoothstep(.13,1.23))
const radiance=level.mul(warm).mul(.303)
scene.backgroundNode=radiance.add(vec3(1,.475,.094).mul(float(.00236).div(delta.add(.0013))).mul(cloudLevel.div(wide)))
scene.fog=new T.FogExp2(0xb3959e,.0098)
const sun=new T.DirectionalLight(0xffc58a,7.72)
sun.name="sun"
sun.castShadow=true
sun.shadow.mapSize.setScalar(4096)
Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-6,top:6,near:.1,far:36})
sun.shadow.normalBias=.004
sun.shadow.bias=-.00008
sun.shadow.radius=2
const lantern=new T.PointLight(0xffac4f,2.32,3)
lantern.position.set(...lamp)
const stairLight=new T.PointLight(0xffab50,.58,2)
stairLight.position.set(0,-1.06,-4.31)
const bounce=new T.PointLight(0xffd9a6,2.77,5)
bounce.position.set(1.6,1.45,1.72)
const skylight=new T.DirectionalLight(0xffebe5,1.53)
skylight.name="sky"
skylight.castShadow=true
skylight.shadow.mapSize.setScalar(2048)
Object.assign(skylight.shadow.camera,{left:-6,right:6,bottom:-6,top:6,near:.1,far:36})
if(live){
  skylight.intensity=.56
  scene.environmentIntensity=.263
  skylight.shadow.radius=9
  sun.shadow.radius=5
}
skylight.shadow.normalBias=.008
skylight.shadow.bias=-.00015
scene.add(skylight,bounce,sun,lantern,stairLight,new T.HemisphereLight(0xbecfff,0xffbd89,.42))
const palette=await materials()
landing(palette)
garden(palette)
laundry(palette)
city()

const beauty=pass(scene,camera,{samples:live?4:0})
const color=beauty.getTextureNode()
// A null normals input asks SSGI to reconstruct them from depth.
const gi=ssgi(color,beauty.getTextureNode("depth"),null!,camera)
gi.useTemporalFiltering=!live
gi.resolutionScale=fast ? .57 : live ? .84 : 1
gi.sliceCount.value=fast?3:4
gi.stepCount.value=fast?9:12
gi.radius.value=1.5
gi.useScreenSpaceSampling.value=false
gi.giIntensity.value=2
gi.aoIntensity.value=1.14
const indirect=live?boxBlur(gi.getGINode()).rgb:gi.getGINode().rgb
const occlusion=live?boxBlur(gi.getAONode()).r:gi.getAONode().r
const rays=godrays(beauty.getTextureNode("depth"),camera,sun)
rays.raymarchSteps.value=fast?18:56
rays.density.value=.377
rays.distanceAttenuation.value=1.25
const lit=color.rgb.mul(occlusion).add(indirect.mul(color.rgb.add(.06))).add(vec3(1,.50,.19).mul(rays.getTextureNode().r))
const sum=new T.RenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false})
const weight=uniform(1)
const accumulate=Object.assign(new T.NodeMaterial(),{transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false})
accumulate.fragmentNode=vec4(lit.mul(weight),1)
const quad=new T.QuadMesh(accumulate)
const image=texture(sum.texture)
const bloomPass=bloom(image,.24,.7,1.18)
const output=new T.RenderPipeline(renderer, image.add(bloomPass))
// A continuous 2.96 m dolly. The pan picks up the door, then the steps,
// and finishes low, facing the estuary.
const gaze=new T.CatmullRomCurve3([
  new V(-.159,.10,52),new V(-.18,-.068,53),new V(-.146,-.35,54),
  new V(-.158,-.369,55),new V(-.362,-.07,55),new V(-.278,.24,54),new V(.053,.496,52)
])
function pose(view:string,t:number) {
  camera.fov=52
  camera.position.set(.69,2.21,4.93)
  camera.rotation.set(-.159,.10,0,"YXZ")
  if(view==="door") {
    camera.fov=78
    camera.position.set(1.827,1.112,1.671)
    camera.lookAt(2.775,1.049,.081)
  }
  if(view==="steps") {
    camera.position.set(-.54,.94,1.97)
    camera.lookAt(1.05,-.53,.02)
  }
  if(view==="sun") {
    camera.position.set(1.19,.38,2.66)
    camera.rotation.set(.053,.496,0,"YXZ")
  }
  if(view==="move"){
    const u=T.MathUtils.smootherstep(t,0,10)
    camera.position.lerp(new V(1.19,.38,2.66),u)
    const a=gaze.getPoint(.5-.5*Math.cos(t*Math.PI/10))
    camera.rotation.set(a.x,a.y,0,"YXZ")
    camera.fov=a.z
  }
  camera.updateProjectionMatrix()
}
function halton(n:number,b:number) {
  let r=0,f=1
  while(n>0) {
    f/=b
    r+=(n%b)*f
    n=Math.floor(n/b)
  }
  return r
}
function draw(view:string,t=0,samples=1) {
  seconds.value=t
  if(view!=="free")pose(view,t)
  const lens=camera.position.clone()
  const focus=view==="door"?1.75:view==="steps"?2.32:view==="move"?4.75-2.4*Math.sin(t*.26):4.75
  const pxPerMetre=height/(2*focus*Math.tan(camera.fov*Math.PI/360))
  weight.value=1/samples
  for(let i=1;i<=samples;i++){
    // Frame-scoped nodes must rerun for every subpixel and light sample.
    renderer.updateFrame(0)
    const phi=i*2.39996,cosine=(i-.5)/samples
    const radius=Math.sqrt(1-cosine*cosine)
    skylight.position.set(Math.cos(phi)*radius,cosine,Math.sin(phi)*radius).multiplyScalar(16)
    if(live)skylight.position.set(-3,14,7)
    const angle=halton(i,5)*Math.PI*2, aperture=.0049*Math.sqrt((i-1)/samples)
    const dx=aperture*Math.cos(angle),dy=aperture*Math.sin(angle)
    camera.position.copy(lens)
    camera.translateX(dx)
    camera.translateY(dy)
    camera.setViewOffset(width,height,halton(i,2)-.5-dx*pxPerMetre,halton(i,3)-.5+dy*pxPerMetre,width,height)
    const a=i*2.4,r=.014*Math.sqrt((i-1)/samples)
    sun.position.copy(direction).add(new V(Math.cos(a)*r,Math.sin(a)*r,0)).multiplyScalar(16)
    renderer.setRenderTarget(sum)
    renderer.autoClear=i===1
    quad.render(renderer)
  }
  renderer.autoClear=true
  renderer.setRenderTarget(null)
  output.render()
}
if(args.has("capture")){
  Object.assign(window,{draw,profile:(view:string)=>profile(
    renderer,t=>draw(view,t),[sun,skylight],{gi,rays,sceneWithShadows:beauty},output,args.has("passes")
  )})
}else if(free){
  pose("eye",0)
  draw(view)
  const canvas=renderer.domElement
  const keys=new Set<string>()
  const axis=(positive:string,negative:string)=>Number(keys.has(positive))-Number(keys.has(negative))
  const motion=new V()
  let previous=0,elapsed=0,frame=0
  function fly(now:number){
    const dt=T.MathUtils.clamp((now-previous)/1000,0,.1)
    previous=now
    elapsed+=dt
    motion.set(axis("KeyD","KeyA"),0,axis("KeyS","KeyW")).applyQuaternion(camera.quaternion)
    motion.y+=axis("KeyE","KeyQ")
    const speed=keys.has("ShiftLeft") || keys.has("ShiftRight") ? 5 : 1.5
    camera.position.addScaledVector(motion.normalize(),speed*dt)
    draw(view,elapsed)
    frame=requestAnimationFrame(fly)
  }
  canvas.onclick=()=>canvas.requestPointerLock()
  document.addEventListener("pointerlockchange",()=>{
    cancelAnimationFrame(frame)
    keys.clear()
    if(document.pointerLockElement===canvas){
      previous=performance.now()
      frame=requestAnimationFrame(fly)
    }
  })
  window.addEventListener("blur",()=>keys.clear())
  window.addEventListener("keydown",event=>{
    if(document.pointerLockElement===canvas)keys.add(event.code)
  })
  window.addEventListener("keyup",event=>keys.delete(event.code))
  document.addEventListener("mousemove",event=>{
    if(document.pointerLockElement!==canvas)return
    camera.rotation.y-=event.movementX*.0021
    camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-event.movementY*.0021,-Math.PI/2,Math.PI/2)
  })
}else{
  if(live){
    draw(view)
    const start=performance.now()
    const tick=()=>{
      const elapsed=(performance.now()-start)/1000
      draw(view,Math.min(elapsed,10))
      if(elapsed<10)requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }else draw(view,0,96)
}
