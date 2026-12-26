import { MathUtils } from "three";
import { path, length } from "../../world/places/weir";
import type { Tour } from ".";

// Run beside the falling water, swing under the train and follow the rail round the basin.
export const weirTour: Tour = {
  start: path(81).toArray(),
  length: 9,
  createBot() {
    let d = 81;
    return (p) => {
      const to = (at: number, side = 0) => path(Math.min(length, at), side).sub(p.position).setY(0);
      while (d < length && to(d + 0.2).lengthSq() < to(d).lengthSq()) d += 0.2;
      const wish = to(d + 5, d > 174 ? 3.55 : 0);
      const ahead = to(d + 18, 3.5 * MathUtils.smoothstep(d, 160, 178));
      const look = MathUtils.smoothstep(d, 83, 105);
      const yaw = MathUtils.lerp(0.18, Math.atan2(-ahead.x, -ahead.z), look);
      const pitch = -0.17 + 0.46 * look - 0.43 * MathUtils.smoothstep(d, 109, 127) - (p.position.y + 10) * 0.035;
      const angle = yaw - Math.atan2(-wish.x, -wish.z);
      return { move: { x: Math.sin(angle), y: Math.cos(angle) }, yaw, pitch, hook: d > 112 && d < 131, jump: false };
    };
  },
};
