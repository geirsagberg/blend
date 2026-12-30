// Fine branches share the distant trees' roots. Ground cover grows on the triangles Pim sees.
import * as THREE from "three";
import { driftAt } from "../look/meadow";
import { paint } from "../look/paint";
import { thinned } from "./detail";
import { overlap } from "../movement/overlap";
import { city } from "./city";
import { hillPlant, gardenPlant } from "./plantings";
import { fromBranch, MOUTHS, type Box } from "./level";
import { partsOf } from "./models";
import { matrixAt, noise, random } from "./place";
import { FIRST_CAR, near, solids } from "./solids";

const normal = new THREE.Vector3(), sky = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3(), lying = new THREE.Matrix4();
const tilt = new THREE.Quaternion(), spin = new THREE.Quaternion();
function clear(point: THREE.Vector3, obstacles: Box[]) {
  const { x, z } = point;
  return fromBranch(x, z) > 4 && !MOUTHS.some(({ at }) => at.distanceToSquared(point) < 144)
    && !obstacles.some((box) => overlap(box, point, 0.55, normal) > 0);
}

/** How wide a square of ground cover is, and how far off the last of it shrinks to nothing (see COVER in `paint.ts`). */
const PLOT = 5, COVER_REACH = 17, TURF_REACH = 11;
const KINDS = ["grass", "herbs", "stones", "turf"] as const;
type Kind = (typeof KINDS)[number];
type Plot = { room: THREE.Sphere; at: Record<Kind, Float32Array> };

/** What grows on the land, square by square. A square is worked out once, when Pim comes near, and only one in each frame. */
function groundCover(world: THREE.Scene) {
  const plots = new Map<string, { triangles: { terrain: THREE.BufferGeometry; first: number }[]; room: THREE.Box3; grown?: Plot }>();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), point = new THREE.Vector3(), up = new THREE.Vector3();
  world.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const first = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (first.name !== "slope") return;
    const terrain: THREE.BufferGeometry = mesh.geometry;
    const positions = terrain.getAttribute("position"), index = terrain.index!;
    const end = terrain.groups[0]?.count ?? index.count;
    for (let i = 0; i < end; i += 3) {
      a.fromBufferAttribute(positions, index.getX(i));
      const key = `${Math.floor(a.x / PLOT)},${Math.floor(a.z / PLOT)}`;
      const plot = plots.get(key) ?? plots.set(key, { triangles: [], room: new THREE.Box3() }).get(key)!;
      plot.triangles.push({ terrain, first: i });
      for (const k of [0, 1, 2]) plot.room.expandByPoint(b.fromBufferAttribute(positions, index.getX(i + k)));
    }
  });

  function grow({ triangles, room }: { triangles: { terrain: THREE.BufferGeometry; first: number }[]; room: THREE.Box3 }): Plot {
    const found: Record<Kind, number[]> = { grass: [], herbs: [], stones: [], turf: [] };
    for (const { terrain, first: i } of triangles) {
      const positions = terrain.getAttribute("position"), index = terrain.index!;
      a.fromBufferAttribute(positions, index.getX(i));
      b.fromBufferAttribute(positions, index.getX(i + 1)).sub(a);
      c.fromBufferAttribute(positions, index.getX(i + 2)).sub(a);
      up.crossVectors(b, c);
      const roll = random(i + Math.floor(a.x * 731 + a.z * 419));
      // The cross product gives twice the area projected onto the ground.
      const area = Math.abs(up.y);
      const hollow = 1 - terrain.getAttribute("uv").getX(index.getX(i));
      up.normalize();
      // Nothing loose stays on a cliff.
      if (Math.abs(up.y) < 0.55) continue;
      const reach = Math.max(b.length(), c.length()) + 0.55;
      const obstacles = near(a.x, a.z, a.x, a.z, reach)
        .filter((i) => i < FIRST_CAR && solids[i].surface !== "hillside" && solids[i].surface !== "rock")
        .map((i) => solids[i]).filter((box) => overlap(box, a, reach, normal) > 0);
      // Little grows in the shade of the woods.
      const shade = terrain.getAttribute("uv").getY(index.getX(i)) * 2;
      const spot = () => {
        const u = Math.sqrt(roll()), v = roll() * u;
        point.copy(a).addScaledVector(b, u - v).addScaledVector(c, v);
        return driftAt(point.x, point.z) + 0.3 * (noise(point.x * 1.7, point.z * 1.7) - 0.5) - 0.3 * shade;
      };
      for (let k = Math.floor(area * 5 + roll()); k > 0; k--) {
        const drift = THREE.MathUtils.smoothstep(spot(), 0.4, 0.72);
        const rock = up.y < 0.69 || roll() < 0.02 + 0.16 * hollow ** 2 + Math.max(0, 0.82 - up.y);
        const keep = roll() < (rock ? 0.2 : 0.05 + 0.95 * drift);
        // Many small stones and few large ones. Grass stands tallest in the middle of a drift.
        const scale = rock ? 0.14 + 0.75 * roll() ** 5 : (0.5 + 0.65 * drift) * (0.75 + 0.5 * roll());
        const turn = roll() * 6.28;
        if (keep && clear(point, obstacles)) found[rock ? "stones" : k % 11 ? "grass" : "herbs"].push(...matrixAt({ ...point, scale, turn }).elements);
      }
      for (let k = Math.floor(area * 6 + roll()); k > 0; k--) {
        const drift = spot(), [thick, turn] = [roll(), roll() * 6.28];
        // Tall grass hides the ground under it.
        if (thick > THREE.MathUtils.smoothstep(drift, 0.05, 0.32) - 0.8 * THREE.MathUtils.smoothstep(drift, 0.5, 0.75) || !clear(point, obstacles)) continue;
        // Turf lies along the slope.
        lying.compose(point, tilt.setFromUnitVectors(sky, up).multiply(spin.setFromAxisAngle(sky, turn)), size.setScalar(0.8 + 0.6 * thick));
        found.turf.push(...lying.elements);
      }
    }
    const { grass, herbs, stones, turf } = found;
    return { room: room.getBoundingSphere(new THREE.Sphere()), at: { grass: new Float32Array(grass), herbs: new Float32Array(herbs), stones: new Float32Array(stones), turf: new Float32Array(turf) } };
  }

  const last = new THREE.Vector3(Infinity, 0, 0);
  const active: Plot[] = [];
  return (eye: THREE.Vector3) => {
    // After a jump to another place everything grows at once.
    let left = last.distanceToSquared(eye) > 100 ? Infinity : 1;
    last.copy(eye);
    active.length = 0;
    const [x, z] = [Math.floor(eye.x / PLOT), Math.floor(eye.z / PLOT)];
    for (let i = x - 4; i <= x + 4; i++) for (let k = z - 4; k <= z + 4; k++) {
      const plot = plots.get(`${i},${k}`);
      if (!plot) continue;
      const away = plot.room.distanceToPoint(eye);
      if (away > COVER_REACH + 5) continue;
      if (!plot.grown && left > 0) {
        plot.grown = grow(plot);
        left--;
      }
      if (plot.grown && away < COVER_REACH) active.push(plot.grown);
    }
    return active;
  };
}

/** Keeps `keep` out of every `of` 4-triangle leaf sprays in an indexed spray mesh. */
function thinSprays(geometry: THREE.BufferGeometry, keep: number, of: number) {
  const index = geometry.index!;
  const stride = 12; // 2 quads = 4 triangles = 12 indices per spray
  const sprays = Math.floor(index.count / stride);
  const kept: number[] = [];
  for (let i = 0; i < sprays; i++) {
    if (i % of >= keep) continue;
    const base = i * stride;
    for (let k = 0; k < stride; k++) kept.push(index.getX(base + k));
  }
  return Object.assign(new THREE.BufferGeometry(), { attributes: geometry.attributes, boundingBox: geometry.boundingBox, boundingSphere: geometry.boundingSphere }).setIndex(kept);
}

export async function drawPlants(world: THREE.Scene) {
  const cover = groundCover(world);
  const group = new THREE.Group();
  const lens = new THREE.Matrix4(), frustum = new THREE.Frustum(), room = new THREE.Sphere(), matrix = new THREE.Matrix4();
  /** One kind of ground cover: the squares in view, copied whole. */
  async function lay(name: string, kind: Kind, surface: string, reach = COVER_REACH) {
    const [{ geometry, local }] = (await partsOf(name)).parts;
    const shape = geometry.clone().applyMatrix4(local);
    // Thin blades would be bright on one side and black on the other.
    if (kind !== "stones") for (let i = 0, { normal } = shape.attributes; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
    const mesh = new THREE.InstancedMesh(shape, paint(surface, { cover: reach }), 8192);
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    let shown: Plot[] = [];
    return (seen: Plot[]) => {
      if (seen.length === shown.length && seen.every((plot, i) => plot === shown[i])) return;
      shown = seen;
      let count = 0;
      for (const { at } of seen) {
        const here = Math.min(at[kind].length / 16, 8192 - count);
        mesh.instanceMatrix.array.set(at[kind].subarray(0, here * 16), count * 16);
        count += here;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    };
  }
  async function stand(name: string, places: THREE.Matrix4[]) {
    const { parts } = await partsOf(name);
    const bounds = new THREE.Box3();
    const close = gardenPlant.test(name) ? parts.filter(({ surface }) => surface.startsWith("close_")) : parts;
    const meshes = close.map(({ geometry, local, surface }) => {
      geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox!.clone().applyMatrix4(local));
      const clean = surface.replace(/^close_/, "");
      const material = paint(clean, { sprout: true });
      const trunk = clean === "trunk";
      const solidMaterial = trunk ? paint(clean) : null;
      const spray = !trunk && (geometry.index?.count ?? 0) >= 720 && (geometry.index!.count % 12 === 0);
      const make = (shape: THREE.BufferGeometry, mat = material) => {
        const mesh = new THREE.InstancedMesh(shape, mat, places.length);
        // Solid trunks draw before leaf cards so Early-Z rejects occluded leaves behind them.
        if (trunk) mesh.renderOrder = -1;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        group.add(mesh);
        return mesh;
      };
      const mesh = make(geometry);
      const solid = solidMaterial ? make(geometry, solidMaterial) : null;
      const mid = trunk && (geometry.index?.count ?? 0) > 1200
        ? make(thinned(geometry, 1 / 16))
        : spray ? make(thinSprays(geometry, 2, 3)) : null;
      const far = trunk && (geometry.index?.count ?? 0) > 1200
        ? make(thinned(geometry, 1 / 8))
        : spray ? make(thinSprays(geometry, 1, 3)) : null;
      return { mesh, solid, mid, far, local, trunk };
    });
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const nearby: { place: THREE.Matrix4; d2: number }[] = [];
    return (eye: THREE.Vector3, moved: boolean) => {
      if (moved) {
        nearby.length = 0;
        for (const place of places) {
          room.copy(sphere).applyMatrix4(place);
          const d2 = room.center.distanceToSquared(eye);
          if (d2 < (48 + room.radius) ** 2) nearby.push({ place, d2 });
        }
        // Front-to-back order lets the depth prepass reject distant overlapping crowns in hardware.
        nearby.sort((a, b) => a.d2 - b.d2);
      }
      for (const { mesh, solid, mid, far } of meshes) {
        mesh.count = 0;
        if (solid) solid.count = 0;
        if (mid) mid.count = 0;
        if (far) far.count = 0;
      }
      for (const { place } of nearby) {
        room.copy(sphere).applyMatrix4(place);
        const dist = room.center.distanceTo(eye);
        const gap = dist - room.radius;
        if (gap > 41 || !frustum.intersectsSphere(room)) continue;
        for (const { mesh, solid, mid, far, local, trunk } of meshes) {
          const target = solid && dist + room.radius < 27
            ? solid
            : trunk
              ? (far && gap > 22 ? far : mid && gap > 10 ? mid : mesh)
              : (far && gap > 24 ? far : mid && gap > 12 ? mid : mesh);
          target.setMatrixAt(target.count++, matrix.multiplyMatrices(place, local));
        }
      }
      for (const { mesh, solid, mid, far } of meshes) {
        for (const one of [mesh, solid, mid, far]) {
          if (!one) continue;
          one.visible = one.count > 0;
          if (one.visible) one.instanceMatrix.needsUpdate = true;
        }
      }
    };
  }
  const stands = await Promise.all([
    ...[...city.plantings].filter(([name]) => hillPlant.test(name)).map(([name, places]) => stand(name + "-near", places)),
    ...[...city.plantings].filter(([name]) => gardenPlant.test(name)).map(([name, places]) => stand(name, places)),
  ]);
  const low = await Promise.all([lay("undergrowth", "grass", "straw"), lay("shale", "stones", "cliff"), lay("rosette", "herbs", "herb")]);
  const turf = await lay("turf", "turf", "turf", TURF_REACH);
  const center = new THREE.Vector3(Infinity, 0, 0);
  world.add(group);
  return {
    group,
    update(camera: THREE.Camera) {
      const moved = center.distanceToSquared(camera.position) >= 16;
      if (moved) center.copy(camera.position);
      frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const update of stands) update(camera.position, moved);
      const seen = cover(camera.position).filter(({ room }) => frustum.intersectsSphere(room));
      for (const update of low) update(seen);
      turf(seen.filter(({ room }) => room.center.distanceTo(camera.position) - room.radius < TURF_REACH));
    },
  };
}
