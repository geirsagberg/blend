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

export async function bakeModels(folder = modelFolder, gzipDetail = true) {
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
    if (data.length) baked.set(name + ".glb", writeModelDetail(bytes, gzipDetail ? Bun.gzipSync(data) : data));
  }
  const sand: ModelDetail = new Map();
  detailOf(new Mesh(modelDetail(sandShape(), sand, "sand")), bakeList);
  baked.set("harbor-sand.bin", Bun.gzipSync(writeDetail(sand)));
  const hashes: Record<string, number> = {};
  for await (const name of glbs.scan(modelFolder)) hashes[name.slice(0, -4)] = Number(Bun.hash(await Bun.file(join(modelFolder, name)).bytes()) & 0x7fffffffn);
  baked.set("hashes.json", new TextEncoder().encode(JSON.stringify(hashes)));
  return baked;
}

/** Models invisible from the start: close-up hill plants (< 41 m), hillside ground cover (< 17 m), and far named people and swimmers (> 260 m, culled > 110 m). */
const DEFERRED_MODEL = /^(hill-(oak|wood|blossom|scrub|pine|cypress).*?-near|undergrowth|shale|rosette|turf|(person|cast)-(oma|ama|halibut)|person-(boilerman|driver|rigger))$/;

function packBuffer(list: { name: string; bytes: Uint8Array }[]) {
  const manifest = list.map((item) => [item.name, item.bytes.length]);
  const header = new TextEncoder().encode(JSON.stringify(manifest));
  const pad = Math.ceil(header.length / 4) * 4;
  const bodyLen = list.reduce((s, item) => s + item.bytes.length, 0);
  const raw = new Uint8Array(4 + pad + bodyLen);
  new DataView(raw.buffer).setUint32(0, header.length, true);
  raw.set(header, 4);
  let off = 4 + pad;
  for (const item of list) {
    raw.set(item.bytes, off);
    off += item.bytes.length;
  }
  return raw;
}

if (import.meta.main) {
  const { rm } = await import("node:fs/promises");
  const { PACK_COUNT, TEXTURE_PACK_COUNT } = await import("../game/preload");
  const { buildSeaBuffer } = await import("../game/world/sea");
  const out = resolve(process.argv[2] ?? "dist/models");
  await mkdir(out, { recursive: true });
  const { compress } = await import("./compress");
  const glbNames: string[] = [];
  for await (const name of glbs.scan(modelFolder)) {
    glbNames.push(name);
    const bytes = await Bun.file(join(modelFolder, name)).arrayBuffer();
    await Bun.write(join(out, name), await compress(bytes));
  }
  // Bake against the same files the browser will decode. Detail chunks stay raw inside the gzipped packs.
  for (const [name, bytes] of await bakeModels(out, false)) await Bun.write(join(out, name), bytes);
  await Bun.write(join(out, "sea.bin"), Bun.gzipSync(buildSeaBuffer(), { level: 6 }));

  // Pack GLBs into gzip-size-balanced bundles, keeping deferred invisible-at-start models in their own pack.
  const items = await Promise.all(
    glbNames.map(async (file) => {
      const bytes = await Bun.file(join(out, file)).bytes();
      return { name: file.slice(0, -4), file, bytes, gzSize: Bun.gzipSync(bytes, { level: 1 }).length };
    }),
  );
  const deferred = items.filter((item) => DEFERRED_MODEL.test(item.name));
  const startupItems = items.filter((item) => !DEFERRED_MODEL.test(item.name)).sort((a, b) => b.gzSize - a.gzSize);
  const bins: { total: number; list: typeof items }[] = Array.from({ length: PACK_COUNT }, () => ({ total: 0, list: [] }));
  for (const item of startupItems) {
    let best = bins[0];
    for (let i = 1; i < bins.length; i++) if (bins[i].total < best.total) best = bins[i];
    best.list.push(item);
    best.total += item.gzSize;
  }
  await Promise.all([
    ...bins.map((bin, index) => Bun.write(join(out, `pack-${index}.bin`), Bun.gzipSync(packBuffer(bin.list), { level: 6 }))),
    Bun.write(join(out, "pack-later.bin"), Bun.gzipSync(packBuffer(deferred), { level: 6 })),
  ]);
  await Promise.all(glbNames.map((file) => rm(join(out, file))));

  // Pack AVIF textures into balanced uncompressed bundles so they stream in parallel from navigation start.
  const texDir = resolve(process.argv[3] ?? join(out, "../textures"));
  await mkdir(texDir, { recursive: true });
  const texSrc = resolve(modelFolder, "../textures");
  const texItems: { name: string; bytes: Uint8Array }[] = [];
  for await (const file of new Bun.Glob("*.avif").scan(texSrc)) {
    texItems.push({ name: file.slice(0, -5), bytes: await Bun.file(join(texSrc, file)).bytes() });
  }
  texItems.sort((a, b) => b.bytes.length - a.bytes.length);
  const texBins: { total: number; list: typeof texItems }[] = Array.from({ length: TEXTURE_PACK_COUNT }, () => ({ total: 0, list: [] }));
  for (const item of texItems) {
    let best = texBins[0];
    for (let i = 1; i < texBins.length; i++) if (texBins[i].total < best.total) best = texBins[i];
    best.list.push(item);
    best.total += item.bytes.length;
  }
  await Promise.all(texBins.map((bin, index) => Bun.write(join(texDir, `pack-${index}.bin`), packBuffer(bin.list))));
}
