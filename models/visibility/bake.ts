// Looks around from the middle and the corners of every cell Pim can stand in, and lists the scenery that nobody can see from there.
import * as T from "three";
import { reach } from "../../game/capture/reach";
import { startup } from "../../game/loading";
import { EYE, FEEL } from "../../game/movement/player";
import { PLACES } from "../../game/places";
import { buildWorld } from "../../game/world/scene";
import { CELL, cellAt, stampOf } from "../../game/world/visibility";
import { type Cell, NEAR, type Shape, compare, looksFrom, printsOf, renew, showing } from "./changes";
import { pack, shapesOf, upload } from "./pack";

/** Glass, leaves and other surfaces with holes. */
const SEE_THROUGH = new Set([7, 10, 21, 29]);
const SIZE = 768;
/** Looks that wait for answers at the same time. */
const DESKS = 6;
/** Meshes that were hidden from next door are asked for together, and one by one only when something shows. */
const GROUP = 4;

/** `known` is the scenery that the lists at `/lists` were made from. Only the cells that can see what has changed since are looked at again. */
async function bake(known: Shape[] | null) {
  const { scenery, suit, versions } = await buildWorld(startup());
  const cells = new Map<number, T.Vector3>();
  const add = (at: T.Vector3) => cells.set(cellAt(at), at.clone().divideScalar(CELL).round().multiplyScalar(CELL));
  for (const { views } of PLACES) for (const { stand } of Object.values(views)) add(new T.Vector3(...stand).setY(stand[1] + EYE));
  // The eyes at a standstill and at the top of a jump.
  for (const { at } of reach()) for (const up of [0, FEEL.jump ** 2 / (2 * FEEL.gravity)]) add(at.clone().setY(at.y + EYE + up));

  const gl = document.createElement("canvas").getContext("webgl2", { antialias: false, powerPreference: "high-performance" })!;
  const solid = scenery.map(({ material }) => {
    const { depthWrite, userData, defines = {} } = material as T.Material & { defines?: Record<string, unknown> };
    return depthWrite && !userData.depth && !("DUG" in defines) && !("SPROUT" in defines) && !("CROWN" in defines) && !SEE_THROUGH.has(Number(defines.KIND));
  });
  const layers = pack(scenery, solid, versions());
  const { spheres } = layers;
  const shapes = shapesOf(layers);
  const rules = shapes.map(showing);
  const packed = upload(gl, layers);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  // Boxes come a little closer. Far away the depth can't tell them from what is in them, and then the order of the work would decide what shows.
  gl.polygonOffset(-1, -16);
  const camera = new T.PerspectiveCamera(91, 1, 0.12, 3000);
  packed.lens(camera.projectionMatrix);
  const faces = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [-1, 0]].map(([pitch, yaw]) => new T.Euler((pitch * Math.PI) / 2, (yaw * Math.PI) / 2, 0, "YXZ"));
  const both = new T.Matrix4();
  const words = Math.ceil(scenery.length / 32);

  // What each cell already draws: what is close, and then whatever turns out to be seen.
  // Neighbors share corners, so the cells go in order.
  const states: Cell[] = [...cells].sort(([, a], [, b]) => a.x - b.x || a.z - b.z || a.y - b.y).map(([key, middle]) => {
    const drawn = new Uint32Array(words);
    spheres.forEach((sphere, i) => { if (sphere.distanceToPoint(middle) < NEAR) drawn[i >>> 5] |= 1 << (i & 31); });
    return { key, middle, drawn };
  });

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

  function turnTo({ views, frustums }: Desk, from: T.Vector3) {
    suit(from);
    if (rules.some((shows, i) => shows(from) !== scenery[i].visible)) throw new Error("`near` in the scenery doesn't say when the game draws it");
    camera.position.copy(from);
    faces.forEach((turn, f) => {
      camera.rotation.copy(turn);
      camera.updateMatrixWorld();
      frustums[f].setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, views[f].copy(camera.matrixWorldInverse)));
    });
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
    if (boxes) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.enable(gl.POLYGON_OFFSET_FILL); }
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
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.disable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.flush();
    return asked;
  }
  async function answers(asked: Ask[]) {
    if (asked.length) while (!gl.getQueryParameter(asked.at(-1)!.query, gl.QUERY_RESULT_AVAILABLE)) await breathe();
    return asked.filter(({ query }) => { spare.push(query); return gl.getQueryParameter(query, gl.QUERY_RESULT); }).map(({ meshes }) => meshes);
  }

  /** Tells whether any of some boxes shows from a spot behind the scenery, `without` some of its chunks. */
  function behind(rooms: T.Box3[], without: Uint8Array) {
    const walls = solid.flatMap((hides, i) => (hides ? [i] : []));
    const draw = packed.boxes(rooms);
    const corner = new T.Vector4();
    const crop = new T.Matrix4();
    /** The part of a picture that some boxes are in, up to the far side of the last one. */
    function part(f: number, view: T.Matrix4, boxes: number[]) {
      both.multiplyMatrices(camera.projectionMatrix, view);
      let [left, right, low, high, far] = [1, -1, 1, -1, -1];
      for (const box of boxes) for (let k = 0; k < 8; k++) {
        const { min, max } = rooms[box];
        corner.set(k & 1 ? max.x + 0.02 : min.x - 0.02, k & 2 ? max.y + 0.02 : min.y - 0.02, k & 4 ? max.z + 0.02 : min.z - 0.02, 1).applyMatrix4(both);
        // A box that reaches behind the eye can be anywhere in the picture.
        if (corner.w < camera.near) { [left, right, low, high] = [-1, 1, -1, 1]; continue; }
        const [x, y, z] = corner.divideScalar(corner.w).toArray();
        [left, right, low, high, far] = [Math.min(left, x), Math.max(right, x), Math.min(low, y), Math.max(high, y), Math.max(far, z)];
      }
      const pixel = (at: number, more: number) => T.MathUtils.clamp(Math.floor(((at + 1) / 2) * SIZE) + more, 0, SIZE);
      const [x0, x1, y0, y1] = [pixel(left, -1), pixel(right, 2), pixel(low, -1), pixel(high, 2)];
      const [l, r, b, t] = [x0, x1, y0, y1].map((at) => (at / SIZE) * 2 - 1);
      const deep = 2 / (far + 1);
      crop.set(2 / (r - l), 0, 0, (l + r) / (l - r), 0, 2 / (t - b), 0, (b + t) / (b - t), 0, 0, deep, 1 - deep * far, 0, 0, 0, 1);
      return { f, boxes, at: [f * SIZE + x0, y0, x1 - x0, y1 - y0] as const, frustum: new T.Frustum().setFromProjectionMatrix(crop.multiply(both)) };
    }
    return async (desk: Desk, from: T.Vector3, some: number[]) => {
      if (some.some((box) => rooms[box].distanceToPoint(from) < 0.4)) return true;
      turnTo(desk, from);
      const parts = faces.flatMap((_, f) => {
        const boxes = some.filter((box) => desk.frustums[f].intersectsBox(rooms[box]));
        return boxes.length ? [part(f, desk.views[f], boxes)] : [];
      });
      packed.aim(desk.sight, from, faces.map((_, f) => parts.find((part) => part.f === f)?.frustum), without);
      gl.bindFramebuffer(gl.FRAMEBUFFER, desk.frame);
      gl.enable(gl.SCISSOR_TEST);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
      for (const { f, at } of parts) {
        gl.scissor(...at);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        face(desk, f);
        packed.draw(desk.sight, walls, f);
      }
      gl.depthMask(false);
      gl.cullFace(gl.FRONT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      const query = spare.pop() ?? gl.createQuery()!;
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, query);
      for (const { f, at, boxes } of parts) {
        gl.scissor(...at);
        face(desk, f);
        draw(boxes);
      }
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.flush();
      return (await answers([{ query, meshes: [] }])).length > 0;
    };
  }

  const start = performance.now();
  const seconds = () => `${((performance.now() - start) / 1000).toFixed(0)} s`;
  let todo = states;
  if (known) {
    const lists = new Int32Array(await (await fetch("/lists")).arrayBuffer());
    const change = compare(known, shapes);
    const without = new Uint8Array(layers.chunks.length);
    for (const { mesh, piece } of change.come) without[layers.parts[layers.ownParts[mesh] + piece].chunk] = 1;
    const shows = behind([...change.gone, ...change.come].map(({ room }) => new T.Box3(new T.Vector3(...room), new T.Vector3(...room.slice(3)))), without);
    todo = await renew(states, lists, known, shapes, change, desks.map((desk) => (from, some) => shows(desk, from, some)));
    console.log(`${change.gone.length} pieces of scenery are gone and ${change.come.length} are new, ${seconds()}`);
  }
  console.log(`${todo.length} of ${states.length} cells to bake`);
  const queue = looksFrom(todo);
  let next = 0;
  await Promise.all(desks.map(async (desk) => {
    while (next < queue.length) {
      const { from, cells } = queue[next++];
      const here = next;
      turnTo(desk, from);
      packed.aim(desk.sight, from, desk.frustums);
      // Only what some cell around here does not draw yet can still change a list.
      const open = (i: number) => cells.some(({ drawn }) => !(drawn[i >>> 5] & (1 << (i & 31))));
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
      for (const i of shown) { lately[i] = 1; for (const { drawn } of cells) drawn[i >>> 5] |= 1 << (i & 31); }
      if (here % 5000 === 0) console.log(`${here} of ${queue.length} viewpoints, ${seconds()}`);
    }
  }));
  const out = new Int32Array(2 + states.length * (words + 1));
  out.set([stampOf(printsOf(shapes)), words]);
  const rest = scenery.length % 32 ? (1 << (scenery.length % 32)) - 1 : -1;
  states.forEach(({ key, drawn }, n) => {
    const at = 2 + n * (words + 1);
    out[at] = key;
    drawn.forEach((word, k) => (out[at + 1 + k] = ~word & (k === words - 1 ? rest : -1)));
  });
  if (gl.getError() !== gl.NO_ERROR) throw new Error("The graphics card gave up");
  await fetch("/save", { method: "POST", body: out });
  return JSON.stringify(shapes);
}
Object.assign(window, { bake });
