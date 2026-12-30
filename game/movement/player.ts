// Pim's movement at a fixed step. Everything the picture and the sound need is in the state and its events.
import { type Sky, createSky, stepSky } from "./forecast";
import { type Climb, stepLadder, takeHold } from "./ladder";
import { MathUtils, Quaternion, Vector3 } from "three";
import type { WeatherName } from "../look/weather";
import { type Hold, city } from "../world/city";
import { type Buoy, FLOAT_LINE, createBuoys, floats, jolt, onFloat, stepBuoy } from "../world/floats";
import { type Box, START_POSITION, WATER, orchardLine, route } from "../world/level";
import { insideHill, landAt } from "../world/land";
import { movers, onMover } from "../world/movers";
import type { Chimney } from "../world/rings";
import { HILL, moveSolids, near, pushesAside, solids, velocityOn } from "../world/solids";
import { overlap } from "./overlap";
import { type Wrapped, bend, heldBy, leadsTo } from "./wrap";
import { STAIRS, raycast } from "./solid";

export const STEP = 1 / 120;
export const EYE = 1.64;
/** Ground that leans more than this is a wall, as the upward part of its normal. */
const FLOOR = 0.7;
const RADIUS = 0.34;
export const BODY = [RADIUS, 0.92, 1.5];

/** Every number that shapes the feel, in metres and seconds. */
export const FEEL = {
  runSpeed: 10.5,
  launch: 27,
  build: 8,
  brake: 26,
  /** How fast speed above a sprint fades on the ground. Low, so a swing carries into the run. */
  carry: 2.4,
  gravity: 23,
  fallLimit: 42,
  /** Hitting anything off the route this fast ends the run, and Pim is back on firm footing. */
  deadFall: 34,
  jump: 8.4,
  coyote: 0.12,
  buffer: 0.15,
  /** Falling Pim leaves beams steeper than this, in radians, because they give no arc. */
  steepest: 1.05,
  /** Steering fades above this speed, as momentum takes over. */
  steady: 14,
  airControl: 15,
  airTurn: 1.5,
  /** The highest edge that a stride carries Pim onto without a vault. */
  stepHeight: 0.35,
  vaultHeight: 1.4,
  climbHeight: 2.45,
  /** How much higher Pim reaches with a foot against the wall, and the fastest fall in which they still find that footing. */
  wallStep: 0.6,
  wallFall: 4,
  ropeReach: 48,
  ropeMin: 6,
  swingGravity: 21,
  swingDrive: 11,
  takeUp: 20,
  reelIn: 9,
  /** How fast the line can draw Pim to the side of a chimney, in radians per second. */
  lidTurn: 0.9,
  releaseBoost: 1.04,
  releaseLift: 3.2,
  /** Wind resistance starts here, so swings settle at about the speed of the train. */
  cruise: 27,
  drag: 0.9,
  /** On the orchard line Pom drives, a little faster than a swing. Pushing forward brings top speed, and pulling back slows down. */
  lineSpeed: 34,
  lineFast: 60,
  lineSlow: 14,
  linePull: 42,
  /** How gently the speed falls when the player stops pushing. */
  lineCoast: 14,
  lineEnd: 16,
  /** How far under the cable the eyes hang, and how quickly the body falls in behind the hook. */
  lineHang: 2.2,
  lineSettle: 7,
};

/** `yaw` and `pitch` are where the player looks, in radians. `move` is strafe (x) and forward (y). On the line, `jump` reels in and `crouch` lets out. */
export type Input = { move: { x: number; y: number }; yaw: number; pitch: number; jump: boolean; hook: boolean; crouch?: boolean };
export type Event =
  /** The feet went up or down an edge at once. The eyes follow more slowly. */
  | { kind: "curb"; rise: number }
  | { kind: "step"; foot: number; speed: number; surface: string }
  | { kind: "jump" }
  | { kind: "land"; impact: number; speed: number; surface: string }
  | { kind: "vault"; high: boolean; hand: Vector3 }
  /** On a climb, the hands take the edge. */
  | { kind: "grip" }
  | { kind: "hook"; point: Vector3; beam: number; arrives: number }
  | { kind: "taut" }
  | { kind: "release"; speed: number }
  /** Pom's wheel knocks over the head of a pylon on the orchard line. */
  | { kind: "pylon" }
  | { kind: "respawn" };

/** On a climb the hands take the edge at `grip`, `entry` is how fast Pim came, forward and up, `along` is the way the ledge runs, and `back` is how far something solid holds the body off its way. `turned` is how far a train has turned the ledge since the climb began, in radians. In a `tight` one there is no room to hang low. */
type Vault = { grip: number; tight: boolean; along: Vector3; back: Vector3; entry: { ahead: number; up: number }; time: number; length: number; from: Vector3; direction: Vector3; distance: number; edge: number; rise: number; over: boolean; speed: number; car: number; turned: number };
/** `arrives` is when the hook, thrown at age 0, bites the beam. `clear` is the `target` of the line without bends, and `spare` is how much line Pom still pays out at a bend. `turning` is while Pim still turns onto a new arc after a bend. `gather` is how fast Pom takes in line since a bend, in meters per second. */
type Rope = { point: Vector3; beam: number; length: number; target: number; taut: boolean; age: number; arrives: number; run: Run | null; float: Hung | null; mover: Carried | null; chimney: Chimney | null; clear: number; spare: number; turning: boolean; gather: number | null } & Wrapped;
/** Running along the orchard line: how far along it the hook is, which way it goes, and how fast. */
type Run = { along: number; way: number; speed: number };
/** Hanging from something that floats: which one, where on it, how fast that spot moves, and how hard Pim pulls, in times their weight. */
type Hung = { index: number; grip: Vector3; drift: Vector3; pull: Vector3 };
/** Hanging from something that travels: which one, where on it, and how fast that spot moves. */
type Carried = { index: number; grip: Vector3; drift: Vector3 };
const castTime = (distance: number) => 0.05 + distance / 330;
export type Target = Hold;

export type Player = {
  time: number;
  position: Vector3;
  velocity: Vector3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  /** Index of the train car underfoot, or of another box that moves, or -1. */
  car: number;
  /** What Pim last stood on. */
  surface: string;
  /** Velocity of the ground underfoot. */
  ground: Vector3;
  /** Which way the wall that Pim touches faces, or zero. */
  wall: Vector3;
  vault: Vault | null;
  climb: Climb | null;
  /** The ladder Pim has just let go of, which does not catch them again on its own. */
  leftLadder: number | null;
  rope: Rope | null;
  /** The beam Pom would catch right now. */
  target: Target | null;
  /** Distance run, for footfalls. */
  stride: number;
  sinceGround: number;
  sinceJumpPress: number;
  /** Holding the hook catches the first good beam. Every catch takes a new press. */
  reaching: boolean;
  held: { jump: boolean; hook: boolean };
  /** The last place with firm footing. A long fall returns here. */
  safe: Vector3;
  /** How what floats over the city moves under the weight of Pim. */
  buoys: Buoy[];
  sky: Sky;
  events: Event[];
};

/** The weather changes along the route, unless one is named to keep. */
export const createPlayer = (start = START_POSITION, weather?: WeatherName): Player => ({
  time: 0,
  position: start.clone(),
  velocity: new Vector3(),
  yaw: 0,
  pitch: 0,
  grounded: true,
  car: -1,
  surface: "terrace",
  ground: new Vector3(),
  wall: new Vector3(),
  vault: null,
  climb: null,
  leftLadder: null,
  rope: null,
  target: null,
  stride: 0,
  sinceGround: 0,
  sinceJumpPress: 9,
  reaching: false,
  held: { jump: false, hook: false },
  safe: start.clone(),
  buoys: createBuoys(),
  sky: createSky(weather),
  events: [],
});

const UP = new Vector3(0, 1, 0);
const wish = new Vector3();
const push = new Vector3();
const flat = new Vector3();
const normal = new Vector3();
/** Where the step began. */
const came = new Vector3();
const probe = new Vector3();
const scratch = new Vector3();
const before = { center: new Vector3(), turn: new Quaternion() };

export function step(p: Player, input: Input) {
  p.events.length = 0;
  p.yaw = input.yaw;
  p.pitch = input.pitch;
  const jumpPressed = input.jump && !p.held.jump;
  const hookPressed = input.hook && !p.held.hook;
  const hookReleased = !input.hook && p.held.hook;
  p.held = { jump: input.jump, hook: input.hook };
  p.sinceJumpPress = jumpPressed ? 0 : p.sinceJumpPress + STEP;
  p.reaching = input.hook && (p.reaching || hookPressed);

  const carried = ride(p);

  wish.set(input.move.x, 0, -input.move.y).applyAxisAngle(UP, p.yaw);
  if (wish.lengthSq() > 1) wish.normalize();

  if (!p.rope) p.target = findTarget(p);
  if (p.reaching && p.target && !p.rope && !p.vault) {
    p.climb = null;
    catchBeam(p, p.target);
  }
  if (p.rope && hookReleased) letGo(p);
  floatOn(p);

  if (p.vault) stepVault(p, jumpPressed);
  else if (p.climb) stepLadder(p, input, jumpPressed);
  else if (!p.rope && takeHold(p, wish)) stepLadder(p, input, false);
  else {
    // The orchard line has no length to change.
    const crouch = !!input.crouch && !!p.rope && !p.rope.run, pays = crouch && !input.jump && p.rope!.length < FEEL.ropeReach, reels = input.jump && !crouch;
    if (p.rope) swing(p, reels, pays);
    else if (p.grounded) run(p);
    else fly(p);
    if (!p.grounded && !p.rope?.run) drag(p);
    if (!p.rope && p.sinceJumpPress < FEEL.buffer && p.sinceGround < FEEL.coyote && !startVault(p)) jump(p);
    if (!p.vault) {
      // At high speed, check for contact before a body sphere can cross a face in one step.
      const steps = Math.max(1, Math.ceil(p.velocity.length() * STEP / RADIUS));
      for (let i = 1; i <= steps; i++) {
        came.copy(p.position);
        p.position.addScaledVector(p.velocity, STEP / steps);
        if (carried) p.position.addScaledVector(p.ground, -STEP / steps);
        if (i === steps && p.rope?.run) runLine(p, p.rope, p.rope.run, input.move.y);
        else if (i === steps && p.rope) holdRope(p, p.rope, pays ? FEEL.reelIn : 0, reels);
        meetSolids(p, STEP / steps);
        if (i === steps && p.rope && !p.rope.run) bendLine(p, p.rope, reels);
      }
      // On the ground a vault takes the jump key. In the air Pim grabs what they reach.
      if (!p.rope && (input.jump || p.sinceGround > FEEL.coyote)) startVault(p);
    }
  }

  // The sea closes over the eyes.
  if (p.position.y < WATER - EYE || p.position.length() > 1000) respawn(p);
}

/** Moves Pim with the car or the mover underfoot, including through curves and climbs. */
function ride(p: Player) {
  const car = p.vault ? p.vault.car : p.grounded ? p.car : -1;
  const box = car >= 0 ? solids[car] : null;
  if (box) {
    before.center.copy(box.center);
    before.turn.copy(box.turn);
  }
  p.time += STEP;
  stepSky(p, STEP);
  moveSolids(p.time, p.sky.aim);
  if (!box) return false;
  const turn = (v: Vector3) => v.applyQuaternion(before.turn.clone().invert()).applyQuaternion(box.turn);
  const carry = (v: Vector3) => turn(v.sub(before.center)).add(box.center);
  scratch.copy(p.position);
  carry(p.position);
  const ground = scratch.subVectors(p.position, scratch).divideScalar(STEP);
  p.velocity.add(ground).sub(p.ground);
  p.ground.copy(ground);
  if (p.vault) {
    // The hands hold the ledge, so it is that spot which goes along. The ledge turns with the car, and so does the way over it.
    const { from, direction, along, back, edge, rise } = p.vault;
    const { x, z } = turn(flat.set(0, 0, 1));
    const yaw = Math.atan2(x, z);
    from.addScaledVector(direction, edge).y += rise;
    carry(from);
    for (const way of [direction, along, back]) way.applyAxisAngle(UP, yaw);
    from.addScaledVector(direction, -edge).y -= rise;
    p.vault.turned += yaw;
  }
  return true;
}

function run(p: Player) {
  p.sinceGround = 0;
  flat.copy(p.velocity).sub(p.ground).setY(0);
  let speed = flat.length();
  // Leaning on a wall only carries Pim along it by the share of the push that points that way.
  const into = Math.min(0, wish.dot(p.wall));
  push.copy(wish).addScaledVector(p.wall, -into);
  if (into < 0) speed = Math.max(Math.min(speed, FEEL.runSpeed * push.length()), speed - FEEL.brake * STEP);
  if (push.lengthSq() > 0.01) {
    if (speed < 0.5) flat.copy(push).multiplyScalar(Math.max(speed, 0.01));
    const turn = signedAngle(flat, push);
    if (Math.abs(turn) > 2.1 && speed > 3) speed = Math.max(0, speed - FEEL.brake * 1.5 * STEP);
    else {
      // Feet steer the momentum instead of replacing it.
      const rate = Math.max(4.5, 16 - speed * 0.75) * STEP;
      flat.applyAxisAngle(UP, Math.max(-rate, Math.min(rate, turn)));
      const top = FEEL.runSpeed * push.length();
      if (speed < top) {
        const eager = speed < 6.5 ? FEEL.launch : FEEL.build * (1 - (speed - 6.5) / (FEEL.runSpeed - 6.5)) + 1.2;
        speed = Math.min(top, speed + eager * STEP);
      } else speed = Math.max(top, speed - (FEEL.carry + (speed - top) * 0.6) * STEP);
    }
  } else speed = Math.max(0, speed - FEEL.brake * STEP);
  if (flat.lengthSq() > 1e-8) flat.setLength(speed);
  p.velocity.x = flat.x + p.ground.x;
  p.velocity.z = flat.z + p.ground.z;
  p.velocity.y = Math.min(p.velocity.y, p.ground.y) - 2 * STEP;

  // Strides lengthen with speed, so the cadence stays human.
  const length = 1.05 + speed * 0.145;
  const last = Math.floor(p.stride);
  p.stride += (speed * STEP) / length;
  if (Math.floor(p.stride) !== last && p.car < 0 && standsClear(p)) p.safe.copy(p.position);
  if (Math.floor(p.stride) !== last && speed > 1) p.events.push({ kind: "step", foot: Math.floor(p.stride) % 2, speed, surface: p.surface });
}

/** Whether there is floor all around, so a fall can bring Pim back here. */
function standsClear(p: Player) {
  return [0, 1, 2, 3].every((i) => {
    probe.copy(p.position);
    probe.x += Math.cos((i * Math.PI) / 2) * 2.2;
    probe.z += Math.sin((i * Math.PI) / 2) * 2.2;
    probe.y += 1;
    return raycast(probe, scratch.set(0, -1, 0), 1.3) < 1.3;
  });
}

function signedAngle(a: Vector3, b: Vector3) {
  return Math.atan2(a.z * b.x - a.x * b.z, a.x * b.x + a.z * b.z);
}

/** Steers in the air without ever bleeding speed the player has earned. */
function airSteer(p: Player, accelerate: number, turn: number) {
  flat.copy(p.velocity).setY(0);
  const speed = flat.length();
  if (wish.lengthSq() < 0.01) return;
  // Pulling back brakes harder than pushing on speeds up.
  const against = speed > 4 ? Math.max(0, -flat.dot(wish) / speed) : 0;
  if (speed > 4) {
    // Turning fades out as Pim pulls back, so braking begins without a kink.
    const angle = signedAngle(flat, wish);
    const rate = turn * Math.min(1, FEEL.steady / speed) * Math.max(0, Math.min(1, (2.4 - Math.abs(angle)) / 0.9)) * STEP;
    flat.applyAxisAngle(UP, Math.max(-rate, Math.min(rate, angle)));
  }
  flat.addScaledVector(wish, accelerate * (1 + 0.8 * against) * STEP);
  const limit = Math.max(speed, FEEL.runSpeed);
  if (flat.length() > limit) flat.setLength(limit);
  p.velocity.x = flat.x;
  p.velocity.z = flat.z;
}

function fly(p: Player) {
  p.sinceGround += STEP;
  if (p.sinceGround > 0.5) p.ground.set(0, 0, 0);
  airSteer(p, FEEL.airControl, FEEL.airTurn);
  p.velocity.y = Math.max(-FEEL.fallLimit, p.velocity.y - FEEL.gravity * STEP);
}

function drag(p: Player) {
  const speed = p.velocity.length();
  if (speed > FEEL.cruise) p.velocity.multiplyScalar(1 - ((speed - FEEL.cruise) / speed) * FEEL.drag * STEP);
}

function jump(p: Player) {
  p.velocity.y = Math.max(p.velocity.y, p.ground.y) + FEEL.jump;
  p.sinceJumpPress = p.sinceGround = 9;
  p.grounded = false;
  p.car = -1;
  p.events.push({ kind: "jump" });
}

const look = new Vector3();
export const lookDirection = (yaw: number, pitch: number, out = new Vector3()) => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

/** What floats may have been pulled away from where it rests, and what travels is somewhere else all the time. */
const whereIs = (p: Player, { float, mover, grip }: Hold) => (float === undefined ? onMover(mover!, grip!, spot) : onFloat(float, p.buoys[float], p.time, grip!, spot));

/** How far over or under an `aimed` hold the player may look and still catch it, in radians. They have to look up. */
const AIM = 0.35;
/** The best catch near where the player looks: high enough, in reach, in sight. */
function findTarget(p: Player): Target | null {
  const eye = probe.copy(p.position).addScaledVector(UP, EYE);
  lookDirection(p.yaw, p.pitch, look);
  const inView: { hold: Hold; score: number }[] = [];
  const to = new Vector3();
  for (const hold of city.holds) {
    const point = hold.grip ? whereIs(p, hold) : hold.point;
    if (point.y < eye.y + 3 || Math.abs(point.z - eye.z) > FEEL.ropeReach) continue;
    to.copy(point).sub(eye);
    const distance = to.length();
    if (distance > (hold.mover === undefined ? FEEL.ropeReach : movers[hold.mover].reach) || distance < 5) continue;
    to.divideScalar(distance);
    // Looking level still finds the beam overhead, because height is forgiven more than heading.
    const heading = Math.abs(Math.atan2(look.x * to.z - look.z * to.x, look.x * to.x + look.z * to.z));
    const rise = Math.asin(to.y);
    if (!p.grounded && p.velocity.y < 0 && rise > FEEL.steepest && hold.along === undefined) continue;
    const height = rise - p.pitch;
    if (hold.aimed && (p.pitch <= 0 || Math.abs(height) > AIM)) continue;
    const score = heading + Math.max(0, Math.abs(height - 0.35) - 0.55) * 0.8 + distance * 0.0016;
    if (score < 0.62) inView.push({ hold, score });
  }
  // The best one first, so that the slow look for what is in the way soon ends.
  for (const { hold } of inView.sort((a, b) => a.score - b.score)) {
    const point = hold.grip ? whereIs(p, hold) : hold.point;
    const distance = to.copy(point).sub(eye).length();
    if (raycast(eye, to.divideScalar(distance), distance - 1.5) < distance - 1.5) continue;
    if (hold.along !== undefined && !clearToHang(p, point)) continue;
    const found = hold.grip ? { ...hold, point: point.clone() } : hold;
    if (hold.chimney && !clearToSwing(p, found, distance)) continue;
    return found;
  }
  return null;
}

/** Whether nothing is in the way of Pim's legs from here to where they would hang under the orchard line. */
function clearToHang(p: Player, point: Vector3) {
  const feet = p.position.clone().addScaledVector(UP, BODY[0]);
  const way = point.clone().addScaledVector(UP, -FEEL.lineHang - EYE).sub(feet);
  const distance = way.length();
  return raycast(feet, way.divideScalar(distance), distance) >= distance;
}

/** How long a line may be, so that it clears whatever lies under the arc. Under something that travels that changes all the time, so its course has to stay clear. */
function lineFor({ point, float, mover, chimney }: Hold, length: number) {
  if (mover !== undefined) return Math.max(FEEL.ropeMin, Math.min(length, movers[mover].line));
  const drop = raycast(point, new Vector3(0, -1, 0), 90);
  const clear = Math.min(drop, point.y - (chimney?.foot ?? WATER), point.y - WATER, 60) - 3.1;
  return Math.max(FEEL.ropeMin, Math.min(length, clear, float === undefined ? clear : FLOAT_LINE[floats[float].kind]));
}

const besides = new Vector3();
/** On the way in, the line draws Pim to the side of what it holds, so that they pass the chimney there. Speed stays as it is. */
function passBeside(velocity: Vector3, position: Vector3, hook: Vector3, chimney: Chimney, dt: number) {
  besides.set(hook.x - chimney.x, 0, hook.z - chimney.z).setLength(0.8);
  besides.x += hook.x - position.x;
  besides.z += hook.z - position.z;
  if (besides.lengthSq() < 9 || besides.x * velocity.x + besides.z * velocity.z < 0) return;
  const angle = signedAngle(velocity, besides);
  velocity.applyAxisAngle(UP, Math.max(-FEEL.lidTurn * dt, Math.min(FEEL.lidTurn * dt, angle)));
}

const later = new Vector3();
const swung = new Vector3();
/** Whether Pim swings clear of the chimney beside a hold, if they catch it here and do not steer. */
function clearToSwing(p: Player, hold: Hold, distance: number) {
  const { point } = hold;
  const chimney = hold.chimney!;
  const DT = 1 / 24;
  const length = lineFor(hold, distance);
  later.copy(p.position).addScaledVector(UP, EYE);
  swung.copy(p.velocity);
  let reach = distance;
  for (let t = 0; t < 2; t += DT) {
    swung.y -= FEEL.swingGravity * DT;
    if (t > castTime(distance)) passBeside(swung, later, point, chimney, DT);
    later.addScaledVector(swung, DT);
    reach = Math.max(length, reach - FEEL.takeUp * DT);
    const out = scratch.subVectors(later, point);
    const far = out.length();
    if (far > reach) {
      out.divideScalar(far);
      swung.addScaledVector(out, -Math.max(0, swung.dot(out)));
      later.addScaledVector(out, reach - far);
    }
    if (later.y - EYE < chimney.top && Math.hypot(later.x - chimney.x, later.z - chimney.z) < chimney.radius + RADIUS + 0.5) return false;
  }
  return true;
}

const spot = new Vector3();
/** Moves everything that floats, and the end of the line with it, also when that is on something that travels. */
function floatOn(p: Player) {
  const hung = p.rope?.float;
  p.buoys.forEach((buoy, i) => (hung?.index === i ? stepBuoy(i, buoy, STEP, p.rope!.point, hung.pull) : stepBuoy(i, buoy, STEP)));
  const held = p.rope?.mover ?? hung;
  if (!p.rope || !held) return;
  if (held === hung) onFloat(hung.index, p.buoys[hung.index], p.time, hung.grip, spot);
  else onMover(held.index, held.grip, spot);
  held.drift.subVectors(spot, p.rope.point).divideScalar(STEP);
  p.rope.point.copy(spot);
}

function catchBeam(p: Player, target: Target) {
  const hand = scratch.copy(p.position).addScaledVector(UP, EYE);
  const length = hand.distanceTo(target.point);
  const clear = lineFor(target, length);
  p.rope = { point: target.point.clone(), beam: target.beam, length, target: clear, clear, taut: false, age: 0, arrives: castTime(length), run: null, float: null, mover: null, chimney: target.chimney ?? null, spare: 0, turning: false, gather: null, bends: [], laid: 0, hand: hand.clone(), held: heldBy(target.point) };
  if (target.float !== undefined) p.rope.float = { index: target.float, grip: target.grip!, drift: new Vector3(), pull: new Vector3() };
  if (target.mover !== undefined) p.rope.mover = { index: target.mover, grip: target.grip!, drift: new Vector3() };
  if (target.along !== undefined) {
    const way = lineWay(target.along, scratch).dot(lookDirection(p.yaw, 0, look)) < 0 ? -1 : 1;
    p.rope.run = { along: target.along, way, speed: Math.max(0, p.velocity.dot(scratch) * way) };
  }
  p.target = target;
  if (p.grounded) {
    p.velocity.y = Math.max(p.velocity.y, p.ground.y + 5.5);
    p.grounded = false;
    p.car = -1;
  }
  p.sinceGround = 9;
  p.reaching = false;
  p.events.push({ kind: "hook", point: target.point.clone(), beam: target.beam, arrives: p.rope.arrives });
}

const further = new Vector3();
/** Which way the orchard line goes at a distance along it. */
const lineWay = (along: number, out: Vector3) => {
  const { ride } = orchardLine;
  const from = Math.max(0, Math.min(ride.length - 1, along - 0.5));
  ride.at(from, out);
  return out.subVectors(ride.at(from + 1, further), out).normalize();
};

/** This close to the end of the orchard line, Pom lets go as soon as there is firm ground below. */
const LET_GO = 22;
const hang = new Vector3();
const pull = new Vector3();
/** Pom runs along the cable, and Pim falls in behind and sways after, like a weight on a spring. `push` is forward or back on the
 * keys, wherever the player looks. */
function runLine(p: Player, rope: Rope, run: Run, push: number) {
  const { ride } = orchardLine;
  rope.length = scratch.copy(p.position).addScaledVector(UP, EYE).distanceTo(rope.point);
  if (rope.age < rope.arrives) return;
  if (!rope.taut) {
    rope.taut = true;
    p.events.push({ kind: "taut" });
  }
  const along = lineWay(run.along, normal).multiplyScalar(run.way);
  // How far Pim is from where they would hang, and how fast that changes.
  hang.copy(rope.point).addScaledVector(UP, -FEEL.lineHang - EYE).addScaledVector(along, run.speed * STEP);
  const away = pull.copy(p.position).sub(hang);
  const drift = scratch.copy(p.velocity).addScaledVector(along, -run.speed);
  // Leaning to a side swings the body out that way.
  flat.set(-along.z, 0, along.x);
  away.addScaledVector(flat, -wish.dot(flat) * 0.9);
  const k = FEEL.lineSettle;
  drift.addScaledVector(away, -k * k * STEP).multiplyScalar(1 - 2 * k * STEP);

  const left = run.way > 0 ? ride.length - run.along : run.along;
  // Pom reels Pim up to the cable first, then pulls away.
  const reeled = Math.max(0, Math.min(1, 1.4 - away.length() / 6));
  const brake = FEEL.linePull * 1.4;
  const wanted = push > 0 ? FEEL.lineFast : push < 0 ? FEEL.lineSlow : FEEL.lineSpeed;
  const next = Math.max(run.speed - (push ? brake : FEEL.lineCoast) * STEP, Math.min(run.speed + FEEL.linePull * reeled * STEP, wanted));
  // It eases off towards the end, and lets go with enough speed to land running.
  const most = Math.sqrt(FEEL.lineEnd ** 2 + 2 * FEEL.linePull * Math.max(0, left - LET_GO));
  run.speed = Math.max(run.speed - brake * STEP, Math.min(next, most));
  const before = run.along;
  run.along += run.way * run.speed * STEP;
  if (orchardLine.pylons.some((at) => at > Math.min(before, run.along) && at <= Math.max(before, run.along))) p.events.push({ kind: "pylon" });
  ride.at(run.along, rope.point);
  p.velocity.copy(drift).addScaledVector(lineWay(run.along, normal), run.way * run.speed);
  // Something solid in the way tears Pim loose.
  const landing = left < LET_GO && raycast(p.position, scratch.set(0, -1, 0), 12) < 12;
  if (landing || left < 3 || (rope.age > 1 && rope.length > 7)) letGo(p);
}

/** Past a bend, this much line at least stays free, enough to swing clear of the edge. */
const FREE = 2;
/** How quickly Pom speeds up and slows down when it takes in line after a bend, in meters per second squared. */
const GATHER = 60;
/** When Pim is this many meters behind a taut line, something solid holds them, and Pom takes in no more. Otherwise Pim would shoot off when it lets them go. */
const HELD = 0.2;
const shortest = ({ laid }: Rope) => Math.max(FEEL.ropeMin, laid && laid + FREE);
function swing(p: Player, reel: boolean, pays: boolean) {
  const rope = p.rope!;
  rope.age += STEP;
  p.sinceGround += STEP;
  p.grounded = false;
  p.velocity.y -= FEEL.swingGravity * STEP;
  p.velocity.addScaledVector(wish, FEEL.swingDrive * STEP);
  const { chimney } = rope;
  // Steering to the side wins over the line.
  const steers = Math.abs(wish.x * p.velocity.z - wish.z * p.velocity.x) > 0.5 * Math.hypot(p.velocity.x, p.velocity.z);
  if (chimney && !steers && rope.age > rope.arrives) passBeside(p.velocity, p.position, rope.point, chimney, STEP);
  const from = rope.length;
  const held = rope.taut && scratch.copy(p.position).addScaledVector(UP, EYE).distanceTo(leadsTo(rope)) > rope.length - rope.laid + HELD;
  if (rope.age < rope.arrives) rope.length = scratch.copy(p.position).addScaledVector(UP, EYE).distanceTo(rope.point);
  else if (pays) {
    rope.length = Math.min(FEEL.ropeReach, rope.length + FEEL.reelIn * STEP);
    // Pom doesn't reel in again what Pim let out.
    rope.target = Math.max(rope.target, rope.length);
    rope.clear = Math.max(rope.clear, rope.length);
  } else if (!held && !rope.spare && !rope.turning && rope.length > rope.target) {
    // The first catch is a snap. After a bend, Pom starts and stops softly.
    if (rope.gather !== null) rope.gather = Math.min(FEEL.takeUp, rope.gather + GATHER * STEP, Math.sqrt(2 * GATHER * (rope.length - rope.target)));
    rope.length = Math.max(rope.target, rope.length - (rope.gather ?? FEEL.takeUp) * STEP);
  }
  if (reel && !held && rope.age > rope.arrives) rope.length = Math.max(shortest(rope), rope.length - FEEL.reelIn * STEP);
  // Pim who reels in wants the line short.
  if (reel) {
    rope.target = Math.min(rope.target, rope.length);
    rope.spare = 0;
  }
  if (rope.taut && rope.length < from) p.velocity.multiplyScalar(Math.min(1.01, 1 + (from / rope.length - 1) * 0.25));
}

/** How many meters a line to something that travels may stretch before Pom lets go. */
const SNAG = 0.5;
/** Pom brakes a line that runs out over this many meters. It is the radius of the curve that Pim turns in. When something cuts that short, they turn `TURN` times as sharply at most. */
const BRAKE = 3, TURN = 1.3;
/** A line only pulls. It never pushes, and it removes only the speed that would stretch it faster than it `pays` out, in meters per second. */
function holdRope(p: Player, rope: Rope, pays: number, reels: boolean) {
  if (rope.age < rope.arrives) return;
  const out = normal.copy(p.position).addScaledVector(UP, EYE).sub(leadsTo(rope));
  // What is free to swing, from the last bend to the hand.
  const free = rope.length - rope.laid;
  const distance = out.length();
  const loose = distance < free, eases = rope.laid > 0 || rope.turning;
  rope.float?.pull.set(0, 0, 0);
  if (loose) {
    // Pom takes in a loose line as Pim comes closer, so that it never hangs slack and then snaps tight. What travels can come closer by itself, also on a taut line.
    if (rope.mover || !rope.taut) rope.length = Math.max(shortest(rope), rope.laid + distance);
    if (rope.taut && distance < rope.length - rope.laid - 0.6) rope.taut = false;
    // A bend right at the hand pulls nowhere.
    if (!eases || !distance) return;
  }
  out.divideScalar(distance);
  if (!rope.taut && !loose) {
    rope.taut = true;
    p.events.push({ kind: "taut" });
  }
  const { float, mover } = rope;
  // Something solid holds Pim back while the hook travels on.
  if (mover && distance > free + SNAG) return letGo(p);
  // Under something that travels, the swing is the same as under a beam, as seen from there.
  if (mover) p.velocity.sub(mover.drift);
  const outward = p.velocity.dot(out) - (float ? float.drift.dot(out) : 0);
  if (float) {
    // The weight along the line, and what it takes to bend the path into an arc.
    const load = FEEL.swingGravity * Math.max(0, -out.y) + (p.velocity.lengthSq() - p.velocity.dot(out) ** 2) / free;
    float.pull.copy(out).multiplyScalar(load / FEEL.swingGravity);
    if (outward > 1) jolt(float.index, p.buoys[float.index], spot.copy(out).multiplyScalar(outward));
  }
  let reach = free;
  // Pim who reels in gets no line back at a bend, so the line catches them as it does without one.
  if (eases && (loose || !reels)) {
    // A bend close to the hand leaves so little line that Pim would whip around into the edge. Pom pays out what is left along the swing and brakes over the last of it, so that Pim turns in an even curve and keeps their speed.
    const speed = p.velocity.length(), most = free + rope.spare, brakes = Math.max(0, Math.min(1, (most - distance) / BRAKE));
    const give = Math.max(pays, speed * Math.sqrt(1 - (1 - brakes) ** 2));
    rope.turning = outward > give;
    if (rope.turning) {
      const now = Math.acos(Math.min(1, outward / speed)), turned = Math.min(Math.acos(Math.min(1, give / speed)), now + (TURN * speed * STEP) / BRAKE);
      p.velocity.addScaledVector(out, -outward).setLength(speed * Math.sin(turned)).addScaledVector(out, speed * Math.cos(turned));
      rope.turning = speed * Math.cos(turned) > give + 1e-6;
    }
    reach = rope.turning ? distance : Math.min(distance, most);
    const paid = Math.max(0, reach - free);
    rope.length += paid;
    rope.spare = Math.max(0, rope.spare - paid);
  } else if (outward > pays) {
    // The catch turns a fall into a swing: some of the lost speed comes back along the arc.
    const speed = p.velocity.length();
    p.velocity.addScaledVector(out, -outward);
    const kept = p.velocity.length();
    if (kept > 1) p.velocity.setLength(kept + Math.max(0, speed - Math.hypot(kept, pays)) * 0.4);
    p.velocity.addScaledVector(out, pays);
  }
  if (mover) p.velocity.add(mover.drift);
  p.position.addScaledVector(out, reach - distance);
}

/** At a bend, Pom stops reeling, but still takes in what it needs to swing clear of what lies under the bend. Straight again, the line goes on as before. Pom takes in what comes loose while a bend glides off its edge. */
function bendLine(p: Player, rope: Rope, reels: boolean) {
  const { changed, loose } = bend(rope, spot.copy(p.position).addScaledVector(UP, EYE));
  rope.length -= loose;
  rope.target -= loose;
  if (rope.laid) rope.length = Math.max(rope.length, shortest(rope));
  if (!changed) return;
  rope.target = rope.bends.length ? rope.laid + lineFor({ point: leadsTo(rope), beam: rope.beam }, rope.length - rope.laid) : rope.clear;
  // The way around a new corner is a little longer. Pom lets out what it takes, unless Pim reels in.
  if (rope.taut && !reels) rope.length = Math.max(rope.length, rope.laid + spot.distanceTo(leadsTo(rope)));
  rope.spare = rope.bends.length ? Math.max(0, rope.target - rope.length) : 0;
  rope.turning = rope.taut;
  rope.gather = 0;
}

function letGo(p: Player) {
  const speed = p.velocity.length();
  p.rope = null;
  if (p.velocity.y > -4 && speed > 8) {
    p.velocity.multiplyScalar(FEEL.releaseBoost);
    p.velocity.y += FEEL.releaseLift;
  }
  p.events.push({ kind: "release", speed });
}

/** Keeps the feet on the land of the hills. They follow it as a point, so they glide over the edges between its triangles. */
function meetLand(p: Player) {
  const depth = landAt(p.position.x, p.position.z, normal) - p.position.y;
  if (!(depth > 0)) return false;
  if (depth > 1.5 || (depth > FEEL.stepHeight && Number.isNaN(landAt(came.x, came.z)))) return meetBank(p);
  const into = p.velocity.dot(normal);
  if (normal.y > FLOOR) {
    p.position.y += depth;
    if (into < 0) p.velocity.y -= into / normal.y;
  } else {
    p.position.addScaledVector(normal, depth * normal.y);
    if (into < 0) p.velocity.addScaledVector(normal, -into);
    p.wall.copy(normal).setY(0).normalize();
  }
  return true;
}

/** Where the hill is cut off, its side is a wall along x or along z. Under a tunnel it is a floor. */
function meetBank(p: Player) {
  const { x, y, z } = p.position;
  if (!insideHill(x, y, z)) return false;
  for (const axis of ["x", "z", "y"] as const) {
    if (insideHill(axis === "x" ? came.x : x, axis === "y" ? came.y : y, axis === "z" ? came.z : z)) continue;
    normal.set(0, 0, 0)[axis] = Math.sign(came[axis] - p.position[axis]);
    p.position[axis] = came[axis];
    p.velocity[axis] = 0;
    if (axis !== "y") p.wall.copy(normal);
    return true;
  }
  return false;
}

/** Make room beneath an approaching lift without giving Pim sideways momentum. */
function clearDescending(p: Player, dt: number) {
  const head = p.position.y + BODY[2] + RADIUS;
  for (const index of pushesAside) {
    const { center, half } = solids[index];
    const x = p.position.x - center.x, z = p.position.z - center.z;
    if (Math.hypot(Math.max(0, Math.abs(x) - half.x), Math.max(0, Math.abs(z) - half.z)) >= RADIUS) continue;
    const bottom = center.y - half.y;
    if (p.position.y >= bottom) continue;
    const down = -velocityOn(index, p.position, scratch).y;
    if (down <= 0) continue;
    const closing = down + (p.grounded ? p.ground.y : p.velocity.y);
    const gap = bottom - head - 0.025;
    if (gap > Math.max(0, closing) * 0.45) continue;

    const sides: { axis: "x" | "z"; distance: number }[] = [
      { axis: "x", distance: -half.x - RADIUS - 0.01 - x },
      { axis: "x", distance: half.x + RADIUS + 0.01 - x },
      { axis: "z", distance: -half.z - RADIUS - 0.01 - z },
      { axis: "z", distance: half.z + RADIUS + 0.01 - z },
    ];
    const escape = sides.sort((a, b) => Math.abs(a.distance) - Math.abs(b.distance))
      .find(({ axis, distance }) => clearBeside(p.position, index, axis, distance));
    // Spread the move over the time left before contact.
    if (escape) p.position[escape.axis] += escape.distance * (gap <= 0 ? 1 : Math.min(1, closing * dt / gap));
  }
}

function clearBeside(feet: Vector3, above: number, axis: "x" | "z", distance: number) {
  const endX = feet.x + (axis === "x" ? distance : 0), endZ = feet.z + (axis === "z" ? distance : 0);
  const boxes = near(feet.x, feet.z, endX, endZ, RADIUS);
  const steps = Math.ceil(Math.abs(distance) / (RADIUS / 2));
  for (let i = 1; i <= steps; i++) {
    for (const height of BODY) {
      probe.copy(feet);
      probe[axis] += distance * i / steps;
      probe.y += height;
      if (boxes.some((index) => index !== above && overlap(solids[index], probe, RADIUS, normal) > 0.01)) return false;
    }
  }
  return true;
}

const goes = new Vector3();
/** Takes Pim from `came` to where they are now, and stops them at what is in the way. The line can pull them further in one step than their speed does, so a long way goes in short moves that can't cross a face. */
function meetSolids(p: Player, dt: number) {
  const far = goes.subVectors(p.position, came).length();
  if (far <= RADIUS) return collide(p, dt);
  const moves = Math.ceil(far / (RADIUS / 2));
  goes.divideScalar(moves);
  p.position.copy(came);
  for (let i = 0; i < moves; i++) {
    came.copy(p.position);
    p.position.add(goes);
    collide(p, dt / moves);
  }
}

function collide(p: Player, dt: number) {
  clearDescending(p, dt);
  const wasGrounded = p.grounded;
  const falling = p.velocity.y - p.ground.y;
  let floor = -1, pressed = false;
  p.wall.set(0, 0, 0);
  for (let pass = 0; pass < 3; pass++) {
    let touched = false;
    const { x, z } = p.position;
    // A copy, because stepping up casts rays, and those reuse the list.
    for (const index of [...near(x, z, x, z, RADIUS + 0.5)]) {
      for (const height of BODY) {
        probe.copy(p.position);
        probe.y += height;
        const depth = overlap(solids[index], probe, RADIUS, normal);
        if (!depth) continue;
        touched = true;
        const into = scratch.subVectors(p.velocity, groundVelocity(index, p, scratch)).dot(normal);
        if (height === RADIUS && wasGrounded && normal.y <= FLOOR && stepUp(p)) {
          floor = under.box;
          continue;
        }
        if (normal.y < -FLOOR) pressed = true;
        if (normal.y > FLOOR && pressed) {
          // Straight up leads further into the gap between a slope and what is above it.
          floor = index;
          p.position.addScaledVector(normal, depth);
          if (into < 0) p.velocity.addScaledVector(normal, -into);
        } else if (normal.y > FLOOR) {
          // Floors push straight up, so nobody creeps down a slope.
          floor = index;
          p.position.y += depth / normal.y;
          if (wasGrounded && depth > 0.05 && isFlat(solids[index])) p.events.push({ kind: "curb", rise: depth / normal.y });
          if (into < 0) p.velocity.y -= into / normal.y;
        } else {
          p.position.addScaledVector(normal, depth);
          if (into < 0) p.velocity.addScaledVector(normal, -into);
          // What only the feet touch is a step.
          if (height === RADIUS) continue;
          meetWall(p, solids[index], normal);
        }
      }
    }
    if (meetLand(p)) {
      touched = true;
      if (normal.y > FLOOR) floor = HILL;
    }
    if (!touched) break;
  }
  // Stay on the floor over small drops and the seams between train cars.
  if (floor < 0 && wasGrounded && falling < 1.5) {
    const hit = { box: -1 };
    probe.copy(p.position).addScaledVector(UP, 0.4);
    const drop = raycast(probe, scratch.set(0, -1, 0), 0.75, hit);
    if (drop < 0.75) {
      // On a slope the feet go down all the time.
      const down = drop > 0.45 && isFlat(solids[hit.box]);
      const edge = down ? restsOn(p) : -1;
      // The feet are round, so on a slope they rest a little above the spot right under them.
      const lean = hit.box === HILL ? 1 : scratch.copy(UP).applyQuaternion(solids[hit.box].turn).y;
      const round = lean > FLOOR ? RADIUS * (1 / lean - 1) : 0;
      const rise = edge < 0 ? 0.4 - drop + round : solids[edge].center.y + solids[edge].half.y - p.position.y;
      p.position.y += rise;
      if (down && Math.abs(rise) > 0.02) p.events.push({ kind: "curb", rise });
      floor = edge < 0 ? hit.box : edge;
    }
  }
  if (floor < 0 || p.rope) {
    if (wasGrounded) {
      p.grounded = false;
      p.car = -1;
      p.sinceGround = STEP;
    }
    return;
  }
  if (!wasGrounded && falling < -FEEL.deadFall && floor >= route.length && floor <= HILL) return respawn(p);
  const car = floor > HILL ? floor : -1;
  if (!wasGrounded || car !== p.car) groundVelocity(floor, p, p.ground);
  p.grounded = true;
  p.car = car;
  p.surface = solids[floor].surface;
  if (!wasGrounded && falling < -2) {
    flat.copy(p.velocity).sub(p.ground).setY(0);
    p.events.push({ kind: "land", impact: Math.max(0, -falling), speed: flat.length(), surface: solids[floor].surface });
  }
  p.sinceGround = 0;
}

const isFlat = ({ turn: { x, z } }: Box) => x * x + z * z < 0.001;
/** The level floor that the edge of a foot still rests on, with the middle already past it. Returns -1 when there is none. */
function restsOn(p: Player) {
  const { x, z } = p.position;
  for (const index of near(x, z, x, z, RADIUS + 0.1)) {
    const box = solids[index];
    const above = box.center.y + box.half.y - p.position.y;
    if (above < -0.03 || above > 0.05 || !isFlat(box)) continue;
    side.subVectors(p.position, box.center).applyQuaternion(inverse.copy(box.turn).invert());
    if (Math.hypot(Math.max(0, Math.abs(side.x) - box.half.x), Math.max(0, Math.abs(side.z) - box.half.z)) < RADIUS + 0.01) return index;
  }
  return -1;
}

const under = { box: -1 };
/** A curb or a low step lifts the feet. Whatever is higher is for vaulting, and what keeps rising is a slope. */
function stepUp(p: Player) {
  flat.copy(normal).setY(0).normalize();
  const top = (ahead: number, hit?: { box: number }) => {
    probe.copy(p.position).addScaledVector(flat, -ahead).y += FEEL.stepHeight + 0.1;
    return FEEL.stepHeight + 0.1 - raycast(probe, scratch.set(0, -1, 0), FEEL.stepHeight + 0.1, hit);
  };
  const rise = top(RADIUS + 0.02, under);
  if (rise < 0.02 || rise > FEEL.stepHeight || top(RADIUS + 0.12) - rise > 0.09) return false;
  // A ledge at the foot of a wall is too narrow to stand on.
  flat.negate();
  if (BODY.some((up) => raycast(probe.copy(p.position).addScaledVector(UP, up + rise), flat, 2 * RADIUS) < 2 * RADIUS)) return false;
  p.position.y += rise;
  p.events.push({ kind: "curb", rise });
  return true;
}

const side = new Vector3();
const inverse = new Quaternion();
/** A wall stops Pim. A pole or the end of a rail does not: Pim slips past it on the nearer side. */
function meetWall(p: Player, { center, half, turn }: Box, facing: Vector3) {
  side.copy(facing).applyQuaternion(inverse.copy(turn).invert());
  const across = Math.abs(side.x) > Math.abs(side.z) ? "z" : "x";
  if (half[across] > RADIUS) return p.wall.copy(facing).setY(0).normalize();
  side.set(0, 0, 0)[across] = 1;
  side.applyQuaternion(turn);
  p.position.addScaledVector(side, (scratch.subVectors(p.position, center).dot(side) < 0 ? -2 : 2) * STEP);
}

/** Velocity of the solid where Pim touches it. Most stand still. */
const groundVelocity = (index: number, p: Player, out: Vector3) => (index > HILL ? velocityOn(index, p.position, out) : out.set(0, 0, 0));

/** Whether the ground rises at once somewhere on the way to a spot `reach` ahead, and has a top that Pim can stand on. */
function ledgeAhead(p: Player, heading: Vector3, reach: number, height: number) {
  const ground = (along: number) => {
    side.copy(p.position).addScaledVector(heading, along).y += height + 0.5;
    return side.y - raycast(side, scratch.set(0, -1, 0), height + 0.9);
  };
  if (ground(reach + 0.2) - ground(reach) > 0.2 * Math.tan(Math.acos(FLOOR))) return false;
  let last = p.position.y;
  for (let along = 0.2; along < reach + 0.2; along += 0.2) {
    const here = ground(Math.min(along, reach));
    if (here - last > 0.32) return true;
    last = Math.max(here, last - 0.4);
  }
  return false;
}

/** Finds a ledge just ahead that Pim can vault over or climb onto, and says whether there is one. */
function startVault(p: Player) {
  if (wish.lengthSq() < 0.2) return false;
  flat.copy(p.velocity).sub(p.ground).setY(0);
  const speed = flat.length();
  const heading = speed > 2 ? flat.normalize().clone() : wish.clone().normalize();
  if (heading.dot(wish) < 0.35 * wish.length()) return false;
  const hit = { box: -1 };
  // A vault takes off well before the obstacle. A climb needs the wall within reach of the hands.
  let ahead = 0;
  let height = 0;
  const near = RADIUS + 0.25 + speed * 0.05;
  const up = p.velocity.y - p.ground.y;
  const tries = [[RADIUS + 0.3 + speed * 0.13, FEEL.vaultHeight], [near, FEEL.climbHeight]];
  // In a jump Pim also goes as high as they are still rising, and a foot on the wall gives a little more.
  if (!p.grounded && up > -FEEL.wallFall) tries.push([near, FEEL.climbHeight + FEEL.wallStep + Math.max(0, up) ** 2 / (2 * FEEL.gravity)]);
  for (const [reach, top] of tries) {
    // The nearest face in the way, seen from the knees and from the chest.
    const face = Math.min(...[0.4, 1].map((from) => raycast(probe.copy(p.position).addScaledVector(UP, from), heading, reach)));
    if (face >= reach) continue;
    ahead = face + 0.05;
    probe.copy(p.position).addScaledVector(heading, ahead);
    probe.y += top + 0.05;
    height = top + 0.05 - raycast(probe, scratch.set(0, -1, 0), top, hit);
    if (height > 0.38 && height <= top) break;
    height = 0;
  }
  // A stair and the landing at its top are for running up, not for climbing over.
  if (!height || STAIRS.has(solids[hit.box].surface) || (p.grounded && STAIRS.has(p.surface)) || !ledgeAhead(p, heading, ahead, height)) return false;
  if (up > 5.5 && height < 0.9) return false;
  if (vaultOnto(p, heading, ahead, height, hit.box)) return true;
  if (height <= FEEL.vaultHeight) return false;
  // Where a railing leaves no room to stand at the edge, Pim climbs over the railing.
  ahead = raycast(probe.copy(p.position).addScaledVector(UP, height + 0.4), heading, ahead + 1) + 0.05;
  if (ahead === Number.POSITIVE_INFINITY) return false;
  probe.copy(p.position).addScaledVector(heading, ahead).y += height + FEEL.vaultHeight;
  const down = raycast(probe, scratch.set(0, -1, 0), FEEL.vaultHeight, hit);
  return down > 0 && down < FEEL.vaultHeight && vaultOnto(p, heading, ahead, height + FEEL.vaultHeight - down, hit.box);
}

/** Starts over or onto the ledge that begins `ahead` and is so much higher than the feet, if there is room. */
function vaultOnto(p: Player, heading: Vector3, ahead: number, height: number, ledge: number) {
  const speed = flat.copy(p.velocity).sub(p.ground).setY(0).length();
  const up = p.velocity.y - p.ground.y;
  // The space above the ledge has to be free.
  probe.copy(p.position).addScaledVector(heading, ahead).y += height + 0.05;
  if (raycast(probe, UP, 1.2) < 1.2) return false;
  const high = height > FEEL.vaultHeight;
  // So does the way up to it.
  if (high && raycast(scratch.copy(p.position).addScaledVector(UP, BODY[2]).clone(), UP, height) < height) return false;
  // How far away the edge is, and how deep the obstacle is beyond it.
  let edge = ahead;
  const at = (distance: number) => {
    probe.copy(p.position).addScaledVector(heading, distance).y += height + 0.3;
    return raycast(probe, scratch.set(0, -1, 0), 0.6) < 0.6;
  };
  while (edge > 0.1 && at(edge)) edge -= 0.08;
  // Fingers wrap the edge, so a climb has to know it to a few millimeters.
  if (high) for (let half = 0.04; half > 0.002; half /= 2) edge += at(edge + half) ? 0 : half;
  let depth = 0;
  while (depth < 1.6 && at(ahead + depth)) depth += 0.1;
  let over = !high && depth < 1.5;
  const pace = Math.max(high ? 4.2 : 6, speed * (high ? 0.8 : 0.98));
  // On top of a thin wall the feet land in its middle.
  let distance = over ? ahead + depth + RADIUS + 0.25 : edge + Math.min(RADIUS + 0.45, high ? (ahead + depth - edge) / 2 : 9);
  if (over) {
    // A wall right behind an obstacle leaves no way over it, so Pim lands on top if there is room in front of the wall.
    probe.copy(p.position).addScaledVector(heading, edge).y += height + 0.9;
    const wall = edge + raycast(probe, heading, distance + RADIUS - edge);
    if (wall < distance + RADIUS) {
      over = false;
      distance = Math.min(edge + RADIUS + 0.45, wall - RADIUS - 0.02);
      if (distance < edge + 0.1 || !at(distance)) return false;
      probe.copy(p.position).addScaledVector(heading, distance).y += height + 0.05;
      if (raycast(probe, UP, BODY[2] + RADIUS) < BODY[2] + RADIUS) return false;
    }
  }
  // Where the hill is cut off, a ledge below its top leads into the hill.
  probe.copy(p.position).addScaledVector(heading, distance).y += height + 1.5;
  if (insideHill(probe.x, probe.y, probe.z)) return false;
  const car = ledge > HILL ? ledge : -1;
  const hand = p.position.clone().addScaledVector(heading, edge + 0.14);
  hand.y += height;
  const rise = height + 0.03;
  // From the ground a climb begins with a jump.
  const entry = { ahead: speed, up: p.grounded ? Math.max(up, 5) : up };
  // A higher wall takes longer. How low Pim hangs in between makes no difference.
  const length = high
    ? MathUtils.clamp((2 * (rise - 1.44)) / (Math.max(entry.up, 3) + 3), 0.08, 0.5) + MathUtils.clamp((4 * (distance - Math.max(0, edge - 0.3))) / pace, 0.38, 0.5)
    : Math.max(distance / pace, 0.2);
  // The face of the wall says which way the ledge runs.
  const along = new Vector3(-heading.z, 0, heading.x);
  probe.copy(p.position).addScaledVector(heading, edge - 0.05).y += height - 0.05;
  if (high && overlap(solids[ledge], probe, 0.5, normal) && Math.abs(normal.y) < 0.1) along.set(-normal.z, 0, normal.x).normalize();
  const vault: Vault = { grip: high ? gripAt(rise, entry.up, false) : 0, tight: false, along, back: new Vector3(), entry, time: 0, length, from: p.position.clone(), direction: heading, distance, edge, rise, over, speed: pace, car, turned: 0 };
  // An overhang can leave no room to hang low from the hands. Then Pim goes up close to the edge.
  if (high && !hasRoom(vault) && !hasRoom(Object.assign(vault, { grip: gripAt(rise, entry.up, true), tight: true }))) return false;
  p.vault = vault;
  p.grounded = false;
  groundVelocity(ledge, p, p.ground);
  p.events.push({ kind: "vault", high, hand });
  return true;
}

const ease = (t: number) => t * t * (3 - 2 * t);
/** How far the feet have come up when the hands take the edge: the eyes are just below it, or level with it in a tight climb. */
const hangAt = (rise: number, tight: boolean) => Math.max(0, rise - (tight ? 1.44 : 1.56));
/** When the hands take the edge, for a climb that starts at the speed `up`. */
const gripAt = (rise: number, up: number, tight: boolean) => MathUtils.clamp((2 * hangAt(rise, tight)) / (Math.max(up, 3) + 3), tight ? 0.08 : 0.12, 0.5);
/** A smooth way from 0 to `to` in `length` seconds that starts and ends at the given speeds, `t` of the way through. */
const between = (t: number, to: number, length: number, start: number, end: number) =>
  to * ease(t) + length * (start * t * (1 - t) ** 2 - end * t * t * (1 - t));
/** How far forward and up a climb has come. First the jump carries Pim up the wall to the edge, then the arms pull them over it and into a run. */
function climb(v: Vault) {
  const hang = Math.max(0, v.edge - 0.3);
  const low = hangAt(v.rise, v.tight);
  /** How fast Pim still rises when the hands take the edge. */
  const pull = v.tight ? 3 : 2;
  if (v.time < v.grip) {
    const t = v.time / v.grip;
    const bend = Math.max(1.5, (v.entry.ahead * v.grip) / Math.max(0.05, hang));
    return { forward: hang * (1 - (1 - t) ** bend), lift: between(t, low, v.grip, Math.min(v.entry.up, (3 * low) / v.grip), Math.min(pull, (3 * low) / v.grip)) };
  }
  const length = v.length - v.grip;
  const t = Math.min(1, (v.time - v.grip) / length);
  // The feet are over the edge a little before the body is. From a low hang they are still on their way up, and the knees take the rest.
  const over = 0.85;
  const land = v.tight ? 0 : 2.5;
  const step = v.distance - hang;
  return {
    forward: hang + step * t ** Math.max(1.5, (v.speed * length) / step),
    lift: low + between(Math.min(1, t / over), v.rise - low, length * over, pull, land),
  };
}
/** Whether there is a floor no more than `within` above or below a spot that is not inside something solid. */
const floorAt = (spot: Vector3, within: number) => {
  const drop = raycast(side.copy(spot).addScaledVector(UP, within), scratch.set(0, -1, 0), 2 * within);
  return drop > 0 && drop < 2 * within;
};

/** How high the top of a solid is. */
const topOf = ({ center, half, turn: { x, y, z, w } }: Box) =>
  center.y + Math.abs(2 * (x * y + z * w)) * half.x + Math.abs(1 - 2 * (x * x + z * z)) * half.y + Math.abs(2 * (y * z - x * w)) * half.z;

/** Moves a climb on to `spot`, and out of whatever solid stands in the way there, so that Pim slides along it. Says whether that left room for the body. */
function climbTo(v: Vault, spot: Vector3) {
  const { forward, lift } = climb(v);
  spot.copy(v.from).add(v.back).addScaledVector(v.direction, forward).y += lift;
  const ledge = v.from.y + v.rise;
  let left = 0;
  for (let pass = 0; pass < 4; pass++) {
    left = 0;
    for (const index of near(spot.x, spot.z, spot.x, spot.z, RADIUS)) {
      // A passing train must not sweep Pim along.
      if (index > HILL) continue;
      const top = topOf(solids[index]);
      for (const height of BODY) {
        const depth = overlap(solids[index], probe.copy(spot).addScaledVector(UP, height), RADIUS, normal);
        if (!depth || normal.y > FLOOR) continue;
        const beside = normal.dot(v.along);
        // Pim leans on the wall they climb and goes over its edge. What is no higher only stops them from the side.
        if (top < ledge + 0.1 && (Math.abs(beside) < 0.7 || probe.y > top)) continue;
        // Nobody is pushed out of the middle of something.
        if (depth > RADIUS) return false;
        const level = Math.max(0.3, Math.hypot(normal.x, normal.z));
        // Hanging Pim is a little closer to the wall than they stand.
        const out = depth - 0.05 * Math.sqrt(Math.max(0, 1 - (beside / level) ** 2));
        if (out < 1e-4) continue;
        left = Math.max(left, out);
        push.copy(normal).setY(0).multiplyScalar(out / level ** 2);
        spot.add(push);
        // The hands go along the ledge with the body, and stay on its edge.
        const aside = push.dot(v.along);
        v.from.addScaledVector(v.along, aside);
        v.back.add(push.addScaledVector(v.along, -aside));
      }
    }
    if (!left) return true;
  }
  // Less than a centimeter is not worth letting go for.
  return left < 0.01;
}

/** Whether Pim gets through a climb, and still has a floor to land on if something pushes them aside. */
function hasRoom(vault: Vault) {
  const v = { ...vault, from: vault.from.clone(), back: vault.back.clone() };
  while (v.time < v.length) {
    v.time = Math.min(v.length, v.time + STEP);
    if (!climbTo(v, spot)) return false;
  }
  return (v.from.equals(vault.from) && !v.back.lengthSq()) || floorAt(spot, 0.4);
}

const shift = new Vector3();
/** Moves Pim sideways along the ledge, up to where it ends. */
function shuffle(v: Vault, pace: number) {
  if (Math.abs(pace) < 0.01) return;
  shift.copy(v.along).multiplyScalar(pace * 2.6 * STEP);
  spot.copy(v.from).add(shift).add(v.back).addScaledVector(v.direction, v.distance).y += v.rise;
  if (!floorAt(spot, 0.3) || insideHill(spot.x, spot.y + 1.5, spot.z)) return;
  // The foremost hand needs the edge under it.
  spot.copy(v.from).add(shift).addScaledVector(v.along, RADIUS * Math.sign(pace)).addScaledVector(v.direction, v.edge + 0.06).y += v.rise;
  if (floorAt(spot, 0.1)) v.from.add(shift);
}

function stepVault(p: Player, jumpPressed: boolean) {
  const v = p.vault!;
  // A low vault has no time to hang, so it goes over in one arc.
  const climbing = v.grip > 0;
  const [from, back] = [v.from.clone(), v.back.clone()];
  if (climbing) {
    // Pim can shuffle along the ledge, drop off by pulling back, or jump: away from the wall while they hang, and onward once they are over the edge.
    // Holding forward keeps meaning up the wall as a train turns it.
    if (v.car >= 0) wish.applyAxisAngle(UP, v.turned);
    const pull = wish.dot(v.direction);
    if (pull < -0.4 || jumpPressed) {
      const hanging = v.time < (v.grip + v.length) / 2;
      p.vault = null;
      p.velocity.copy(v.direction).multiplyScalar(!jumpPressed ? -1.5 : hanging ? -6 : v.speed).add(p.ground);
      if (jumpPressed) {
        p.velocity.y += FEEL.jump * (hanging ? 0.8 : 1);
        p.events.push({ kind: "jump" });
      }
      p.sinceJumpPress = p.sinceGround = 9;
      return;
    }
    shuffle(v, push.copy(wish).addScaledVector(v.direction, -pull).dot(v.along));
  }
  const last = scratch.copy(p.position).clone();
  v.time += STEP;
  if (climbing) {
    let room = climbTo(v, p.position);
    if (!room) {
      // The move sideways left no room, so Pim stays where they were along the ledge.
      v.from.copy(from);
      v.back.copy(back);
      room = climbTo(v, p.position);
    }
    if (!room) {
      // Without any way on, they let go of the wall.
      p.position.copy(last);
      p.velocity.copy(p.ground);
      p.vault = null;
      p.sinceJumpPress = p.sinceGround = 9;
      return;
    }
    if (v.time >= v.grip && v.time - STEP < v.grip) p.events.push({ kind: "grip" });
  } else {
    // A vault is one low arc.
    const s = Math.min(1, v.time / v.length);
    p.position.copy(v.from).addScaledVector(v.direction, v.distance * s);
    p.position.y += v.rise * ease(Math.min(1, s / Math.max(0.16, Math.min(0.75, (v.edge / v.distance) * 0.95)))) + (v.over ? Math.sin(s * Math.PI) * 0.1 : 0);
  }
  p.velocity.copy(p.position).sub(last).divideScalar(STEP);
  if (v.time < v.length) return;
  p.velocity.copy(v.direction).multiplyScalar(v.speed).add(p.ground);
  p.velocity.y = p.ground.y + (v.over ? 0.8 : 0);
  p.vault = null;
  p.sinceGround = 0;
  p.grounded = !v.over && floorAt(p.position, 0.4);
  p.car = p.grounded ? v.car : -1;
}

function respawn(p: Player) {
  p.position.copy(p.safe).addScaledVector(UP, 0.05);
  p.velocity.set(0, 0, 0);
  p.ground.set(0, 0, 0);
  p.rope = p.vault = null;
  p.climb = p.leftLadder = null;
  p.car = -1;
  p.events.push({ kind: "respawn" });
}
