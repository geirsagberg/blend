// Looks around from the middle and the corners of every cell Pim can stand in, and lists the scenery that nobody can see from there.
import * as T from "three";
import { reach } from "../../game/capture/reach";
import { startup } from "../../game/loading";
import { EYE, FEEL } from "../../game/movement/player";
import { PLACES } from "../../game/places";
import { buildWorld } from "../../game/world/scene";
import { CELL, cellAt, layoutOf } from "../../game/world/visibility";
import { pack } from "./pack";

/** Meshes this close are always drawn. */
const NEAR = 8;
/** Glass, leaves and other surfaces with holes. */
const SEE_THROUGH = new Set([7, 10, 21, 29]);
const SIZE = 768;
/** Looks that wait for answers at the same time. */
const DESKS = 6;
/** Meshes that were hidden from next door are asked for together, and one by one only when something shows. */
const GROUP = 4;

async function bake() {
  const { scenery, suit, versions } = await buildWorld(startup());
  const layout = layoutOf(scenery);
  const cells = new Map<number, T.Vector3>();
  const add = (at: T.Vector3) => cells.set(cellAt(at), at.clone().divideScalar(CELL).round().multiplyScalar(CELL));
  for (const { views } of PLACES) for (const { stand } of Object.values(views)) add(new T.Vector3(...stand).setY(stand[1] + EYE));
  // The eyes at a standstill and at the top of a jump.
  for (const { at } of reach()) for (const up of [0, FEEL.jump ** 2 / (2 * FEEL.gravity)]) add(at.clone().setY(at.y + EYE + up));

  const gl = document.createElement("canvas").getContext("webgl2", { antialias: false, powerPreference: "high-performance" })!;
  const packed = pack(gl, scenery, versions());
  const { spheres } = packed;
  const solid = scenery.map(({ material }) => {
    const { depthWrite, userData, defines = {} } = material as T.Material & { defines?: Record<string, unknown> };
    return depthWrite && !userData.depth && !("DUG" in defines) && !("SPROUT" in defines) && !("CROWN" in defines) && !SEE_THROUGH.has(Number(defines.KIND));
  });
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  const camera = new T.PerspectiveCamera(91, 1, 0.12, 3000);
  packed.lens(camera.projectionMatrix);
  const faces = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [-1, 0]].map(([pitch, yaw]) => new T.Euler((pitch * Math.PI) / 2, (yaw * Math.PI) / 2, 0, "YXZ"));
  const both = new T.Matrix4();
  const words = Math.ceil(scenery.length / 32);

  // What each cell already draws: what is close, and then whatever turns out to be seen.
  // Neighbors share corners, so the cells go in order.
  const states = [...cells].sort(([, a], [, b]) => a.x - b.x || a.z - b.z || a.y - b.y).map(([key, middle]) => {
    const drawn = new Uint32Array(words);
    spheres.forEach((sphere, i) => { if (sphere.distanceToPoint(middle) < NEAR) drawn[i >>> 5] |= 1 << (i & 31); });
    return { key, middle, drawn };
  });
  const looks = new Map<string, { from: T.Vector3; cells: Uint32Array[] }>();
  for (const { middle, drawn } of states) for (let j = 0; j < 9; j++) {
    const from = middle.clone();
    if (j < 8) from.add(new T.Vector3(j & 1 ? 1 : -1, j & 2 ? 1 : -1, j & 4 ? 1 : -1).multiplyScalar(CELL / 2));
    const id = from.toArray().join();
    if (!looks.has(id)) looks.set(id, { from, cells: [] });
    looks.get(id)!.cells.push(drawn);
  }

  // Neighbors in this order are neighbors in the city.
  const order = scenery.map((_, i) => i).sort((a, b) => {
    const cell = (i: number) => Math.floor(spheres[i].center.x / 64) * 1000 + Math.floor(spheres[i].center.z / 64);
    return cell(a) - cell(b);
  });
  /** Whether a mesh showed the last time somebody looked for it. */
  const lately = new Uint8Array(scenery.length).fill(1);
  const spare: WebGLQuery[] = [];
  const desks = Array.from({ length: DESKS }, () => {
    const frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer());
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, SIZE * 6, SIZE);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, gl.getParameter(gl.RENDERBUFFER_BINDING));
    return { frame, sight: packed.sight(), views: faces.map(() => new T.Matrix4()), frustums: faces.map(() => new T.Frustum()) };
  });
  type Desk = (typeof desks)[number];
  type Ask = { query: WebGLQuery; meshes: number[] };
  const turn = new MessageChannel();
  const wake: (() => void)[] = [];
  turn.port1.onmessage = () => wake.splice(0).forEach((next) => next());
  const breathe = () => new Promise<void>((next) => { if (wake.push(next) === 1) turn.port2.postMessage(0); });

  function aim({ sight, views, frustums }: Desk, from: T.Vector3) {
    suit(from);
    camera.position.copy(from);
    faces.forEach((turn, f) => {
      camera.rotation.copy(turn);
      camera.updateMatrixWorld();
      frustums[f].setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, views[f].copy(camera.matrixWorldInverse)));
    });
    packed.aim(sight, from, frustums);
  }
  function face({ views }: Desk, f: number) {
    gl.viewport(f * SIZE, 0, SIZE, SIZE);
    packed.look(views[f]);
  }
  function drawWalls(desk: Desk, meshes: number[]) {
    const walls = meshes.filter((i) => solid[i]);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    faces.forEach((_, f) => { face(desk, f); packed.draw(desk.sight, walls, f); });
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
  }
  function ask(desk: Desk, groups: number[][], boxes: boolean) {
    const asked: Ask[] = [];
    // The front of a box is enough. The boxes are wound inside out.
    if (boxes) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); }
    let aimed = -1;
    for (const meshes of groups) {
      const facing = packed.facing(desk.sight, meshes);
      if (!facing) continue;
      const query = spare.pop() ?? gl.createQuery()!;
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, query);
      for (let f = 0; f < 6; f++) if (facing & (1 << f)) {
        if (aimed !== f) face(desk, (aimed = f));
        packed.draw(desk.sight, meshes, f, boxes);
      }
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
      asked.push({ query, meshes });
    }
    gl.disable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.flush();
    return asked;
  }
  async function answers(asked: Ask[]) {
    if (asked.length) while (!gl.getQueryParameter(asked.at(-1)!.query, gl.QUERY_RESULT_AVAILABLE)) await breathe();
    return asked.filter(({ query }) => { spare.push(query); return gl.getQueryParameter(query, gl.QUERY_RESULT); }).map(({ meshes }) => meshes);
  }

  const start = performance.now();
  const queue = [...looks.values()];
  let next = 0;
  await Promise.all(desks.map(async (desk) => {
    while (next < queue.length) {
      const { from, cells } = queue[next++];
      const here = next;
      aim(desk, from);
      // Only what some cell around here does not draw yet can still change a list.
      const open = (i: number) => cells.some((drawn) => !(drawn[i >>> 5] & (1 << (i & 31))));
      // Walls that show from around here hide most of the rest, and what is hidden by some of the walls is hidden by all.
      const likely: number[] = [], others: number[] = [];
      for (const i of order) if (scenery[i].visible) (lately[i] || desk.sight.inside[i] || !open(i) ? likely : others).push(i);
      const groups = Array.from({ length: Math.ceil(others.length / GROUP) }, (_, k) => others.slice(k * GROUP, (k + 1) * GROUP));
      gl.bindFramebuffer(gl.FRAMEBUFFER, desk.frame);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      drawWalls(desk, likely);
      const asked = ask(desk, groups, true);
      const maybe = (await answers(asked)).flat();
      gl.bindFramebuffer(gl.FRAMEBUFFER, desk.frame);
      drawWalls(desk, maybe);
      const left = [...likely, ...maybe].filter(open);
      const last = ask(desk, left.map((i) => [i]), false);
      const shown = (await answers(last)).flat();
      for (const i of left) lately[i] = 0;
      for (const i of shown) { lately[i] = 1; for (const drawn of cells) drawn[i >>> 5] |= 1 << (i & 31); }
      if (here % 5000 === 0) console.log(`${here} of ${queue.length} viewpoints, ${((performance.now() - start) / 1000).toFixed(0)} s`);
    }
  }));
  const out = new Int32Array(2 + states.length * (words + 1));
  out.set([layout, words]);
  const rest = scenery.length % 32 ? (1 << (scenery.length % 32)) - 1 : -1;
  states.forEach(({ key, drawn }, n) => {
    const at = 2 + n * (words + 1);
    out[at] = key;
    drawn.forEach((word, k) => (out[at + 1 + k] = ~word & (k === words - 1 ? rest : -1)));
  });
  if (gl.getError() !== gl.NO_ERROR) throw new Error("The graphics card gave up");
  await fetch("/save", { method: "POST", body: out });
}
Object.assign(window, { bake });
