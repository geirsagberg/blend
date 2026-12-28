// The scenery in one buffer, cut into chunks that each get the detail their own distance asks for.
import * as T from "three";
import { REACHES } from "../../game/world/detail";

const VERTEX = `#version 300 es
in vec3 position; uniform mat4 lens, view; void main() { gl_Position = lens * (view * vec4(position, 1.)); }`;
const FRAGMENT = `#version 300 es
void main() {}`;
/** Pieces of one mesh within squares of this many meters stay together. */
const BLOCK = 32;

/** The copies and merged pieces that a mesh is made of, as the corners where each begins. */
function pieces(mesh: T.Mesh) {
  const count = mesh.geometry.getAttribute("position").count;
  if (mesh instanceof T.InstancedMesh) return Array.from({ length: mesh.count + 1 }, (_, i) => i * count);
  // Every merged piece has a number of its own on all its corners.
  const own = mesh.geometry.getAttribute("aOne");
  const starts = [0];
  if (own) for (let i = 1; i < count; i++) if (own.getX(i) !== own.getX(i - 1)) starts.push(i);
  return [...starts, count];
}

export function pack(gl: WebGL2RenderingContext, scenery: T.Mesh[], versions: Iterable<void>) {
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

  const chunks: { room: T.Box3 }[] = [];
  /** Where the chunks of each mesh begin. */
  const own: number[] = [];
  /** For every corner of a mesh, which of its chunks it is in. */
  const homes = scenery.map((mesh, i) => {
    own.push(chunks.length);
    const starts = pieces(mesh);
    const home = new Uint32Array(starts.at(-1)!);
    const known = new Map<string, number>();
    for (let k = 0; k + 1 < starts.length; k++) {
      const room = new T.Box3();
      for (let j = starts[k]; j < starts[k + 1]; j++) room.expandByPoint(point.fromArray(positions, (firsts[i] + j) * 3));
      room.getCenter(point);
      const key = `${Math.floor(point.x / BLOCK)},${Math.floor(point.z / BLOCK)}`;
      let chunk = known.get(key);
      if (chunk === undefined) { known.set(key, (chunk = chunks.length)); chunks.push({ room: new T.Box3() }); }
      chunks[chunk].room.union(room);
      home.fill(chunk, starts[k], starts[k + 1]);
    }
    return home;
  });
  own.push(chunks.length);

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

  // A box around every chunk, a finger wider, to see cheaply that nothing of it shows.
  const crates = new Float32Array(chunks.length * 24);
  const sides = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  const crateList = new Uint32Array(chunks.length * 36);
  const boxBegin = used * 4;
  chunks.forEach(({ room: { min, max } }, c) => {
    for (let k = 0; k < 8; k++) crates.set([k & 1 ? max.x + 0.01 : min.x - 0.01, k & 2 ? max.y + 0.01 : min.y - 0.01, k & 4 ? max.z + 0.01 : min.z - 0.01], (c * 8 + k) * 3);
    crateList.set(sides.map((k) => corners + c * 8 + k), c * 36);
  });
  used += crateList.length;
  lists.push(crateList);

  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, positions.byteLength + crates.byteLength, gl.STATIC_DRAW);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
  gl.bufferSubData(gl.ARRAY_BUFFER, positions.byteLength, crates);
  const slot = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, used * 4, gl.STATIC_DRAW);
  let at = 0;
  for (const list of lists) { gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, at, list); at += list.byteLength; }

  const spheres = scenery.map((mesh) => {
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    return ((mesh as T.InstancedMesh).boundingSphere ?? mesh.geometry.boundingSphere!).clone().applyMatrix4(mesh.matrixWorld);
  });
  const [lens, view] = [gl.getUniformLocation(program, "lens"), gl.getUniformLocation(program, "view")];
  const [starts, lengths] = [new Int32Array(chunks.length), new Int32Array(chunks.length)];
  const chunkRooms = new Float64Array(chunks.flatMap(({ room: { min, max } }) => [...min.toArray(), ...max.toArray()]));
  const reaches = REACHES.map((from) => from * from);
  /** How far off a box is, squared. */
  function away(c: number, { x, y, z }: T.Vector3) {
    const all = chunkRooms, at = c * 6;
    const dx = Math.max(all[at] - x, 0, x - all[at + 3]), dy = Math.max(all[at + 1] - y, 0, y - all[at + 4]), dz = Math.max(all[at + 2] - z, 0, z - all[at + 5]);
    return dx * dx + dy * dy + dz * dz;
  }
  return {
    spheres,
    /** Room for what one spot can see: the detail of every chunk, a bit for each direction it can show in, and the meshes the eye is inside. */
    sight: () => ({ now: new Int32Array(chunks.length), facing: new Uint8Array(chunks.length), inside: new Uint8Array(scenery.length) }),
    aim({ now, facing, inside }: Sight, from: T.Vector3, frustums: T.Frustum[]) {
      const planes = frustums.map(({ planes }) => planes.map(({ normal: { x, y, z }, constant }) => [x, y, z, constant]));
      for (let i = 0; i < scenery.length; i++) {
        const shown = scenery[i].visible;
        inside[i] = 0;
        for (let c = own[i]; c < own[i + 1]; c++) {
          facing[c] = 0;
          if (!shown) continue;
          const at = c * 6;
          const far = away(c, from);
          if (far < 0.1) inside[i] = 1;
          let level = levels - 1;
          while (far < reaches[level]) level--;
          now[c] = c * levels + level;
          for (let f = 0; f < 6; f++) {
            let within = 1;
            for (const [x, y, z, d] of planes[f]) if (x * chunkRooms[x > 0 ? at + 3 : at] + y * chunkRooms[y > 0 ? at + 4 : at + 1] + z * chunkRooms[z > 0 ? at + 5 : at + 2] + d < 0) { within = 0; break; }
            facing[c] |= within << f;
          }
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
  };
}
export type Sight = { now: Int32Array; facing: Uint8Array; inside: Uint8Array };
