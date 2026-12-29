// The sand of the harbor and the weed on its banks.
import * as THREE from "three";
import { detailOf, detailsAt } from "../../world/detail";
import { fetchAsset } from "../../preload";
import { modelDetail, readDetail } from "../../world/model-detail";
import { sandShape } from "./sand";
import { scatter } from "../../world/models";
import { paint } from "../../look/paint";
import { WATER, orchardLine } from "../../world/level";
import { matrixAt, random } from "../../world/place";
import type { Drawing } from "../place";
import { BASIN, SKIFFS, sandAt } from "./harbor";

export async function drawHarbor(): Promise<Drawing> {
  const [x0, x1, , z1] = BASIN;
  const wide = x1 - x0;
  const detail = fetchAsset("./models/harbor-sand.bin").then((file) => file.arrayBuffer()).then((bytes) => readDetail(new Uint8Array(bytes)));

  // Weed grows where the banks stand proud, in clumps.
  const roll = random(17);
  let cap = 262144;
  let spots = new Float32Array(cap);
  let len = 0;
  const grow = (need: number) => {
    if (len + need <= cap) return;
    while (cap < len + need) cap *= 2;
    const next = new Float32Array(cap);
    next.set(spots);
    spots = next;
  };
  for (let i = 0; i < 26000; i++) {
    const x = x0 + roll() * wide, z = z1 - roll() * 100;
    const patch = Math.sin(x * 0.21 + 1.8 * Math.sin(z * 0.19)) * Math.sin(z * 0.33 + 1.2 * Math.sin(x * 0.13)) + 0.35 * Math.sin(x * 0.9 + z * 1.3);
    if (patch < 0.62 - (x > 14 ? 0.2 : 0)) continue;
    const y = sandAt(x, z);
    if (y < WATER + 0.12) continue;
    // Each plant is a few wet straps that lie the way the ebb left them.
    const turn = 0.6 + Math.sin(x * 0.4) + (roll() - 0.5) * 1.6, size = 0.35 + roll() * 0.65;
    grow(9 * 4 * 18);
    for (let k = 0; k < 9; k++) {
      let px = x, pz = z, way = turn + (roll() - 0.5) * 1.5;
      const bend = (roll() - 0.5) * 1.1, half = 0.007 + roll() * 0.012, high = roll() * 0.05;
      let lx0 = 0, ly0 = 0, lz0 = 0, lx1 = 0, ly1 = 0, lz1 = 0;
      for (let s = 0; s <= 4; s++) {
        const w = half * (s === 4 ? 0.35 : 1 + 0.5 * (s % 2));
        const sx = Math.sin(way) * w, sz = -Math.cos(way) * w;
        const top = Math.max(sandAt(px, pz), sandAt(px + sx, pz + sz), sandAt(px - sx, pz - sz)) + 0.012 + high * Math.sin((s / 4) * Math.PI);
        const ex0 = px + sx, ey0 = top, ez0 = pz + sz;
        const ex1 = px - sx, ey1 = top - 0.008, ez1 = pz - sz;
        if (s > 0) {
          spots[len++] = lx0; spots[len++] = ly0; spots[len++] = lz0;
          spots[len++] = lx1; spots[len++] = ly1; spots[len++] = lz1;
          spots[len++] = ex0; spots[len++] = ey0; spots[len++] = ez0;
          spots[len++] = lx1; spots[len++] = ly1; spots[len++] = lz1;
          spots[len++] = ex1; spots[len++] = ey1; spots[len++] = ez1;
          spots[len++] = ex0; spots[len++] = ey0; spots[len++] = ez0;
        }
        lx0 = ex0; ly0 = ey0; lz0 = ez0; lx1 = ex1; ly1 = ey1; lz1 = ez1;
        px += Math.cos(way) * size * 0.25;
        pz += Math.sin(way) * size * 0.25;
        way += bend * 0.5 + (roll() - 0.5) * 0.5;
      }
    }
  }
  const weed = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(spots.subarray(0, len), 3));
  weed.computeVertexNormals();

  // The last stretch of the cable that carries the crates is as thick and bright as the one Pom rides.
  const { crates } = orchardLine;
  const ropes = Array.from({ length: 200 }, (_, i) => crates.at((i / 199) * crates.length, new THREE.Vector3())).filter((p) => p.z < -353);
  const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropes), 80, 0.065, 6);

  const world = new THREE.Group();
  const [flats, wrack] = ([[modelDetail(sandShape(), await detail, "sand"), "sand"], [weed, "wrack"], [rope, "rail"]] as const).map(([geometry, name]) => {
    const mesh = new THREE.Mesh(geometry, paint(name));
    mesh.receiveShadow = true;
    world.add(mesh);
    return mesh;
  });
  const suit = detailsAt([detailOf(flats)]);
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
