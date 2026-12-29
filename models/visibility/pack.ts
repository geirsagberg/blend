// The scenery in one buffer, cut into chunks that each get the detail their own distance asks for.
import * as T from "three";
import { REACHES } from "../../game/world/detail";
import { fingerprint, startsOf } from "../../game/world/visibility";
import type { Shape } from "./changes";

const VERTEX = `#version 300 es
in vec3 position; uniform mat4 lens, view; void main() { gl_Position = lens * (view * vec4(position, 1.)); }`;
const FRAGMENT = `#version 300 es
void main() {}`;
/** Pieces of one mesh within squares of this many meters stay together. */
const BLOCK = 32;
/** The bake remembers the scenery in smaller cubes, so that a change is seen from fewer cells. */
const CUBE = 8;

/** The copies and merged pieces that a mesh is made of, as the corners where each begins, or nothing if they are not known. */
function pieces(mesh: T.Mesh) {
  const count = mesh.geometry.getAttribute("position").count;
  if (mesh instanceof T.InstancedMesh) return Array.from({ length: mesh.count + 1 }, (_, i) => i * count);
  // Every merged piece has a number of its own on all its corners.
  const own = mesh.geometry.getAttribute("aOne");
  const starts = own ? [0] : startsOf(mesh.geometry);
  if (own) for (let i = 1; i < count; i++) if (own.getX(i) !== own.getX(i - 1)) starts.push(i);
  return starts.length ? [...starts, count] : undefined;
}

/** `solid` says which meshes hide what is behind them. */
export function pack(scenery: T.Mesh[], solid: boolean[], versions: Iterable<void>) {
  // Corners, already in place.
  const matrices = scenery.map((mesh) => {
    mesh.updateWorldMatrix(true, false);
    if (!(mesh instanceof T.InstancedMesh)) return [mesh.matrixWorld];
    return Array.from({ length: mesh.count }, (_, i) => { const m = new T.Matrix4(); mesh.getMatrixAt(i, m); return m.premultiply(mesh.matrixWorld); });
  });
  let corners = 0;
  const firsts = scenery.map((mesh, i) => { const first = corners; corners += mesh.geometry.getAttribute("position").count * matrices[i].length; return first; });
  const positions = new Float32Array(corners * 3);
  const point = new T.Vector3();
  scenery.forEach((mesh, i) => {
    const from = mesh.geometry.getAttribute("position");
    let at = firsts[i] * 3;
    for (const matrix of matrices[i]) for (let j = 0; j < from.count; j++, at += 3) point.fromBufferAttribute(from, j).applyMatrix4(matrix).toArray(positions, at);
  });

  const chunks: { room: T.Box3; square: [x: number, z: number] }[] = [];
  /** What the bake remembers: the part of a chunk in one cube. */
  const parts: { chunk: number; room: T.Box3; print: number }[] = [];
  /** Where the chunks and the parts of each mesh begin. */
  const own: number[] = [], ownParts: number[] = [];
  const partOf = new Uint32Array(corners);
  /** For every corner of a mesh, which of its chunks it is in. A triangle is where its first corner is. */
  const homes = scenery.map((mesh, i) => {
    own.push(chunks.length);
    ownParts.push(parts.length);
    const starts = pieces(mesh);
    const home = new Uint32Array(starts?.at(-1) ?? mesh.geometry.getAttribute("position").count);
    const known = new Map<string, number>(), knownParts = new Map<string, number>();
    const put = (room: T.Box3, { x, y, z }: T.Vector3, from: number, to: number) => {
      const square: [number, number] = [Math.floor(x / BLOCK), Math.floor(z / BLOCK)];
      let chunk = known.get(square.join());
      if (chunk === undefined) { known.set(square.join(), (chunk = chunks.length)); chunks.push({ room: new T.Box3(), square }); }
      chunks[chunk].room.union(room);
      home.fill(chunk, from, to);
      const cube = [x, y, z].map((at) => Math.floor(at / CUBE)).join();
      let part = knownParts.get(cube);
      if (part === undefined) { knownParts.set(cube, (part = parts.length)); parts.push({ chunk, room: new T.Box3(), print: 0 }); }
      parts[part].room.union(room);
      partOf.fill(part, firsts[i] + from, firsts[i] + to);
    };
    const room = new T.Box3();
    const at = (corner: number) => point.fromArray(positions, (firsts[i] + corner) * 3);
    // The walls of the whole city are one mesh without pieces or levels of detail. It is cut triangle by triangle.
    if (!starts) {
      const list = mesh.geometry.index?.array ?? Uint32Array.from(home.keys());
      for (let j = 0; j < list.length; j += 3) {
        room.makeEmpty();
        for (let k = 0; k < 3; k++) room.expandByPoint(at(list[j + k]));
        put(room, at(list[j]), list[j], list[j] + 1);
      }
      return home;
    }
    for (let k = 0; k + 1 < starts.length; k++) {
      room.makeEmpty();
      for (let j = starts[k]; j < starts[k + 1]; j++) room.expandByPoint(at(j));
      put(room, room.getCenter(point), starts[k], starts[k + 1]);
    }
    return home;
  });
  own.push(chunks.length);
  ownParts.push(parts.length);
  scenery.forEach((mesh, i) => fingerprint(mesh, (corner, print) => {
    const part = parts[partOf[firsts[i] + corner]];
    part.print = (part.print + print) | 0;
  }));
  /** What else decides how a mesh hides and shows. All copies share their levels of detail, which follow from their average size. */
  const hows = scenery.map(({ castShadow }, i) => Number(solid[i]) * 2 + Number(castShadow));

  // Every chunk has a stretch of one long index list for each level of detail.
  const levels = REACHES.length;
  const begins = new Int32Array(chunks.length * levels), counts = new Int32Array(chunks.length * levels);
  const lists: Uint32Array[] = [];
  let used = 0, level = 0;
  const before: T.BufferGeometry[] = [];
  for (const _ of versions) {
    scenery.forEach(({ geometry }, i) => {
      const [from, to] = [own[i], own[i + 1]];
      if (geometry === before[i]) {
        for (let c = from; c < to; c++) { begins[c * levels + level] = begins[c * levels + level - 1]; counts[c * levels + level] = counts[c * levels + level - 1]; }
        return;
      }
      before[i] = geometry;
      const each = geometry.getAttribute("position").count;
      const list = geometry.index?.array ?? Uint32Array.from({ length: each }, (_, j) => j);
      const home = homes[i];
      if (scenery[i] instanceof T.InstancedMesh) for (const corner of list) hows[i] = Math.imul(hows[i] ^ corner, 16777619) ^ level;
      for (let n = 0; n < matrices[i].length; n++) for (let j = 0; j < list.length; j += 3) counts[home[n * each + list[j]] * levels + level] += 3;
      const next = new Int32Array(to - from);
      let length = 0;
      for (let c = from; c < to; c++) { next[c - from] = length; begins[c * levels + level] = (used + length) * 4; length += counts[c * levels + level]; }
      const out = new Uint32Array(length);
      matrices[i].forEach((matrix, n) => {
        const shift = n * each, flip = matrix.determinant() < 0 ? 1 : 0;
        for (let j = 0; j < list.length; j += 3) {
          const c = home[shift + list[j]] - from, at = next[c];
          next[c] += 3;
          out[at] = firsts[i] + shift + list[j];
          out[at + 1 + flip] = firsts[i] + shift + list[j + 1];
          out[at + 2 - flip] = firsts[i] + shift + list[j + 2];
        }
      });
      used += length;
      lists.push(out);
    });
    level++;
  }

  const spheres = scenery.map((mesh) => {
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    return ((mesh as T.InstancedMesh).boundingSphere ?? mesh.geometry.boundingSphere!).clone().applyMatrix4(mesh.matrixWorld);
  });
  return { scenery, positions, chunks, own, parts, ownParts, begins, counts, lists, used, hows, spheres };
}
export type Packed = ReturnType<typeof pack>;

/** What to remember of the scenery, so that the next bake can tell what has changed. */
export function shapesOf({ scenery, parts, ownParts, hows, spheres }: Packed): Shape[] {
  return scenery.map(({ userData }, i) => ({
    how: hows[i],
    sphere: [...spheres[i].center.toArray(), spheres[i].radius],
    near: userData.near && { within: userData.near.within, around: userData.near.around.map((room: T.Sphere | T.Box3) => (room instanceof T.Sphere ? [...room.center.toArray(), room.radius] : [...room.min.toArray(), ...room.max.toArray()])) },
    pieces: parts.slice(ownParts[i], ownParts[i + 1]).map(({ print, room: { min, max } }) => ({
      print,
      room: [...min.toArray().map((side) => Math.floor(side * 100) / 100), ...max.toArray().map((side) => Math.ceil(side * 100) / 100)],
    })),
  }));
}

/** The corners and triangles of boxes, a finger wider. They are wound inside out. */
function crates(rooms: ArrayLike<number>, count: number, first: number) {
  const corners = new Float32Array(count * 24), list = new Uint32Array(count * 36);
  const sides = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  for (let c = 0; c < count; c++) {
    for (let k = 0; k < 8; k++) for (const [n, bit] of [1, 2, 4].entries()) corners[(c * 8 + k) * 3 + n] = k & bit ? rooms[c * 6 + n + 3] + 0.01 : rooms[c * 6 + n] - 0.01;
    list.set(sides.map((k) => first + c * 8 + k), c * 36);
  }
  return { corners, list };
}

/** Puts the packed scenery on the graphics card. */
export function upload(gl: WebGL2RenderingContext, { scenery, positions, chunks, own, begins, counts, lists, used }: Packed) {
  const many = gl.getExtension("WEBGL_multi_draw")!;
  const program = gl.createProgram()!;
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const slot = gl.getAttribLocation(program, "position");
  const levels = REACHES.length;
  const chunkRooms = new Float64Array(chunks.flatMap(({ room: { min, max } }) => [...min.toArray(), ...max.toArray()]));

  /** Corners and triangle lists as one set of buffers. */
  function store(points: Float32Array[], indices: Uint32Array[]) {
    const bytes = (parts: { byteLength: number }[]) => parts.reduce((sum, { byteLength }) => sum + byteLength, 0);
    const array = gl.createVertexArray()!;
    gl.bindVertexArray(array);
    for (const [target, parts] of [[gl.ARRAY_BUFFER, points], [gl.ELEMENT_ARRAY_BUFFER, indices]] as const) {
      gl.bindBuffer(target, gl.createBuffer());
      gl.bufferData(target, bytes(parts), gl.STATIC_DRAW);
      let at = 0;
      for (const part of parts) { gl.bufferSubData(target, at, part); at += part.byteLength; }
    }
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0);
    return array;
  }
  // Boxes around the chunks, to see cheaply that nothing of one shows.
  const around = crates(chunkRooms, chunks.length, positions.length / 3);
  const boxBegin = used * 4;
  const city = store([positions, around.corners], [...lists, around.list]);

  const [lens, view] = [gl.getUniformLocation(program, "lens"), gl.getUniformLocation(program, "view")];
  const [starts, lengths] = [new Int32Array(chunks.length), new Int32Array(chunks.length)];
  const squares = Int32Array.from(chunks.flatMap(({ square }) => square));
  const reaches = REACHES.map((from) => from * from);
  /** How far off a box is, squared. */
  function away(c: number, { x, y, z }: T.Vector3) {
    const all = chunkRooms, at = c * 6;
    const dx = Math.max(all[at] - x, 0, x - all[at + 3]), dy = Math.max(all[at + 1] - y, 0, y - all[at + 4]), dz = Math.max(all[at + 2] - z, 0, z - all[at + 5]);
    return dx * dx + dy * dy + dz * dz;
  }
  return {
    /** Room for what one spot can see: the detail of every chunk, a bit for each direction it can show in, and the meshes the eye is inside. */
    sight: () => ({ now: new Int32Array(chunks.length), facing: new Uint8Array(chunks.length), inside: new Uint8Array(scenery.length) }),
    /** `without` leaves chunks out. */
    aim({ now, facing, inside }: Sight, from: T.Vector3, frustums: (T.Frustum | undefined)[], without?: Uint8Array) {
      const planes = frustums.map((frustum) => frustum && Float64Array.from(frustum.planes.flatMap(({ normal: { x, y, z }, constant }) => [x, y, z, constant])));
      for (let i = 0; i < scenery.length; i++) {
        const shown = scenery[i].visible;
        inside[i] = 0;
        for (let c = own[i]; c < own[i + 1]; c++) {
          facing[c] = 0;
          if (!shown || without?.[c]) continue;
          const at = c * 6;
          for (let f = 0; f < 6; f++) {
            const sides = planes[f];
            if (!sides) continue;
            let p = 0;
            while (p < 24 && sides[p] * chunkRooms[sides[p] > 0 ? at + 3 : at] + sides[p + 1] * chunkRooms[sides[p + 1] > 0 ? at + 4 : at + 1] + sides[p + 2] * chunkRooms[sides[p + 2] > 0 ? at + 5 : at + 2] + sides[p + 3] >= 0) p += 4;
            if (p === 24) facing[c] |= 1 << f;
          }
          if (!facing[c]) continue;
          if (away(c, from) < 0.1) inside[i] = 1;
          // The square decides the detail and not what is in it, so that a change next to something leaves it as it was.
          const x = squares[c * 2] * BLOCK, z = squares[c * 2 + 1] * BLOCK;
          const dx = Math.max(x - from.x, 0, from.x - x - BLOCK), dz = Math.max(z - from.z, 0, from.z - z - BLOCK);
          let level = levels - 1;
          while (dx * dx + dz * dz < reaches[level]) level--;
          now[c] = c * levels + level;
        }
      }
    },
    lens: (matrix: T.Matrix4) => gl.uniformMatrix4fv(lens, false, matrix.elements),
    look: (matrix: T.Matrix4) => gl.uniformMatrix4fv(view, false, matrix.elements),
    /** The directions that any of these meshes show in, as bits. */
    facing({ facing }: Sight, meshes: number[]) {
      let all = 0;
      for (const i of meshes) for (let c = own[i]; c < own[i + 1]; c++) all |= facing[c];
      return all;
    },
    draw({ now, facing }: Sight, meshes: number[], face: number, boxes = false) {
      let n = 0;
      for (const i of meshes) for (let c = own[i]; c < own[i + 1]; c++) {
        if (!(facing[c] & (1 << face))) continue;
        starts[n] = boxes ? boxBegin + c * 144 : begins[now[c]];
        lengths[n] = boxes ? 36 : counts[now[c]];
        if (lengths[n]) n++;
      }
      if (n) many.multiDrawElementsWEBGL(gl.TRIANGLES, lengths, 0, gl.UNSIGNED_INT, starts, 0, n);
    },
    /** Boxes that are not around the chunks of this scenery, drawn by their numbers. */
    boxes(rooms: T.Box3[]) {
      const { corners, list } = crates(rooms.flatMap(({ min, max }) => [...min.toArray(), ...max.toArray()]), rooms.length, 0);
      const array = store([corners], [list]);
      gl.bindVertexArray(city);
      const [starts, lengths] = [new Int32Array(rooms.length), new Int32Array(rooms.length).fill(36)];
      return (some: number[]) => {
        gl.bindVertexArray(array);
        some.forEach((box, n) => (starts[n] = box * 144));
        many.multiDrawElementsWEBGL(gl.TRIANGLES, lengths, 0, gl.UNSIGNED_INT, starts, 0, some.length);
        gl.bindVertexArray(city);
      };
    },
  };
}
export type Sight = { now: Int32Array; facing: Uint8Array; inside: Uint8Array };
