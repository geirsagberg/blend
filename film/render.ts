// Renders the film to concepts/gameplay.mp4, or single frames: bun film/render.ts --still 1.2,3.5 --out folder
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { DURATION, FPS } from "./flight";
import { soundtrack } from "./sound";

const root = join(import.meta.dir, "..");
const { values } = parseArgs({ options: { still: { type: "string" }, out: { type: "string" } } });

const bundle = await Bun.build({ entrypoints: [join(import.meta.dir, "main.ts")], target: "browser" });
const script = await bundle.outputs[0].text();

const encode = (args: string[]) =>
  Bun.spawn(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", "1920x1080", "-r", String(FPS), "-i", "-", ...args], { stdin: "pipe", stderr: "inherit" });

let encoder: ReturnType<typeof encode>;
const server = Bun.serve({
  port: 0,
  maxRequestBodySize: 64 * 1024 * 1024,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/") return new Response(`<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="module" src="/main.js"></script>`, { headers: { "content-type": "text/html" } });
    if (pathname === "/main.js") return new Response(script, { headers: { "content-type": "text/javascript" } });
    if (pathname === "/frame") {
      encoder.stdin.write(await request.arrayBuffer());
      await encoder.stdin.flush();
      return new Response();
    }
    const model = pathname.match(/^\/models\/([\w-]+\.glb)$/);
    return model ? new Response(Bun.file(join(root, "models", model[1]))) : new Response(null, { status: 404 });
  },
});

const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("console", (message) => message.type() === "error" && console.error(message.text()));
page.on("pageerror", (error) => console.error(error));
await page.goto(server.url.href);

const capture = async (from: number, to: number, args: string[]) => {
  encoder = encode(args);
  await page.evaluate(async ([a, b]) => (await window.ready)(a, b, "/frame"), [from, to] as const);
  encoder.stdin.end();
  if (await encoder.exited) throw new Error("ffmpeg failed");
};

if (values.still) {
  const out = values.out ?? root;
  await mkdir(out, { recursive: true });
  for (const time of values.still.split(",")) {
    const frame = Math.round(Number(time) * FPS);
    await capture(frame, frame + 1, ["-frames:v", "1", join(out, `${Number(time).toFixed(2)}.png`)]);
  }
} else {
  const out = values.out ?? join(root, "concepts", "gameplay.mp4");
  const scratch = await mkdtemp(join(tmpdir(), "blend-"));
  const sound = join(scratch, "sound.wav");
  await Bun.write(sound, soundtrack());
  await capture(0, DURATION * FPS, ["-i", sound, "-c:a", "aac", "-b:a", "256k", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]);
  await rm(scratch, { recursive: true });
  console.log(out);
}

await browser.close();
server.stop(true);
