// Takes the pictures of far trees again. Run it after a change to the close trees in `hills.py`, or to the color or outline of leaves.
import { chromium } from "playwright-core";
import { take } from "../../game/capture/queue";
import { IMPOSTORS_FILE, madeOf } from "./made";

// It draws a lot in a short time, so it takes its turn on the graphics card.
await take("timing");
const [{ serve }, { default: page }] = [await import("../../game/serve"), await import("./index.html")];
let packed: Uint8Array<ArrayBuffer> | undefined;
const server = await serve(0, {
  "/bake": page as any,
  "/save": async (request) => {
    packed = Bun.gzipSync(new Uint8Array(await request.arrayBuffer()), { level: 9 });
    return new Response();
  },
});
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const tab = await browser.newPage();
tab.on("console", (message) => ["error", "warning"].includes(message.type()) && console.error(message.text().slice(0, 1500)));
tab.on("pageerror", (error) => { console.error(error); process.exit(1); });
await tab.goto(`${server.url}bake`);
await tab.waitForFunction(() => "bake" in window);
const said = await tab.evaluate((made) => window.bake(made), await madeOf());
await browser.close();
await Bun.write(IMPOSTORS_FILE, packed!);
console.log([...said, `${(packed!.length / 1e6).toFixed(1)} MB in ${IMPOSTORS_FILE}`].join("\n"));
process.exit(0);
