import { Quaternion, Vector3 } from "three";
import { boxAt } from "../place";
import type { Place } from ".";

const up = new Vector3(0, 1, 0);
export const bearing = Math.atan2(2, 1);
const turn = new Quaternion().setFromAxisAngle(up, bearing);
export const shaft = new Vector3(0, 0, -28).applyQuaternion(turn).add(new Vector3(-120, 2, -535));
// Coordinates from the shaft, with z running out of the duct towards the harbor.
export const at = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(turn).add(shaft);
const steel = (x: number, top: number, z: number, length: number, height: number, width: number) =>
  ({ center: at(x, top - height / 2, z), half: new Vector3(length / 2, height / 2, width / 2), turn, surface: "steel" });

export const fanWorks: Place = {
  name: "fan-works",
  area: [-250, -80, -610, -490],
  weather: "dusk",
  views: {
    mouth: { stand: at(-4, -18.6, 67.1).toArray(), yaw: bearing - .358, pitch: .187, weather: "dusk" },
    catwalk: { stand: [-111, -5, -562], yaw: bearing + .59, pitch: -.195, weather: "dusk" },
    pressure: { stand: at(-5, -22.24, 15).toArray(), yaw: bearing - .51, pitch: .119, weather: "dusk" },
  },
  layOut({ solid, build, trim, hold, light, lineUp }) {
    const lamp = (pos: Vector3) => light(pos.x, pos.y, pos.z, 5, [1, .29, .04], .55);
    // Solid lining, and the guard in front of the moving blade tips.
    for (let i = 0; i < 40; i++) {
      const radial = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), i * Math.PI / 20);
      const center = new Vector3(0, 32.2, 14).applyQuaternion(radial).applyQuaternion(turn).add(shaft);
      if (center.y < -26) continue;
      // Leave the turn into the side bore open between depths 18.5 and 21.5.
      const spans = i === 31 || i === 32 ? [[-.5, 6.5], [9.5, 28.5]] : [[-.5, 28.5]];
      for (const [a, b] of spans) {
        const slab = center.clone().add(new Vector3(0, 0, (a + b) / 2 - 14).applyQuaternion(turn));
        solid.push({ center: slab, half: new Vector3(2.6, 2, (b - a) / 2), turn: turn.clone().multiply(radial), surface: "steel" });
      }
    }
    solid.push(steel(0, 32, 1, 64, 66, 1));

    // The broken lower walk runs diagonally, with its outer end on the wall gallery.
    const diagonal = new Quaternion().setFromAxisAngle(up, bearing - .36);
    const walk = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(diagonal).add(at(9.4, -18.6, 6.25));
    for (const [a, b] of [[-8, -2.3], [2.3, 13]]) {
      const m = (a + b) / 2;
      solid.push({ center: walk(m, -.27, 0), half: new Vector3((b - a) / 2, .27, 1.5), turn: diagonal, surface: "steel" });
      for (const s of [-1, 1]) solid.push({ center: walk(m, .55, s * 1.4), half: new Vector3((b - a) / 2, .55, .04), turn: diagonal, surface: "steel" });
    }
    for (const k of [-7.4, -4.1]) lamp(walk(k, 1, 1.4));
    solid.push(steel(21.5, -18.6, 19.5, 3, .24, 17), steel(20.1, -17.5, 20.21, .08, 1.1, 15.58));

    // Upper gallery and the three metre break between the last two ribs.
    for (const [a, b] of [[-3, 8], [11, 23]]) {
      const z = 28 - (a + b) / 2;
      solid.push(steel(28.15, -7, z, 1.8, .25, b - a), steel(27.31, -5.9, z, .08, 1.1, b - a));
    }
    for (const z of [28, 21, 16, 10, 6]) lamp(at(28.7, -4.78, z));
    for (const z of [8, 2, -4]) lamp(at(35.13, -4.78, z));
    solid.push(
      steel(29.85, 1, 19, 1.4, 12, 19),
      steel(28.15, -3.8, 5.1, 2.2, 3.2, .3),
      steel(32.23, -7, 8, 6.36, .25, 3),
      steel(32.23, -3.6, 8, 6.36, .4, 3),
      steel(32.23, -4, 9.6, 6.36, 3, .2),
      steel(30.73, -4, 6.4, 3.36, 3, .2),
      steel(33.9, -7, .25, 3, .25, 12.5),
      steel(33.9, -3.6, .25, 3, .4, 12.5),
      steel(32.3, -4, .25, .2, 3, 12.5),
      steel(35.5, -4, 1.75, .2, 3, 15.5),
      steel(33.9, -4, -6, 3.4, 3, .2),
    );
    solid.push(steel(39.15, -7, 30, 22, .25, 1.8), steel(39.15, -5.9, 30.83, 20, 1.1, .08));
    // Short crane rail hung from the crown on two steel rods.
    lineUp("girder-bay", at(-2.4, -3.5, 9), at(5.6, -3.5, 9));
    for (const x of [-2, 5.2]) build("steel", steel(x, 32, 9, .13, 35.5, .13));
    hold(at(-2.4, -4.53, 9), at(5.6, -4.53, 9));

    const ramp = (a: Vector3, b: Vector3, width: number) => {
      const path = b.clone().sub(a);
      const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.asin(path.y / path.length()));
      const rotation = new Quaternion().setFromAxisAngle(up, Math.atan2(path.x, path.z)).multiply(tilt);
      const center = a.clone().lerp(b, .5).add(new Vector3(0, -.18, 0).applyQuaternion(rotation));
      const slab = { center, half: new Vector3(width / 2, .18, path.length() / 2), turn: rotation, surface: path.y ? "stair" : "steel" };
      trim("steel", slab);
      solid.push(slab);
      const count = Math.ceil(path.length() / 8);
      for (let i = 1; i <= count; i++) {
        const foot = a.clone().lerp(b, i / count);
        build("steel", boxAt(foot.x, foot.y - .25, foot.z, .72, foot.y + 34, .72));
      }
    };
    // Two levels of service pier, joined to the west end of the quay.
    ramp(new Vector3(-91, -24, -470), at(-36, -18.6, 69), 4);
    ramp(at(-36, -18.6, 69), at(-3, -18.6, 69), 4);
    ramp(at(-35, -18.6, 69), at(-35, -21, 32), 2.5);
    ramp(at(-35, -21, 32), at(-17, -21, 31), 2.5);
    ramp(at(-17, -21, 31), at(-5, -22.24, 15), 2.5);
    build("steel", steel(-5, -22.24, 15, 3, .38, 2.4));
    ramp(at(21.5, -18.6, 28), at(21.5, -18.6, 36), 3);
    ramp(at(23, -18.6, 34.5), at(48.8, -7, 34.5), 2.5);
    ramp(at(50, -7, 29.1), at(50, -7, 35.75), 2.4);
  },
};
