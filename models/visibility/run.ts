// Works out what can be seen from everywhere Pim can stand. Run it again when the scenery changes.
import { chromium } from "playwright-core";
import { serve } from "../../game/serve";
import page from "./index.html";

const server = await serve(0, {
  "/bake": page as any,
  "/save": async (request) => {
    await Bun.write(`${import.meta.dir}/../visibility.bin`, Bun.gzipSync(new Uint8Array(await request.arrayBuffer()), { level: 9 }));
    return new Response();
  },
});
// One browser keeps the graphics card busy. More of them only share it.
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const tab = await browser.newPage();
tab.on("console", (message) => message.text().includes("viewpoints") && console.log(message.text()));
tab.on("pageerror", (error) => { console.error(error); process.exit(1); });
await tab.goto(`${server.url}bake`);
await tab.evaluate(() => (window as any).bake());
await browser.close();
process.exit(0);
