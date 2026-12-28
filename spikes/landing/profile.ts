import type {DirectionalLight, Node, RenderPipeline, WebGPURenderer} from "three/webgpu"

// Timestamp intervals on Metal overlap. As in the game, measure how much
// faster the same frame finishes with one pass frozen, including submission.
export async function profile(renderer:WebGPURenderer, render:(t:number,samples:number)=>void,
  lights:DirectionalLight[], passes:Record<string,Node>, output:RenderPipeline, detailed:boolean) {
  const {queue}=(renderer.backend as unknown as {device:GPUDevice}).device
  async function mean(n:number,samples=1) {
    await queue.onSubmittedWorkDone()
    const start=performance.now()
    for(let i=0;i<n;i++)render(i/60,samples)
    await queue.onSubmittedWorkDone()
    return (performance.now()-start)/n
  }
  await mean(40)
  const frame=await mean(48)
  const triangles=renderer.info.render.triangles
  const savings:Record<string,number>={}
  if(detailed) {
    for(const light of lights){
      light.shadow.autoUpdate=false
      savings[light.name]=frame-await mean(32)
      light.shadow.autoUpdate=true
    }
    for(const [name,node] of Object.entries(passes)){
      const before=node.updateBefore
      node.updateBefore=()=>undefined
      savings[name]=frame-await mean(32)
      node.updateBefore=before
    }
    const finish=output.render
    output.render=()=>{}
    savings.finish=frame-await mean(32)
    output.render=finish
  }
  return {frame,triangles,savings}
}
