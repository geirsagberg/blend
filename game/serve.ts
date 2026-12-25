// Serves the game for playing and for captures.
import { join } from "node:path";
import capture from "./capture/capture.html";
import index from "./index.html";

export const serve = (port: number, more: Record<string, (request: Request) => Promise<Response>> = {}) =>
  Bun.serve({
    port,
    maxRequestBodySize: 256 * 1024 * 1024,
    routes: {
      "/": index,
      "/capture": capture,
      "/models/:name": (request) => new Response(Bun.file(join(import.meta.dir, "../models", request.params.name.replace(/[^\w.-]/g, "")))),
      ...more,
    },
  });

if (import.meta.main) console.log(`Play at ${serve(Number(process.env.PORT ?? 3000)).url}`);
