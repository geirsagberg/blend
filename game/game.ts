// One running game: movement at a fixed step, and the picture and sound that follow it.
import * as THREE from "three";
import { createBody } from "./body/body";
import { PULSES, SHAFTS } from "./look/light";
import { paint, shared } from "./look/paint";
import { Painter } from "./look/painter";
import { Head } from "./movement/camera";
import { type Event, FEEL, type Input, type Player, STEP, createPlayer, step } from "./movement/player";
import { FIRST_CAR, STEAM, carVelocity, solids } from "./world/level";
import { buildWorld, random } from "./world/scene";

const { smoothstep } = THREE.MathUtils;

/** Seconds ahead that the steam feels Pim coming. */
const FORESIGHT = 1.7;
/** Pom looks for this long before the steam moves. */
const HUNCH = 0.2;
/** Seconds until a falling Pim meets the steam. */
function timeToSteam(p: Player, height: number) {
  if (p.grounded || p.rope || p.vault) return 99;
  return (p.velocity.y + Math.sqrt(p.velocity.y ** 2 + 2 * FEEL.gravity * height)) / FEEL.gravity;
}
function nearestCar(point: THREE.Vector3) {
  let best = FIRST_CAR;
  for (let i = FIRST_CAR; i < solids.length; i++) if (solids[i].center.distanceToSquared(point) < solids[best].center.distanceToSquared(point)) best = i;
  return best;
}

export async function createGame(canvas: HTMLCanvasElement) {
  const painter = new Painter(canvas);
  const [city, pim] = await Promise.all([buildWorld(), createBody()]);
  const air = wind();
  city.world.add(...pim.line, air.mesh);
  const eye = new THREE.PerspectiveCamera(70, 1, 0.12, 3000);
  eye.layers.enable(1);
  eye.rotation.order = "YXZ";
  const armsEye = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
  const player = createPlayer();
  const head = new Head();
  head.step(player, STEP);
  const before = { position: head.position.clone(), roll: 0, fov: 70 };
  let input: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
  let spare = 0;
  let ring = 0;
  let pierced = 99;
  let noticed = 0;
  /** Where the steam opens for Pim. */
  const opening = new THREE.Vector3(0, STEAM, 0);
  let wasAbove = true;

  const pulse = (at: THREE.Vector3, power: number, hue: number) => {
    shared.uPulse.value[ring].set(at.x, at.y, at.z, 0);
    shared.uRing.value[ring].set(power, hue);
    ring = (ring + 1) % PULSES;
  };
  /** Pim's moves run out through the city as rings of colour. */
  const echo = (event: Event) => {
    if (event.kind === "step" && event.speed > 7) pulse(player.position, 0.16, 1.2);
    if (event.kind === "land") pulse(player.position, Math.min(1, 0.25 + event.impact * 0.035), 2.6);
    if (event.kind === "hook") pulse(event.point, 1, 3.4);
    if (event.kind === "vault") pulse(event.hand, 0.4, 0.8);
  };

  return {
    player,
    head,
    resize(width: number, height: number) {
      painter.resize(width, height);
      eye.aspect = armsEye.aspect = width / height;
      armsEye.updateProjectionMatrix();
    },
    /** Moves the game on by real time and draws it. `play` is asked for input before every step. Returns what happened. */
    frame(elapsed: number, play: (player: Player) => Input, draw = true) {
      const events: Event[] = [];
      spare = Math.min(spare + elapsed, 0.1);
      while (spare >= STEP) {
        spare -= STEP;
        before.position.copy(head.position);
        before.roll = head.roll;
        before.fov = head.fov;
        input = play(player);
        step(player, input);
        head.step(player, STEP);
        events.push(...player.events);
        if (player.events.some((e) => e.kind === "respawn")) before.position.copy(head.position);
      }
      events.forEach(echo);
      if (!draw) return events;
      for (const p of shared.uPulse.value) p.w += elapsed;

      const t = spare / STEP;
      eye.position.lerpVectors(before.position, head.position, t);
      eye.rotation.set(input.pitch, input.yaw, before.roll + (head.roll - before.roll) * t);
      eye.fov = before.fov + (head.fov - before.fov) * t;
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();

      const above = eye.position.y > STEAM;
      if (above !== wasAbove) {
        pierced = 0;
        if (painter.pierce.z < 0.2) {
          opening.set(eye.position.x, STEAM, eye.position.z);
          painter.pierce.w = 3;
        }
        pulse(new THREE.Vector3(eye.position.x, STEAM, eye.position.z), 1, 4.5);
      }
      wasAbove = above;
      pierced += elapsed;
      // On the way down the steam draws aside where Pim will fall through. Behind them it closes.
      const falls = above ? timeToSteam(player, eye.position.y - STEAM) : 99;
      const ahead = falls < FORESIGHT;
      noticed = ahead ? noticed + elapsed : 0;
      const hole = painter.pierce;
      if (ahead) {
        opening.copy(eye.position).addScaledVector(player.velocity, falls).setY(STEAM);
        if (noticed > HUNCH) hole.z = Math.min(1, hole.z + elapsed * 2.5);
        hole.w += (4 + 11 * (1 - falls / FORESIGHT) - hole.w) * Math.min(1, elapsed * 6);
      } else {
        hole.z = above ? Math.max(0, hole.z - elapsed) : 1 - smoothstep(pierced, 0.8, 3.5);
        hole.w += elapsed * 2;
      }
      hole.x = opening.x;
      hole.y = opening.z;

      shared.uTime.value = player.time + spare;
      shared.uDeep.value = smoothstep(STEAM + 0.8 - eye.position.y, 0, 1.6);
      city.update(player.time + t * STEP - STEP, eye.position, player.velocity.length(), hole.z > 0);
      shared.uShaft.value[SHAFTS - 1].set(hole.x, hole.y, Math.max(1, hole.w * 0.8), hole.z);
      air.update(player.velocity, eye.position);
      pim.update(player, head, events, eye, armsEye, Math.max(elapsed, 1e-4), ahead && noticed < 0.9 ? opening : null);
      carVelocity(nearestCar(eye.position), eye.position, painter.carried).multiplyScalar(elapsed);
      painter.render(city.world, eye, pim.body, pim.arms, armsEye, elapsed);
      return events;
    },
  };
}

/** Streaks in the air that only show at speed, always along the way Pim is moving. */
function wind() {
  const count = 70;
  const size = 34;
  const roll = random(77);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), paint("wind"), count);
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  const seeds = Array.from({ length: count }, () => new THREE.Vector3(roll(), roll(), roll()).multiplyScalar(size));
  const matrix = new THREE.Matrix4();
  const wrap = (x: number) => ((x % size) + size) % size - size / 2;
  return {
    mesh,
    update(velocity: THREE.Vector3, eye: THREE.Vector3) {
      const speed = velocity.length();
      const show = smoothstep(speed, 13, 32);
      mesh.visible = show > 0.01;
      if (!mesh.visible) return;
      const along = velocity.clone().divideScalar(speed);
      seeds.forEach((seed, i) => {
        const at = new THREE.Vector3(wrap(seed.x - eye.x), wrap(seed.y - eye.y), wrap(seed.z - eye.z));
        const off = at.clone().addScaledVector(along, -at.dot(along));
        const near = off.length();
        // Nothing crosses right in front of the eyes.
        const width = near < 3.2 ? 0 : 0.022 + 0.05 * ((i * 0.37) % 1);
        const face = off.divideScalar(near || 1);
        matrix.makeBasis(along.clone().multiplyScalar((1.5 + 5 * ((i * 0.61) % 1)) * show), face.clone().cross(along).multiplyScalar(width * show), face).setPosition(at.add(eye));
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
