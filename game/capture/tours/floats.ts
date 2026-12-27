import { MathUtils, Vector3 } from "three";
import { FEEL } from "../../movement/player";
import { floats } from "../../world/floats";
import { city } from "../../world/city";
import type { Tour } from ".";

const { clamp } = MathUtils;

/** From the orchards down the valley under the fog combs, over a garden, along the dancing lids and out over the channel. */
function tourOf(start: [number, number, number], length: number, first: number, last: number, via: Record<number, [number, number][]>, end: [number, number, number], begin = 0): Tour {
  return {
    start,
    length,
    createBot() {
      let next = first;
      let leg = 0;
      let [yaw, pitch, seen] = [begin, 0, 0];
      let hooked = false;
      let held = 0;
      const goal = new Vector3();
      return (p) => {
        const { position, velocity, rope, time } = p;
        const passed = time - seen;
        seen = time;
        if (rope && !hooked) next = (rope.float?.index ?? next) + 1;
        hooked = !!rope;
        const way = via[next] ?? [];
        // Around what stands in the way first, then towards the next thing that floats.
        while (!rope && leg < way.length && Math.hypot(way[leg][0] - position.x, way[leg][1] - position.z) < 2.5) leg++;
        if (rope) leg = 0;
        const after = floats[next];
        const running = !rope && leg < way.length;
        if (running) goal.set(way[leg][0], position.y + 1.6, way[leg][1]);
        else if (after && next <= last) goal.copy(after.at);
        else goal.set(...end);
        const [dx, dz] = [goal.x - position.x, goal.z - position.z];
        const facing = Math.atan2(-dx, -dz);
        const off = Math.atan2(Math.sin(facing - yaw), Math.cos(facing - yaw));
        yaw += off * Math.min(1, passed * 5);
        const rise = rope ? -0.05 : running ? 0 : clamp(Math.atan2(goal.y - position.y - 1.6, Math.hypot(dx, dz)) - 0.12, -0.5, 0.6);
        pitch += (rise - pitch) * Math.min(1, passed * 5);
        let hook = hooked;
        if (rope) {
          const ahead = position.clone().setY(0).sub(rope.point.clone().setY(0));
          const flat = velocity.clone().setY(0).normalize();
          // Let go on the way up, once it has given way.
          held += passed;
          if (!rope.taut) held = 0;
          if (held > 0.1 && velocity.y > 2 && (ahead.dot(flat) > rope.length * 0.6 || velocity.y > 0.42 * velocity.length())) hook = false;
        } else if (!running && next <= last && p.target?.float === next && (!p.grounded || Math.hypot(dx, dz) < 30) && velocity.y < 1) hook = true;
        return { yaw, pitch, move: { x: 0, y: 1 }, jump: p.grounded && !running && Math.hypot(velocity.x, velocity.z) > FEEL.runSpeed * 0.8, hook };
      };
    },
  };
}
export const combs = tourOf([-76, 40, -6.4], 18, 0, 6, { 0: [[-70.4, -11.6], [-66.5, -15.5]] }, [-97, -22, -437], -0.8);
export const lamps = tourOf([33, -22, -451], 8.2, 9, 12, {}, [92, -10, -628]);
export const fanLamps = tourOf([-26, -4.8, -478], 8.1, 14, 16, {}, [-118, -17, -560], 0.3);
