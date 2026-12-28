import { chromium } from "playwright-core"
import server from "./serve"
const [prefix="test",views="eye",samples="1",options=""]=process.argv.slice(2)
if(!process.env.OUT && prefix!=="profile" && prefix!=="cost")throw Error("Set OUT to the capture folder")
const browser=await chromium.launch({channel:"chromium",args:["--enable-gpu","--use-angle=metal","--ignore-gpu-blocklist"]})
try {
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  page.on("pageerror",e=>console.error(e))
  page.on("console",m=>console.log(m.text().slice(0,1100)))
  await page.goto(server.url.href+"?capture&"+options)
  await page.waitForFunction(()=>"draw" in window,null,{timeout:20000})
  for(const view of views.split(",").filter(Boolean)){
    if(prefix==="profile" || prefix==="cost"){
      const timing=await page.evaluate(async ({view,n,prefix})=>{
        const w=window as unknown as {profile:(s:string)=>Promise<unknown>,draw:(s:string,t:number,n:number)=>void}
        if(prefix==="profile")return w.profile(view)
        w.draw(view,0,3)
        const ctx=document.createElement("canvas").getContext("2d",{willReadFrequently:true})!
        const sync=()=>{
          ctx.drawImage(document.querySelector("canvas")!,0,0,1,1,0,0,1,1)
          ctx.getImageData(0,0,1,1)
        }
        sync()
        const start=performance.now()
        w.draw(view,0,n)
        sync()
        return performance.now()-start
      },{view,n:Number(samples),prefix})
      console.log(view,JSON.stringify(timing))
      continue
    }
    const frame=Number(view)
    const data=await page.evaluate(({view,n,frame})=>{
      const w=window as unknown as Window & {draw:(s:string,t:number,n:number)=>void}
      w.draw(Number.isFinite(frame)?"move":view,Number.isFinite(frame)?frame/24:0,n)
      return document.querySelector("canvas")!.toDataURL()
    },{view,n:Number(samples),frame})
    await Bun.write(`${process.env.OUT}/${prefix}-${view}.png`,Buffer.from(data.split(",")[1],"base64"))
  }
}finally{
  await browser.close()
  server.stop()
}
