import { chromium } from "playwright-core"
import server from "./serve"
const [prefix="test",views="eye",samples="4"]=process.argv.slice(2)
const browser=await chromium.launch({channel:"chromium",args:["--enable-gpu","--use-angle=metal","--ignore-gpu-blocklist","--enable-unsafe-webgpu"]})
try {
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  page.on("pageerror",e=>console.error(e))
  page.on("console",m=>console.log(m.text().slice(0,1100)))
  await page.goto(server.url.href+"?capture")
  await page.waitForFunction(()=>"draw" in window,null,{timeout:20000})
  for(const view of views.split(",")){
    const data=await page.evaluate(({view,n})=>{
      const w=window as unknown as Window & {draw:(s:string,t:number,n:number)=>void}
      w.draw(view,0,n)
      return document.querySelector("canvas")!.toDataURL()
    },{view,n:Number(samples)})
    await Bun.write(`${process.env.OUT}/${prefix}-${view}.png`,Buffer.from(data.split(",")[1],"base64"))
  }
}finally{
  await browser.close()
  server.stop()
}
