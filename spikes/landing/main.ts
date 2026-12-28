import {garden,seconds} from "./garden"
import { laundry } from "./laundry"
import { materials } from "./materials"
import * as T from "three/webgpu"
import { atan, clamp, dot, float, mix, pass, positionLocal, texture, vec2, vec3, vec4, uniform } from "three/tsl"
import { HDRLoader } from "three/addons/loaders/HDRLoader.js"
import { ssgi } from "three/addons/tsl/display/SSGINode.js"
import { bloom } from "three/addons/tsl/display/BloomNode.js"
import { city } from "./city"
import { lamp, landing } from "./landing"
import { scene, V } from "./geometry"

const args=new URLSearchParams(location.search)
const renderer=new T.WebGPURenderer()
await renderer.init()
if (!("isWebGPUBackend" in renderer.backend)) throw Error("WebGPU required")
const width=1600,height=900
renderer.setSize(width,height,false)
document.body.append(renderer.domElement)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1
const camera=new T.PerspectiveCamera(48,width/height,.04,300)
const sky=await new HDRLoader().loadAsync("assets/sky.hdr")
sky.mapping=T.EquirectangularReflectionMapping
scene.environment=sky
scene.environmentIntensity=.29
scene.environmentRotation.y=2.6
const direction=new V(-.63,.20,-1).normalize()
const ray=positionLocal.normalize()
const delta=float(1).sub(dot(ray,vec3(direction))).max(0)
const clouds=texture(sky,vec2(atan(ray.x,ray.z.negate()).mul(.15915).add(.665),ray.y.mul(.81).add(.536))).rgb
const warm=mix(vec3(.29,.24,.49),vec3(1,.45,.19),clamp(float(1).sub(ray.y.mul(6.5))))
const radiance=clouds.pow(1.72).mul(warm).mul(.262)
scene.backgroundNode=radiance.add(vec3(1,.52,.14).mul(float(.005).div(delta.add(.0021))))
scene.fog=new T.FogExp2(0xc19a94,.0093)
const sun=new T.DirectionalLight(0xffc58a,6.35)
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
const bounce=new T.PointLight(0xffcd9f,2.4,5)
bounce.position.set(1.6,1.45,1.72)
scene.add(bounce,sun,lantern,stairLight,new T.HemisphereLight(0xbecfff,0xffbd89,.77))
const palette=await materials()
landing(palette)
garden(palette)
laundry(palette)
city()

const beauty=pass(scene,camera)
const color=beauty.getTextureNode()
const gi=ssgi(color,beauty.getTextureNode("depth"),null!,camera)
gi.sliceCount.value=4
gi.stepCount.value=12
gi.radius.value=1.5
gi.useScreenSpaceSampling.value=false
gi.giIntensity.value=2
gi.aoIntensity.value=1.14
const indirect=gi.getGINode().rgb
const lit=color.rgb.mul(gi.getAONode().r).add(indirect.mul(color.rgb.add(.06)))
const sum=new T.RenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false})
const weight=uniform(1)
const accumulate=Object.assign(new T.NodeMaterial(),{transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false})
accumulate.fragmentNode=vec4(lit.mul(weight),1)
const quad=new T.QuadMesh(accumulate)
const image=texture(sum.texture)
const output=new T.RenderPipeline(renderer, image.add(bloom(image,.22,.65,1.25)))
function pose(view:string,t:number) {
  camera.fov=52
  camera.position.set(.29,2.21,4.93)
  camera.rotation.set(-.159,.055,0,"YXZ")
  if(view==="door") {
    camera.fov=73
    camera.position.set(1.65,1.14,1.76)
    camera.lookAt(2.72,1.05,-.06)
  }
  if(view==="steps") {
    camera.position.set(-.54,.94,1.97)
    camera.lookAt(1.05,-.53,.02)
  }
  if(view==="sun") {
    camera.position.set(1.07,.32,2.72)
    camera.lookAt(-1,.61,-2)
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
  pose(view,t)
  weight.value=1/samples
  for(let i=1;i<=samples;i++){
    camera.setViewOffset(width,height,halton(i,2)-.5,halton(i,3)-.5,width,height)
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
Object.assign(window,{draw,renderer})
if(!args.has("capture")) draw(args.get("view")??"eye",0,32)
