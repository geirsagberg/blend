// Gulls that circle the first terraces. Each beats its wings a few times and then glides.
import * as THREE from "three";
import { scatter } from "./models";
import { matrixAt, random } from "./place";

const COUNT = 40;
/** Where the wing joins the body, and where the hand joins the arm. */
const [SHOULDER, WRIST] = [new THREE.Vector3(0.045, 0.035, -0.02), new THREE.Vector3(0.4, 0, -0.05)];
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);

export async function drawBirds() {
  const roll = random(31);
  const birds = Array.from({ length: COUNT }, () => ({ x: (roll() - 0.5) * 40, y: (roll() - 0.5) * 9, z: roll() * 36, beat: roll() * 6 }));
  const still = (count: number) => Array.from({ length: count }, () => new THREE.Matrix4());
  const [bodies, wings, tips] = await Promise.all([scatter("bird-body", still(COUNT)), scatter("bird-wing", still(COUNT * 2)), scatter("bird-tip", still(COUNT * 2))]);
  const group = new THREE.Group().add(bodies.group, wings.group, tips.group);
  const [bird, side, wing, tip, bend] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  return {
    group,
    update(time: number) {
      const angle = time * 0.13;
      const spin = matrixAt({ x: -4 + Math.sin(angle) * 62, y: 60 + Math.sin(time * 0.3) * 5, z: -70 + Math.cos(angle) * 88, turn: angle + Math.PI / 2 });
      birds.forEach(({ x, y, z, beat }, i) => {
        const effort = THREE.MathUtils.smoothstep(Math.sin(time * 0.7 + beat * 5), -0.2, 0.4);
        const phase = time * 12 + beat;
        const drift = 0.8 * Math.sin(time * 0.5 + beat * 3);
        bird.multiplyMatrices(spin, matrixAt({ x: x + drift, y: y - 0.05 * effort * Math.sin(phase), z, scale: 1.25 }));
        bird.multiply(bend.makeRotationZ(0.22 + 0.25 * Math.cos(time * 0.5 + beat * 3)));
        bodies.move(i, bird);
        for (const s of [0, 1]) {
          side.copy(bird);
          if (s) side.multiply(MIRROR);
          wing.multiplyMatrices(side, bend.makeRotationZ(0.16 + effort * 0.48 * Math.sin(phase)).setPosition(SHOULDER));
          wings.move(i * 2 + s, wing);
          // The hand lags behind the arm, and hangs a little when the bird glides.
          tip.multiplyMatrices(wing, bend.makeRotationZ(-0.24 + effort * 0.42 * Math.sin(phase - 1.1)).setPosition(WRIST));
          tips.move(i * 2 + s, tip);
        }
      });
    },
  };
}
