// What the pictures of far trees were made from, so that a test can tell when they are out of date.
import { join } from "node:path";
import { HASH } from "../../game/look/air";
import { LEAF_COLOR, LEAVES } from "../../game/look/foliage";
import { SURFACES } from "../../game/look/surfaces";
import { AROUND, IMPOSTORS, RINGS, TEXEL } from "../../game/world/impostors";

export const IMPOSTORS_FILE = join(import.meta.dir, "../impostors.bin");
export async function madeOf() {
  const files = await Promise.all([...IMPOSTORS.map((name) => `../${name}-near.glb`), "bake.ts", "bc3.ts"].map(async (path) => Bun.hash(await Bun.file(join(import.meta.dir, path)).bytes()).toString(36)));
  const colors = Object.entries(SURFACES).filter(([name]) => /^(canopy|trunk)/.test(name)).map(([name, { color }]) => [name, color]);
  return Bun.hash(JSON.stringify([files, colors, HASH, LEAVES, LEAF_COLOR, IMPOSTORS, AROUND, RINGS, TEXEL])).toString(36);
}
