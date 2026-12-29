// Draws the ordinary houses: their fronts and hipped roofs, and the models on them, merged so that they cost few draws.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paint } from "../look/paint";
import { lures } from "../look/surfaces";
import { type Front, dressing, fronts, leads, props, slopes } from "./houses";
import { load, writeBox } from "./models";
import { type Stone, stoneVertexCount, writeStone } from "./stones";
import { type Near, boxPrint, madeFrom, placePrint, printOf } from "./visibility";

/** What shapes the skyline. The rest is too small to see from afar, or to cast a shadow that anyone notices. */
const BIG = new Set(["house-tank", "house-stack", "house-chimney", "house-chimney-row", "house-hut", "yard-arch"]);
/** Parts are drawn together in squares, `wide` on the map, and only when the eye is within `reach` of one. */
const SIZES = { entry: { wide: 28, reach: 22 }, small: { wide: 70, reach: 37 }, big: { wide: 140, reach: 160 }, yard: { wide: 60, reach: 70 } };
type Size = keyof typeof SIZES;

/** Houses are closed, so the backs of their walls are never drawn. */
const outside = (surface: string) => paint(surface, { catch: lures(surface), frontSide: true });

/** Splits a flat outline into triangles that share its first corner. */
const fan = (count: number) => Array.from({ length: count - 2 }, (_, i) => [0, i + 1, i + 2]).flat();

function mesh(outlines: THREE.Vector3[][], surface: string, extra?: (geometry: THREE.BufferGeometry) => void) {
  const [position, normal, index]: number[][] = [[], [], []];
  for (const corners of outlines) {
    const first = position.length / 3;
    const out = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize();
    for (const corner of corners) {
      position.push(...corner);
      normal.push(...out);
    }
    index.push(...fan(corners.length).map((i) => first + i));
  }
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(position, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)).setIndex(index);
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  extra?.(geometry);
  const made = new THREE.Mesh(geometry, outside(surface));
  // Drawn before the rest of the city, the walls hide most of what stands behind them, which then costs nothing.
  made.renderOrder = -1;
  made.castShadow = made.receiveShadow = true;
  return made;
}

type BucketItem =
  | { kind: "mesh"; geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; verts: number; indices: number; print: number }
  | { kind: "box"; box: Stone; verts: number; indices: number; print: number }
  | { kind: "stone"; box: Stone; worn: number; verts: number; indices: number; print: number };

const normMat = new THREE.Matrix3();
/** Every model and ledge in its place, with one mesh for each material and square of the map. */
async function drawParts() {
  const names = [...new Set(props.map(({ name }) => name.split("/")[0]))];
  const models = new Map(await Promise.all(names.map(async (name) => [name, await load(name)] as const)));
  const modelMeshes = new Map<string, { geometry: THREE.BufferGeometry; matrixWorld: THREE.Matrix4; made: string; verts: number; indices: number; print: number }[]>();
  for (const [name, model] of models) {
    model.updateMatrixWorld(true);
    const list: { geometry: THREE.BufferGeometry; matrixWorld: THREE.Matrix4; made: string; verts: number; indices: number; print: number }[] = [];
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const g = node.geometry as THREE.BufferGeometry;
      const verts = g.getAttribute("position").count;
      list.push({ geometry: g, matrixWorld: node.matrixWorld, made: (node.material as THREE.Material).name, verts, indices: g.index ? g.index.count : verts, print: printOf(g) });
    });
    modelMeshes.set(name, list);
  }
  const parts = new Map<string, BucketItem[]>();
  const add = (surface: string, size: Size, x: number, z: number, item: BucketItem) => {
    const { wide } = SIZES[size];
    const key = `${surface}/${size}/${Math.round(x / wide)}/${Math.round(z / wide)}`;
    const known = parts.get(key);
    if (known) known.push(item);
    else parts.set(key, [item]);
  };
  for (const { name, place } of props) {
    const slash = name.indexOf("/");
    const kind = slash < 0 ? name : name.slice(0, slash);
    const bricks = slash < 0 ? "" : name.slice(slash + 1);
    const size: Size = kind.startsWith("entry-") ? "entry" : BIG.has(kind) ? "big" : kind.startsWith("yard-") ? "yard" : "small";
    const px = place.elements[12], pz = place.elements[14];
    for (const { geometry, matrixWorld, made, verts, indices, print } of modelMeshes.get(kind)!) {
      const matrix = place.clone().multiply(matrixWorld);
      add(bricks && (made === "brick" || made.startsWith("door_")) ? bricks : made, size, px, pz, { kind: "mesh", geometry, matrix, verts, indices, print: placePrint(print, matrix.elements) });
    }
  }
  for (let i = 0; i < dressing.length; i++) {
    const box = dressing[i];
    const print = boxPrint(box);
    if (box.worn === undefined) {
      add(box.surface, "small", box.center.x, box.center.z, { kind: "box", box, verts: 24, indices: 36, print });
    } else {
      const verts = stoneVertexCount(box);
      add(box.surface, "small", box.center.x, box.center.z, { kind: "stone", box, worn: box.worn, verts, indices: verts, print });
    }
  }
  return [...parts].map(([key, all]) => {
    const [surface, size] = key.split("/");
    let totalVerts = 0, totalIndices = 0;
    for (let i = 0; i < all.length; i++) {
      totalVerts += all[i].verts;
      totalIndices += all[i].indices;
    }
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const idx = new Uint32Array(totalIndices);
    let vOff = 0, iOff = 0;
    for (let i = 0; i < all.length; i++) {
      const item = all[i];
      if (item.kind === "box") {
        writeBox(item.box, pos, norm, uv, idx, vOff, iOff);
      } else if (item.kind === "stone") {
        writeStone(item.box, item.worn, pos, norm, idx, vOff, iOff);
      } else {
        const { geometry, matrix, verts } = item;
        const srcPos = geometry.getAttribute("position");
        const e = matrix.elements;
        const e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], e12 = e[12], e13 = e[13], e14 = e[14];
        const pArr = srcPos instanceof THREE.BufferAttribute && !srcPos.normalized ? srcPos.array : null;
        for (let k = 0; k < verts; k++) {
          const vx = pArr ? pArr[k * 3] : srcPos.getX(k);
          const vy = pArr ? pArr[k * 3 + 1] : srcPos.getY(k);
          const vz = pArr ? pArr[k * 3 + 2] : srcPos.getZ(k);
          const dst = (vOff + k) * 3;
          pos[dst] = e0 * vx + e4 * vy + e8 * vz + e12;
          pos[dst + 1] = e1 * vx + e5 * vy + e9 * vz + e13;
          pos[dst + 2] = e2 * vx + e6 * vy + e10 * vz + e14;
        }
        const srcNorm = geometry.getAttribute("normal");
        if (srcNorm) {
          normMat.getNormalMatrix(matrix);
          const ne = normMat.elements;
          const n0 = ne[0], n1 = ne[1], n2 = ne[2], n3 = ne[3], n4 = ne[4], n5 = ne[5], n6 = ne[6], n7 = ne[7], n8 = ne[8];
          const nArr = srcNorm instanceof THREE.BufferAttribute && !srcNorm.normalized ? srcNorm.array : null;
          for (let k = 0; k < verts; k++) {
            const nx = nArr ? nArr[k * 3] : srcNorm.getX(k);
            const ny = nArr ? nArr[k * 3 + 1] : srcNorm.getY(k);
            const nz = nArr ? nArr[k * 3 + 2] : srcNorm.getZ(k);
            let rx = n0 * nx + n3 * ny + n6 * nz;
            let ry = n1 * nx + n4 * ny + n7 * nz;
            let rz = n2 * nx + n5 * ny + n8 * nz;
            const len = Math.hypot(rx, ry, rz);
            if (len > 0) { rx /= len; ry /= len; rz /= len; }
            const dst = (vOff + k) * 3;
            norm[dst] = rx; norm[dst + 1] = ry; norm[dst + 2] = rz;
          }
        }
        const srcUv = geometry.getAttribute("uv");
        if (srcUv) {
          if (srcUv instanceof THREE.BufferAttribute && !srcUv.normalized && srcUv.array instanceof Float32Array && srcUv.array.length === verts * 2) {
            uv.set(srcUv.array, vOff * 2);
          } else {
            for (let k = 0; k < verts; k++) {
              uv[(vOff + k) * 2] = srcUv.getX(k);
              uv[(vOff + k) * 2 + 1] = srcUv.getY(k);
            }
          }
        }
        if (geometry.index) {
          const si = geometry.index.array;
          for (let k = 0; k < si.length; k++) idx[iOff + k] = si[k] + vOff;
        } else {
          for (let k = 0; k < verts; k++) idx[iOff + k] = vOff + k;
        }
      }
      vOff += item.verts;
      iOff += item.indices;
    }
    const geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.BufferAttribute(pos, 3))
      .setAttribute("normal", new THREE.BufferAttribute(norm, 3))
      .setAttribute("uv", new THREE.BufferAttribute(uv, 2))
      .setIndex(new THREE.BufferAttribute(idx, 1));
    const made = new THREE.Mesh(madeFrom(geometry, (add) => { for (const item of all) add(item.verts, item.print); }), outside(surface));
    made.geometry.computeBoundingBox();
    made.receiveShadow = true;
    const near: Near = { within: SIZES[size as Size].reach, around: [made.geometry.boundingBox!] };
    made.userData.near = near;
    return { part: made, size: size as Size, near };
  });
}

export async function drawHouses() {
  const each = (values: (front: Front, corner: number) => number[]) => new THREE.Float32BufferAttribute(fronts.flatMap((front) => front.corners.flatMap((_, i) => values(front, i))), 4);
  const walls = mesh(fronts.map(({ corners }) => corners), "house", (geometry) => {
    geometry.setAttribute("aFace", each(({ at, size }, i) => [...at[i], ...size]));
    geometry.setAttribute("aClosed", new THREE.Float32BufferAttribute(fronts.flatMap(({ corners, closed }) => corners.map(() => closed ?? 0)), 1));
    geometry.setAttribute("aHouse", each(({ front, seed, brick, awake }) => [front, seed, brick, awake]));
  });
  const parts = await drawParts();
  return {
    world: [walls, mesh(slopes, "slates"), mesh(leads.map(({ corners }) => corners), "leads", (geometry) => geometry.setAttribute("uv", new THREE.Float32BufferAttribute(leads.flatMap(({ at }) => at.flat()), 2))), ...parts.map(({ part }) => part)],
    update(eye: THREE.Vector3) {
      for (const { part, size, near: { within, around: [bounds] } } of parts) {
        const gap = bounds.distanceToPoint(eye);
        part.visible = gap < within;
        part.castShadow = size === "big" && gap < 80;
      }
    },
  };
}
