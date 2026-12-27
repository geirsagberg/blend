// The sand of the harbor and the weed on its banks.
import * as THREE from "three";
import { scatter } from "../../world/models";
import { paint } from "../../look/paint";
import { WATER, orchardLine } from "../../world/level";
import { matrixAt, random } from "../../world/place";
import type { Drawing } from "../place";
import { BASIN, SKIFFS, sandAt } from "./harbor";

export async function drawHarbor(): Promise<Drawing> {
  const [x0, x1, z0, z1] = BASIN;
  const [wide, deep] = [x1 - x0, z1 - z0];
  const sand = new THREE.PlaneGeometry(wide, deep, wide, deep).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const at = sand.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setY(i, sandAt(at.getX(i), at.getZ(i)));
  sand.computeVertexNormals();

  // Weed grows where the banks stand proud, in clumps of narrow blades.
  const roll = random(17);
  const spots: number[] = [];
  for (let i = 0; i < 26000; i++) {
    const [x, z] = [x0 + roll() * wide, z1 - roll() * 100];
    const patch = Math.sin(x * 0.21 + 1.8 * Math.sin(z * 0.19)) * Math.sin(z * 0.33 + 1.2 * Math.sin(x * 0.13)) + 0.35 * Math.sin(x * 0.9 + z * 1.3);
    const y = sandAt(x, z);
    if (patch < 0.62 - (x > 14 ? 0.2 : 0) || y < WATER + 0.12) continue;
    const [turn, size, lean] = [roll() * 6.3, 0.4 + roll() * 0.7, 0.25 + roll() * 0.5];
    const [cx, cz] = [Math.cos(turn) * size, Math.sin(turn) * size];
    const [a, b] = [[x - cx, z - cz], [x + cx, z + cz]];
    const [tx, tz, ty] = [-cz * lean * 2, cx * lean * 2, 0.12 + roll() * 0.36];
    const corners = [[a[0], y - 0.04, a[1]], [b[0], y - 0.04, b[1]], [b[0] + tx, y + ty, b[1] + tz], [a[0] + tx, y + ty, a[1] + tz]];
    for (const k of [0, 1, 2, 0, 2, 3]) spots.push(...corners[k]);
  }
  const weed = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  weed.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: spots.length / 18 }, () => [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]).flat(), 2));
  weed.computeVertexNormals();

  // The last stretch of the cable that carries the crates is as thick and bright as the one Pom rides.
  const { crates } = orchardLine;
  const ropes = Array.from({ length: 200 }, (_, i) => crates.at((i / 199) * crates.length, new THREE.Vector3())).filter((p) => p.z < -353);
  const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropes), 80, 0.065, 6);

  const world = new THREE.Group();
  for (const [geometry, name] of [[sand, "sand"], [weed, "weed"], [rope, "rail"]] as const) {
    const mesh = new THREE.Mesh(geometry, paint(name));
    mesh.receiveShadow = true;
    world.add(mesh);
  }
  const places = SKIFFS.map((x) => matrixAt({ x, y: WATER, z: -459 }));
  const [boats, sail] = await Promise.all([scatter("harbor-skiff", places), scatter("harbor-sail", [places[1]])]);
  world.add(boats.group, sail.group);
  boats.stay(.2);
  sail.stay(.2);
  const berth = new THREE.Vector3(48, WATER, -459);
  return { world, update(time, eye) {
    const near = eye.distanceToSquared(berth) < 160 ** 2;
    boats.group.visible = sail.group.visible = near;
    if (!near) return;
    places.forEach((place, i) => {
      const phase = time * 1.3 + SKIFFS[i];
      place.makeRotationX(.034 * Math.sin(phase)).setPosition(SKIFFS[i], WATER + .034 * Math.cos(phase * .84), -459);
      boats.move(i, place);
      if (i === 1) sail.move(0, place);
    });
  } };
}
