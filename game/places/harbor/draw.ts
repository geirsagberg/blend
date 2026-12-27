// The sand of the harbor and the weed on its banks.
import * as THREE from "three";
import { detailed } from "../../world/detail";
import { scatter } from "../../world/models";
import { paint } from "../../look/paint";
import { WATER, orchardLine } from "../../world/level";
import { matrixAt, random } from "../../world/place";
import type { Drawing } from "../place";
import { BASIN, SKIFFS, sandAt } from "./harbor";

export async function drawHarbor(): Promise<Drawing> {
  const [x0, x1, z0, z1] = BASIN;
  const [wide, deep] = [x1 - x0, z1 - z0];
  const sand = new THREE.PlaneGeometry(wide, deep, Math.round(wide * 1.5), Math.round(deep * 1.5)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const at = sand.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setY(i, sandAt(at.getX(i), at.getZ(i)));
  sand.computeVertexNormals();

  // Weed grows where the banks stand proud, in clumps.
  const roll = random(17);
  const spots: number[] = [];
  for (let i = 0; i < 26000; i++) {
    const [x, z] = [x0 + roll() * wide, z1 - roll() * 100];
    const patch = Math.sin(x * 0.21 + 1.8 * Math.sin(z * 0.19)) * Math.sin(z * 0.33 + 1.2 * Math.sin(x * 0.13)) + 0.35 * Math.sin(x * 0.9 + z * 1.3);
    const y = sandAt(x, z);
    if (patch < 0.62 - (x > 14 ? 0.2 : 0) || y < WATER + 0.12) continue;
    // Each plant is a few wet straps that lie the way the ebb left them.
    const [turn, size] = [0.6 + Math.sin(x * 0.4) + (roll() - 0.5) * 1.6, 0.35 + roll() * 0.65];
    for (let k = 0; k < 9; k++) {
      let [px, pz, way] = [x, z, turn + (roll() - 0.5) * 1.5];
      const [bend, half, high] = [(roll() - 0.5) * 1.1, 0.007 + roll() * 0.012, roll() * 0.05];
      let last: number[] | undefined;
      for (let s = 0; s <= 4; s++) {
        const w = half * (s === 4 ? 0.35 : 1 + 0.5 * (s % 2));
        const [sx, sz] = [Math.sin(way) * w, -Math.cos(way) * w];
        const top = Math.max(sandAt(px, pz), sandAt(px + sx, pz + sz), sandAt(px - sx, pz - sz)) + 0.012 + high * Math.sin((s / 4) * Math.PI);
        const edge = [px + sx, top, pz + sz, px - sx, top - 0.008, pz - sz];
        if (last) spots.push(...last.slice(0, 3), ...last.slice(3), ...edge.slice(0, 3), ...last.slice(3), ...edge.slice(3), ...edge.slice(0, 3));
        last = edge;
        px += Math.cos(way) * size / 4;
        pz += Math.sin(way) * size / 4;
        way += bend / 2 + (roll() - 0.5) * 0.5;
      }
    }
  }
  const weed = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  weed.computeVertexNormals();

  // The last stretch of the cable that carries the crates is as thick and bright as the one Pom rides.
  const { crates } = orchardLine;
  const ropes = Array.from({ length: 200 }, (_, i) => crates.at((i / 199) * crates.length, new THREE.Vector3())).filter((p) => p.z < -353);
  const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropes), 80, 0.065, 6);

  const world = new THREE.Group();
  const [flats, wrack] = ([[sand, "sand"], [weed, "wrack"], [rope, "rail"]] as const).map(([geometry, name]) => {
    const mesh = new THREE.Mesh(geometry, paint(name));
    mesh.receiveShadow = true;
    world.add(mesh);
    return mesh;
  });
  const suit = detailed([flats]);
  const banks = new THREE.Box3().setFromObject(wrack);
  const places = SKIFFS.map((x) => matrixAt({ x, y: WATER, z: -459 }));
  const [boats, sail] = await Promise.all([scatter("harbor-skiff", places), scatter("harbor-sail", [places[1]])]);
  world.add(boats.group, sail.group);
  boats.stay(.2);
  sail.stay(.2);
  const berth = new THREE.Vector3(48, WATER, -459);
  return { world, update(time, eye) {
    suit(eye);
    wrack.visible = banks.distanceToPoint(eye) < 90;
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
