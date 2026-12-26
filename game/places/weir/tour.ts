import { MathUtils } from "three";
import { path, length } from "./weir";
import type { Tour } from "../../capture/tours";

const { lerp, smoothstep } = MathUtils;

// Run beside the falling water, swing under the train, follow the ledge round the basin and out to the lookout at its far end.
export const weirTour: Tour = {
  start: path(81).toArray(),
  length: 16.5,
  createBot() {
    let d = 81;
    return (p) => {
      const to = (at: number, side = 0) => path(Math.min(length, at), side).sub(p.position).setY(0);
      while (d < length && to(d + 0.2).lengthSq() < to(d).lengthSq()) d += 0.2;
      const wish = to(d + 5, d > 174 && d < 206 ? 3.55 : d < 225 ? -0.8 * smoothstep(d, 205, 207) : 0);
      const ahead = to(d + 18);
      const look = smoothstep(d, 83, 105);
      // At the end of the path Pim turns to the falling water.
      const out = smoothstep(d, length - 26, length - 4);
      const yaw = lerp(lerp(0.18, Math.atan2(-ahead.x, -ahead.z), look), 3.6, out);
      const pitch = -0.17 + 0.46 * look - 0.43 * smoothstep(d, 109, 127) + 0.05 * out - (p.position.y + 10) * 0.035;
      const angle = yaw - Math.atan2(-wish.x, -wish.z);
      const go = d > length - 3 ? 0 : 1;
      return { move: { x: go * Math.sin(angle), y: go * Math.cos(angle) }, yaw, pitch, hook: d > 112 && d < 131, jump: (d > 179.5 && d < 181) || (d > 207 && d < 209) };
    };
  },
};
