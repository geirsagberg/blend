// Serves the game for playing and for captures.
import { join } from "node:path";
import capture from "./capture/capture.html";
import index from "./index.html";
import map from "./map/index.html";

const asset = (folder: string, name: string) => new Response(Bun.file(join(import.meta.dir, "..", folder, name.replace(/[^\w.-]/g, ""))));

export const serve = (port: number, more: Record<string, (request: Request) => Promise<Response>> = {}) =>
  Bun.serve({
    port,
    maxRequestBodySize: 256 * 1024 * 1024,
    routes: {
      "/": index,
      "/capture": capture,
      "/map/": map,
      "/concepts/*": (request) => {
        const path = decodeURIComponent(new URL(request.url).pathname);
        return path.endsWith(".webp") && !path.includes("..") ? new Response(Bun.file(join(import.meta.dir, "..", path))) : new Response(null, { status: 404 });
      },
      "/models/:name": (request) => asset("models", request.params.name),
      "/textures/:name": (request) => asset("textures", request.params.name),
      ...more,
    },
  });

if (import.meta.main) console.log(`Play at ${serve(Number(process.env.PORT ?? 3000)).url}`);
