import * as THREE from "three";
import { buildArms } from "./arms";
import { FPS, aim } from "./flight";
import { Painter } from "./look";
import { buildWorld } from "./world";

const [WIDTH, HEIGHT] = [1920, 1080];

async function start() {
  const painter = new Painter(WIDTH, HEIGHT);
  const { world, update } = await buildWorld();
  const { arms, cable, update: updateArms } = await buildArms();
  world.add(...cable);
  const eye = new THREE.PerspectiveCamera(70, WIDTH / HEIGHT, 0.25, 4000);
  eye.layers.enable(1);
  const armsEye = new THREE.PerspectiveCamera(62, WIDTH / HEIGHT, 0.02, 10);

  const draw = (t: number) => {
    aim(eye, t);
    eye.updateMatrixWorld();
    update(t);
    updateArms(t, eye, armsEye);
    return painter.render(world, eye, arms, armsEye, t);
  };

  /** Renders a run of frames and posts each one, in order, to the capture server. */
  return async (from: number, to: number, path: string) => {
    painter.forget();
    if (from > 0) draw((from - 1) / FPS);
    let sent = Promise.resolve();
    for (let frame = from; frame < to; frame++) {
      const pixels = draw(frame / FPS);
      await sent;
      sent = fetch(path, { method: "POST", body: pixels }).then(() => {});
    }
    await sent;
  };
}

declare global {
  interface Window {
    ready: Promise<(from: number, to: number, path: string) => Promise<void>>;
  }
}
window.ready = start();
