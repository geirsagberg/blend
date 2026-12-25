// The solid parts of the models, as boxes in the model's own space. Small and soft things such as leaves are left out.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Box } from "./level";

type Shape = (place: Matrix4) => Box;
const [at, turned, size] = [new Vector3(), new Quaternion(), new Vector3()];
/** A box given by its middle and its full size, tipped by `tip` radians about the x axis. */
const part = (surface: string, x: number, y: number, z: number, wide: number, high: number, deep: number, tip = 0): Shape => {
  const own = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tip);
  return (place) => {
    place.decompose(at, turned, size);
    return { center: new Vector3(x, y, z).applyMatrix4(place), half: new Vector3(wide / 2, high / 2, deep / 2).multiply(size), turn: turned.clone().multiply(own), surface };
  };
};

/** The ribs of an arch, as a row of straight pieces. It has to match `viaduct_arch` in `models/city.py`. */
const arch = Array.from({ length: 8 }, (_, i) => {
  const [a, b] = [i, i + 1].map((k) => -14.4 + 3.6 * k);
  const [ya, yb] = [a, b].map((z) => -2.75 - 7.6 * (z / 14.4) ** 2);
  return part("steel", 0, (ya + yb) / 2, (a + b) / 2, 2.7, 1.1, Math.hypot(3.6, yb - ya), -Math.atan2(yb - ya, 3.6));
});

export const SHAPES: Record<string, Shape[]> = {
  tree: [part("wood", 0, 1.2, 0, 0.4, 2.4, 0.4)],
  "solar-fan": [part("steel", 0, 7, -1.5, 1.2, 14, 1.2)],
  "street-lamp": [part("steel", 0, 2.5, 0, 0.2, 5, 0.2)],
  goal: [part("steel", -2.2, 1.05, 0, 0.12, 2.1, 0.12), part("steel", 2.2, 1.05, 0, 0.12, 2.1, 0.12), part("steel", 0, 2.1, 0, 4.4, 0.12, 0.12)],
  "home-bay": [part("concrete", 0, 1.4, -4.6, 6, 3.2, 4.6), part("concrete", 0, 0.15, -1.2, 6, 1, 2.4)],
  "hall-bay": [part("brick", 0, 4.8, -0.22, 7, 9.6, 0.44)],
  "balcony-bay": [part("steel", 0, 0, 0.55, 2.5, 0.1, 1.1), part("steel", 0, 0.52, 1.07, 2.5, 1, 0.08)],
  "roof-top": [
    part("brick", -4.6, 1.35, -5.4, 3.4, 2.7, 4.4),
    part("wood", 4, 3, 4, 2.9, 6, 2.9),
    part("brick", 3.2, 1.3, -6.2, 1.1, 2.6, 1.1),
    part("brick", 5.4, 1.3, -6.8, 1.1, 2.6, 1.1),
    ...[-1, 1].flatMap((s) => [part("slab", s * 8.85, 0.49, 0, 0.42, 0.98, 21), part("slab", 0, 0.49, s * 10.35, 18, 0.98, 0.42)]),
  ],
  "main-run": [part("ceramic", 0, 6, 0, 1.7, 1.8, 12), ...[-1, 1].flatMap((x) => [-4, 4].map((z) => part("steel", x * 1.15, 3, z, 0.24, 6, 0.24)))],
  "main-end": [part("ceramic", 0, 6, 0.4, 1.7, 1.8, 3.2), part("ceramic", 0, 3, -1.2, 1.7, 6, 1.7)],
  "beam-bay": [part("steel", 0, 1.1, 0, 4, 1.4, 1.2)],
  "truss-main": [part("ceramic", 0, 2.45, 0, 4, 1.15, 1.15)],
  "truss-main-end": [part("ceramic", 1, 2.45, 0, 2.2, 1.15, 1.15), part("ceramic", 2.1, 1.2, 0, 1.15, 2.4, 1.15)],
  "girder-bay": [part("steel", 0, -0.5, 0, 4, 1, 0.46)],
  "hung-main": [part("ceramic", 0, 2.4, 0, 4, 1.3, 1.15)],
  "jib-crane": [part("steel", 3.75, 0.25, 0, 7.5, 0.5, 0.3), part("steel", 0.18, 1.4, 0, 0.36, 4.4, 0.4)],
  "pier-walk": [part("steel", 0, -0.08, 0.5, 3.4, 0.16, 1), part("steel", 0, 0.55, 0.97, 3.4, 1.1, 0.06)],
  "line-pylon": [part("steel", 0, 0.45, 0, 4.4, 0.4, 0.4)],
  "line-wheel": [part("steel", 0, 0.45, 0, 4.4, 0.6, 0.6)],
  "fruit-crates": [part("wood", 0, 0.5, 0, 1.3, 1, 0.9)],
  bench: [part("wood", 0, 0.24, 0.3, 2, 0.48, 0.5), part("wood", 0, 0.42, 0.05, 2, 0.84, 0.08)],
  "roof-light": [part("steel", 0, 0.34, 0, 2.2, 0.68, 3), part("steel", 0, 0.95, 0, 0.9, 0.75, 3)],
  "main-drop": [part("ceramic", 0, 2, 0, 1.15, 4, 1.15)],
  "rail-bay": [part("steel", 0, -1, 0, 2.5, 1.7, 6)],
  "viaduct-arch": arch,
};
