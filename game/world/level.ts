// The route as plain data: solid boxes, beams Pom can catch, and the train line. No rendering here.
import { CatmullRomCurve3, MathUtils, Matrix4, Quaternion, Vector3 } from "three";

/** What a box is made of, which decides how it is drawn and how it sounds. */
export type Surface = "street" | "stall" | "tower" | "stop" | "stair" | "bridge";
/** `cut` gives the faces at +z and -z their own places, for what is cut to a bend: the middle of each, and the way across it for each meter of width. */
export type Box = { center: Vector3; half: Vector3; turn: Quaternion; surface: string; cut?: { middle: Vector3; across: Vector3 }[] };
/** `bridge` marks those that people walk over. The others carry a steam main. */
export type Beam = { a: Vector3; b: Vector3; bridge: boolean };

/** The top of the steam. Solar city above, steam city below. */
export const STEAM = 14;
export const STREET = -22;
/** The lower city lies on this, and the estuary laps at its quay. */
export const GROUND = STREET - 2;
export const WATER = GROUND - 3;
export const QUAY = -470;
/** The middle of the great duct in the headland, which drinks the sea, and which way it faces. The swell is measured from here. */
export const bearing = Math.atan2(2, 1);
export const shaft = new Vector3(0, 0, -28).applyAxisAngle(new Vector3(0, 1, 0), bearing).add(new Vector3(-120, 2, -535));
const STILL = new Quaternion();

/** Everything on the route that Pim runs on, over or along. */
export const route: Box[] = [];
/** The stalls and towers of the ordinary street. `city.ts` adds them to the route, unless a place is built there. */
export const oldStreet: Box[] = [];
/** A box given by its top surface: centre x, top y, centre z, then width, height and depth. */
function block(surface: Surface, x: number, top: number, z: number, width: number, height: number, depth: number, list = route) {
  list.push({ center: new Vector3(x, top - height / 2, z), half: new Vector3(width / 2, height / 2, depth / 2), turn: STILL, surface });
}

// The street under the steam, with a station whose roof is level with the train roofs.
block("street", 6.5, STREET, -267, 57, 4, 254);
block("stop", 11.5, -7.4, -336, 6, 14.6, 25);
// The platform is level with the train floors, and starts at a landing in front of the station.
block("stop", 15.9, -10, -336, 2.8, 1, 25);
block("stop", 14.1, -10, -321.5, 6.4, 1, 4);
/** The stair from the street to the platform. `head` and `foot` say where along the street it ends. */
export const STAIR = { x: 13, wide: 4, top: -10, head: -319.5, foot: -296 };
{
  const { x, wide, top, head, foot } = STAIR;
  const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan((top - STREET) / (head - foot)));
  const half = new Vector3(wide / 2, 0.5, Math.hypot(head - foot, top - STREET) / 2);
  route.push({ center: new Vector3(x, (top + STREET) / 2, (head + foot) / 2).add(new Vector3(0, -half.y, 0).applyQuaternion(turn)), half, turn, surface: "stair" });
}
// Market stalls stand close along both sides of a lane, back to back with a row that faces the swing, and here and there
// against the houses behind the track.
for (let i = 0; i < 26; i++) for (const x of [-11.5, 1.5]) if ((i * 5 + (x > 0 ? 2 : 0)) % 7 > 1) block("stall", x, STREET + 3.2, -158 - i * 6.6, 3.6, 3.2, 5.6, oldStreet);
for (let i = 0; i < 18; i++) if (i % 5 !== 3) block("stall", 5.4, STREET + 3.2, -164 - i * 6.6, 3.6, 3.2, 5.6, oldStreet);
for (let i = 0; i < 9; i++) block("stall", 29, STREET + 3.2, -168 - i * 21, 3.6, 3.2, 5.6, oldStreet);

/** Which of the houses on the left has a yard in front. */
const YARD = 3;
// Towers line the street and close it off.
for (let i = 0; i < 10; i++) {
  const z = -152 - i * 25;
  // Two pairs are tall enough for a footbridge between them.
  const tall = i === 4 || i === 6;
  // One house stands back from the street, behind a yard.
  block("tower", i === YARD ? -37 : -28 - (i % 3) * 2, tall ? 20 : -2 + ((i * 7) % 4) * 4, z, 18, 60, 21, oldStreet);
  block("tower", 42 + (i % 2) * 3, tall ? 17 : ((i * 5) % 4) * 3.4, z, 18, 60, 21, oldStreet);
}

const beam = (z: number, y: number, x0: number, x1: number, skew = 0, bridge = false): Beam => ({ a: new Vector3(x0, y, z - skew), b: new Vector3(x1, y, z + skew), bridge });
export const beams: Beam[] = [
  beam(-131, 37, -24, 24, 3),
  // Low enough to fly over after the first swing.
  beam(-190, 13, -20, 34, 3),
  // The bridges meet the houses at a floor and a door.
  beam(-247.5, 11.15, -20, 34, 1.5, true),
  beam(-285, 11, -20, 34, -8),
  beam(-302, 11.15, -20, 34, 3, true),
  beam(-332, 10, -20, 34, -3),
];
for (const { a, b, bridge } of beams) {
  if (!bridge) continue;
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(a.z - b.z, b.x - a.x));
  const center = a.clone().lerp(b, 0.5).add(new Vector3(0, 1.94, 0));
  route.push({ center, half: new Vector3(a.distanceTo(b) / 2 + 2, 0.11, 1.3), turn, surface: "bridge" });
}

/** The line runs down the steam street, climbs out through the surface and passes the first terrace. */
export const track = new CatmullRomCurve3(
  [
    [19, -11, -165], [19, -11, -210], [19, -11, -260], [19, -11, -310], [19, -11, -362], [33, -9.5, -402], [60, -4, -412], [82, 4, -380], [88, 13, -310],
    [84, 23, -230], [77, 31, -170], [62, 35.6, -110], [36, 36.3, -62], [18.5, 36.5, -28], [16.6, 36.5, 0], [15, 36, 34], [2, 33, 72],
    [-30, 26, 86], [-55, 17, 58], [-62, 8, 8], [-58, -1, -48], [-42, -8, -100], [-8, -11, -136],
  ].map(([x, y, z]) => new Vector3(x, y, z)),
  true,
  "centripetal",
);
track.arcLengthDivisions = 1200;
/** A curve is sampled once. Looking up a point at a distance along it is then cheap enough for every car on every step. */
function measured(curve: CatmullRomCurve3, samples: number) {
  const points = curve.getSpacedPoints(samples);
  const length = curve.getLength();
  return {
    length,
    at(distance: number, out: Vector3) {
      const s = Math.max(0, Math.min(1, distance / length)) * samples;
      const i = Math.min(samples - 1, Math.floor(s));
      return out.copy(points[i]).lerp(points[i + 1], s - i);
    },
  };
}
const rails = measured(track, 2400);
export const TRACK_LENGTH = rails.length;
const wrap = (distance: number, length: number) => ((distance % length) + length) % length;
export const alongTrack = (distance: number, out: Vector3) => rails.at(wrap(distance, TRACK_LENGTH), out);
export const mainBays = Array.from({ length: Math.ceil(TRACK_LENGTH / 6) }, (_, i) => {
  const along = i * 6;
  return { along, at: alongTrack(along, new Vector3()), next: alongTrack(Math.min(along + 6, TRACK_LENGTH), new Vector3()) };
});

/** Every fourth lap a train takes the branch: into the hill behind the quay, out above the open sea, over the weir and through the station.
 * `from` and `to` say where on the line it leaves and comes back. */
const [from, to] = [246, 402];
/** The two places where the lines part, and which way along them leads to where they are two. */
export const SWITCHES = [{ along: from, way: 1 }, { along: to, way: -1 }];
/** How far a turnout reaches before each line has a bed of its own. */
export const TURNOUT = 30;
const points = [
  [66, -4.4, -417], [88, -5.4, -425], [112, -6.2, -432], [146, -7, -441], [185, -6.5, -452], [226, -6, -462], [286, -5, -476], [348, -3, -512], [380, -0.4, -570], [362, 2, -628], [310, 3.6, -662], [250, 4.8, -682], [190, 5.05, -696],
  // Over the sea, around the headland and straight across the weir's bridge.
  [160, 5.05, -712], [128, 5.05, -716], [101, 5.05, -700], [91, 5.05, -679], [95.6, 5.05, -661.4], [102.8, 5.05, -651.8], [114.8, 5.05, -635.7], [156.5, 5.05, -579.5], [198.2, 5.05, -523.3], [210.2, 5.05, -507.2],
  // Through the hill to the station, which is straight and level.
  [218, 5.7, -486], [213, 6.6, -466], [199, 7.4, -451], [184, 7.9, -440], [173.5, 8, -428], [166.2, 8, -409.2], [159.3, 8, -390.4], [152.5, 8, -371.6], [146.4, 8.2, -358], [132.5, 9.6, -341.5], [114, 11.1, -333.5], [99, 12.3, -325.5], [90.7, 13.4, -313],
].map(([x, y, z]) => new Vector3(x, y, z));
const ends = [from, from + 8, to - 8, to].map((distance) => alongTrack(distance, new Vector3()));
const siding = new CatmullRomCurve3([...ends.slice(0, 2), ...points, ...ends.slice(2)], false, "centripetal");
siding.arcLengthDivisions = 1200;
/** At a turnout both lines lie in one plane. The branch starts on the line's own rails, moves aside, and only takes its own height once it is clear. */
function joined(curve: CatmullRomCurve3, samples: number) {
  const length = curve.getLength();
  const spot = new Vector3();
  const points = curve.getSpacedPoints(samples).map((point, i) => {
    const along = (i / samples) * length;
    const [s, on, way] = along < length / 2 ? [along, from, 1] : [length - along, to, -1];
    if (s > 80) return point;
    let near = Infinity, height = point.y;
    for (let d = s - 20; d < s + 20; d += 0.25) {
      alongTrack(on + way * d, spot);
      const gap = Math.hypot(spot.x - point.x, spot.z - point.z);
      if (gap < near) [near, height] = [gap, spot.y];
    }
    point.y = MathUtils.lerp(height, point.y, MathUtils.smoothstep(near, 4, 14));
    return alongTrack(on + way * s, new Vector3()).lerp(point, MathUtils.smoothstep(s, 8, 15));
  });
  const settled = new CatmullRomCurve3(points, false, "centripetal");
  settled.arcLengthDivisions = samples;
  return measured(settled, samples);
}
export const branch = { ...joined(siding, 2400), from, to };
/** Where the branch runs inside the hill, and how high a tunnel is over the rail: high enough for Pim to ride through on a roof. */
export const TUNNELS = [[118.5, 474.5], [808, 825.5], [958, 1081.5]];
/** Open branch bays keep their pier spacing and stop at the turnouts and tunnel mouths. */
export const branchBays = [TURNOUT, ...TUNNELS.flat(), branch.length - TURNOUT].flatMap((from, i, bounds) => {
  if (i % 2) return [];
  const start = i === 0 ? 15 : from;
  const to = bounds[i + 1];
  const first = Math.floor((from - start) / 6);
  return [Array.from({ length: Math.ceil((to - start) / 6) - first }, (_, k) => {
    const slot = first + k;
    const along = start + slot * 6;
    return { at: branch.at(Math.max(from, along), new Vector3()), next: branch.at(Math.min(to, along + 6), new Vector3()), slot };
  })];
});
export const TUNNEL_TOP = 8.2;
export const inTunnel = (along: number) => TUNNELS.some(([mouth, end]) => along > mouth && along < end);
/** Where the branch goes in or out of the hill, and the way out of it on the map. The last tunnel ends in the station. */
export const TUNNEL_ENDS = TUNNELS.flatMap(([mouth, end]) => [[mouth, -1], [end, 1]]).map(([along, way]) => {
  const at = branch.at(along, new Vector3());
  return { along, way, at, out: branch.at(along + way * 3, new Vector3()).sub(at).setY(0).normalize() };
});

export const MOUTHS = TUNNEL_ENDS.slice(0, -1);
/** The mouths with a hoist a little way in. The short tunnel has room for one, at its far end. */
export const HOISTS = MOUTHS.filter(({ along }) => !TUNNELS.some(([mouth, end]) => along === mouth && end - mouth < 20));

const SQUARE = 24;
type BranchSpot = { at: Vector3; inside: boolean };
const EMPTY_SPOTS: BranchSpot[] = [];
const squares = new Map<number, BranchSpot[]>();
const sqKey = (x: number, z: number) => Math.floor(x / SQUARE) + 4096 * Math.floor(z / SQUARE);
for (let along = 0; along <= branch.length; along += 3) {
  const at = branch.at(along, new Vector3());
  const spot: BranchSpot = { at, inside: inTunnel(along) };
  const bx = Math.floor(at.x / SQUARE), bz = Math.floor(at.z / SQUARE);
  // Each square of the map lists every spot on the branch that can matter to it.
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const key = bx + dx + 4096 * (bz + dz);
    const list = squares.get(key);
    if (list) list.push(spot);
    else squares.set(key, [spot]);
  }
}
/** The spots on the branch near a spot on the map, 3 m apart. */
export const branchBy = (x: number, z: number) => squares.get(sqKey(x, z)) ?? EMPTY_SPOTS;
/** How far a spot on the map is from the open part of the branch, up to 24 m. */
export function fromBranch(x: number, z: number) {
  const spots = branchBy(x, z);
  let best2 = SQUARE * SQUARE;
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    if (s.inside) continue;
    const dx = s.at.x - x, dz = s.at.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < best2) best2 = d2;
  }
  return best2 === SQUARE * SQUARE ? SQUARE : Math.sqrt(best2);
}
/** The top of a tunnel below a spot on the map. */
export function tunnelUnder(x: number, z: number, reach: number) {
  const spots = branchBy(x, z);
  const lim2 = (reach + 4) * (reach + 4);
  let best = -Infinity;
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    if (!s.inside) continue;
    const dx = s.at.x - x, dz = s.at.z - z;
    if (dx * dx + dz * dz < lim2) {
      const top = s.at.y + TUNNEL_TOP + 1;
      if (top > best) best = top;
    }
  }
  return best;
}
/** The land closes over a tunnel, and makes way where the branch comes out of it. */
export function shapedLand(x: number, z: number, y: number) {
  const spots = branchBy(x, z);
  const len = spots.length;
  if (!len) return y;
  // In front of a mouth it falls off steeply, so that it stays out of what is built there.
  let bestD2 = Infinity, covered = false;
  for (let i = 0; i < len; i++) {
    const s = spots[i];
    const dx = s.at.x - x, dz = s.at.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) { bestD2 = d2; covered = s.inside; }
  }
  const inSlope = covered ? 1.3 : 3;
  const outSlope = covered ? 5 : 1.1;
  for (let i = 0; i < len; i++) {
    const s = spots[i];
    if (!s.inside) continue;
    const d = Math.hypot(s.at.x - x, s.at.z - z);
    const up = s.at.y + TUNNEL_TOP + 3 - Math.max(0, d - 4) * inSlope;
    if (up > y) y = up;
  }
  for (let i = 0; i < len; i++) {
    const s = spots[i];
    if (s.inside) continue;
    const d = Math.hypot(s.at.x - x, s.at.z - z);
    const down = s.at.y - 2.2 + Math.max(0, d - 4) * outSlope;
    if (down < y) y = down;
  }
  return y;
}

/** The orchard line brings fruit from the gardens to the quay: over the valley, along the roofs and down past the last house.
 * These are the heads of its pylons. */
export const PYLONS = [[-38, 42, -24], [-23, 47.5, -64], [-20, 50, -112], [-23.5, 38, -177], [-23.5, 31, -252], [-21.5, 29, -302], [-25.5, 22, -352], [-13, 13, -425]].map(([x, y, z]) => new Vector3(x, y, z));
/** How far to each side of the pylons its two cables hang. */
export const LINE_GAUGE = 1.75;
/** The way to the right along the line at one of its pylons. */
export function besideLine(i: number) {
  const along = PYLONS[Math.min(PYLONS.length - 1, i + 1)].clone().sub(PYLONS[Math.max(0, i - 1)]);
  return new Vector3(-along.z, 0, along.x).normalize();
}
/** Between the pylons a cable sags. */
const cable = (side: number) => {
  const heads = PYLONS.map((head, i) => head.clone().addScaledVector(besideLine(i), side * LINE_GAUGE));
  return measured(new CatmullRomCurve3(heads.flatMap((head, i) => (i ? [heads[i - 1].clone().lerp(head, 0.5).add(new Vector3(0, -0.03 * head.distanceTo(heads[i - 1]), 0)), head] : [head]))), 400);
};
const ride = cable(1);
/** How far along a curve it comes closest to a point. */
const closest = ({ length, at }: typeof ride, point: Vector3) => {
  const spot = new Vector3();
  const steps = Array.from({ length: Math.ceil(length) }, (_, i) => i);
  return steps.reduce((best, d) => (at(d, spot).distanceToSquared(point) < at(best, spot).distanceToSquared(point) ? d : best));
};
/** One cable is for Pom to run along, and the crates travel on the other. `pylons` is how far along the ride they stand. */
export const orchardLine = { ride, crates: cable(-1), pylons: PYLONS.map((head) => closest(ride, head)) };
/** The way out of the orchards to the nursery of Graft Quay, once that is built: a gate in the north rail. Its trunk stands where the house at `foot` was. */
export const ORCHARD_GATE = { x: -94.5, wide: 4, foot: [-95, -54] };
export const TRAIN_SPEED = 25;
export const TRAINS = 7;
export const CARS = 5;
export const CAR_LENGTH = 18;
export const CAR_HALF = new Vector3(1.5, 1.85, 9.1);

/** The line has room for five trains at even distances. Each goes three laps without the branch and one with it, and `APART` is how far
 * one runs behind the next, so that those that come back from the branch find an empty place among the others. */
const APART = (4 * TRACK_LENGTH) / 5;
const BEFORE = 3 * TRACK_LENGTH;
const LAPS = BEFORE + TRACK_LENGTH + branch.length - (to - from);
function onLaps(distance: number, out: Vector3) {
  const along = wrap(distance, LAPS) - BEFORE - from;
  if (along < 0) return alongTrack(along + from, out);
  return along < branch.length ? branch.at(along, out) : alongTrack(along - branch.length + to, out);
}
/** Where along the branch the first car stops in the station, how hard a train brakes, and how long it waits so that every train keeps its place. */
export const STOP = 1129.5;
const BRAKE = 3;
const braking = TRAIN_SPEED / BRAKE;
export const WAIT = (TRAINS * APART - LAPS) / TRAIN_SPEED - braking;
/** How far a train has come that would be at `distance` if it never stopped. */
function withStop(distance: number) {
  const stop = BEFORE + from + STOP;
  const since = (distance - stop) / TRAIN_SPEED + braking / 2;
  if (since < 0) return distance;
  if (since < braking) return stop - (BRAKE / 2) * (braking - since) ** 2;
  if (since < braking + WAIT) return stop;
  if (since < 2 * braking + WAIT) return stop + (BRAKE / 2) * (since - braking - WAIT) ** 2;
  return distance - (braking + WAIT) * TRAIN_SPEED;
}

const front = new Vector3();
const back = new Vector3();
const basis = new Matrix4();
/** Places one car at a moment in time. Its origin is on the rail and it faces -z. */
export function placeCar(train: number, car: number, time: number, position: Vector3, turn: Quaternion) {
  const middle = withStop(wrap(START + time * TRAIN_SPEED + train * APART, TRAINS * APART)) - car * (CAR_LENGTH + 0.2);
  onLaps(middle + 6, front);
  onLaps(middle - 6, back);
  position.copy(front).add(back).multiplyScalar(0.5);
  turn.setFromRotationMatrix(basis.lookAt(back, front, new Vector3(0, 1, 0)));
}
/** How far behind the middle of its first car a train reaches. */
const TAIL = (CARS - 1) * (CAR_LENGTH + 0.2) + CAR_HALF.z;
/** How a switch in `SWITCHES` is set: 0 for the line, 1 for the branch. The blades throw once a train has cleared them, for the one that comes next. */
export function switchSet(end: number, time: number) {
  const { along, way } = SWITCHES[end];
  const clear = along + (way > 0 ? TURNOUT : 0) + TAIL;
  // WAIT puts the branch train back into the fourth slot at the merge, after it has regained full speed.
  const step = APART / 4;
  const phase = wrap(START + time * TRAIN_SPEED - clear, APART) / step;
  const lap = Math.floor(phase);
  return MathUtils.lerp(Number(lap === 3), Number(lap === 2), MathUtils.smoothstep((phase - lap) * step, 3, 33));
}
/** Chosen so that a train draws level with a runner who takes the route without stopping. */
const START = 93;

export const START_POSITION = new Vector3(0, 40, 30);
