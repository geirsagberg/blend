// Draws the ordinary houses: their fronts and hipped roofs, and the models on them, merged so that they cost few draws.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paint } from "../look/paint";
import { lures } from "../look/surfaces";
import { type Front, dressing, fronts, leads, props, slopes } from "./houses";
import { boxGeometry, load } from "./models";
import { stoneGeometry } from "./stones";
import { type Near, boxPrint, madeFrom, placePrint, printOf } from "./visibility";

/** What shapes the skyline. The rest is too small to see from afar, or to cast a shadow that anyone notices. */
const BIG = new Set(["house-tank", "house-stack", "house-chimney", "house-chimney-row", "house-hut", "yard-arch"]);
/** Parts are drawn together in squares, `wide` on the map, and only when the eye is within `reach` of one. */
const SIZES = { entry: { wide: 28, reach: 22 }, small: { wide: 70, reach: 37 }, big: { wide: 140, reach: 160 }, yard: { wide: 60, reach: 70 } };
type Size = keyof typeof SIZES;

/** Houses are closed, so the backs of their walls are never drawn. */
const outside = (surface: string) => Object.assign(paint(surface, { catch: lures(surface) }), { side: THREE.FrontSide, shadowSide: THREE.DoubleSide });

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

/** Every model and ledge in its place, with one mesh for each material and square of the map. */
async function drawParts() {
  const names = [...new Set(props.map(({ name }) => name.split("/")[0]))];
  const models = new Map(await Promise.all(names.map(async (name) => [name, await load(name)] as const)));
  const parts = new Map<string, { geometry: THREE.BufferGeometry; print: number }[]>();
  const add = (surface: string, size: Size, x: number, z: number, geometry: THREE.BufferGeometry, print: number) => {
    const { wide } = SIZES[size];
    const key = [surface, size, Math.round(x / wide), Math.round(z / wide)].join("/");
    const known = parts.get(key);
    if (known) known.push({ geometry, print });
    else parts.set(key, [{ geometry, print }]);
  };
  for (const { name, place } of props) {
    const [kind, bricks] = name.split("/");
    const model = models.get(kind)!;
    model.updateMatrixWorld(true);
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const made = (node.material as THREE.Material).name;
      const matrix = place.clone().multiply(node.matrixWorld);
      const geometry = (node.geometry as THREE.BufferGeometry).clone().applyMatrix4(matrix);
      add(bricks && (made === "brick" || made.startsWith("door_")) ? bricks : made, kind.startsWith("entry-") ? "entry" : BIG.has(kind) ? "big" : kind.startsWith("yard-") ? "yard" : "small", place.elements[12], place.elements[14], geometry, placePrint(printOf(node.geometry), matrix.elements));
    });
  }
  for (const box of dressing) add(box.surface, "small", box.center.x, box.center.z, box.worn === undefined ? boxGeometry(box) : stoneGeometry(box, box.worn), boxPrint(box));
  const materials = new Map<string, THREE.Material>();
  return [...parts].map(([key, all]) => {
    const [surface, size] = key.split("/");
    if (!materials.has(surface)) materials.set(surface, outside(surface));
    const prints = all.map(({ geometry, print }) => [geometry.getAttribute("position").count, print]);
    const made = new THREE.Mesh(madeFrom(mergeGeometries(all.map(({ geometry }) => geometry)), (add) => { for (const [corners, print] of prints) add(corners, print); }), materials.get(surface));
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
