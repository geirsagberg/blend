// Serves the game for playing and for captures.
import { join } from "node:path";
import capture from "./capture/capture.html";
import compare from "./compare/index.html";
import index from "./index.html";
import map from "./map/index.html";
import quality from "./quality/index.html";
import { picture, table } from "./quality/server";
import { keepReport } from "./reports";

const asset = (folder: string, name: string) => new Response(Bun.file(join(import.meta.dir, "..", folder, name.replace(/[^\w.-]/g, ""))));

export const serve = (port: number, more: Record<string, (request: Request, server: Bun.Server<unknown>) => Promise<Response>> = {}) =>
  Bun.serve({
    port,
    // A reload shows what changed. The page never reloads by itself in the middle of a run, and it also opens through a proxy.
    development: { hmr: false },
    maxRequestBodySize: 256 * 1024 * 1024,
    routes: {
      "/": index,
      "/capture": capture,
      "/map/": map,
      "/compare/": compare,
      "/quality/": quality,
      "/quality/table": table,
      "/quality/pictures/:name": (request) => picture(request.params.name),
      "/concepts/*": (request) => {
        const path = decodeURIComponent(new URL(request.url).pathname);
        return path.endsWith(".webp") && !path.includes("..") ? new Response(Bun.file(join(import.meta.dir, "..", path))) : new Response(null, { status: 404 });
      },
      "/models/:name": (request) => asset("models", request.params.name),
      "/textures/:name": (request) => asset("textures", request.params.name),
      ...more,
    },
  });

if (import.meta.main) console.log(`Play at ${serve(Number(process.env.PORT ?? 3000), { "/reports": keepReport }).url}`);
