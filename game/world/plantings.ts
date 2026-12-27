// Use the same placements for distant crowns and close branches, without changing collision geometry.
import { Vector3, type Matrix4 } from "three";
import { overlap } from "../movement/overlap";
import { city } from "./city";
import { FIRST_CAR, near, solids } from "./solids";

export const hillPlant = /^hill-(oak|wood|blossom|scrub|pine|cypress)/;
export const gardenPlant = /^(tree|bush|far-tree|baths-shrub|baths-bloom|weir-oak|weir-shrub)$/;
export const hardscape = new Set(["rail", "railway", "bridge", "iron", "steel", "concrete", "station_brick", "brick_soot", "brick_dark", "wall", "stair", "steel_stair", "pavement", "flagged", "wet_flag", "fan_flags", "setts", "kerb", "weir_kerb", "fence", "station_floor", "street", "house", "brick", "facade", "brick_house", "stone_house"]);
const at = new Vector3(), normal = new Vector3();

function fits(name: string, place: Matrix4) {
  const tree = /oak|wood|pine|cypress|tree|blossom|citrus|olive/.test(name);
  const scale = place.getMaxScaleOnAxis();
  const spread = scale * (/wood/.test(name) ? 7 : /hill-scrub/.test(name) ? 1.65 : tree ? 1.6 : 0.44);
  const { x, y, z } = at.setFromMatrixPosition(place);
  for (const i of near(x, z, x, z, spread)) {
    const box = solids[i];
    if (i >= FIRST_CAR || !hardscape.has(box.surface)) continue;
    for (const high of tree ? [0.38, 0.8, 1.2, 1.6, 2] : [0.38, 0.8]) {
      at.y = y + scale * high;
      if (overlap(box, at, scale * 0.22, normal) > 0) return false;
    }
    at.y = y + scale * (tree ? 3 : 0.88);
    if (overlap(box, at, spread, normal) > 0) return false;
  }
  return true;
}

export const plantings = new Map([...city.spots].filter(([name]) => hillPlant.test(name) || gardenPlant.test(name) || /^hillside-homes-(bush|oak|citrus|olive)/.test(name))
  .map(([name, places]) => [name, places.filter((place) => fits(name, place))]));
