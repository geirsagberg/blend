// One running game: movement at a fixed step, and the picture and sound that follow it.
import * as THREE from "three";
import { createBody } from "./body/body";
import { drifting } from "./look/drift";
import { FOLIAGE_LAYER, LATE_LAYER, shared, texturesLoaded } from "./look/paint";
import { Painter } from "./look/painter";
import { hover, lift } from "./free-float";
import { startup } from "./loading";
import { releasePreload, startDeferredPreload } from "./preload";
import { moodAt } from "./look/mood";
import type { WeatherName } from "./look/weather";
import { Head } from "./movement/camera";
import { type WeatherKey, createSky, forecast, press } from "./movement/forecast";
import { raycast } from "./movement/solid";
import { type Event, FEEL, type Input, type Player, STEP, createPlayer, step } from "./movement/player";
import { STEAM } from "./world/level";
import { random } from "./world/place";
import { buildWorld } from "./world/scene";
import { FIRST_CAR, velocityOn, solids } from "./world/solids";

const { smoothstep } = THREE.MathUtils;

/** Seconds ahead that the steam feels Pim coming. */
const FORESIGHT = 1.7;
/** Pom looks for this long before the steam moves. */
const HUNCH = 0.2;
/** Seconds until a falling Pim meets the steam. */
function timeToSteam(p: Player, height: number) {
  if (p.grounded || p.rope || p.vault || p.climb) return 99;
  return (p.velocity.y + Math.sqrt(p.velocity.y ** 2 + 2 * FEEL.gravity * height)) / FEEL.gravity;
}
function nearestCar(point: THREE.Vector3) {
  let best = FIRST_CAR;
  for (let i = FIRST_CAR; i < solids.length; i++) if (solids[i].center.distanceToSquared(point) < solids[best].center.distanceToSquared(point)) best = i;
  return best;
}

/** The weather changes along the route, unless one is named to `keep`. */
export async function createGame(canvas: HTMLCanvasElement, keep?: WeatherName, start?: THREE.Vector3, load = startup()) {
  const [city, pim] = await Promise.all([buildWorld(load), createBody()]);
  releasePreload();
  const air = wind();
  city.world.add(...pim.line, pim.arms, pim.body);
  city.air.add(air.mesh);
  // The arms are drawn in front of the body, and the body in front of the world.
  [pim.arms, pim.body].forEach((part, layer) => {
    part.matrixAutoUpdate = false;
    part.traverse((node) => {
      if (node instanceof THREE.Mesh) node.material.userData.uLayer.value = layer;
    });
  });
  for (const part of pim.line) part.traverse((node) => node.layers.set(0));
  const painter = new Painter(canvas, city.world, city.air, city.ahead);
  const eye = new THREE.PerspectiveCamera(70, 1, 0.12, 3000);
  eye.rotation.order = "YXZ";
  const armsEye = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
  const player = createPlayer(start, keep);
  const head = new Head();
  head.step(player, STEP);
  const before = { position: head.position.clone(), roll: 0, fov: 70 };
  let input: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
  let floating = false;
  let fixedFov: number | undefined;
  let spare = 0;
  let pierced = 99;
  let noticed = 0;
  /** Where the steam opens for Pim. */
  const opening = new THREE.Vector3(0, STEAM, 0);
  let wasAbove = true;
  const caster = new THREE.Raycaster();
  caster.layers.enable(FOLIAGE_LAYER);
  caster.layers.enable(LATE_LAYER);

  await load.step("textures");
  await texturesLoaded();
  const { from, to, blend } = forecast(player.sky);
  await painter.prepare(load, [from, to]);
  painter.setWeather(from, to, blend);
  await load.step("heights");
  painter.mapHeights(city.still);
  await load.step("shaders");
  await painter.compile(eye);
  await painter.warmUp(eye, armsEye, city.versions(), load);

  let deferredPromise: Promise<void> | undefined;
  const startDeferred = () => {
    return (deferredPromise ??= (async () => {
      startDeferredPreload();
      await city.loadDeferred((group) => painter.addFoliage(group));
      await painter.compile(eye, [city.people]);
      releasePreload();
    })());
  };

  return {
    player,
    head,
    arms: pim.arms,
    /** Resolves once deferred close-up plants and ground cover have streamed in. */
    get settled() {
      return startDeferred();
    },
    /** What the sky is doing. */
    get weather() {
      return forecast(player.sky);
    },
    /** Starts again from somewhere else. A kept weather stays. */
    restart(start: Player, controls: Input) {
      const { kept, to } = player.sky;
      Object.assign(player, start, { sky: createSky(kept ? to : undefined) });
      input = controls;
      spare = 0;
      Object.assign(head, new Head());
      head.step(player, STEP);
      before.position.copy(head.position);
      before.roll = head.roll;
      before.fov = head.fov;
      pim.reset(player);
      pierced = 99;
      noticed = 0;
      wasAbove = head.position.y > STEAM;
      shared.uRift.value.set(0, 0, 0, 0);
      painter.settle();
    },
    get floating() {
      return floating;
    },
    /** Turns free float on, where Pim is hidden and `play` puts them where the eyes should be, or lets them drop from there. */
    float(on: boolean) {
      floating = on;
      lift(player);
      pim.reset(player);
      for (const part of [pim.arms, pim.body, ...pim.line]) part.visible = !on;
    },
    /** What a weather key does between two steps. What follows the sun sets out for the new one with the next step. */
    press(key: WeatherKey) {
      press(player.sky, key);
      painter.settle();
    },
    /** Keeps one weather that has been there for a while, for pictures. */
    keepWeather(name: WeatherName) {
      player.sky = createSky(name);
      painter.settle();
    },
    costs: painter.costs,
    /** What the last picture costs to draw. */
    profile: () => painter.profile(() => painter.render(eye, armsEye, player.velocity, 1 / 60)),
    /** What is at a spot in the picture, from -1 to 1 across it and up it: what is drawn there, and the solid box behind it. */
    seen(x: number, y: number) {
      caster.setFromCamera(new THREE.Vector2(x, y), eye);
      const own = new Set<THREE.Object3D>([pim.arms, pim.body, ...pim.line]);
      const drawn = caster.intersectObjects(city.world.children.filter((part) => !own.has(part)))[0];
      const materials = drawn && [(drawn.object as THREE.Mesh).material].flat();
      const hit = { box: -1 };
      const away = raycast(caster.ray.origin, caster.ray.direction, 600, hit);
      return {
        point: drawn?.point,
        away: drawn?.distance,
        material: materials?.[drawn.face?.materialIndex ?? 0]?.name,
        solid: hit.box < 0 ? null : { index: hit.box, away, ...solids[hit.box] },
      };
    },
    /** Where the last picture shows nothing in front of something solid: the solid box, how far off it is, and how far off what is drawn there is. */
    missing(across: number, up: number) {
      const ahead = eye.getWorldDirection(new THREE.Vector3());
      const hit = { box: -1 };
      return [...painter.depths(across, up)].flatMap((depth, i) => {
        caster.setFromCamera(new THREE.Vector2(((i % across) + 0.5) / across, (Math.floor(i / across) + 0.5) / up).multiplyScalar(2).subScalar(1), eye);
        const { origin, direction } = caster.ray;
        const away = raycast(origin, direction, 45, hit);
        const drawn = depth / direction.dot(ahead);
        return away > 0.05 && away < 45 && drawn > away * 1.08 + 0.7 ? [{ box: hit.box, at: origin.clone().addScaledVector(direction, away).toArray(), away, drawn }] : [];
      });
    },
    resize(width: number, height: number, fov?: number) {
      fixedFov = fov;
      painter.resize(width, height);
      eye.aspect = armsEye.aspect = width / height;
      armsEye.updateProjectionMatrix();
    },
    /** Moves the game on by real time and draws it. `play` is asked for input before every step. Returns what happened. */
    frame(elapsed: number, play: (player: Player) => Input, draw = true) {
      painter.costs.pass("game");
      const events: Event[] = [];
      spare = Math.min(spare + elapsed, 0.1);
      while (spare >= STEP) {
        spare -= STEP;
        before.position.copy(head.position);
        before.roll = head.roll;
        before.fov = head.fov;
        input = play(player);
        (floating ? hover : step)(player, input);
        head.step(player, STEP);
        events.push(...player.events);
        if (player.events.some((e) => e.kind === "respawn")) before.position.copy(head.position);
      }
      if (!draw) return events;

      // The picture is drawn between the last two steps, `late` seconds behind the last.
      const t = spare / STEP;
      const late = STEP - spare;
      eye.position.lerpVectors(before.position, head.position, t);
      eye.rotation.set(input.pitch, input.yaw, before.roll + (head.roll - before.roll) * t);
      eye.fov = fixedFov ?? before.fov + (head.fov - before.fov) * t;
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
      const { from, to, blend } = forecast(player.sky);
      painter.setWeather(from, to, blend, moodAt(eye.position));

      const above = eye.position.y > STEAM;
      if (above !== wasAbove) {
        pierced = 0;
        if (shared.uRift.value.z < 0.2) {
          opening.set(eye.position.x, STEAM, eye.position.z);
          shared.uRift.value.w = 3;
        }
      }
      wasAbove = above;
      pierced += elapsed;
      // On the way down the steam draws aside where Pim will fall through. Behind them it closes.
      const falls = above && !floating ? timeToSteam(player, eye.position.y - STEAM) : 99;
      const ahead = falls < FORESIGHT;
      noticed = ahead ? noticed + elapsed : 0;
      const hole = shared.uRift.value;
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
      city.update(player.time - late, eye, player);
      air.update(player.velocity, eye.position);
      // Pim is posed in front of still eyes, and then moved to where the eyes are.
      for (const part of [pim.arms, pim.body]) part.matrix.identity();
      pim.update(player, head, events, eye, armsEye, Math.max(elapsed, 1e-4), ahead && noticed < 0.9 ? opening : null, late);
      velocityOn(nearestCar(eye.position), eye.position, painter.carried).multiplyScalar(elapsed);
      for (const part of [pim.arms, pim.body]) {
        part.matrix.copy(eye.matrixWorld);
        part.matrixWorldNeedsUpdate = true;
      }
      painter.render(eye, armsEye, player.velocity, elapsed);
      if (!deferredPromise) startDeferred();
      return events;
    },
  };
}

/** Streaks in the air that only show at speed, always along the way Pim is moving. */
function wind() {
  const count = 70;
  const size = 34;
  const roll = random(77);
  const { mesh, show: strength } = drifting("streak", count);
  const seeds = Array.from({ length: count }, () => new THREE.Vector3(roll(), roll(), roll()).multiplyScalar(size));
  const matrix = new THREE.Matrix4();
  const wrap = (x: number) => ((x % size) + size) % size - size / 2;
  return {
    mesh,
    update(velocity: THREE.Vector3, eye: THREE.Vector3) {
      const speed = velocity.length();
      const show = smoothstep(speed, 13, 32);
      strength.value = show;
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
