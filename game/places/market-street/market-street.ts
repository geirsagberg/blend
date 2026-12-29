// Market street: a dark, wet lane between workshops, under a railway bridge and a shaft of pale light.
// The models come from `models/places/market_street.py`, and the sizes here have to match it.
import { Matrix4, Quaternion, Vector3 } from "three";
import { type Pose, SUN_MIRROR, floats, glassOf } from "../../world/floats";
import { HOUSE_SHAPES, props, roofs } from "../../world/houses";
import { type Box, GROUND, STREET, alongTrack, mainBays } from "../../world/level";
import { reach } from "../../world/turnout";
import { AMBER, RUNOFF, RUST, SALTS, type Spot, boxAt, matrixAt, random } from "../../world/place";
import { type Shape, leaning, part, railing } from "../../world/shapes";
import type { Place } from "../place";
import layouts from "./roofs.json";
import { surfaces } from "./surfaces";

/** The lane between the stalls: its middle, its width, and where it begins and ends. */
export const LANE = { x: -5, wide: 9.4, from: -84, to: -394 };
/** The courses of slate that the lane is laid with. */
export const SLATE = { wide: 1.02, deep: 0.62 };
/** The line that the sun comes down to the paving on while the mirror hangs at rest. `SUN_MIRROR` in `floats.ts` lies on it, and sends the light down from there. */
export const SHAFT = { top: new Vector3(-20, 34, -122), foot: new Vector3(-4.4, STREET, -125) };
/** How far up the shaft the mirror stands. */
export const SHAFT_END = (SUN_MIRROR.y - SHAFT.foot.y) / (SHAFT.top.y - SHAFT.foot.y);
export const MIRROR = floats.findIndex(({ kind }) => kind === "mirror");
const [glass, faces] = [new Vector3(), new Vector3()];
glassOf({ position: floats[MIRROR].at, turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), floats[MIRROR].turn) }, glass, faces);
/** The way the sunlight travels before the mirror at rest turns it down the shaft. */
const SUNLIGHT = SHAFT.foot.clone().sub(glass).normalize().reflect(faces);
/** Points the shaft where the mirror sends the sun in this pose. */
export function aimShaft(pose: Pose, { top, foot }: typeof SHAFT) {
  glassOf(pose, glass, faces);
  foot.copy(SUNLIGHT).reflect(faces);
  foot.multiplyScalar((STREET - glass.y) / foot.y).add(glass);
  top.subVectors(glass, foot).divideScalar(SHAFT_END).add(foot);
}
/** Every lamp and lit window that the paving mirrors, and the lamps among them. */
export const LANTERNS: Vector3[] = [];
export const FLAMES: Vector3[] = [];
/** Edges that the rain breaks on, and hems that it drips from: from, to, and how wide the edge is. */
export const EDGES: [Vector3, Vector3, number][] = [];
/** Wet sheets that glisten: a corner, the side along it and the way the water runs. */
export const SHEETS: [Vector3, Vector3, Vector3][] = [];
export const HEMS: [Vector3, Vector3][] = [];
/** What stands on the boil: the soup, the kettle in the kitchen, and tea/soup stalls down the lane. */
export const POTS = [new Vector3(-8.97, STREET + 1.2, -170.02), new Vector3(-10.85, STREET + 1.75, -180.25)];
/** Small wares, merchant tools and drain peelings drawn only when Pim is nearby. */
export const WARES = new Map<string, Matrix4[]>();
/** Overhead cables feeding the stall lanterns from workshop walls and neighboring eaves. */
export const CABLES: [Vector3, Vector3][] = [];

const [WEST, EAST] = [Math.PI / 2, -Math.PI / 2];
type Standing = { name: string; spot: Spot; size: [number, number, number] };
/** The front of the houses on the left, which carry the main. */
const FACE = -17;
const house = (name: string, brick: string, x: number, z: number, width: number, top: number, depth = 17, y = STREET): Standing =>
  ({ name: `market-street-${name}/${brick}`, spot: { x, y, z, turn: x < 0 ? WEST : EAST }, size: [width, top, depth] });
/** The house that the boiler house of Wash Steps leans on. It carries that roof, so it stays up, two metres over the road. */
const RAISED = house("house-c", "brick_tan", 21, -122, 18, 14.5);
/** Every house with its brick, its front and middle, and then its width, height and depth. No two neighbors share brick, roof or trade. */
export const HOUSES = [
  house("arches", "brick_soot", FACE, -160.5, 30, 15),
  house("works", "brick_blue", FACE, -185.75, 20.5, 32),
  house("house-a", "brick_house", FACE, -211, 22, 24),
  house("house-c", "brick_tan", -26, -231.2, 18, 14.5),
  house("house-b", "brick_dark", FACE, -251.5, 23, 41),
  house("house-d", "brick_house", FACE, -275.5, 21, 26),
  house("house-f", "brick_soot", FACE, -303, 23, 40),
  house("house-g", "brick_tan", FACE, -327, 22, 21),
  house("house-e", "brick_blue", FACE, -352, 24, 19.5),
  house("house-c", "brick_house", FACE, -375, 18, 14.5),
  house("pottery", "brick_house", 5.6, -183.2, 17, 11.4, 8.6),
  house("house-d", "brick_tan", 35, -178, 21, 26),
  house("house-e", "brick_soot", 34.7, -201.6, 24, 19.5),
  house("house-g", "brick_house", 36, -225.2, 22, 21),
  house("house-f", "brick_blue", 33, -248.45, 23, 40),
  house("house-a", "brick_tan", 35, -271.7, 22, 24),
  house("house-b", "brick_dark", 33, -296.4, 23, 41),
  house("house-c", "brick_house", 36, -321, 18, 14.5),
  house("house-a", "brick_soot", 35, -345, 22, 24),
  house("house-d", "brick_blue", 36, -369, 21, 26),
  // Up the street, past the bridge.
  house("cottage-c", "brick_blue", 1.4, -128, 13, 5, 8),
  house("cottage-d", "brick_tan", 1.8, -114.5, 12, 7.6, 9),
  house("cottage-a", "brick_house", 1.4, -93, 11, 4.4, 7),
  house("cottage-c", "brick_soot", -10.6, -121, 13, 5, 8),
  house("cottage-b", "brick_house", -10.8, -109.4, 9, 6.6, 7.5),
  house("cottage-d", "brick_dark", -10.4, -93, 12, 7.6, 9),
  RAISED,
  // The last one stands below the bank, on the road itself.
  house("house-a", "brick_house", 30, -103, 22, 24, 17, GROUND),
];
/** Where a front below the bridge stands back from the edge of the street, the paving runs on to it. */
const APRONS = HOUSES.flatMap(({ spot: { x, z }, size: [wide] }) => {
  const edge = x < 0 ? -22 : 35;
  return z < -140 && Math.abs(x) > Math.abs(edge) ? [boxAt((x + edge) / 2, STREET, z, Math.abs(x - edge), STREET - GROUND, wide, "setts_dark")] : [];
});

type TradeName = "glassblower" | "valves" | "chandler" | "tailor" | "bakery" | "pawnshop" | "tearoom" | "lamps" | "pottery" | "home";
type BlindColor = "gold" | "wine" | "red" | "moss" | "slate";
type FrontPlan = { trade: TradeName; trade2?: TradeName; blind?: BlindColor; upper?: ("boxes" | "washing" | "hoist" | "cage")[] };
/** Unique trade, blind and upper-floor combinations for each of the 28 fronts in `HOUSES`. */
const FRONT_PLANS: FrontPlan[] = [
  { trade: "glassblower", trade2: "valves", blind: "slate" },
  { trade: "valves", trade2: "lamps", blind: "gold" },
  { trade: "bakery", trade2: "tailor", blind: "red", upper: ["boxes"] },
  { trade: "tearoom", trade2: "chandler", blind: "moss", upper: ["washing", "boxes"] },
  { trade: "chandler", trade2: "pawnshop", blind: "wine", upper: ["hoist"] },
  { trade: "lamps", trade2: "glassblower", blind: "gold", upper: ["cage"] },
  { trade: "glassblower", trade2: "bakery", blind: "slate", upper: ["washing"] },
  { trade: "tailor", trade2: "tearoom", blind: "wine", upper: ["boxes"] },
  { trade: "bakery", trade2: "valves", blind: "gold", upper: ["hoist"] },
  { trade: "pawnshop", trade2: "lamps", blind: "red", upper: ["cage"] },
  { trade: "pottery", blind: "red", upper: ["boxes"] },
  { trade: "tailor", trade2: "chandler", blind: "wine", upper: ["boxes"] },
  { trade: "bakery", trade2: "tearoom", blind: "gold", upper: ["washing"] },
  { trade: "pawnshop", trade2: "lamps", blind: "slate", upper: ["cage"] },
  { trade: "valves", trade2: "glassblower", blind: "moss", upper: ["hoist"] },
  { trade: "chandler", trade2: "tailor", blind: "red", upper: ["boxes"] },
  { trade: "glassblower", trade2: "bakery", blind: "gold", upper: ["washing"] },
  { trade: "tearoom", trade2: "pawnshop", blind: "moss", upper: ["cage"] },
  { trade: "lamps", trade2: "valves", blind: "wine", upper: ["hoist"] },
  { trade: "bakery", trade2: "chandler", blind: "red", upper: ["boxes"] },
  { trade: "tearoom" },
  { trade: "lamps", upper: ["boxes"] },
  { trade: "home", upper: ["cage"] },
  { trade: "chandler" },
  { trade: "tailor", upper: ["boxes"] },
  { trade: "bakery", upper: ["washing"] },
  { trade: "pawnshop", blind: "slate" },
  { trade: "home", upper: ["boxes"] },
];

type Stall = { name: string; x: number; z: number; side: -1 | 1 };
/**
 * The width, depth and height of each stall, and where its lanterns hang. Its roof falls from the back to the hem in front,
 * each given as how far out and how high it is. An open stall is solid at its counter, its back, its canvas and its sides, which are boarded up to the given heights.
 */
type Kind = { size: [number, number, number]; hem: [number, number]; back: [number, number]; counter?: [high: number, deep: number]; hooks: [number, number, number][]; pane?: [number, number, number]; under?: [number, number, number]; sides?: [left: number, right: number]; barrel?: [x: number, z: number]; post?: number };
const counter = (width: number, sides: [number, number], hooks = [1, -1]): Kind =>
  ({ sides, size: [width, 3.7, 3], hem: [0.55, 2.45], back: [-3.3, 3.5], counter: [0.97, 0.86], hooks: hooks.map((s) => [s * (width / 2 - 0.08), 2.05, 0.45]) });
/** A side that is boarded to the elbow. */
const LOW = 1.1;
const KINDS: Record<string, Kind> = {
  grocer: { size: [7.6, 3.6, 5.6], hem: [0.6, 4.95], back: [-2.7, 6.8], counter: [1.3, 1.3], hooks: [[-3.58, 3.72, 0.64], [1.62, 3.72, 0.64]], under: [1.1, 3.7, -1.5], sides: [5.5, 5.5] },
  fruit: { size: [5.8, 3.6, 3.3], hem: [0.6, 2.7], back: [-2.7, 4], counter: [0.75, 1.3], hooks: [[-2.7, 2.05, 0.55], [2.7, 2.05, 0.55]], sides: [LOW, 3.2], post: 0 },
  kitchen: { size: [6.6, 3.2, 4.5], hem: [0.55, 4.15], back: [-1.7, 5.25], counter: [1.3, 1.1], hooks: [[-3.28, 3.15, 0.64], [3.28, 3.15, 0.64]], under: [1, 3, -1.4], sides: [4.4, LOW], barrel: [3.8, -0.2] },
  "counter-a": counter(5, [LOW, LOW]),
  "counter-b": counter(5.6, [2.9, 2.9]),
  "counter-c": counter(4.2, [LOW, 2.9]),
  "counter-d": counter(4.8, [2.9, 2.9]),
  "shuttered-a": { size: [4.8, 3.8, 3], hem: [0.85, 2.5], back: [-2.36, 3.45], hooks: [[-2.35, 2.15, 0.55]], barrel: [2.95, 0.15] },
  "shuttered-b": { size: [5.6, 3.8, 3], hem: [0.85, 2.5], back: [-2.36, 3.45], hooks: [[-2.75, 2.15, 0.55]], pane: [1.2, 1.7, 0.6] },
  "shuttered-c": { size: [4.8, 3.8, 5], hem: [0.85, 4.3], back: [-2.36, 6.15], hooks: [[-2.35, 3.23, 0.55]] },
  "awning-shop": { size: [3.5, 3.4, 4.6], hem: [0.6, 4.2], back: [-0.75, 5.35], hooks: [] },
  "booth-a": { size: [4.6, 3.6, 2.9], hem: [0.35, 2.7], back: [-3.75, 3.65], hooks: [[-2.16, 2.1, 0.47]], pane: [-0.5, 1.7, 0.1] },
  "booth-b": { size: [3.4, 3.6, 2.7], hem: [0.35, 2.5], back: [-3.75, 3.45], hooks: [] },
  "booth-c": { size: [5.4, 3.6, 3.1], hem: [0.35, 2.9], back: [-3.75, 3.85], hooks: [[-2.54, 2.1, 0.47]], pane: [-0.6, 1.7, 0.1] },
  "booth-d": { size: [3, 3.6, 4.5], hem: [0.35, 4.3], back: [-3.75, 5.25], hooks: [[-1.41, 3.1, 0.47]], pane: [-0.4, 2.6, 0.1] },
};
const row = (x: number, side: -1 | 1, ...stalls: [string, number][]): Stall[] => stalls.map(([name, z]) => ({ name, x, z, side }));
/** `x` is the front of a row, and the side says which way it looks: 1 is towards the hill on the right. */
const STALLS: Stall[] = [
  ...row(0.5, -1, ["grocer", -185.2]),
  ...row(-0.05, -1, ["shuttered-c", -177.5]),
  ...row(-0.65, -1, ["booth-d", -173.1]),
  ...row(-1.9, -1, ["shuttered-b", -168.7], ["booth-a", -163.5]),
  ...row(-11.2, 1, ["awning-shop", -187.05]),
  ...row(-10.3, 1, ["kitchen", -178.3]),
  ...row(-11.8, 1, ["booth-c", -164.4], ["booth-a", -149]),
  // Down the street they stand back to back, one row to the lane and one to the open side.
  ...row(-0.9, -1, ["counter-d", -199], ["booth-a", -204.6], ["counter-a", -212.4], ["shuttered-b", -218.8], ["fruit", -228.6], ["booth-b", -234.2], ["counter-b", -243.5], ["booth-c", -250], ["counter-c", -258.6], ["shuttered-a", -264], ["fruit", -273.4], ["counter-d", -281.6], ["booth-a", -287], ["counter-a", -296.4], ["shuttered-b", -302.8], ["counter-c", -311.6]),
  ...row(7.1, 1, ["booth-c", -198.6], ["counter-b", -206.2], ["shuttered-a", -213], ["counter-c", -221.4], ["booth-a", -226.6], ["counter-a", -234.6], ["fruit", -242.4], ["booth-b", -248.4], ["shuttered-b", -256.4], ["counter-d", -263.2], ["counter-c", -271.6], ["booth-c", -277.2], ["counter-b", -285.6]),
  ...row(-9.7, 1, ["counter-b", -207.6], ["shuttered-b", -215], ["booth-a", -221.2], ["counter-c", -236.8], ["fruit", -243.2], ["booth-c", -250.2], ["counter-a", -259.6], ["booth-b", -264.8], ["counter-d", -273.4], ["shuttered-a", -279.4], ["counter-b", -289], ["booth-a", -295], ["counter-c", -303.6], ["fruit", -310.2], ["booth-c", -318.6]),
  ...row(28.2, -1, ["counter-a", -196], ["shuttered-b", -222], ["counter-c", -262], ["booth-c", -283], ["counter-d", -326]),
];
/** The soup counter stands askew, with its near corner in the side lane. */
const SOUP: Spot = { x: -8.2, y: STREET, z: -169.3, turn: 2.075 };

/** Boxes in the space of something that stands in the street, as part of the route. */
const solid = (spot: Spot, ...shapes: Shape[]) => shapes.map((shape) => shape(matrixAt(spot)));
const stallSpot = ({ x, z, side }: Stall): Spot => ({ x, y: STREET, z, turn: side < 0 ? EAST : WEST });
const canvas = (width: number, { hem, back }: Kind) =>
  part("stall", 0, (hem[1] + back[1]) / 2, (hem[0] + back[0]) / 2, width + 0.2, 0.12, Math.hypot(hem[0] - back[0], back[1] - hem[1]), Math.atan2(back[1] - hem[1], hem[0] - back[0]));
const route: Box[] = [
  boxAt(-2.5, STREET, -110, 23, 4, 60, "ground"),
  ...HOUSES.flatMap(({ spot, size: [w, h, d] }) => solid(spot, part("house", 0, h / 2, -d / 2, w, h, d))),
  ...STALLS.flatMap((stall) => {
    const kind = KINDS[stall.name];
    const { size: [w, d, h], counter: [high, deep] = [h, d] } = kind;
    const shapes = [part("stall", 0, high / 2, -deep / 2, w, high, deep)];
    shapes.push(canvas(w, kind));
    if (kind.counter) shapes.push(part("stall", 0, h / 2, 0.06 - d, w, h, 0.2));
    kind.sides?.forEach((side, i) => shapes.push(part("stall", (i - 0.5) * (w - 0.1), side / 2, -d / 2, 0.12, side, d - 0.2)));
    // The lanterns hang from the posts of the counter.
    if (kind.counter) for (const [x, y, out] of kind.hooks) shapes.push(part("stall", x, y / 2 + 0.2, 0, 0.12, y + 0.4, 0.12), part("iron", x, y + 0.1, out / 2, 0.08, 0.3, out));
    if (kind.post !== undefined) shapes.push(part("stall", kind.post, h / 2, 0, 0.12, h, 0.12));
    if (kind.barrel) shapes.push(part("wood", kind.barrel[0], 0.5, kind.barrel[1], 0.7, 1, 0.7));
    return solid(stallSpot(stall), ...shapes);
  }),
  ...solid(SOUP, part("stall", 2.15, 0.45, -0.43, 4.3, 0.9, 0.86), part("stall", 2.25, 2.54, -0.55, 4.6, 0.12, 1.65, 0.53), part("stall", 2.15, 1.3, -2.5, 4.3, 2.6, 0.12), part("stall", 4.3, 1.3, -1.5, 0.1, 2.6, 2)),
];

/** A ridge that runs from the street to the back of a house: two slopes that meet at `rise` over the eaves, on a gable at both ends. */
const ridge = (x: number, wide: number, rise: number, eaves: number, deep: number): Shape[] => [
  ...[0, 1, 2].map((k) => part("brick", x, eaves + (rise * (k + 0.5)) / 4, -deep / 2, wide * (1 - (k + 1) / 4), rise / 4, deep - 0.02)),
  ...[-1, 1].map((s): Shape => (place) => {
    const tip = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -s * Math.atan2(rise, wide / 2));
    return { center: new Vector3(x + (s * wide) / 4, eaves + rise / 2, -deep / 2).applyMatrix4(place), half: new Vector3(Math.hypot(wide / 2, rise) / 2, 0.12, deep / 2), turn: new Quaternion().setFromRotationMatrix(place).multiply(tip), surface: "zinc" };
  }),
];
/** The teeth of a workshop roof. */
const saw = (wide: number, eaves: number, deep: number): Shape[] =>
  [0, 1, 2].flatMap((i) => {
    const long = deep / 3;
    return [part("zinc", 0, eaves + 1.45, -(i + 0.5) * long, wide, 0.16, Math.hypot(long, 2.9), -Math.atan2(2.9, long)), part("steel", 0, eaves + 1.4, -i * long - 0.1, wide, 2.8, 0.2)];
  });
/** Coordinates from the front of each house, shared with flat_roof in market_street.py. */
type FlatRoof = (typeof layouts)[keyof typeof layouts];
const FLAT: Record<string, FlatRoof> = layouts;
function parapet(wide: number, eaves: number, deep: number, roof: FlatRoof) {
  const [stack] = roof.stacks;
  const [middle, width, rise] = roof.front;
  const standing = (surface: string, x: number, y: number, w: number, h: number, d: number) =>
    part(surface, x, eaves + h / 2, -y, w, h, d);
  const chimney = ([x, y, h, pots]: number[]) => [
    standing("brick", x, y, 0.5 + pots * 0.42, h + 0.1, 0.9),
    ...Array.from({ length: pots }, (_, i) => part("clay", x + (i - (pots - 1) / 2) * 0.46, eaves + h + 0.45, -y, 0.32, 0.7, 0.32)),
  ];
  const parts = [
    ...[-0.27, -0.02].map((x) => standing("lead", x * wide, 3, 3.1, 1, 1.3)),
    standing("timber", 0.27 * wide, 2.4, 1.2, 0.32, 1.4),
    ...roof.flues.map(([x, y, h]) => standing("brick", x, y, 1.04, h, 0.9)),
    ...roof.stacks.flatMap(chimney),
    ...roof.pipes.map(([x, h]) => standing("steel", x, deep - 1.2, 0.22, h + 0.17, 0.22)),
    ...[-1, 1].map((s) => standing("slab", s * (wide / 2 - 0.2), deep / 2, 0.42, 0.93, deep)),
    ...[0.2, deep - 0.2].map((y) => standing("slab", 0, y, wide - 0.8, 0.93, 0.42)),
    standing("brick", middle, 0.2, width, 1.03 + rise * 0.55, 0.4),
    standing("brick", middle, 0.2, width * 0.6, 1.03 + rise, 0.4),
  ];
  // On roofs with a tank Pim can run between its legs.
  if (stack[0] > 0) {
    parts.push(part("timber", wide * 0.19, eaves + 3.9, -deep * 0.38, 3.4, 2.6, 3.4));
    for (const dx of [-1.2, 1.2]) for (const dy of [-1.2, 1.2]) {
      parts.push(standing("steel", wide * 0.19 + dx, deep * 0.38 + dy, 0.18, 2.6, 0.18));
    }
  }
  return parts;
}

/** What people have on each flat roof, laid out like the chimneys and with its turn. It stands clear of the boards. */
const KEPT: Record<string, [string, number, number, number][]> = {
  "market-street-works": [["roof-repair", 1.9, 8.6, 0.1], ["roof-leftovers", -3.4, 0.95, Math.PI], ["roof-tarp", -7.6, 7.4, 0.2], ["roof-ladder", -7.3, 14.62, Math.PI / 2]],
  "market-street-house-b": [["roof-wash", 1.6, 9.4, 0.08], ["roof-garden", 9.2, 9.6, Math.PI / 2], ["roof-chair", 9, 12, -0.4], ["roof-tarp", -1.4, 12.4, -0.15], ["roof-leftovers", 9.6, 0.95, Math.PI]],
  "market-street-house-e": [["roof-loft", -9.4, 9.2, Math.PI / 2], ["roof-pails", 3.15, 8.45, 0], ["roof-tarp", 1.9, 10.6, 0.2], ["roof-garden", -8.9, 13.2, Math.PI / 2], ["roof-chair", -7.2, 9.4, 1.2]],
  "market-street-house-f": [["roof-wash", 2.4, 10.6, -0.1], ["roof-pails", 3.15, 8.45, 0], ["roof-tarp", -7.6, 8.2, 0.15], ["roof-leftovers", 9.4, 0.95, Math.PI], ["roof-bench", -8.4, 13.4, 0]],
};
const WALK = 10.2;
const shapes: Record<string, Shape[]> = {
  "market-street-arches": [...ridge(7.5, 14.9, 5.2, 15, 17), ...ridge(-7.5, 14.9, 4.2, 15, 17)],
  "market-street-works": parapet(20.5, 32, 17, layouts["market-street-works"]),
  "market-street-pottery": [...ridge(-5.9, 5.2, 2.7, 11.4, 8.6), ...ridge(0.6, 7.8, 4.3, 11.4, 8.6), ...ridge(6.5, 4, 2.5, 11.4, 8.6)],
  "market-street-house-a": [...ridge(-11 + 6.38, 12.76, 5.36, 24, 17), ...ridge(11 - 4.62, 9.24, 3.33, 24, 17)],
  "market-street-house-b": parapet(23, 41, 17, layouts["market-street-house-b"]),
  "market-street-house-c": saw(18, 14.5, 17),
  "market-street-house-d": ridge(0, 21, 6.72, 26, 17),
  "market-street-house-e": parapet(24, 19.5, 17, layouts["market-street-house-e"]),
  "market-street-house-f": parapet(23, 40, 17, layouts["market-street-house-f"]),
  "market-street-house-g": saw(22, 21, 17),
  "market-street-main": [part("ceramic", 0, 0, 0, 6, 1.8, 1.7)],
  "market-street-main-mended": [part("ceramic", 0, 0, 0, 6, 1.8, 1.7)],
  "market-street-rise": [part("ceramic", 0, 4, 0, 1.8, 9.6, 1.8), part("ceramic", 1.4, 0, 0, 1.2, 1.8, 1.7)],
  "market-street-socket-up": [part("ceramic", -0.5, 0, 0, 3, 1.8, 1.7)],
  "market-street-socket-down": [part("ceramic", 0.5, 0, 0, 3, 1.8, 1.7)],
  "market-street-pier": [part("concrete", 0, -4.4, 0, 3.4, 8.8, 2.2), part("concrete", 0, -0.4, 0, 4.5, 0.8, 3)],
  "market-street-girder": [-1, 1].map((s) => part("steel", s * 1.66, -1, 0, 0.2, 1.8, 6)).concat(part("steel", -1.72, 0.5, 0, 0.08, 1, 6)),
  "market-street-walk": [part("steel", WALK / 2, -0.12, 0, WALK, 0.24, 1.4), part("steel", WALK / 2, 0.56, 0.74, WALK, 1.12, 0.1), part("steel", (WALK - 1.7) / 2, 0.56, -0.74, WALK - 1.7, 1.12, 0.1)],
  "market-street-barrels": [part("wood", 0, 0.43, 0, 0.64, 0.86, 0.64), part("wood", 0.75, 0.39, -0.2, 0.64, 0.78, 0.64), part("wood", 0.3, 0.45, -0.95, 1, 0.9, 0.7)],
  "market-street-handcart": [part("wood", 0, 0.52, -0.05, 1.08, 1.04, 1.5)],
  "market-street-tarp": [part("stall", 0, 0.46, 0, 1.62, 0.92, 1.06)],
  "market-street-clutter-crates-food": [part("wood", 0.36, 0.35, -0.03, 1.56, 0.7, 0.64)],
  "market-street-clutter-crates-steam": [part("wood", 0.02, 0.4, 0, 0.92, 0.8, 0.62)],
};

const AWNINGS = ["canvas_gold", "canvas_red", "canvas_wine", "canvas_moss", "canvas_ochre", "canvas_slate"] as const;
const SWAPPABLE = new Set(["counter-a", "counter-b", "counter-c", "counter-d", "fruit", "shuttered-a", "shuttered-b", "shuttered-c"]);
/** Nine distinct trades mixing solar goods from above with steam goods from below. */
const TRADES: { wares: [string, string]; shelf: string; clutter: string; steam?: boolean; peels?: boolean }[] = [
  { wares: ["ware-citrus", "ware-greens"], shelf: "ware-shelf-food", clutter: "clutter-crates-food", peels: true },
  { wares: ["ware-fish", "ware-scale"], shelf: "ware-shelf-food", clutter: "clutter-crates-food" },
  { wares: ["ware-fittings", "ware-scale"], shelf: "ware-shelf-steam", clutter: "clutter-crates-steam" },
  { wares: ["ware-bread", "ware-cashbox"], shelf: "ware-shelf-food", clutter: "clutter-crates-food" },
  { wares: ["ware-glass", "ware-cashbox"], shelf: "ware-shelf-steam", clutter: "clutter-crates-steam" },
  { wares: ["ware-rope", "ware-cashbox"], shelf: "ware-shelf-steam", clutter: "clutter-crates-steam" },
  { wares: ["ware-tea", "ware-bread"], shelf: "ware-shelf-food", clutter: "clutter-crates-food", steam: true },
  { wares: ["ware-tools", "ware-cashbox"], shelf: "ware-shelf-steam", clutter: "clutter-crates-steam" },
  { wares: ["ware-cloth", "ware-scale"], shelf: "ware-shelf-food", clutter: "clutter-crates-food" },
];
/** Side of the back wall that holds the long shelves (opposite the back doorway). */
const SHELF_SIDE: Record<string, number> = {
  "counter-a": -1, "counter-b": 1, "counter-c": -1, "counter-d": 1, fruit: -1, grocer: -1, kitchen: -1,
};

export const marketStreet: Place = {
  surfaces,
  name: "market-street",
  area: [-35, 54, -400, -80],
  views: {
    wide: { stand: [-8.6, -16, -193], yaw: -3.06, pitch: -0.16, weather: "storm", at: 3.35 },
    eye: { stand: [-7.8, STREET, -172], yaw: -3.03, pitch: 0.08, weather: "storm", at: 3.63 },
  },
  mood: { sky: [0.17, 0.26, 0.29], bounce: 1.35, drama: 0.6, haze: 5, lamps: 0.85, exposure: 1.3 },
  route,
  shapes,
  shadowless: ["market-street-clutter-crates-food", "market-street-clutter-crates-steam", "market-street-barrels"],
  // The bridge stands on two stone piers, clear of the lane.
  carries: ({ x, z }) => z > -160 && x > -13 && x < 9,
  layOut({ put, place, trim, build, light, pool, mark, hold, lineUp, vents, gather, stroll, solid: solids }) {
    const roll = random(41);
    const ware = (name: string, matrix: Matrix4) => {
      const list = WARES.get(name);
      if (list) list.push(matrix);
      else WARES.set(name, [matrix]);
    };
    const localAt = (base: Matrix4, x: number, y: number, z: number, turn = 0) =>
      base.clone().multiply(matrixAt({ x, y, z, turn }));

    for (const { name, spot, size: [wide, high, deep] } of HOUSES) {
      const model = name.split("/")[0], roof = FLAT[model];
      if (!roof) continue;
      const [x, y, up] = roof.stacks[0];
      const base = matrixAt(spot);
      const at = (x: number, y: number, up = 0) => new Vector3(x, high + up, -y).applyMatrix4(base);
      for (const [thing, x, y, turn] of KEPT[model]) {
        const place = localAt(base, x, high + 0.02, -y, turn);
        props.push({ name: thing, place });
        for (const shape of HOUSE_SHAPES[thing] ?? []) solids.push(shape(place));
      }
      props.push({ name: "roof-sweep", place: localAt(base, x, high + 0.02, 0.45 - y) });
      const hatch = 0.27 * wide, wet = KEPT[model].filter(([thing]) => thing === "roof-pails" || thing === "roof-tarp");
      roofs.push({
        frame: localAt(base, 0, high, -deep / 2),
        wide, deep,
        drains: [-1, 1].map((s) => at(s * (wide / 2 - 0.85), deep - 0.85)),
        // Boards run from the hatch past the skylights and to the back. People step off them where they have something to do.
        walks: [[at(hatch, 3.2), at(hatch, deep - 1.2)], [at(hatch, 4.7), at(-0.35 * wide, 4.7)], ...KEPT[model].map(([, x, y]) => Math.abs(x) > hatch || y < 3 ? [at(Math.sign(x) * hatch, y + 0.9), at(x, y + (y < 3 ? 0.9 : 0))] : [at(x, 4.7), at(x, y - 0.8)])],
        smoke: [...roof.flues, ...roof.stacks].map(([x, y]) => at(x, y)),
        wet: wet.map(([, x, y]) => at(x, y)),
      });
      // The tall stack carries the smoke clear of the run.
      vents.push({ at: at(x, y, up + 1), size: 4.2, rise: 11 });
    }

    HOUSES.forEach(({ name, spot, size: [w, h] }, idx) => {
      put(name, spot);
      const plan = FRONT_PLANS[idx];
      if (!plan) return;
      const base = matrixAt(spot);
      const model = name.split("/")[0];
      const isCottage = model.startsWith("market-street-cottage");
      // Primary & secondary ground-floor shopfront bay coordinates matching `models/places/market_street.py`.
      const primaryX =
        model === "market-street-arches" ? 10.4 :
        model === "market-street-works" ? -5.0 :
        model === "market-street-pottery" ? -2.2 :
        isCottage ? -w * 0.21 : -w * 0.27;
      const narrowRight = model === "market-street-house-b" || model === "market-street-house-d" || model === "market-street-house-e" || model === "market-street-house-f";
      const secondaryX =
        model === "market-street-arches" ? 0.6 :
        model === "market-street-works" ? 5.2 :
        narrowRight ? w * 0.37 :
        model === "market-street-house-g" ? w * 0.22 : w * 0.18;

      // What the trades have in their windows, their signs, and the tools by the door. A window from 4.2 m on takes the wide display.
      ware(`market-street-trade-${plan.trade}${isCottage || model === "market-street-pottery" ? "" : "-wide"}`, isCottage ? localAt(base, primaryX, -0.1, 0).scale(new Vector3(0.98, 0.98, 1)) : localAt(base, primaryX, 0, 0));
      if (plan.trade2 && !isCottage) {
        const wide = ["market-street-arches", "market-street-works", "market-street-house-g"].includes(model);
        ware(`market-street-trade-${plan.trade2}${wide ? "-wide" : ""}`, localAt(base, secondaryX, 0, 0));
      }
      if (plan.blind && !isCottage) {
        ware(`market-street-blind-${plan.blind}`, localAt(base, primaryX, 0, 0));
      }
      // Modular upper-floor props (window boxes, washing, hoist beams, birdcages) so repeated shells never look alike.
      if (plan.upper && h > 5.5) {
        for (const prop of plan.upper) {
          if (prop === "boxes") {
            ware("market-street-upper-boxes", localAt(base, isCottage ? -w * 0.26 : -w * 0.26, isCottage ? 4.35 : 5.85, 0));
            if (!isCottage) ware("market-street-upper-boxes", localAt(base, w * 0.26, 9.15, 0));
          } else if (prop === "washing") {
            ware("market-street-upper-washing", localAt(base, isCottage ? 0 : -w * 0.16, isCottage ? 4.25 : 7.8, 0));
          } else if (prop === "hoist") {
            ware("market-street-upper-hoist", localAt(base, w * 0.12, Math.min(h - 2.2, 11.4), 0));
          } else if (prop === "cage") {
            ware("market-street-upper-cage", localAt(base, isCottage ? w * 0.28 : -w * 0.34, isCottage ? 5.05 : 7.4, 0));
          }
        }
      }
      // Every lit shopfront window throws a warm pool onto the paving in front of it and reflects in the wet slates.
      const spillAt = (bx: number, power = 0.9, radius = 5.4) => {
        const p = new Vector3(bx, 1.5, 1.75).applyMatrix4(base);
        pool(p.x, p.y, p.z, radius, AMBER, power);
        LANTERNS.push(new Vector3(bx, 2.2, 0.25).applyMatrix4(base));
      };
      spillAt(primaryX, isCottage ? 0.85 : 1.0, isCottage ? 4.8 : 5.8);
      if (plan.trade2 && !isCottage) spillAt(secondaryX, 0.8, 5.0);
      // Warm real doorway / facade lantern lights on the cottages and shopfronts so near fronts have real light & shadows.
      const lampLocal = isCottage ? new Vector3(w * 0.06, 2.35, 0.8) : new Vector3(primaryX + 2.2, 2.95, 0.85);
      const lampWorld = lampLocal.applyMatrix4(base);
      light(lampWorld.x, lampWorld.y, lampWorld.z, isCottage ? 11.5 : 12.5, AMBER, isCottage ? 0.85 : 0.78);
      FLAMES.push(lampWorld);
      LANTERNS.push(lampWorld);
      if (model === "market-street-arches") {
        const southLamp = new Vector3(-9.0, 3.15, 0.85).applyMatrix4(base);
        light(southLamp.x, southLamp.y, southLamp.z, 12, AMBER, 0.85);
        FLAMES.push(southLamp);
        LANTERNS.push(southLamp);
      }
    });
    // A few people are out in the rain, on their way up or down the street.
    for (const [x, from, to] of [[-6.2, -160, -214], [-5.4, -262, -200]]) stroll(new Vector3(x, STREET, from), new Vector3(x, STREET, to));
    gather(-8.6, STREET, -230.5);

    // ---------------------------------------------------------------- the paving
    // Slates in courses across the lane. Each lies a little askew, so the wet stone breaks up the light of the lamps.
    const across = Math.round(LANE.wide / SLATE.wide);
    const tilt = new Vector3();
    for (let z = LANE.from, course = 0; z > LANE.to; z -= SLATE.deep, course++)
      for (let i = 0; i <= across; i++) {
        const half = course % 2 ? 0.5 : 0;
        const x = LANE.x + (i - across / 2 + half - 0.25) * SLATE.wide;
        const slate = boxAt(x, STREET + 0.034 + roll() * 0.012, z - SLATE.deep / 2, SLATE.wide - 0.022, 0.052, SLATE.deep - 0.022);
        tilt.set(roll() - 0.5, 0, roll() - 0.5).multiplyScalar(0.022);
        slate.turn.set(tilt.x / 2, 0, tilt.z / 2, 1).normalize();
        trim(roll() < 0.16 ? "slate_pale" : "slate", slate);
      }
    // The upper end of the street is a bank of earth held by walls, with a course of flat stones along the edge.
    build("stone_house", boxAt(-2.5, STREET - 0.02, -110, 22.98, STREET - GROUND, 60));
    trim("slab", ...[-13.86, 8.86].map((x) => boxAt(x, STREET + 0.05, -110, 0.42, 0.24, 60.08)), ...[[-9.6, 8.4], [4.6, 8.4]].map(([x, wide]) => boxAt(x, STREET + 0.05, -80.14, wide, 0.24, 0.42)));
    trim("setts_dark", boxAt(-2.5, STREET + 0.02, -110, 23.08, 0.05, 60.08), boxAt(6.5, STREET + 0.02, -267, 57.08, 0.05, 254.08));
    for (const apron of APRONS) {
      const { center: { x, z }, half } = apron;
      solids.push(apron);
      trim("stone_house", boxAt(x, STREET - 0.02, z, half.x * 2, STREET - GROUND, half.z * 2));
      trim("setts_dark", boxAt(x, STREET + 0.02, z, half.x * 2, 0.05, half.z * 2));
    }
    for (const [x, z] of [[-5.5, -168.3], [-6.6, -182.4], [-3.8, -156], [-5.4, -203], [-4.4, -226], [-6, -249], [-4.2, -277], [-5.6, -301], [-5, -335]]) put("market-street-drain", { x, y: STREET + 0.04, z });

    // ---------------------------------------------------------------- the steps to the raised house
    // A stone landing runs along its shops, with a flight up to the door and a hoist over the shutter for what the carts bring.
    {
      const base = matrixAt(RAISED.spot);
      const drop = STREET - GROUND;
      /** A block in the house's own space: along the front, up from its floor and out from the wall. */
      const block = (surface: string, x0: number, x1: number, y0: number, y1: number, near: number, far: number) =>
        part(surface, (x0 + x1) / 2, (y0 + y1) / 2, (near + far) / 2, x1 - x0, y1 - y0, far - near)(base);
      /** Masonry up to a floor at `top`, under a coping that hangs over its face. */
      const stonework = (x0: number, x1: number, top: number, near: number, far: number) =>
        [block("stone_house", x0, x1, -drop, top - 0.1, near, far), block("slab", x0, x1, top - 0.1, top, near, far + 0.06)];
      const floor = (x0: number, x1: number, near: number, far: number) => {
        const [stone, coping] = stonework(x0, x1, 0, near, far);
        build("stone_house", stone);
        build("slab", coping);
      };
      floor(-9, 9, 0, 1.8);
      // The flight climbs along the landing and turns in to the door. Pim runs on one slope through the middles of the treads.
      const [foot, tread, rise] = [-4.7, 0.3, 0.2];
      const head = foot + 9 * tread;
      floor(head, 0.6, 1.8, 3.2);
      for (let i = 0; i < 9; i++) {
        const [x0, x1] = [foot + i * tread, foot + (i + 1) * tread];
        const [stone, coping] = stonework(x0, x1, -drop + (i + 1) * rise, 1.8, 3.2);
        trim("stone_house", stone);
        trim("slab", coping);
        if (i) solids.push(block("stone_house", x0, x1, -drop, -drop + i * rise, 1.8, 3.2));
      }
      solids.push(leaning("stair", [[foot - tread / 2, -drop, -1.8], [foot - tread / 2, -drop, -3.2]], [[head + tread / 2, 0, -1.8], [head + tread / 2, 0, -3.2]], 0.4)(base));
      // Iron rails guard every drop. Each is [along, up, out] at both ends.
      for (const [from, to] of [
        [[-8.95, 0, 0], [-8.95, 0, 1.75]], [[-8.95, 0, 1.75], [head, 0, 1.75]], [[0.55, 0, 1.75], [6.02, 0, 1.75]], [[8.02, 0, 1.75], [8.95, 0, 1.75]], [[8.95, 0, 0], [8.95, 0, 1.75]],
        [[foot - tread / 2, -drop, 3.15], [head + tread / 2, 0, 3.15]], [[head + tread / 2, 0, 3.15], [0.55, 0, 3.15]], [[0.55, 0, 1.75], [0.55, 0, 3.15]],
      ]) {
        const [a, b] = [from, to].map(([x, y, out]) => [x, y, -out]);
        const wall = railing("iron", a, b, 1.1)(base);
        solids.push(wall);
        const middle = new Vector3(...from).add(new Vector3(...to)).divideScalar(2).applyMatrix4(base);
        for (const high of [0.55, 1.07]) trim("iron", { ...wall, center: middle.clone().setY(middle.y + high), half: new Vector3(0.03, 0.035, wall.half.z) });
        const posts = Math.ceil(new Vector3(...from).distanceTo(new Vector3(...to)) / 1.2);
        for (let i = 0; i <= posts; i++) {
          const at = new Vector3(...from).lerp(new Vector3(...to), i / posts);
          trim("iron", block("iron", at.x - 0.025, at.x + 0.025, at.y, at.y + 1.1, at.z - 0.025, at.z + 0.025));
        }
      }
      // Under the hoist the rail is a pair of gates, which open for goods.
      solids.push(railing("iron", [6.02, 0, -1.75], [8.02, 0, -1.75], 1.1)(base));
      for (const [hinge, latch] of [[6.02, 7], [8.02, 7.04]]) {
        const [x0, x1] = [Math.min(hinge, latch), Math.max(hinge, latch)];
        trim("iron", block("iron", hinge - 0.05, hinge + 0.05, 0, 1.2, 1.7, 1.8), ...[0.08, 1.04].map((y) => block("iron", x0, x1, y, y + 0.06, 1.73, 1.77)), block("iron", latch - 0.02, latch + 0.02, 0.08, 1.1, 1.72, 1.78));
        for (let i = 1; i < 8; i++) {
          const x = x0 + ((x1 - x0) * i) / 8;
          trim("iron", block("iron", x - 0.012, x + 0.012, 0.14, 1.04, 1.738, 1.762));
        }
      }
      trim("brass", block("brass", 6.94, 7.1, 0.8, 0.88, 1.71, 1.79));
      // The cellar under the landing takes its air through barred openings.
      for (const x of [-7, 3.2, 6.4]) {
        trim("night", block("night", x - 0.5, x + 0.5, -1.62, -1, 1.8, 1.82));
        for (const i of [-2, -1, 0, 1, 2]) trim("iron", block("iron", x + i * 0.18 - 0.02, x + i * 0.18 + 0.02, -1.62, -1, 1.82, 1.85));
        trim("stone_dark", block("stone_dark", x - 0.62, x + 0.62, -1, -0.86, 1.8, 1.9), block("stone_dark", x - 0.62, x + 0.62, -1.72, -1.62, 1.8, 1.92));
      }
      place("mill-hoist", localAt(base, 7.02, 0, 0));
      const cart = new Vector3(7.2, -drop, 3.1).applyMatrix4(base);
      put("market-street-handcart", { x: cart.x, y: cart.y, z: cart.z, turn: 0.08 });
    }

    // ---------------------------------------------------------------- the stalls
    const hang = (at: Vector3, power = 0.2) => {
      put("market-street-lantern", { ...at });
      const flame = at.clone().setY(at.y - 0.34);
      LANTERNS.push(flame);
      FLAMES.push(flame);
      light(flame.x, flame.y, flame.z, 9.5, AMBER, power);
    };
    const lastHook = new Map<number, Vector3>();
    let openIndex = 0;
    STALLS.forEach((stall, idx) => {
      const spot = stallSpot(stall);
      const base = matrixAt(spot);
      const awning = AWNINGS[(idx * 5 + (stall.side > 0 ? 2 : 0)) % AWNINGS.length];
      const model = SWAPPABLE.has(stall.name) ? `market-street-${stall.name}/${awning}` : `market-street-${stall.name}`;
      put(model, spot);
      const { size: [w, d], hem, back, counter: top, hooks, pane, under } = KINDS[stall.name];
      const line = ([out, high]: [number, number], drop = 0) => [-1, 1].map((s) => new Vector3((s * w) / 2, high - drop, out).applyMatrix4(base)) as [Vector3, Vector3];
      HEMS.push(line(hem, stall.name.startsWith("booth") ? 0 : 0.4));
      EDGES.push([...line(hem), 0.12], [...line(back), 0.16]);
      const [hem0, hem1] = line(hem);
      SHEETS.push([line(back)[0], hem1.clone().sub(hem0), hem0.clone().sub(line(back)[0])]);
      // A lit window shows in the paving like a lantern does.
      if (pane) LANTERNS.push(new Vector3(...pane).applyMatrix4(base));
      const worldHooks = hooks.map((hook) => {
        const p = new Vector3(...hook).applyMatrix4(base);
        hang(p);
        return p;
      });
      // Cables run at eaves height along the stall row, dropping neatly to each lantern arm, and back to the workshop walls.
      const eavesLine = worldHooks.map((p) => p.clone().setY(Math.max(p.y + 0.35, STREET + hem[1] - 0.12)));
      for (let k = 0; k < worldHooks.length; k++) CABLES.push([eavesLine[k], worldHooks[k]]);
      if (eavesLine.length >= 2) CABLES.push([eavesLine[0], eavesLine[1]]);
      const rowKey = Math.round(stall.x * 2);
      const prev = lastHook.get(rowKey);
      if (prev && eavesLine[0] && prev.distanceTo(eavesLine[0]) < 14) CABLES.push([prev, eavesLine[0]]);
      if (eavesLine.length) lastHook.set(rowKey, eavesLine[eavesLine.length - 1]);
      if (idx % 3 === 0 && (stall.x < -8 || stall.x > 25)) {
        const wallX = stall.x < 0 ? FACE + 0.05 : 35 - 0.05;
        const eaves = new Vector3(0, back[1] - 0.15, back[0]).applyMatrix4(base);
        CABLES.push([new Vector3(wallX, STREET + 4.8 + (idx % 2) * 0.7, stall.z), eaves]);
      }
      // Under the high canvas one lamp hangs on a rod from the ridge.
      if (under) {
        const lamp = new Vector3(...under).applyMatrix4(base);
        hang(lamp, 1.6);
        build("iron", boxAt(lamp.x, lamp.y + 1, lamp.z, 0.03, 2, 0.03));
      }

      // Modular wares, merchant tools, aprons and shelf stock (distance-culled in `draw.ts`).
      if (stall.name === "grocer") {
        ware("market-street-ware-citrus", localAt(base, -2.2, 1.3, -0.62, 0.04));
        ware("market-street-ware-greens", localAt(base, -0.4, 1.3, -0.62, -0.04));
        ware("market-street-ware-spread-citrus", localAt(base, 1.3, 1.3, -0.62));
        ware("market-street-ware-scale", localAt(base, 2.75, 1.3, -0.58, -0.15));
        ware("market-street-ware-apron", localAt(base, -3.55, 2.15, -0.14, Math.PI / 2));
        ware("market-street-ware-shelf-food", localAt(base, -1.6, 1.67, -(d - 0.34)));
        ware("market-street-ware-shelf-food", localAt(base, 0.4, 1.67, -(d - 0.34)));
      } else if (stall.name === "kitchen") {
        ware("market-street-ware-cashbox", localAt(base, -2.4, 1.3, -0.54, 0.08));
        ware("market-street-ware-apron", localAt(base, -3.12, 2.1, -0.18, Math.PI / 2));
        ware("market-street-ware-shelf-food", localAt(base, -1.5, 1.67, -(d - 0.34)));
        ware("market-street-ware-shelf-food", localAt(base, 0.4, 1.67, -(d - 0.34)));
      } else if (top) {
        const trade = TRADES[(openIndex * 2 + (stall.side > 0 ? 1 : 0)) % TRADES.length];
        openIndex++;
        const cy = top[0];
        const cz = stall.name === "fruit" ? -0.62 : -0.53;
        const tool = trade.wares[1].includes("scale") ? "ware-cashbox" : "ware-scale";
        const last = trade.wares[1].includes("scale") || trade.wares[1].includes("cashbox");
        // The counter fills up from the left: a large ware, small goods, and then the next large ware or what the trader works with.
        const first = 0.83 - w / 2;
        const small = trade.wares[0].replace("ware-", "ware-spread-");
        const goods = [trade.wares[0], small, w >= 4.8 || last ? trade.wares[1] : tool, ...(w >= 5.6 ? [last ? `${small}-more` : tool] : [])];
        const spots = [first, first + 1.47, first + (w >= 4.8 && !last ? 2.95 : 2.67), w / 2 - 0.8];
        goods.forEach((name, i) => ware(`market-street-${name}`, localAt(base, spots[i], cy, cz + (i > 1 ? 0.03 : 0), ((idx + i) % 3 - 1) * (i === 1 ? 0 : 0.05))));
        if (trade.steam && POTS.length < 7) POTS.push(new Vector3(first - 0.34, cy + 0.34, cz).applyMatrix4(base));
        const shelfSide = SHELF_SIDE[stall.name] ?? -1;
        ware(`market-street-${trade.shelf}`, localAt(base, shelfSide * w * 0.18, 1.37, -(d - 0.34)));
        if (idx % 2 === 0) {
          const postSide = idx % 4 === 0 ? -1 : 1;
          ware("market-street-ware-apron", localAt(base, postSide * (w / 2 - 0.14), 1.68, -0.14, -postSide * Math.PI / 2));
        }
      }
    });
    put("market-street-soup", SOUP);
    ware("market-street-ware-apron", localAt(matrixAt(SOUP), 4.12, 1.62, -0.45, -Math.PI / 2));
    const corner = (along: number, high: number, out: number) => new Vector3(along, high, out).applyMatrix4(matrixAt(SOUP));
    HEMS.push([corner(-0.05, 1.85, 0.2), corner(4.5, 1.85, 0.2)]);
    SHEETS.push([corner(-0.05, 2.9, -1.25), corner(4.5, 0, 0).sub(corner(-0.05, 0, 0)), corner(0, 2.1, 0.14).sub(corner(0, 2.9, -1.25))]);
    EDGES.push([corner(-1.5, 2.88, -2.65), corner(4.3, 2.88, -2.65), 0.4], [corner(-0.05, 2.14, 0.14), corner(4.5, 2.14, 0.14), 0.1], [corner(0, 0.92, -0.05), corner(4.3, 0.92, -0.05), 0.12]);
    hang(corner(0.88, 1.96, -0.62));
    // The fire under the pot, on its side.
    const fire = corner(1.1, 1.02, 0.12);
    light(fire.x, fire.y, fire.z, 1.6, AMBER, 0.5);
    for (const [x, z, turn] of [[0.1, -180.7, 2], [-10.4, -201.6, 1], [6.4, -291, 0], [-10.6, -269, 2.4], [30.5, -240, 1], [30.6, -308, 3], [-19.6, -224.6, 0.6], [2.6, -138.6, 1.2]]) put("market-street-barrels", { x, y: STREET, z, turn });
    // Purposeful clutter: stacked empty crates behind and beside the stalls they belong to, parked handcarts and tarped goods.
    for (const [kind, x, z, turn] of [
      ["food", -14.2, -206.5, 1.52], ["steam", -14.2, -214.5, 1.65], ["food", -14.2, -242.0, 1.48],
      ["steam", -14.2, -258.5, 1.62], ["food", -14.2, -274.2, 1.55], ["steam", -14.2, -289.8, 1.45],
      ["food", -14.2, -310.8, 1.6], ["food", 8.2, -231.0, -1.5], ["steam", 8.2, -252.5, -1.62],
      ["food", 8.2, -281.5, -1.48], ["steam", 32.5, -221.0, -1.55], ["food", 32.5, -263.5, -1.62],
      ["food", -14.1, -177.5, 1.58], ["steam", 2.5, -189.2, 0.15],
    ] as const) {
      put(`market-street-clutter-crates-${kind}`, { x, y: STREET, z, turn });
    }
    for (const [x, z, turn] of [[-15.3, -225.5, 0.18], [-15.2, -265.0, 3.02], [8.8, -217.5, -0.25], [33.2, -246.0, 2.95]] as const) {
      put("market-street-handcart", { x, y: STREET, z, turn });
    }
    for (const [x, z, turn] of [[-14.6, -235.0, 1.55], [-14.6, -298.0, 1.6], [8.4, -267.0, 1.52], [32.7, -285.0, 1.62], [-14.4, -193.5, 1.5]] as const) {
      put("market-street-tarp", { x, y: STREET, z, turn });
    }
    // Citrus peelings and stray greens leaves washed up around the drains near food stalls.
    for (const [x, z, turn] of [[-5.5, -168.3, 0.4], [-6.6, -182.4, 2.1], [-5.4, -203, 1.2], [-4.4, -226, 3.8], [-6, -249, 0.9], [-4.2, -277, 2.7]] as const) {
      ware("market-street-peelings", matrixAt({ x, y: STREET + 0.032, z, turn }));
    }
    for (const [i, [x, z, turn]] of [[-4.2, -222, 0.3], [-6.4, -268, 2.9], [-3.6, -306, 0.1], [-5.4, -118, 3]].entries()) put(`market-street-walker-${i % 3}`, { x, y: STREET + 0.03, z, turn });

    // ---------------------------------------------------------------- the main
    // It leaves the turbine by the walk, runs along the wall and goes in again over the arch. Further down it does the same.
    const y = STREET + 6.5;
    const x = FACE + 2.6;
    const run = (from: number, to: number) => {
      lineUp("market-street-main", new Vector3(x, y, from), new Vector3(x, y, to), 6);
      const bays = Math.round((from - to) / 6);
      for (let i = 1; i < bays; i += 3) {
        const z = from + (to - from) * i / bays;
        put("market-street-takeoff", { x, y, z, turn: WEST });
        mark(RUST, x + 0.45, STREET + 0.03, z, 0.6, 0.85, 0, true);
      }
      EDGES.push([new Vector3(x + 0.2, y + 0.93, from), new Vector3(x + 0.2, y + 0.93, to), 0.7]);
      // The side of the main towards the lane, in three strips.
      for (const [a, b] of [[80, 48], [48, 16], [16, -14]].map((pair) => pair.map((deg) => new Vector3(Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180), 0).multiplyScalar(0.965))))
        SHEETS.push([new Vector3(x, y, from).add(a), new Vector3(0, 0, to - from), b.clone().sub(a)]);
      HEMS.push([new Vector3(x + 0.2, y - 0.95, from), new Vector3(x + 0.2, y - 0.95, to)]);
    };
    put("market-street-rise", { x, y, z: -152, turn: WEST });
    run(-154, -184.2);
    put("market-street-socket-up", { x, y, z: -186.05, turn: WEST });
    for (const [from, to] of [[-202, -219.5], [-242, -261], [-267, -284], [-293.5, -336], [-342, -362]]) {
      put("market-street-socket-down", { x, y, z: from, turn: WEST });
      run(from - 2, to + 2);
      put("market-street-socket-up", { x, y, z: to, turn: WEST });
    }
    for (const z of [-152, -186.05, -202, -219.5, -242, -261]) mark(z < -200 ? RUNOFF : RUST, FACE + 0.02, y - (z === -152 ? -5.2 : 2.6), z, 1.6, 2.8, WEST);
    for (let z = -158; z > -196; z -= 5.3) mark(roll() < 0.5 ? RUNOFF : SALTS, FACE + 0.02, STREET + 5.2 - roll(), z, 2, -2 - roll(), WEST);

    // ---------------------------------------------------------------- the service walk and its stair
    const walk = { x: FACE, y: STREET + 6, z: -188.22, turn: 0.56 };
    const at = (along: number, side = 0) => new Vector3(along, 0, side).applyMatrix4(matrixAt(walk));
    put("market-street-walk", walk);
    for (const side of [0.74, -0.74]) EDGES.push([at(0, -side).setY(walk.y + 1.12), at(8.5, -side).setY(walk.y + 1.12), 0.1]);
    for (const [along, side] of [[6.2, 0.6], [6.2, -0.6], [9.9, 0.6], [8.6, -0.6]]) {
      const foot = at(along, side);
      build("iron", boxAt(foot.x, foot.y - 0.2, foot.z, 0.16, 5.8, 0.16));
      trim("iron", boxAt(foot.x, STREET + 0.12, foot.z, 0.4, 0.12, 0.4));
    }
    {
      const [sx, head, down] = [-8.9, -194.5, 8.4];
      build("grating", boxAt(sx, STREET + 6, -193.75, 1.3, 0.1, 1.5));
      const rise = 6;
      const steps = 30;
      for (let k = 0; k < steps; k++) trim("grating", boxAt(sx, STREET + rise * (1 - (k + 0.5) / steps), head - (down * (k + 0.5)) / steps, 1.2, 0.05, 0.3));
      const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan2(rise, down));
      const long = Math.hypot(rise, down) / 2;
      const slope = (name: string, dx: number, up: number, wide: number, high: number) => ({ center: new Vector3(sx + dx, STREET + rise / 2 + up, head - down / 2), half: new Vector3(wide / 2, high / 2, long), turn, surface: name });
      // The stair itself is one slope to run on.
      const ramp = slope("stair", 0, 0, 1.2, 0.4);
      ramp.center.add(new Vector3(0, -0.2, 0).applyQuaternion(turn));
      trim("iron", slope("steel", -0.64, -0.05, 0.08, 0.3), slope("steel", 0.64, -0.05, 0.08, 0.3));
      build("iron", slope("steel", -0.64, 1.15, 0.07, 0.07), slope("steel", 0.64, 1.15, 0.07, 0.07));
      solids.push(ramp);
      for (const dx of [-0.64, 0.64]) for (let k = 0; k <= 6; k++) trim("iron", boxAt(sx + dx, STREET + rise * (1 - k / 6) + 1.18, head - (down * k) / 6, 0.05, 1.15, 0.05));
    }

    // ---------------------------------------------------------------- the railway bridge
    const facing = (from: Vector3, to: Vector3) => new Matrix4().lookAt(to, from, new Vector3(0, 1, 0)).multiply(new Matrix4().makeRotationY(Math.PI));
    const bridgeBay = ({ at, next }: typeof mainBays[number]) => next.z >= -165 && at.z <= -124 && at.x >= -24 && at.x < 19;
    for (const [i, { at: a, next: b }] of mainBays.entries()) {
      if (!bridgeBay(mainBays[i])) continue;
      place("market-street-girder", reach(a, b, 6));
      const aside = new Vector3(a.z - b.z, 0, b.x - a.x).normalize().multiplyScalar(1.7);
      for (const up of [0, 1]) EDGES.push([a.clone().sub(aside).setY(a.y + up), b.clone().sub(aside).setY(b.y + up), 0.2]);
    }
    for (const [i, bay] of mainBays.entries()) {
      const next = mainBays[(i + 1) % mainBays.length];
      const onBridge = bridgeBay(bay), continues = bridgeBay(next);
      const joinsBridge = onBridge || continues;
      // Carry the walk and its guard through the next joint past the bridge.
      if (!joinsBridge && !bridgeBay(mainBays.at(i - 1)!)) continue;
      const before = reach(bay.at, bay.next, 6), after = reach(next.at, next.next, 6);
      const forward = bay.next.clone().sub(bay.at).normalize();
      // The outside edges of two straight bays open up on the curve. Plates and sleeves span the joints.
      const bridgeJoint = (x: number, y: number) => {
        const a = new Vector3(x, y, -3).applyMatrix4(before), b = new Vector3(x, y, 3).applyMatrix4(after);
        if (b.clone().sub(a).dot(forward) < 0.04) return;
        return reach(a.addScaledVector(forward, -0.035), b.addScaledVector(forward, 0.035));
      };
      const splice = (surface: string, x: number, y: number, wide: number, high: number) => {
        const m = bridgeJoint(x, y);
        if (m) build(surface, part(surface, 0, 0, 0, wide, high, 1)(m));
      };
      splice("tunnel_walk", 1.76, -0.222, 0.81, 0.09);
      for (const y of [0.41, 0.95]) splice("steel", 2.15, y, 0.08, 0.08);
      if (!joinsBridge) continue;
      if (onBridge && continues) for (const y of [0.55, 1]) splice("steel", -1.72, y, 0.07, 0.07);
      for (const side of [-1, 1]) {
        const rail = bridgeJoint(side * 0.75, 0);
        if (rail) place("rail-length", rail);
        splice("steel", side * 1.1, -0.59, 0.24, 0.14);
        splice("steel", side * 1.1, -1.72, 0.22, 0.16);
      }
    }
    for (const along of [178, 181.7]) {
      const [a, b] = [alongTrack(along * 6, new Vector3()), alongTrack(along * 6 + 1, new Vector3())];
      place("market-street-pier", facing(a.clone().setY(0), b.clone().setY(0)).setPosition(a.x, a.y - 1.95, a.z));
      mark(RUST, a.x + 0.2, a.y - 4.6, a.z - 1.2, 1.1, 1.8, Math.PI);
    }

    // ---------------------------------------------------------------- light
    // Daylight on the paving under the well, and warm light out of the great windows.
    light(-6.5, STREET + 9, -125.5, 44, [0.55, 0.95, 0.95], 5);
    // The glow of all the windows, on the rain and the roofs between them.
    for (const lz of [-164, -186, -210, -236, -264, -294]) light(-4.6, STREET + 13, lz, 38, [1, 0.72, 0.5], 5);
    light(FACE + 1.6, -10, -167.5, 12, AMBER, 0.6);
    light(3.6, -11.6, -180, 10, AMBER, 0.6);
    for (const [lx, lz] of [[-15.6, -231], [22, -181], [30, -205], [30, -250], [30, -272], [30, -297], [29, -345]]) light(lx, STREET + 3.4, lz, 13, AMBER, 0.9);

    // A lamp over the door to the walk.
    hang(new Vector3(FACE + 0.7, STREET + 9.3, -187));
    build("iron", boxAt(FACE + 0.35, STREET + 9.36, -187, 0.8, 0.05, 0.05));

    // Goods come up to the lofts by crane, and Pom can hold on to it.
    for (const [cx, cy, cz, side] of [[FACE, 0, -219.4, 1], [35, -4, -262.6, -1], [FACE, -6, -334.6, 1], [35, -4, -337.4, -1]] as const) {
      put("jib-crane", { x: cx, y: cy, z: cz, turn: side > 0 ? 0 : Math.PI });
      hold(new Vector3(cx + side * 2, cy - 0.05, cz), new Vector3(cx + side * 7.2, cy - 0.05, cz));
    }
    // Smoke from the chimney on the pottery.
    vents.push({ at: new Vector3(11, -5.4, -186.5), size: 4.2, rise: 11 });
  },
};
