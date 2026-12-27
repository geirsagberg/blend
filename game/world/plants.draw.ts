// Fine branches share the distant trees' roots. Ground cover grows on the triangles Pim sees.
import * as THREE from "three";
import { paint } from "../look/paint";
import { overlap } from "../movement/overlap";
import { hillPlant, gardenPlant, plantings } from "./plantings";
import { fromBranch, MOUTHS, type Box } from "./level";
import { partsOf } from "./models";
import { matrixAt, noise, random } from "./place";
import { FIRST_CAR, near, solids } from "./solids";

const normal = new THREE.Vector3();
function clear(point: THREE.Vector3, obstacles: Box[]) {
  const { x, z } = point;
  return fromBranch(x, z) > 4 && !MOUTHS.some(({ at }) => at.distanceToSquared(point) < 144)
    && !obstacles.some((box) => overlap(box, point, 0.55, normal) > 0);
}

function groundCover(world: THREE.Scene) {
  const land: THREE.BufferGeometry[] = [];
  world.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const first = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (first.name !== "slope") return;
    const geometry = mesh.geometry;
    geometry.computeBoundingBox();
    land.push(geometry);
  });
  const center = new THREE.Vector3(Infinity, 0, 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), point = new THREE.Vector3(), up = new THREE.Vector3();
  const grass: THREE.Matrix4[] = [], stones: THREE.Matrix4[] = [], herbs: THREE.Matrix4[] = [];
  function update(eye: THREE.Vector3) {
    if (center.distanceToSquared(eye) < 16) return false;
    center.copy(eye);
    grass.length = stones.length = herbs.length = 0;
    for (const terrain of land) {
      if (terrain.boundingBox!.distanceToPoint(eye) > 19) continue;
      const positions = terrain.getAttribute("position"), index = terrain.index!;
      const end = terrain.groups[0]?.count ?? index.count;
      for (let i = 0; i < end; i += 3) {
        a.fromBufferAttribute(positions, index.getX(i));
        if (a.distanceToSquared(eye) > 36 ** 2) continue;
        b.fromBufferAttribute(positions, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(positions, index.getX(i + 2)).sub(a);
        up.crossVectors(b, c);
        const roll = random(i + Math.floor(a.x * 731 + a.z * 419));
        // The cross product gives twice the area projected onto the ground.
        const count = Math.floor(Math.abs(up.y) * 2.6 + roll());
        const hollow = 1 - terrain.getAttribute("uv").getX(index.getX(i));
        up.normalize();
        const reach = Math.max(b.length(), c.length()) + 0.55;
        if (!count || a.distanceToSquared(eye) > (19 + reach) ** 2) continue;
        const obstacles = near(a.x, a.z, a.x, a.z, reach)
          .filter((i) => i < FIRST_CAR && solids[i].surface !== "hillside" && solids[i].surface !== "rock")
          .map((i) => solids[i]).filter((box) => overlap(box, a, reach, normal) > 0);
        for (let k = 0; k < count; k++) {
          const u = Math.sqrt(roll()), v = roll() * u;
          point.copy(a).addScaledVector(b, u - v).addScaledVector(c, v);
          const patch = noise(point.x * 0.46, point.z * 0.29) * 0.65 + noise(point.x * 2, point.z * 2) * 0.35;
          const rock = up.y < 0.69 || roll() < 0.04 + 0.38 * hollow ** 2 + Math.max(0, 0.82 - up.y);
          const keep = roll() < (rock ? 0.41 : THREE.MathUtils.smoothstep(patch, 0.39, 0.69));
          const scale = (0.42 + roll() ** 2 * 0.96) * (rock && up.y > 0.69 ? 0.48 : 1);
          const turn = roll() * 6.28;
          if (!keep || point.distanceToSquared(eye) > 19 ** 2 || !clear(point, obstacles)) continue;
          (rock ? stones : k % 5 ? grass : herbs).push(matrixAt({ ...point, scale, turn }));
        }
      }
    }
    return true;
  }
  return { grass, stones, herbs, update };
}

export async function drawPlants(world: THREE.Scene) {
  const cover = groundCover(world);
  const group = new THREE.Group();
  const lens = new THREE.Matrix4(), frustum = new THREE.Frustum(), room = new THREE.Sphere(), matrix = new THREE.Matrix4();
  async function stand(name: string, places: THREE.Matrix4[], coverSurface?: string) {
    const { parts } = await partsOf(name);
    const bounds = new THREE.Box3();
    const close = gardenPlant.test(name) ? parts.filter(({ surface }) => surface.startsWith("close_")) : parts;
    const meshes = close.map(({ geometry, local, surface }) => {
      geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox!.clone().applyMatrix4(local));
      const material = coverSurface ? paint(coverSurface, { cover: true }) : paint(surface.replace(/^close_/, ""), { sprout: true });
      const mesh = new THREE.InstancedMesh(geometry, material, coverSurface ? 4096 : places.length);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
      return { mesh, local };
    });
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const nearby: THREE.Matrix4[] = coverSurface ? places : [];
    return (eye: THREE.Vector3, moved: boolean) => {
      if (moved && !coverSurface) {
        nearby.length = 0;
        for (const place of places) {
          room.copy(sphere).applyMatrix4(place);
          if (room.center.distanceToSquared(eye) < (48 + room.radius) ** 2) nearby.push(place);
        }
      }
      let count = 0;
      for (const place of nearby) {
        room.copy(sphere).applyMatrix4(place);
        if (room.center.distanceToSquared(eye) > ((coverSurface ? 14 : 44) + room.radius) ** 2 || !frustum.intersectsSphere(room)) continue;
        for (const { mesh, local } of meshes) mesh.setMatrixAt(count, matrix.multiplyMatrices(place, local));
        count++;
      }
      for (const { mesh } of meshes) {
        mesh.visible = count > 0;
        mesh.count = count;
        if (count) mesh.instanceMatrix.needsUpdate = true;
      }
    };
  }
  const stands = await Promise.all([
    ...[...plantings].filter(([name]) => hillPlant.test(name)).map(([name, places]) => stand(name + "-near", places)),
    ...[...plantings].filter(([name]) => gardenPlant.test(name)).map(([name, places]) => stand(name, places)),
    stand("undergrowth", cover.grass, "straw"),
    stand("shale", cover.stones, "gravel"),
    stand("rosette", cover.herbs, "foliage"),
  ]);
  world.add(group);
  return (camera: THREE.Camera) => {
    const moved = cover.update(camera.position);
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const update of stands) update(camera.position, moved);
  };
}
