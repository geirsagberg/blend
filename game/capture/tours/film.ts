// The runs in the trailer that no place plays by itself. They begin like the route or a tour, and go their own way from there.
import { MathUtils } from "three";
import { createBot as createRouteBot } from "../../movement/bot";
import { type Player, STEP } from "../../movement/player";
import { orchardLine } from "../../world/level";
import type { Tour } from ".";

const { clamp, smoothstep, smootherstep } = MathUtils;
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Turns a head like a hand on a mouse: quick, smooth and never instant. `quick` is 1 for a normal turn. */
export function neck(yaw: number, pitch: number) {
  let [yawSpeed, pitchSpeed] = [0, 0];
  const head = { yaw, pitch, turn(toYaw: number, toPitch: number, quick = 1) {
    const [k, c] = [60 * quick ** 2, 15.5 * quick];
    yawSpeed += (turned(toYaw - head.yaw) * k - yawSpeed * c) * STEP;
    pitchSpeed += ((toPitch - head.pitch) * k - pitchSpeed * c) * STEP;
    head.yaw += yawSpeed * STEP;
    head.pitch += pitchSpeed * STEP;
  } };
  return head;
}

/** One swing on the way along the First Deck: where Pim jumps, how long before they throw, how high they look for the catch, the nearest catch they take, where they let go, and how far they look down on the way. */
type Swing = { jump: number; wait: number; pitch: number; catch: number; off: number; down: number };
/** The route, straight along the First Deck: over the shaft of the light well on an arch of the chandelier, over the stage on a batten, and off its edge with a leap. */
export const overDeck = (swings: Swing[], aside = 0, length = 60): Tour => ({
  start: [0, 40, 30], length,
  createBot() {
    const route = createRouteBot(), head = neck(0, -0.03);
    let turn = 0, since = -1, held = false;
    return (p: Player) => {
      const { z } = p.position;
      if (z < -104.8 && turn === swings.length) {
        const input = route(p);
        // A little to the side in the fall, past the stalls that stand in the middle of the street.
        return z > -156 ? { ...input, move: { x: aside, y: 1 } } : input;
      }
      const swing = swings[turn];
      // The bench in the lane, and the edge of the stage.
      const over = (z < 4.6 && z > 3.7) || (z < -103.3 && z > -104.5);
      if (!swing) {
        head.turn(0, -0.03);
        return { move: { x: 0, y: 1 }, yaw: head.yaw, pitch: head.pitch, jump: over, hook: false };
      }
      if (since < 0 && z < swing.jump && p.grounded) since = 0;
      if (since >= 0) since += STEP;
      const { wait, pitch, off, down } = swing;
      held ||= !!p.rope;
      const hook = since > wait && z > off && (!!p.rope || (!held && (p.target?.point.z ?? 0) < swing.catch));
      // The eyes find the catch before the feet leave the ground.
      const soon = z < swing.jump + 4 && !held;
      head.turn(0, p.rope ? (p.rope.taut ? clamp(p.velocity.y * 0.03 - down, -0.6, 0.35) : pitch * 0.6) : soon ? pitch : -0.03);
      const jump = over || (since >= 0 && since < 0.2);
      if (since > 0.3 && (z < off || (held && !p.rope))) [turn, since, held] = [turn + 1, -1, false];
      return { move: { x: 0, y: 1 }, yaw: head.yaw, pitch: head.pitch, jump, hook };
    };
  },
});
/** Over the shaft and the stage. */
export const overStage = overDeck([
  { jump: -0.6, wait: 0.17, pitch: 0.565, catch: -15, off: -21.6, down: 0.3 },
  { jump: -54.5, wait: 0.06, pitch: 0.527, catch: -68, off: -81.9, down: 0 },
], -0.1);

/** From the terrace where the orchard line begins. Pim lets the line take them gently, then faster, and looks around on the way. */
export const zipline: Tour = {
  start: [-48.5, 33, -21.5], length: 16,
  createBot() {
    const head = neck(-1.1, 0.05);
    let caught = 0;
    return (p: Player) => {
      const run = p.rope?.run;
      if (p.rope && !caught) caught = p.time;
      const riding = caught ? p.time - caught : 0;
      const { x, z } = p.velocity, along = Math.atan2(-x, -z);
      if (!caught) {
        const start = orchardLine.ride.at(6, p.position.clone());
        const to = start.sub(p.position);
        const near = p.time > 1.1;
        head.turn(near ? Math.atan2(-to.x, -to.z) : -1.75, near ? Math.atan2(to.y - 1.64, Math.hypot(to.x, to.z)) : 0.05, 0.55);
      } else {
        // One slow turn all the way around, over the whole city.
        head.turn(along + 2 * Math.PI * smootherstep(riding, 1, 10.4), 0.02 - 0.07 * smoothstep(riding, 1.5, 4) * (1 - smoothstep(riding, 8, 10)), 0.6);
      }
      const wanted = 14 + 34 * smoothstep(riding, 1, 5.5);
      return { move: { x: 0, y: caught ? (run && run.speed < wanted ? 1 : -1) : 1 }, yaw: head.yaw, pitch: head.pitch, jump: false, hook: p.time > 1.9 };
    };
  },
};

/** After a tour, from the moment `at`: a turn to `yaw`, a throw at `pitch` after `wait`, and off again after `off`. */
export function andAgain(tour: Tour, { at, yaw, pitch, wait, off, length }: { at: number; yaw: number; pitch: number; wait: number; off: number; length: number }): Tour {
  return {
    start: tour.start, length,
    createBot() {
      const before = tour.createBot();
      let head: ReturnType<typeof neck> | undefined;
      return (p: Player) => {
        const input = before(p);
        if (p.time < at) return input;
        head ??= neck(input.yaw, input.pitch);
        const { x, y, z } = p.velocity, since = p.time - at;
        if (p.rope || since > off) head.turn(Math.atan2(-x, -z), clamp(Math.atan2(y, Math.hypot(x, z)) * 0.6, -0.4, 0.4), 0.8);
        else head.turn(yaw, pitch, 0.8);
        return { move: { x: 0, y: 1 }, yaw: head.yaw, pitch: head.pitch, jump: false, hook: since > wait && since < off };
      };
    },
  };
}
/** The fold under the orchard deck, off a thin beam, and on through the arches under the theater. */
export const throughArches = (folded: Tour) => andAgain(folded, { at: 9.8, yaw: -1.525, pitch: 0.31, wait: 0.76, off: 2.64, length: 14 });

/** A swing under the First Deck: the beam, by how far seaward it lies, where Pim throws the line, how steeply they climb when they let go, and how far they lean aside until the next. */
type Beam = { z: number; from: number; rise: number; aside?: number };
/** Below the First Deck, from beam to beam under the hall and through the light that falls down the well. Pim is already falling when it begins. */
export const underDeck = (start: [number, number, number], beams: Beam[], length = 12): Tour => ({
  start, length,
  createBot() {
    const head = neck(0, 0.1);
    let turn = 0, held = false, lean = 0;
    return (p: Player) => {
      const { position: { z }, velocity: v, rope } = p;
      if (held && !rope) [turn, held] = [turn + 1, false];
      const beam = beams[turn];
      if (rope) [held, lean] = [true, beam?.aside ?? 0];
      const steep = Math.atan2(v.y, Math.hypot(v.x, v.z));
      const hook = !!beam && (rope ? !(rope.taut && z < rope.point.z + 2 && steep > beam.rise) : z < beam.from && Math.abs((p.target?.point.z ?? 99) - beam.z) < 3);
      // In the light Pim looks up at where it comes from.
      const light = smoothstep(z, -22, -14) * (1 - smoothstep(z, -8, 4));
      head.turn(rope || Math.hypot(v.x, v.z) > 6 ? clamp(Math.atan2(-v.x, -v.z), -0.5, 0.5) : 0, clamp(steep * 0.5, -0.45, 0.4) + 0.5 * light, 0.6);
      return { move: { x: lean, y: 1 }, yaw: head.yaw, pitch: head.pitch, jump: false, hook };
    };
  },
});

