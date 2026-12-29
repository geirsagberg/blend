// Serves the game for playing and for captures.
import { watch } from "node:fs";
import { bakeModels, modelFolder } from "../models/bake-detail";
import { join } from "node:path";
import capture from "./capture/capture.html";
import compare from "./compare/index.html";
import index from "./index.html";
import map from "./map/index.html";
import quality from "./quality/index.html";
import { picture, table } from "./quality/server";
import { keepReport } from "./reports";

const asset = async (folder: string, name: string) => {
  const file = Bun.file(join(import.meta.dir, "..", folder, name.replace(/[^\w.-]/g, "")));
  return (await file.exists()) ? new Response(file) : new Response(null, { status: 404 });
};

export const serve = async (port: number, more: Record<string, (request: Request, server: Bun.Server<unknown>) => Promise<Response>> = {}) => {
  let baked: ReturnType<typeof bakeModels> | undefined = bakeModels();
  watch(modelFolder, { persistent: false }, (_, name) => {
    if (name?.endsWith(".glb")) baked = undefined;
  });
  await baked;
  return Bun.serve({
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
      "/models/:name": async (request) => {
        const files = await (baked ??= bakeModels());
        const bytes = files.get(request.params.name);
        return bytes ? new Response(bytes, { headers: { "Content-Type": "model/gltf-binary" } }) : asset("models", request.params.name);
      },
      "/textures/:name": (request) => asset("textures", request.params.name),
      ...more,
    },
  });
};

if (import.meta.main) console.log(`Play at ${(await serve(Number(process.env.PORT ?? 3000), { "/reports": keepReport })).url}`);
