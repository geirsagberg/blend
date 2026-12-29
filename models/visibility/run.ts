// Works out what can be seen from everywhere Pim can stand. Run it again when the scenery changes: it looks again only from the cells that can see a change.
import { chromium } from "playwright-core";
import { take } from "../../game/capture/queue";
import { stampOf } from "../../game/world/visibility";
import { type Shape, printsOf } from "./changes";

if (!process.argv.includes("--settled")) {
  console.error("Bakes wait until work has settled: concepts/performance.md#when-to-time-and-bake");
  process.exit(1);
}

// The bake has the graphics card to itself.
await take("timing");

const file = (path: string) => Bun.file(`${import.meta.dir}/${path}`);
const LISTS = file("../visibility.bin");
/** The scenery that the lists were made from, piece by piece, and the code that made them. Only the next bake reads it. */
const SCENERY = file("scenery.json.gz");
const CODE = ["bake.ts", "pack.ts", "changes.ts", "../bake-detail.ts", ...["visibility", "detail", "model-detail", "simplify", "models", "houses.draw", "stones"].map((name) => `../../game/world/${name}.ts`)];
const code = Bun.hash((await Promise.all(CODE.map((path) => file(path).text()))).join()).toString(36);
const unzip = async (from: Bun.BunFile) => new TextDecoder().decode(Bun.gunzipSync(await from.bytes()));
const zip = (what: unknown) => Bun.gzipSync(JSON.stringify(what), { level: 9 });
const old = Bun.gunzipSync(await LISTS.bytes());
const last: { code: string; shapes: Shape[] } | undefined = (await SCENERY.exists()) ? JSON.parse(await unzip(SCENERY)) : undefined;
// Without a match, everything is baked again.
const known = last?.code === code && stampOf(printsOf(last.shapes)) === new Int32Array(old.buffer, 0, 1)[0] ? last.shapes : null;

// These load the whole game, which a refusal doesn't need.
const [{ serve }, { default: page }] = [await import("../../game/serve"), await import("./index.html")];
let lists: Uint8Array<ArrayBuffer> | undefined;
const server = await serve(0, {
  "/bake": page as any,
  "/lists": async () => new Response(old),
  "/save": async (request) => {
    lists = Bun.gzipSync(new Uint8Array(await request.arrayBuffer()), { level: 9 });
    return new Response();
  },
});
// One browser keeps the graphics card busy. More of them only share it.
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const tab = await browser.newPage();
tab.on("console", (message) => message.type() === "log" && console.log(message.text()));
tab.on("pageerror", (error) => { console.error(error); process.exit(1); });
await tab.goto(`${server.url}bake`);
const shapes: Shape[] = JSON.parse(await tab.evaluate((known) => (window as any).bake(known), known));
await browser.close();
await Bun.write(LISTS, lists!);
await Bun.write(SCENERY, zip({ code, shapes }));
process.exit(0);
