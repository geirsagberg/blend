// Draws what `floats.ts` holds up: the lids on their steam and chains, the lamps and the combs on their hoses, and the mirror on its ropes.
import * as THREE from "three";
import { drifting } from "../look/drift";
import type { Player } from "../movement/player";
import { type Buoy, type Float, type FloatKind, GAP, WINCHES, createBuoys, floats, poseFloat } from "./floats";
import { scatter } from "./models";
import { random } from "./place";

const KINDS: FloatKind[] = ["lid", "lamp", "comb", "mirror"];
/** Each cord is a model that stands `long` meters tall and hangs out `sag` meters in the middle. `slack` is how much longer it is than the
 * way between its ends at rest. `from` is where it is tied below, measured from the foot, and `to` where it is tied to the float. */
type Cord = { model: string; long: number; sag: number; slack: number; ends: { float: number; from: THREE.Vector3; to: THREE.Vector3; out?: THREE.Vector3 }[] };
const UP = new THREE.Vector3(0, 1, 0);
const CHAINS = 3;
/** Where a rope leaves the drum of a winch. */
const DRUM = new THREE.Vector3(0, 1.4, 0);
const at = (angle: number, radius: number, y: number) => new THREE.Vector3(Math.cos(angle) * radius, y, -Math.sin(angle) * radius);
const each = <T>(kind: FloatKind, make: (float: Float, index: number) => T[]) => floats.flatMap((float, index) => (float.kind === kind ? make(float, index) : []));
const CORDS: Cord[] = [
  {
    model: "float-chain", long: 4.6, sag: 0.6, slack: 0.25,
    ends: each("lid", (_, float) =>
      Array.from({ length: CHAINS }, (_, s) => {
        const angle = (s / CHAINS) * Math.PI * 2 + 0.3;
        return { float, from: at(angle, 1.95, -GAP - 0.55), to: at(angle, 2.68, -0.05), out: at(angle, 1, 0) };
      }),
    ),
  },
  { model: "float-lamp-hose", long: 22, sag: 4, slack: 1.8, ends: each("lamp", (_, float) => [{ float, from: new THREE.Vector3(0, 0, 0), to: new THREE.Vector3(0.74, 0.4, 0) }]) },
  {
    model: "float-mirror-rope", long: 44, sag: 1.5, slack: 0.3,
    // From the drum of each winch to a pivot of the yoke.
    ends: each("mirror", (mirror, float) => WINCHES.map(({ foot, pivot }) => ({ float, from: foot.clone().sub(mirror.foot).applyAxisAngle(UP, -mirror.turn).add(DRUM), to: new THREE.Vector3(pivot * 3.55, 4.2, 0) }))),
  },
  { model: "float-comb-hose", long: 28, sag: 5, slack: 2.2, ends: each("comb", (_, float) => [{ float, from: new THREE.Vector3(0, 0, 0), to: new THREE.Vector3(5.6, 0.1, 0) }]) },
];
const PUFFS = 22;
const DROPS = 36;
/** Steam and drops further off than this are too thin to see. */
const SEEN = 170;

export async function drawFloats() {
  const world: THREE.Object3D[] = [];
  const blank = (count: number) => Array.from({ length: count }, () => new THREE.Matrix4());
  const kinds = await Promise.all(
    KINDS.map(async (kind) => {
      const list = floats.flatMap((float, index) => (float.kind === kind ? [index] : []));
      const { group, move, stay } = await scatter(`float-${kind}`, blank(list.length));
      world.push(group);
      return { list, move, stay };
    }),
  );
  const cords = await Promise.all(
    CORDS.map(async (cord) => {
      const { group, move, stay } = await scatter(cord.model, blank(cord.ends.length));
      world.push(group);
      return { ...cord, move, stay };
    }),
  );
  const lids = kinds[0].list;
  const combs = kinds[2].list;
  const { mesh: steam, setInfo: setSteam } = drifting("puff", lids.length * PUFFS);
  const { mesh: drops, show } = drifting("streak", combs.length * DROPS);
  // Falling water is thicker than wind.
  show.value = 3.5;
  const roll = random(41);
  const seeds = Array.from({ length: PUFFS }, () => ({ angle: roll() * Math.PI * 2, size: 0.8 + roll() * 0.5 }));

  const now = floats.map(() => ({ position: new THREE.Vector3(), turn: new THREE.Quaternion(), matrix: new THREE.Matrix4() }));
  const one = new THREE.Vector3(1, 1, 1);
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  const matrix = new THREE.Matrix4();
  const [low, high, along, out, side, spot, size] = Array.from({ length: 7 }, () => new THREE.Vector3());
  const buoy = { shift: new THREE.Vector3(), drift: new THREE.Vector3(), lean: new THREE.Vector3(), spin: new THREE.Vector3() };

  function hang({ long, sag, slack, ends, move }: (typeof cords)[number]) {
    ends.forEach((end, i) => {
      const { at: rest, turn, foot, kind } = floats[end.float];
      low.copy(end.from).applyAxisAngle(UP, turn).add(kind === "lid" ? rest : foot);
      high.copy(end.to).applyAxisAngle(UP, turn).add(rest);
      const whole = low.distanceTo(high) + slack;
      high.copy(end.to).applyMatrix4(now[end.float].matrix);
      along.subVectors(high, low);
      const reach = along.length();
      // It sags on its underside, or outward when it stands almost straight up. The closer its ends, the deeper.
      if (end.out) out.copy(end.out).applyAxisAngle(UP, turn);
      else out.set(along.x, 0, along.z);
      out.addScaledVector(along, -out.dot(along) / reach ** 2).normalize();
      side.crossVectors(out, along).normalize();
      const deep = Math.sqrt(0.375 * reach * Math.max(0.02, whole - reach));
      // Much deeper than it was made, and the links or the hose would look stretched.
      move(i, matrix.makeBasis(out.multiplyScalar(Math.min(1.5, deep / sag)), along.divideScalar(long), side).setPosition(low));
    });
  }

  /** Steam comes up from the chimney, spreads under the lid and slips out all around it, most where the lid is lifted. */
  function blow(time: number, eye: THREE.Vector3, lean: THREE.Vector3[], pressed: number[]) {
    steam.visible = lids.some((index) => now[index].position.distanceTo(eye) < SEEN);
    if (!steam.visible) return;
    lids.forEach((index, l) => {
      const { position } = now[index];
      const near = position.distanceTo(eye) < SEEN;
      for (let i = 0; i < PUFFS; i++) {
        const slot = l * PUFFS + i;
        if (!near) {
          steam.setMatrixAt(slot, none);
          continue;
        }
        const { angle, size: big } = seeds[i];
        const life = (time * 0.62 + i / PUFFS + l * 0.31) % 1;
        const rise = Math.min(1, life / 0.55);
        const spread = Math.max(0, (life - 0.45) / 0.55);
        const x = Math.cos(angle + l);
        const z = Math.sin(angle + l);
        // The lid turns around its lean, so this side of it is higher by the cross product of the two.
        const lifted = THREE.MathUtils.clamp((lean[index].z * x - lean[index].x * z) * 5, -0.8, 1.6);
        const radius = 0.25 + rise * 0.9 + spread * (2.7 + lifted);
        // It leaves the chimney, which stands still, and meets the lid wherever that is.
        const mouth = floats[index].at;
        const [meet, over] = [Math.min(1, rise * 1.2), spread ** 2 * (1.8 + lifted)];
        spot.set(THREE.MathUtils.lerp(mouth.x, position.x, meet) + x * radius, THREE.MathUtils.lerp(mouth.y - GAP - 0.4, position.y - 0.2, rise) + over, THREE.MathUtils.lerp(mouth.z, position.z, meet) + z * radius);
        spot.x += spread * spread * 1.2;
        const wide = big * (2 + rise * 1.3 + spread * 1.8) * (1 - spread ** 4) * Math.min(1, life * 8) * (1 + pressed[index] * 0.5);
        steam.setMatrixAt(slot, matrix.lookAt(eye, spot, UP).scale(size.setScalar(wide)).setPosition(spot));
        setSteam(slot, life, angle + l);
      }
    });
    steam.instanceMatrix.needsUpdate = true;
  }

  /** Water runs to the lower end of a gutter that Pom pulls down, and falls from there. */
  function pour(time: number, eye: THREE.Vector3, pressed: number[]) {
    drops.visible = false;
    combs.forEach((index, c) => {
      const { matrix: place, position } = now[index];
      const runs = Math.min(1, pressed[index] * 5) * (position.distanceTo(eye) < SEEN ? 1 : 0);
      if (runs > 0.05) drops.visible = true;
      low.set(-7.9, 0.2, 0).applyMatrix4(place);
      high.set(7.9, 0.2, 0).applyMatrix4(place);
      const end = low.y < high.y ? low : high;
      for (let i = 0; i < DROPS; i++) {
        const age = ((time * 0.6 + i / DROPS) % 1) * 1.7;
        spot.copy(end).setY(end.y - 6 * age * age);
        spot.x += Math.sin(i * 2.4) * 0.1 * (1 + age);
        spot.z += Math.cos(i * 2.4) * 0.1 * (1 + age);
        side.subVectors(eye, spot).cross(UP).normalize();
        out.crossVectors(side, UP);
        const tall = (0.9 + age * 2.4) * runs;
        drops.setMatrixAt(c * DROPS + i, matrix.makeBasis(side.multiplyScalar((0.24 + age * 0.22) * runs), along.copy(UP).multiplyScalar(tall), out).setPosition(spot));
      }
    });
    drops.instanceMatrix.needsUpdate = true;
  }

  const leans = floats.map(() => new THREE.Vector3());
  const pressed = floats.map(() => 0);
  /** The picture may be a moment `behind` the movement. */
  function place(time: number, buoys: Buoy[], behind: number) {
    buoys.forEach(({ shift, drift, lean, spin }, i) => {
      buoy.shift.copy(shift).addScaledVector(drift, -behind);
      buoy.lean.copy(lean).addScaledVector(spin, -behind);
      const { position, turn, matrix: where } = now[i];
      poseFloat(i, buoy, time, position, turn);
      where.compose(position, turn, one);
      leans[i].copy(buoy.lean);
      pressed[i] = Math.min(1, Math.max(0, -buoy.shift.y));
    });
    for (const { list, move } of kinds) list.forEach((index, i) => move(i, now[index].matrix));
    for (const cord of cords) hang(cord);
  }
  place(0, createBuoys(), 0);
  // The furthest that a float moves, and leans besides.
  for (const { stay } of [...kinds, ...cords]) stay(6);

  return {
    world,
    air: [steam, drops],
    /** Where each float is drawn. */
    poses: now,
    update(time: number, eye: THREE.Vector3, player: Player) {
      place(time, player.buoys, player.time - time);
      blow(time, eye, leans, pressed);
      pour(time, eye, pressed);
    },
  };
}
