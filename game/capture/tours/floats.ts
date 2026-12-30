import { MathUtils, Vector3 } from "three";
import { FEEL } from "../../movement/player";
import { floats } from "../../world/floats";
import type { Tour } from ".";

const { clamp } = MathUtils;
const UP = new Vector3(0, 1, 0);

type Way = {
  start: [number, number, number]; length: number;
  /** What Pom catches, one after the other, by its number in `floats`. */
  order: number[];
  /** Where Pim runs before one of them, as points on the map. */
  via?: Record<number, [number, number][]>;
  /** Which end of a comb Pom takes, -1 or 1. Otherwise it is the middle. */
  ends?: Record<number, number>;
  /** How many seconds Pim stays on one of them. Otherwise they let go on the way up. */
  hold?: Record<number, number>;
  /** How much Pim leans to a side from the moment they catch one until they catch the next, to clear what stands in the way: -1 to 1, left to right. */
  aside?: Record<number, number>;
  /** Where Pim heads after the last. */
  end: [number, number, number];
  /** For a beam at the end that Pom catches too: how straight Pim flies at it before they throw, as a cosine, and what they look at while they reel in and swing under it. */
  beam?: { straight: number; look: [number, number, number] };
  yaw?: number;
};
/** Half as long as the gutter that Pom holds on a comb. */
const GUTTER = 7.8;
export function tourOf({ start, length, order, via = {}, ends = {}, hold = {}, aside = {}, end, beam, yaw: begin = 0 }: Way): Tour {
  return {
    start,
    length,
    createBot() {
      let turn = 0;
      let leg = 0;
      let [yaw, pitch, seen] = [begin, 0, 0];
      let hooked = false;
      let held = 0;
      const goal = new Vector3();
      return (p) => {
        const { position, velocity, rope, time } = p;
        const passed = time - seen;
        seen = time;
        if (rope && !hooked) turn = rope.float ? order.indexOf(rope.float.index) + 1 : order.length + 1;
        hooked = !!rope;
        const next = order[turn], side = ends[next] ?? 0;
        const way = via[next] ?? [];
        // Around what stands in the way first, then towards the next thing that floats.
        while (!rope && leg < way.length && Math.hypot(way[leg][0] - position.x, way[leg][1] - position.z) < 2.5) leg++;
        if (rope) leg = 0;
        const after = floats[next];
        const running = !rope && leg < way.length;
        if (running) goal.set(way[leg][0], position.y + 1.6, way[leg][1]);
        else if (after) goal.set(side * GUTTER, 0, 0).applyAxisAngle(UP, after.turn).add(after.at);
        else goal.set(...(beam && rope && !rope.float ? beam.look : end));
        const [dx, dz] = [goal.x - position.x, goal.z - position.z];
        const facing = Math.atan2(-dx, -dz);
        const off = Math.atan2(Math.sin(facing - yaw), Math.cos(facing - yaw));
        yaw += off * Math.min(1, passed * 5);
        const under = !!rope && !rope.float;
        const rise = under ? Math.atan2(goal.y - position.y - 1.6, Math.hypot(dx, dz)) : rope ? -0.05 : running ? 0 : clamp(Math.atan2(goal.y - position.y - 1.6, Math.hypot(dx, dz)) - 0.12, -0.5, 0.6);
        pitch += (rise - pitch) * Math.min(1, passed * 5);
        let hook = hooked;
        if (rope) {
          const ahead = position.clone().setY(0).sub(rope.point.clone().setY(0));
          const flat = velocity.clone().setY(0).normalize();
          // Let go on the way up, once it has given way.
          held += passed;
          if (!rope.taut) held = 0;
          const stay = hold[order[turn - 1]];
          if (stay ? held > stay : held > 0.1 && velocity.y > 2 && (ahead.dot(flat) > rope.length * 0.6 || velocity.y > 0.42 * velocity.length())) hook = false;
        } else if (!running && after && p.target?.float === next && (p.target.grip?.x ?? 0) * side >= Math.abs(side) * 5 && (!p.grounded || Math.hypot(dx, dz) < 30) && velocity.y < 1) hook = true;
        else if (beam && turn === order.length && new Vector3(dx, 0, dz).normalize().dot(velocity.clone().setY(0).normalize()) > beam.straight && p.target && p.target.point.distanceTo(goal) < 5) hook = true;
        return { yaw, pitch, move: { x: (turn && aside[order[turn - 1]]) || 0, y: 1 }, jump: under || p.grounded && !running && Math.hypot(velocity.x, velocity.z) > FEEL.runSpeed * 0.8, hook };
      };
    },
  };
}
/** From the orchards down the valley under the fog combs, over a garden, along the dancing lids and out over the channel. */
export const VALLEY: Way = { start: [-76, 40, -6.4], length: 18, order: [0, 1, 2, 3, 4, 5, 6], via: { 0: [[-70.4, -11.6], [-66.5, -15.5]] }, end: [-97, -22, -437], yaw: -0.8 };
export const combs = tourOf(VALLEY);
/** From the ends of the combs, which tip and let their water run, and on along the lids. */
export const combEnds = tourOf({ ...VALLEY, order: [0, 1, 2, 3, 8, 5, 6], ends: { 0: -1, 1: -1, 2: -1 }, aside: { 3: 0.2, 5: -0.68, 6: -0.95 } });
export const lamps = tourOf({ start: [33, -22, -451], length: 8.2, order: [9, 10, 11, 12], end: [92, -10, -628] });
export const fanLamps = tourOf({ start: [-26, -4.8, -478], length: 8.1, order: [14, 15, 16], end: [-118, -17, -560], yaw: 0.3 });
/** From the ship around the lamp that joins the two rows, wide around the next, and in from the front on the beam before the fan. */
export const toFan = tourOf({ start: [-26, -4.8, -478], length: 12, order: [14, 17, 15], end: [-136, 0, -539], hold: { 17: 1.034, 15: 2.182 }, beam: { straight: 0.86, look: [-145, 2, -547.5] }, yaw: 0.3 });
