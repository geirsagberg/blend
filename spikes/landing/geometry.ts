import * as T from "three/webgpu"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

export const V = T.Vector3
export type Point = [number, number, number]
export const scene = new T.Scene()
let seed = 121
export const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const range = (lo:number, hi:number) => lo + rand()*(hi-lo)
export function surface(color:number, roughness=.82, metalness=0) {
  return new T.MeshStandardNodeMaterial({color, roughness, metalness})
}
export function glow(color:number, intensity:number) {
  return new T.MeshBasicNodeMaterial({color:new T.Color(color).multiplyScalar(intensity)})
}

const batches = new Map<T.Material,T.BufferGeometry[]>()
export function put(g:T.BufferGeometry,m:T.Material, p:Point=[0,0,0]) {
  g.translate(...p)
  if (!batches.has(m)) batches.set(m,[])
  batches.get(m)!.push(g)
  return g
}
export function flush(shadows=true) {
  for (const [m, list] of batches) {
    const indexed = list.every(g=>g.index)
    const g = mergeGeometries(indexed ? list : list.map(g=>g.index?g.toNonIndexed():g))
    const mesh = new T.Mesh(g,m)
    mesh.receiveShadow = shadows
    mesh.castShadow = shadows && !(m instanceof T.MeshBasicNodeMaterial) && !m.transparent
    scene.add(mesh)
  }
  batches.clear()
}
export function box(m:T.Material,p:Point,s:Point,r=0,tilt=0) {
  const g = r ? new RoundedBoxGeometry(...s,2,r) : new T.BoxGeometry(...s)
  return put(g.rotateX(tilt),m,p)
}
export function ball(m:T.Material,p:Point,s:Point,n=16) {
  return put(new T.SphereGeometry(1,n,Math.ceil(n*.7)).scale(...s),m,p)
}
export function rod(m:T.Material,a:Point,b:Point,r:number,top=r,n=12) {
  const start=new V(...a), axis=new V(...b).sub(start)
  const mid=start.addScaledVector(axis,.5)
  const g=new T.CylinderGeometry(top,r,axis.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()))
  return put(g,m,mid.toArray())
}
export function curve(m:T.Material,points:Point[],r:number,n=24,sides=8) {
  return put(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),n,r,sides),m)
}
