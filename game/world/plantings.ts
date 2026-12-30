// Which plants stand once everything else is laid out. Distant crowns, close branches and solid trunks all share these placements.
import { Vector3, type Matrix4 } from "three";
import { overlap } from "../movement/overlap";
import { CELL, cellKey, cellsOf } from "./cells";
import type { Box } from "./level";

export const hillPlant = /^hill-(oak|wood|blossom|scrub|pine|cypress)/;
export const gardenPlant = /^(tree|bush|far-tree|baths-shrub|baths-bloom|weir-oak|weir-shrub)$/;
export const isPlant = (name: string) => hillPlant.test(name) || gardenPlant.test(name) || /^hillside-homes-(bush|citrus|olive)/.test(name);
export const hardscape = new Set(["rail", "railway", "bridge", "iron", "steel", "concrete", "station_brick", "brick_soot", "brick_dark", "wall", "stair", "steel_stair", "pavement", "flagged", "wet_flag", "fan_flags", "setts", "kerb", "weir_kerb", "fence", "station_floor", "street", "house", "brick", "facade", "brick_house", "stone_house"]);

/** The plants among `spots` that have room between the boxes of `solid`. */
export function plantingsAmong(spots: Map<string, Matrix4[]>, solid: Box[]) {
  const hard = solid.filter(({ surface }) => hardscape.has(surface));
  const cells = cellsOf(hard);
  const at = new Vector3(), normal = new Vector3();
  const fits = (name: string, place: Matrix4) => {
    const tree = /oak|wood|pine|cypress|tree|blossom|citrus|olive/.test(name);
    const scale = place.getMaxScaleOnAxis();
    const spread = scale * (/wood/.test(name) ? 7 : /hill-scrub/.test(name) ? 1.65 : tree ? 1.6 : 0.44);
    const { x, y, z } = at.setFromMatrixPosition(place);
    const blocks = (box: Box) => {
      for (const high of tree ? [0.38, 0.8, 1.2, 1.6, 2] : [0.38, 0.8]) {
        at.y = y + scale * high;
        if (overlap(box, at, scale * 0.22, normal) > 0) return true;
      }
      at.y = y + scale * (tree ? 3 : 0.88);
      return overlap(box, at, spread, normal) > 0;
    };
    for (let i = Math.floor((x - spread) / CELL); i <= Math.floor((x + spread) / CELL); i++)
      for (let k = Math.floor((z - spread) / CELL); k <= Math.floor((z + spread) / CELL); k++)
        if (cells.get(cellKey(i, k))?.some((index) => blocks(hard[index]))) return false;
    return true;
  };
  return new Map([...spots].filter(([name]) => isPlant(name)).map(([name, places]) => [name, places.filter((place) => fits(name, place))]));
}
