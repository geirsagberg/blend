// Pim on a ladder. Jump at it to take hold, forward and back climb, jump pushes off, and jump while pulling back lets go.
import { MathUtils, Vector3 } from "three";
import { ladders, type Ladder } from "../world/ladders";
import { near, solids } from "../world/solids";
import { overlap } from "./overlap";
import { FEEL, STEP, type Input, type Player, lookDirection } from "./player";
import { raycast } from "./solid";

export type Climb = {
  /** Its place in `ladders`, so that a copy of the player means the same one. */
  ladder: number;
  /** Height of the feet on the ladder. */
  height: number;
  /** Seconds spent taking hold. */
  time: number;
  /** Where Pim took hold, or left the rungs for the landing. */
  from: Vector3;
  /** Seconds into the step over the top, or -1. */
  over: number;
};

const UP_SPEED = 3.2;
const DOWN_SPEED = 4;
const ENTER = 0.22;
const OVER = 0.7;
const ACROSS = 0.35;
/** How far the feet can be below the lowest rung while the hands hold it. */
const HANG = 1.6;
/** How far below the lowest rung Pim can jump from and still reach it. */
const REACH = 2.25;
/** How far the middle of the body is from the rungs. */
const OFF = 0.42;
/** The step over the top starts when the feet are this far below the landing. */
const BELOW = 0.35;

const DOWN = new Vector3(0, -1, 0);
const spot = new Vector3();
const probe = new Vector3();
const normal = new Vector3();
const look = new Vector3();
const last = new Vector3();

const rungs = (l: Ladder, height: number, out: Vector3) =>
  out.copy(l.foot).addScaledVector(l.out, OFF - l.lean * Math.max(0, height - l.foot.y)).setY(height);

function hasFloor(at: Vector3, within: number) {
  const drop = raycast(probe.copy(at).setY(at.y + within), DOWN, 2 * within);
  return drop > 0 && drop < 2 * within;
}

/** Whether the body fits at a spot. */
function free(at: Vector3) {
  for (const index of near(at.x, at.z, at.x, at.z, 0.34))
    for (const up of [0.34, 0.92, 1.5]) if (overlap(solids[index], probe.copy(at).setY(at.y + up), 0.34, normal) > 0.04) return false;
  return true;
}

/**
 * Takes hold of a ladder that Pim looks at and pushes towards. On the ground that takes the jump key, so
 * nobody is caught in passing. In the air pushing is enough, except for the ladder they have just left.
 */
export function takeHold(p: Player, wish: Vector3) {
  if (p.grounded) p.leftLadder = null;
  if (p.grounded && p.sinceJumpPress >= FEEL.buffer) return false;
  for (const [index, ladder] of ladders.entries()) {
    const { foot, out, lean, land } = ladder;
    const x = p.position.x - foot.x, z = p.position.z - foot.z;
    if (x * x + z * z > 4 || p.position.y > land.y - BELOW || p.position.y < foot.y - REACH) continue;
    if (index === p.leftLadder && p.sinceJumpPress > 0) continue;
    const front = x * out.x + z * out.z + lean * Math.max(0, p.position.y - foot.y);
    if (front < -0.1 || front > 0.95 || Math.abs(x * out.z - z * out.x) > 0.45) continue;
    if (-wish.dot(out) < 0.7 || -lookDirection(p.yaw, 0, look).dot(out) < 0.7) continue;
    if (!hasFloor(land, 0.3)) continue;
    // Where something low stands at the foot, Pim swings up past it.
    const height = [0, 0.45].map((lift) => Math.max(p.position.y + lift, foot.y - HANG)).find((h) => free(rungs(ladder, h, spot)));
    if (height === undefined) continue;
    p.climb = { ladder: index, height, time: 0, from: p.position.clone(), over: -1 };
    p.grounded = false;
    p.car = -1;
    p.ground.set(0, 0, 0);
    p.sinceJumpPress = p.sinceGround = 9;
    return true;
  }
  return false;
}

function leave(p: Player) {
  p.leftLadder = p.climb!.ladder;
  p.climb = null;
  p.sinceJumpPress = p.sinceGround = 9;
}

const ease = (t: number) => MathUtils.smoothstep(t, 0, 1);

export function ladderStance(c: Climb) {
  return ease(c.time / ENTER) * (1 - MathUtils.smoothstep(c.over / OVER, ACROSS, 0.7));
}

/** Each hand or foot holds while the other reaches past it. */
export function rungStep(ladder: Ladder, height: number, side: number) {
  const offset = side > 0 ? 0 : 1;
  const cycle = ((height - ladder.foot.y) / ladder.spacing - offset) / 2;
  const whole = Math.floor(cycle);
  const from = MathUtils.clamp(whole * 2 + offset, 0, ladder.rungCount - 1);
  const to = MathUtils.clamp(whole * 2 + offset + 2, 0, ladder.rungCount - 1);
  const reach = from === to ? 0 : MathUtils.smoothstep(cycle - whole, 0.27, 0.73);
  return { from, to, reach };
}

export const HAND_HEIGHT = 1.38;

/** Bend the knees as the feet rise towards the last rung that the hands can use. */
export function ladderTuck(c: Climb, ladder: Ladder) {
  const topRung = ladder.foot.y + (ladder.rungCount - 1) * ladder.spacing;
  const bend = MathUtils.clamp(c.height + HAND_HEIGHT - topRung - 0.18, 0, 0.73);
  return bend * MathUtils.smoothstep(bend, 0, 0.18);
}

function handOn(ladder: Ladder, height: number, side: number) {
  const { from, to, reach } = rungStep(ladder, height + HAND_HEIGHT, side);
  return reach === 0 ? from : reach === 1 ? to : null;
}

export function stepLadder(p: Player, input: Input, jumpPressed: boolean) {
  const c = p.climb!;
  const ladder = ladders[c.ladder];
  const { foot, out, land, crest } = ladder;
  last.copy(p.position);
  if (jumpPressed) {
    const drop = input.move.y < -0.4;
    // Pim leaps where they look, as long as that leads away from the wall. Over the landing, anywhere goes.
    lookDirection(p.yaw, 0, look);
    const away = c.over > OVER / 2 || look.dot(out) > 0.3 ? look : out;
    p.velocity.copy(away).multiplyScalar(drop ? 1 : 6);
    if (!drop) {
      p.velocity.y = FEEL.jump * 0.8;
      p.events.push({ kind: "jump" });
    }
    leave(p);
    return;
  }
  const back = input.move.y < 0 && c.over <= OVER * ACROSS;
  if (back && c.over === 0) c.over = -1;
  if (c.over >= 0) {
    // Up past the top, across, and down onto the landing.
    c.over = Math.max(0, c.over + (back ? -STEP : STEP));
    const s = Math.min(1, c.over / OVER);
    const across = ease((s - ACROSS) / (0.8 - ACROSS));
    p.position.lerpVectors(c.from, land, across);
    const high = MathUtils.lerp(c.from.y, crest + 0.12, ease(s / 0.42));
    p.position.y = MathUtils.lerp(high, land.y, ease((s - 0.8) / 0.2));
    p.velocity.copy(p.position).sub(last).divideScalar(STEP);
    if (s === 0) c.over = -1;
    if (s < 1) return;
    p.velocity.copy(out).multiplyScalar(-1.5);
    p.climb = null;
    p.grounded = true;
    p.sinceGround = 0;
    return;
  }
  if (c.time < ENTER) {
    c.time = Math.min(ENTER, c.time + STEP);
    p.position.lerpVectors(c.from, rungs(ladder, c.height, spot), ease(c.time / ENTER));
    if (c.time === ENTER) p.events.push({ kind: "grip" });
  } else {
    const pace = input.move.y * (input.move.y > 0 ? UP_SPEED : DOWN_SPEED) * STEP;
    const low = foot.y - HANG;
    const height = MathUtils.clamp(c.height + pace, low, land.y - BELOW);
    if (pace < 0) {
      // Down onto a floor, or off the lowest rung.
      const drop = raycast(probe.copy(p.position).setY(p.position.y + 0.1), DOWN, 0.1 - pace);
      if (drop < 0.1 - pace) {
        p.position.y += 0.1 - drop;
        p.velocity.set(0, 0, 0);
        p.climb = null;
        p.grounded = true;
        p.sinceGround = 0;
        return;
      }
      if (c.height + pace <= low) {
        p.velocity.set(0, -DOWN_SPEED, 0);
        leave(p);
        return;
      }
    }
    if (free(rungs(ladder, height, spot))) {
      if (height !== c.height) {
        for (const side of [-1, 1]) {
          const hold = handOn(ladder, height, side);
          if (hold !== null && hold !== handOn(ladder, c.height, side)) p.events.push({ kind: "grip" });
        }
      }
      c.height = height;
      p.position.copy(spot);
      if (pace > 0 && height === land.y - BELOW) {
        c.over = 0;
        c.from.copy(p.position);
      }
    }
  }
  p.velocity.copy(p.position).sub(last).divideScalar(STEP);
}
