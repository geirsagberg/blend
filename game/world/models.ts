import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paint } from "../look/paint";
import { lures } from "../look/surfaces";
import { type Piece, detailOf, detailsAt, merge, mergePieces } from "./detail";
import type { Loading } from "../loading";
import { fetchAsset, packedModel } from "../preload";
import type { Box } from "./level";
import { bakedIndices, modelDetail, readModelDetail, type ModelDetail } from "./model-detail";
import { impostored } from "./impostors";
import { hillPlant, gardenPlant } from "./plantings";
import { PLACES } from "../places";
import { type Near, boxPrint, madeFrom, placePrint, printOf } from "./visibility";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function loadModel(name: string) {
  const bytes = await packedModel(name);
  if (bytes) return loader.parseAsync(bytes, "./models/");
  return loader.loadAsync(`./models/${name}.glb`);
}
/** A hash of each model file, from `bakeModels`. */
let hashes: Promise<Record<string, number>> | undefined;
const hashOf = async (name: string) => (await (hashes ??= fetchAsset("./models/hashes.json").then((file) => file.json())))[name];
/** Says which file the shapes of a model are from. */
function fromFile(scene: THREE.Object3D, hash: number) {
  let part = 0;
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const print = hash ^ part++;
    madeFrom(node.geometry, (add) => add(node.geometry.getAttribute("position").count, print));
  });
  return scene;
}
export const load = async (name: string) => fromFile((await loadModel(name)).scene, await hashOf(name));

export const boxGeometry = ({ center, half, turn, cut }: Box) => {
  const box = new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2);
  if (!cut) return box.applyQuaternion(turn).translate(center.x, center.y, center.z);
  const position = box.getAttribute("position");
  const corner = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const { middle, across } = cut[position.getZ(i) > 0 ? 0 : 1];
    corner.copy(middle).addScaledVector(across, position.getX(i));
    position.setXYZ(i, corner.x, corner.y + position.getY(i), corner.z);
  }
  box.computeVertexNormals();
  return box;
};

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_BOX_POS = UNIT_BOX.getAttribute("position").array as Float32Array;
const UNIT_BOX_NORM = UNIT_BOX.getAttribute("normal").array as Float32Array;
const UNIT_BOX_UV = UNIT_BOX.getAttribute("uv").array as Float32Array;
const UNIT_BOX_IDX = UNIT_BOX.index!.array as Uint16Array;

export function writeBox(
  box: Box,
  posOut: Float32Array,
  normOut: Float32Array,
  uvOut: Float32Array,
  idxOut: Uint32Array,
  vertOff: number,
  idxOff: number,
) {
  if (box.cut) {
    const g = boxGeometry(box);
    posOut.set(g.getAttribute("position").array as Float32Array, vertOff * 3);
    normOut.set(g.getAttribute("normal").array as Float32Array, vertOff * 3);
    uvOut.set(g.getAttribute("uv").array as Float32Array, vertOff * 2);
    const idx = g.index!.array;
    for (let i = 0; i < 36; i++) idxOut[idxOff + i] = idx[i] + vertOff;
    return;
  }
  const { center, half, turn } = box;
  const cx = center.x, cy = center.y, cz = center.z;
  const sx = half.x * 2, sy = half.y * 2, sz = half.z * 2;
  const qx = turn.x, qy = turn.y, qz = turn.z, qw = turn.w;
  const pOff = vertOff * 3;
  if (qx === 0 && qy === 0 && qz === 0) {
    for (let i = 0; i < 72; i += 3) {
      posOut[pOff + i] = UNIT_BOX_POS[i] * sx + cx;
      posOut[pOff + i + 1] = UNIT_BOX_POS[i + 1] * sy + cy;
      posOut[pOff + i + 2] = UNIT_BOX_POS[i + 2] * sz + cz;
    }
    normOut.set(UNIT_BOX_NORM, pOff);
  } else {
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2;
    const yy = qy * y2, yz = qy * z2, zz = qz * z2;
    const wx = qw * x2, wy = qw * y2, wz = qw * z2;
    const m00 = 1 - (yy + zz), m01 = xy - wz, m02 = xz + wy;
    const m10 = xy + wz, m11 = 1 - (xx + zz), m12 = yz - wx;
    const m20 = xz - wy, m21 = yz + wx, m22 = 1 - (xx + yy);
    for (let i = 0; i < 72; i += 3) {
      const vx = UNIT_BOX_POS[i] * sx, vy = UNIT_BOX_POS[i + 1] * sy, vz = UNIT_BOX_POS[i + 2] * sz;
      posOut[pOff + i] = m00 * vx + m01 * vy + m02 * vz + cx;
      posOut[pOff + i + 1] = m10 * vx + m11 * vy + m12 * vz + cy;
      posOut[pOff + i + 2] = m20 * vx + m21 * vy + m22 * vz + cz;
      const nx = UNIT_BOX_NORM[i], ny = UNIT_BOX_NORM[i + 1], nz = UNIT_BOX_NORM[i + 2];
      normOut[pOff + i] = m00 * nx + m01 * ny + m02 * nz;
      normOut[pOff + i + 1] = m10 * nx + m11 * ny + m12 * nz;
      normOut[pOff + i + 2] = m20 * nx + m21 * ny + m22 * nz;
    }
  }
  uvOut.set(UNIT_BOX_UV, vertOff * 2);
  for (let i = 0; i < 36; i++) idxOut[idxOff + i] = UNIT_BOX_IDX[i] + vertOff;
}

export function boxesGeometry(boxes: Box[]) {
  const n = boxes.length;
  const pos = new Float32Array(n * 72);
  const norm = new Float32Array(n * 72);
  const uv = new Float32Array(n * 48);
  const idx = new Uint32Array(n * 36);
  for (let i = 0; i < n; i++) writeBox(boxes[i], pos, norm, uv, idx, i * 24, i * 36);
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(pos, 3))
    .setAttribute("normal", new THREE.BufferAttribute(norm, 3))
    .setAttribute("uv", new THREE.BufferAttribute(uv, 2))
    .setIndex(new THREE.BufferAttribute(idx, 1));
  return madeFrom(geometry, (add) => { for (const box of boxes) add(24, boxPrint(box)); });
}

/** Merged box geometry with positions and normals (skipping UVs) for the shadow map pass. */
export function boxesShadowGeometry(boxes: Box[]) {
  const n = boxes.length;
  const pos = new Float32Array(n * 72);
  const norm = new Float32Array(n * 72);
  const idx = new Uint32Array(n * 36);
  for (let b = 0; b < n; b++) {
    const box = boxes[b];
    const vertOff = b * 24, idxOff = b * 36;
    if (box.cut) {
      const g = boxGeometry(box);
      pos.set(g.getAttribute("position").array as Float32Array, vertOff * 3);
      norm.set(g.getAttribute("normal").array as Float32Array, vertOff * 3);
      const gi = g.index!.array;
      for (let i = 0; i < 36; i++) idx[idxOff + i] = gi[i] + vertOff;
      continue;
    }
    const { center, half, turn } = box;
    const cx = center.x, cy = center.y, cz = center.z;
    const sx = half.x * 2, sy = half.y * 2, sz = half.z * 2;
    const qx = turn.x, qy = turn.y, qz = turn.z, qw = turn.w;
    const pOff = vertOff * 3;
    if (qx === 0 && qy === 0 && qz === 0) {
      for (let i = 0; i < 72; i += 3) {
        pos[pOff + i] = UNIT_BOX_POS[i] * sx + cx;
        pos[pOff + i + 1] = UNIT_BOX_POS[i + 1] * sy + cy;
        pos[pOff + i + 2] = UNIT_BOX_POS[i + 2] * sz + cz;
      }
      norm.set(UNIT_BOX_NORM, pOff);
    } else {
      const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
      const xx = qx * x2, xy = qx * y2, xz = qx * z2;
      const yy = qy * y2, yz = qy * z2, zz = qz * z2;
      const wx = qw * x2, wy = qw * y2, wz = qw * z2;
      const m00 = 1 - (yy + zz), m01 = xy - wz, m02 = xz + wy;
      const m10 = xy + wz, m11 = 1 - (xx + zz), m12 = yz - wx;
      const m20 = xz - wy, m21 = yz + wx, m22 = 1 - (xx + yy);
      for (let i = 0; i < 72; i += 3) {
        const vx = UNIT_BOX_POS[i] * sx, vy = UNIT_BOX_POS[i + 1] * sy, vz = UNIT_BOX_POS[i + 2] * sz;
        pos[pOff + i] = m00 * vx + m01 * vy + m02 * vz + cx;
        pos[pOff + i + 1] = m10 * vx + m11 * vy + m12 * vz + cy;
        pos[pOff + i + 2] = m20 * vx + m21 * vy + m22 * vz + cz;
        const nx = UNIT_BOX_NORM[i], ny = UNIT_BOX_NORM[i + 1], nz = UNIT_BOX_NORM[i + 2];
        norm[pOff + i] = m00 * nx + m01 * ny + m02 * nz;
        norm[pOff + i + 1] = m10 * nx + m11 * ny + m12 * nz;
        norm[pOff + i + 2] = m20 * nx + m21 * ny + m22 * nz;
      }
    }
    for (let i = 0; i < 36; i++) idx[idxOff + i] = UNIT_BOX_IDX[i] + vertOff;
  }
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(pos, 3))
    .setAttribute("normal", new THREE.BufferAttribute(norm, 3))
    .setIndex(new THREE.BufferAttribute(idx, 1));
}

const CLOTH = new Set(["linen", "sheet_red", "awning", "awning_gold", "indigo", "coral", "teal_cloth", "purple", "cream"]);
/** Small trim, glass and hardware surfaces that sit inside or flush against solid walls and add no visible shadow. */
const SHADOW_SKIP = new Set(["amber", "amber_dim", "hearth", "hall", "night", "pane", "window", "brass", "flange", "mark", "collar", "oak_worn", "ashlar_wet", "door_red", "door_green", "door_blue", "door_tar", "door_gray", "ink", "lantern", "lamp"]);

/** Copies further apart than this are drawn separately, so that those out of view cost nothing. */
const CELL = 130;
/** Merged surfaces with fewer triangles than this across the whole city stay in one draw instead of splitting across cells. */
const SMALL_SURFACE = 6000;
/** Parts with fewer triangles than this in a cell are merged by surface. More would cost memory, and are drawn as instances. */
const FEW = 4000;
/** What only the sun sees. */
export const SHADOW_LAYER = 3;

export type Paint = { crown: boolean; flaps: boolean; catch: boolean; rides: boolean; own: boolean; warm: boolean };

export async function readModel(bytes: ArrayBuffer) {
  const [{ scene }, detail] = await Promise.all([loader.parseAsync(bytes, "./models/"), readModelDetail(bytes)]);
  const known = new Set<THREE.BufferGeometry>();
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || known.has(node.geometry)) return;
    modelDetail(node.geometry, detail, String(known.size));
    known.add(node.geometry);
  });
  return { scene, detail };
}

const files = new THREE.FileLoader().setResponseType("arraybuffer");
const loaded = new Map<string, Promise<Awaited<ReturnType<typeof readModel>>>>();
/** The parts of a model, each with its surface. A name such as `street-bay/plaster` swaps the brick for something else. */
export async function partsOf(variant: string, moves = false) {
  const [name] = variant.split("/");
  // Keep the bundled detail request apart from base-only GLBs that browsers may have cached.
  if (!loaded.has(name)) loaded.set(name, (async () => {
    const bytes = (await packedModel(name)) ?? (await files.loadAsync(`./models/${name}.glb?detail`) as ArrayBuffer);
    const model = await readModel(bytes);
    fromFile(model.scene, await hashOf(name));
    return model;
  })());
  return modelParts(variant, await loaded.get(name)!, moves);
}

export function modelParts(variant: string, { scene: model, detail }: Awaited<ReturnType<typeof readModel>>, moves = false) {
  const [name, wall] = variant.split("/");
  model.updateMatrixWorld(true);
  const parts: { geometry: THREE.BufferGeometry; local: THREE.Matrix4; surface: string; options: Paint }[] = [];
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const made = (node.material as THREE.Material).name;
    const swap = wall && (wall.startsWith("canvas_") ? made === "canvas_gold" : made === "brick");
    const surface = swap ? wall : made;
    const crown = (hillPlant.test(name) || gardenPlant.test(name)) && /^(canopy.*|leaf|pine|weir_leaf|weir_leaf_dark)$/.test(surface);
    const warm = !!node.geometry.getAttribute("color");
    if (warm && !node.geometry.getAttribute("aWarm")) attachWarm(node.geometry);
    const options = { crown, flaps: name.includes("washing") && CLOTH.has(surface), catch: lures(surface), rides: name.startsWith("train"), own: moves || surface === "pane" || surface === "window", warm };
    parts.push({ geometry: node.geometry, local: node.matrixWorld.clone(), surface, options });
  });
  return { name, parts, detail };
}

export const instances = (geometry: THREE.BufferGeometry, material: THREE.Material, places: THREE.Matrix4[], local: THREE.Matrix4) => {
  const mesh = new THREE.InstancedMesh(geometry, material, places.length);
  places.forEach((place, i) => mesh.setMatrixAt(i, place.clone().multiply(local)));
  mesh.computeBoundingSphere();
  return mesh;
};
const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ?? geometry.getAttribute("position")).count / 3;
/** Copies the red channel of glTF `COLOR_0` into a single-float `aWarm` attribute for baked warm bounce light. */
export function attachWarm(geometry: THREE.BufferGeometry) {
  const color = geometry.getAttribute("color");
  const count = geometry.getAttribute("position").count;
  const out = new Float32Array(count);
  if (color) for (let i = 0; i < count; i++) out[i] = color.getX(i);
  geometry.setAttribute("aWarm", new THREE.Float32BufferAttribute(out, 1));
  return geometry;
}

/** A copy of only the attributes in `keep`, moved into place. */
export function moved(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, keep: string[]) {
  const out = new THREE.BufferGeometry().setIndex(geometry.index ?? Array.from({ length: geometry.getAttribute("position").count }, (_, i) => i));
  for (const name of keep) out.setAttribute(name, geometry.getAttribute(name)?.clone() ?? new THREE.Float32BufferAttribute(geometry.getAttribute("position").count * (name === "aWarm" ? 1 : 2), name === "aWarm" ? 1 : 2));
  return out.applyMatrix4(matrix);
}

/** A model's parts joined in local space to cast one shadow. */
export function shadowShape(parts: ReturnType<typeof modelParts>["parts"], detail: ModelDetail, key: string) {
  let totalVerts = 0, totalIndices = 0;
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i].geometry;
    const count = g.getAttribute("position").count;
    totalVerts += count;
    totalIndices += g.index ? g.index.count : count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIndices);
  let vOff = 0, iOff = 0;
  for (let i = 0; i < parts.length; i++) {
    const { geometry, local } = parts[i];
    const srcPos = geometry.getAttribute("position");
    const count = srcPos.count;
    const e = local.elements;
    const e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], e12 = e[12], e13 = e[13], e14 = e[14];
    const pArr = srcPos instanceof THREE.BufferAttribute && !srcPos.normalized ? srcPos.array : null;
    for (let k = 0; k < count; k++) {
      const vx = pArr ? pArr[k * 3] : srcPos.getX(k);
      const vy = pArr ? pArr[k * 3 + 1] : srcPos.getY(k);
      const vz = pArr ? pArr[k * 3 + 2] : srcPos.getZ(k);
      const dst = (vOff + k) * 3;
      pos[dst] = e0 * vx + e4 * vy + e8 * vz + e12;
      pos[dst + 1] = e1 * vx + e5 * vy + e9 * vz + e13;
      pos[dst + 2] = e2 * vx + e6 * vy + e10 * vz + e14;
    }
    if (geometry.index) {
      const si = geometry.index.array;
      for (let k = 0; k < si.length; k++) idx[iOff++] = si[k] + vOff;
    } else {
      for (let k = 0; k < count; k++) idx[iOff++] = vOff + k;
    }
    vOff += count;
  }
  const merged = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(pos, 3))
    .setIndex(new THREE.BufferAttribute(idx, 1));
  return modelDetail(merged, detail, key);
}

/** Thin things throw a shadow from both sides. */
export const unseen = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** A mesh that throws a shadow and is never seen itself. One can stand in for many surfaces. */
export function shadowOf(mesh: THREE.Mesh) {
  mesh.material = unseen;
  mesh.layers.set(SHADOW_LAYER);
  mesh.castShadow = true;
  return mesh;
}

/** Everything that stands still, in as few draws as possible. `update` suits the detail to where the eye is. */
export const stillSpots = (spots: Map<string, THREE.Matrix4[]>, plants: Map<string, THREE.Matrix4[]>) =>
  new Map([...spots, ...plants].filter(([name]) => !name.startsWith("train-")));

/** The asset build walks the same models, in the same order, to bake their index lists. */
const liveModels: {
  partsOf: typeof partsOf;
  shade: (surface: string, options: Partial<Paint> & { merged?: boolean }) => THREE.Material;
  indices: typeof bakedIndices;
} = {
  partsOf,
  shade: paint,
  indices: bakedIndices,
};
export async function stand(spots: Map<string, THREE.Matrix4[]>, load: Loading, modelsFrom = liveModels) {
  const group = new THREE.Group();
  const fittings: { mesh: THREE.InstancedMesh; places: THREE.Matrix4[]; near: Near }[] = [];
  const merged = new Map<string, { surface: string; crown: boolean; catch: boolean; warm: boolean; pieces: Piece[]; triangles: number }>();
  const shadows = new Map<string, Piece[]>();
  await load.step("models");
  let fetched = 0;
  const models = await Promise.all([...spots].map(async ([variant, places]) => {
    const model = await modelsFrom.partsOf(variant);
    load.report?.("models", ++fetched / spots.size);
    return { variant, places, ...model };
  }));
  await load.step("placement");
  const placed = load.batch("placement", models.length);
  const { shade, indices } = modelsFrom;
  for (const [i, { variant, name, parts: all, places, detail }] of models.entries()) {
    const pause = placed(i);
    if (pause) await pause;
    // Impostors stand in for the crowns of some trees.
    const parts = all.filter(({ surface, options }) => !surface.startsWith("close_") && !(options.crown && impostored.has(name)));
    // Garden plants draw their close leaves separately. Bolts and rivets need no distant or shadow pass.
    if (!gardenPlant.test(name)) for (const { surface, geometry, local, options } of all) {
      if (!surface.startsWith("close_")) continue;
      const mesh = instances(geometry, shade(surface.slice(6), options), places, local);
      mesh.receiveShadow = true;
      mesh.name = variant;
      const at = places.map((place) => place.clone().multiply(local));
      const { center, radius } = geometry.boundingSphere!;
      // Some models are far larger than 40 m, and lie far from their own origin.
      const near: Near = { within: 40, around: at.map((matrix) => new THREE.Sphere(center.clone().applyMatrix4(matrix), radius * matrix.getMaxScaleOnAxis())) };
      mesh.userData.near = near;
      fittings.push({ mesh, places: at, near });
    }
    const cells = Map.groupBy(places, ({ elements }) => `${Math.round(elements[12] / CELL)},${Math.round(elements[14] / CELL)}`);
    // Shadows on the hillsides are too far away to see. The models of a place cast them everywhere, unless it says otherwise.
    const ofPlace = PLACES.some((place) => name.startsWith(`${place.name}-`));
    const shadowless = PLACES.some((place) => place.shadowless?.includes(name));
    const shadowParts = parts.filter(({ surface }) => !SHADOW_SKIP.has(surface));
    const whole = shadowParts.length ? shadowShape(shadowParts, detail, `shadow:${variant}`) : null;
    // Small parts that keep their own space (such as distant window panes) stay in one draw instead of one per cell.
    const wholeOwn = new Set<typeof parts[number]>();
    for (const part of parts) {
      if ((part.options.flaps || part.options.own) && triangles(part.geometry) * places.length <= FEW) {
        wholeOwn.add(part);
        const mesh = instances(part.geometry, shade(part.surface, part.options), places, part.local);
        mesh.name = variant;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    for (const [cell, here] of cells) {
      for (const part of parts) {
        if (wholeOwn.has(part)) continue;
        const { geometry, local, surface, options } = part;
        const count = triangles(geometry) * here.length;
        if (options.flaps || options.own || triangles(geometry) * (here.length - 1) > FEW || (here.length === 1 && count > 8000)) {
          const mesh = instances(geometry, shade(surface, options), here, local);
          mesh.name = variant;
          mesh.receiveShadow = true;
          group.add(mesh);
          continue;
        }
        const key = `${surface} ${cell} ${options.crown}`;
        const bucket = merged.get(key) ?? merged.set(key, { surface, crown: options.crown, catch: options.catch, warm: false, pieces: [], triangles: 0 }).get(key)!;
        if (options.warm) bucket.warm = true;
        for (const place of here) {
          const matrix = place.clone().multiply(local);
          bucket.pieces.push({ source: geometry, matrix });
        }
        bucket.triangles += count;
      }
      if (!whole || shadowless || !(ofPlace || (!name.startsWith("hill-") && cell.startsWith("0,")))) continue;
      if (triangles(whole) * (here.length - 1) > FEW) group.add(shadowOf(instances(whole, unseen, here, new THREE.Matrix4())));
      else {
        let list = shadows.get(cell);
        if (!list) shadows.set(cell, (list = []));
        for (const place of here) list.push({ source: whole, matrix: place });
      }
    }
  }
  const bySurface = Map.groupBy([...merged.values()], ({ surface, crown }) => `${surface} ${crown}`);
  for (const buckets of bySurface.values()) {
    const total = buckets.reduce((sum, bucket) => sum + bucket.triangles, 0);
    const lots = total <= SMALL_SURFACE
      ? [{ surface: buckets[0].surface, crown: buckets[0].crown, catch: buckets.some((b) => b.catch), warm: buckets.some((b) => b.warm), pieces: buckets.flatMap((b) => b.pieces) }]
      : buckets;
    for (const { surface, crown, catch: lures, warm, pieces } of lots) {
      const shape = madeFrom(mergePieces(pieces, warm, false), (add) => { for (const { source, matrix } of pieces) add(source.getAttribute("position").count, placePrint(printOf(source), matrix.elements)); });
      const mesh = new THREE.Mesh(shape, shade(surface, { crown, catch: lures, warm, merged: true }));
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  for (const pieces of shadows.values()) group.add(shadowOf(new THREE.Mesh(mergePieces(pieces, false, true))));
  await load.step("detail");
  const detailed = load.batch("detail", group.children.length);
  const details = [];
  for (const [i, mesh] of (group.children as THREE.Mesh[]).entries()) {
    const pause = detailed(i);
    if (pause) await pause;
    details.push(detailOf(mesh, indices));
  }
  const update = detailsAt(details);
  for (const { mesh } of fittings) group.add(mesh);
  return { group, update(eye: THREE.Vector3 | number) {
    update(eye);
    for (const { mesh, places, near: { within, around } } of fittings) {
      mesh.count = 0;
      places.forEach((at, i) => { if ((typeof eye === "number" ? eye : around[i].distanceToPoint(eye)) < within) mesh.setMatrixAt(mesh.count++, at); });
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
  } };
}

/** Copies of one model that move. They are placed again with `move`. */
export async function scatter(variant: string, places: THREE.Matrix4[]) {
  const group = new THREE.Group();
  const { parts } = await partsOf(variant, true);
  const meshes = parts.map(({ geometry, local, surface, options }) => {
    const mesh = instances(geometry, paint(surface, options), places, local);
    mesh.name = variant;
    mesh.castShadow = surface !== "comb_wire";
    mesh.receiveShadow = true;
    group.add(mesh);
    return { mesh, local };
  });
  const scratch = new THREE.Matrix4();
  let roams = true;
  const move = (i: number, place: THREE.Matrix4) => {
    for (const { mesh, local } of meshes) {
      if (roams) mesh.frustumCulled = false;
      mesh.setMatrixAt(i, scratch.multiplyMatrices(place, local));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  /** Promises that nothing moves further than `most` meters from where it is now, so that it costs nothing when it is out of view. */
  const stay = (most: number) => {
    roams = false;
    for (const { mesh } of meshes) {
      mesh.computeBoundingSphere();
      mesh.boundingSphere!.radius += most;
      mesh.frustumCulled = true;
    }
  };
  return { group, move, stay };
}
