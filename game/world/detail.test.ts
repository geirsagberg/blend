import { expect, test } from "bun:test";
import * as THREE from "three";
import { detailed, merge } from "./detail";

const ball = () => new THREE.SphereGeometry(1, 48, 24);
const seen = (geometry: THREE.BufferGeometry, away: number) => {
  const mesh = new THREE.Mesh(geometry);
  detailed([mesh])(new THREE.Vector3(0, 0, away));
  return mesh.geometry.index!.count / 3;
};

test("a model is drawn in full up close and with fewer triangles further away", () => {
  const whole = seen(ball(), 5);
  expect(whole).toBe(ball().index!.count / 3);
  expect(seen(ball(), 80)).toBeLessThan(whole / 2);
  expect(seen(ball(), 500)).toBeLessThan(seen(ball(), 80));
});

test("loose leaves do not vanish from afar", () => {
  const leaves = merge(Array.from({ length: 40 }, (_, i) => {
    const source = new THREE.PlaneGeometry(0.1, 0.1);
    return { source, scale: 1, moved: source.clone().translate(i * 0.2, 0, 0) };
  }));
  expect(seen(leaves, 500)).toBe(80);
});

test("a merged mesh is as simple from afar as its pieces are", () => {
  const source = ball();
  const pair = merge([0, 5].map((x) => ({ source, scale: 1, moved: source.clone().translate(x, 0, 0) })));
  expect(seen(pair, 300)).toBe(seen(source, 300) * 2);
});
