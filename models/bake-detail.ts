// Bake the index lists that the game will ask for, then put them in the GLBs they belong to.
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Mesh, MeshBasicMaterial } from "three";
import { sandShape } from "../game/places/harbor/sand";
import { startup } from "../game/loading";
import { city } from "../game/world/city";
import { detailOf } from "../game/world/detail";
import { modelDetail, writeDetail, writeModelDetail, type ModelDetail } from "../game/world/model-detail";
import { modelParts, readModel, shadowShape, stand, stillSpots } from "../game/world/models";
import { gardenPlant, hillPlant, plantings } from "../game/world/plantings";
import { bakeList } from "../game/world/simplify";

export const modelFolder = import.meta.dir;
const glbs = new Bun.Glob("*.glb");

export async function bakeModels(folder = modelFolder) {
  async function open(name: string) {
    const bytes = await Bun.file(join(folder, name + ".glb")).arrayBuffer();
    return { bytes, ...(await readModel(bytes)) };
  }
  const models = new Map<string, ReturnType<typeof open>>();
  async function partsOf(variant: string) {
    const [name] = variant.split("/");
    if (!models.has(name)) models.set(name, open(name));
    return modelParts(variant, await models.get(name)!);
  }

  const material = new MeshBasicMaterial();
  await stand(stillSpots(city.spots, plantings), startup(), { partsOf, shade: () => material, indices: bakeList });

  for (const name of plantings.keys()) {
    const hill = hillPlant.test(name);
    if (!hill && !gardenPlant.test(name)) continue;
    const { parts } = await partsOf(hill ? name + "-near" : name);
    for (const { geometry, surface } of parts) {
      if (surface !== (hill ? "trunk" : "close_trunk") || (geometry.index?.count ?? 0) <= 1200) continue;
      bakeList(geometry, -1 / 16);
      bakeList(geometry, -1 / 8);
    }
  }

  for await (const file of new Bun.Glob("train-*-far.glb").scan(folder)) {
    const { parts, detail } = await partsOf(file.slice(0, -4));
    for (const { geometry } of parts) bakeList(geometry, -1 / 16);
    bakeList(shadowShape(parts, detail, "train-shadow"), -1 / 16);
  }

  const baked = new Map<string, ArrayBuffer | Uint8Array<ArrayBuffer>>();
  for (const [name, opened] of models) {
    const { bytes, detail } = await opened;
    const data = writeDetail(detail);
    if (data.length) baked.set(name + ".glb", writeModelDetail(bytes, Bun.gzipSync(data)));
  }
  const sand: ModelDetail = new Map();
  detailOf(new Mesh(modelDetail(sandShape(), sand, "sand")), bakeList);
  baked.set("harbor-sand.bin", Bun.gzipSync(writeDetail(sand)));
  const hashes: Record<string, number> = {};
  for await (const name of glbs.scan(modelFolder)) hashes[name.slice(0, -4)] = Number(Bun.hash(await Bun.file(join(modelFolder, name)).bytes()) & 0x7fffffffn);
  baked.set("hashes.json", new TextEncoder().encode(JSON.stringify(hashes)));
  return baked;
}

if (import.meta.main) {
  const out = resolve(process.argv[2] ?? "dist/models");
  await mkdir(out, { recursive: true });
  const { compress } = await import("./compress");
  for await (const name of glbs.scan(modelFolder)) {
    const bytes = await Bun.file(join(modelFolder, name)).arrayBuffer();
    await Bun.write(join(out, name), await compress(bytes));
  }
  // Bake against the same files the browser will decode.
  for (const [name, bytes] of await bakeModels(out)) await Bun.write(join(out, name), bytes);
}
