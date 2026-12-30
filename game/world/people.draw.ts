// Draws the people of the city. The graphics card poses them, from one table of poses for each person.
import * as THREE from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { paint, posedDepth } from "../look/paint";
import { loadModel, SHADOW_LAYER } from "./models";
import type { Swimmers } from "../places/place";
import { NAMED, PEOPLE, SWIMMERS, along, people } from "./people";
import { matrixAt } from "./place";

/** How far away each level of detail is used, and how far away people still throw a shadow. */
const REACH = { near: 14, mid: 32, far: 110 };
const SHADOW = 65;
/** Poses a second in the table. */
const FPS = 12;

type Clip = { start: number; frames: number; speed: number };
/** How every bone turns away from its rest in one pose, and where the hips are. */
type Pose = { turns: Map<string, THREE.Quaternion>; hips: THREE.Vector3 };

const model = async (name: string) => {
  const gltf = await loadModel(name);
  gltf.scene.updateMatrixWorld(true);
  return gltf;
};
const HIPS = "Hip";

/** Every pose of every clip in a file. A clip that travels is held in place, and its speed is kept. */
function readMoves({ scene, animations }: GLTF) {
  const bones: THREE.Object3D[] = [];
  scene.traverse((node) => (node as THREE.Bone).isBone && bones.push(node));
  const rest = new Map(bones.map((bone) => [bone.name, bone.getWorldQuaternion(new THREE.Quaternion()).invert()]));
  const hip = scene.getObjectByName(HIPS)!;
  const height = hip.getWorldPosition(new THREE.Vector3()).y;
  const mixer = new THREE.AnimationMixer(scene);
  const poses: Pose[] = [];
  const clips = new Map<string, Clip>();
  for (const clip of animations) {
    mixer.stopAllAction();
    mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play();
    const at = (time: number) => {
      mixer.setTime(time);
      scene.updateMatrixWorld(true);
      return hip.getWorldPosition(new THREE.Vector3());
    };
    const last = clip.duration - 1e-4;
    const first = at(0);
    const travel = at(last).sub(first).setY(0);
    const frames = Math.round(clip.duration * FPS);
    clips.set(clip.name, { start: poses.length, frames, speed: travel.length() / clip.duration });
    for (let i = 0; i < frames; i++) {
      const hips = at((last * i) / frames).sub(first.clone().setY(0)).addScaledVector(travel, -i / frames);
      poses.push({ hips, turns: new Map(bones.map((bone) => [bone.name, bone.getWorldQuaternion(new THREE.Quaternion()).multiply(rest.get(bone.name)!)])) });
    }
  }
  // Back to rest, since gear in the same file is measured there.
  mixer.stopAllAction();
  scene.updateMatrixWorld(true);
  return { poses, clips, height };
}

type Moves = ReturnType<typeof readMoves>;

/** One matrix for every bone in every pose, for a body of this person's own size. */
function poseTable(scene: THREE.Object3D, order: THREE.Bone[], { poses, height }: Moves) {
  const rest = new Map<THREE.Object3D, THREE.Vector3>();
  scene.traverse((node) => rest.set(node, node.getWorldPosition(new THREE.Vector3())));
  // Parents come before their children.
  const bones: THREE.Bone[] = [];
  scene.traverse((node) => (node as THREE.Bone).isBone && bones.push(node as THREE.Bone));
  const hip = bones.find(({ name }) => name === HIPS)!;
  const size = rest.get(hip)!.y / height;
  const width = order.length * 3;
  const data = new Float32Array(width * poses.length * 4);
  const column = new Map(order.map((bone, i) => [bone, i]));
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  poses.forEach(({ turns, hips }, row) => {
    const where = new Map<THREE.Object3D, THREE.Vector3>();
    for (const bone of bones) {
      const above = bone.parent!;
      const at = bone === hip || !where.has(above)
        ? hips.clone().multiplyScalar(size)
        : rest.get(bone)!.clone().sub(rest.get(above)!).applyQuaternion(turns.get(above.name)!).add(where.get(above)!);
      where.set(bone, at);
      const i = column.get(bone);
      if (i === undefined) continue;
      matrix.makeRotationFromQuaternion(turns.get(bone.name)!).setPosition(0, 0, 0);
      spot.copy(rest.get(bone)!).negate().applyMatrix4(matrix).add(at);
      const e = matrix.setPosition(spot).elements;
      data.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], (row * width + i * 3) * 4);
    }
  });
  const table = new THREE.DataTexture(data, width, poses.length, THREE.RGBAFormat, THREE.FloatType);
  table.needsUpdate = true;
  return table;
}

/** What it takes to draw copies of the skins in a file, posed by one table. */
function crew(scene: THREE.Object3D, moves: Moves, most: number) {
  const skins: THREE.SkinnedMesh[] = [];
  scene.traverse((node) => (node as THREE.SkinnedMesh).isSkinnedMesh && skins.push(node as THREE.SkinnedMesh));
  const { bones, boneInverses } = skins[0].skeleton;
  const table = poseTable(scene, bones, moves);
  const upright = bones[0].matrixWorld.clone().multiply(boneInverses[0]);
  const draw = (source: THREE.SkinnedMesh, surface: THREE.Material) => {
    const geometry = source.geometry.clone().applyMatrix4(upright);
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aPose", pose);
    const mesh = new THREE.InstancedMesh(geometry, surface, most);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return { mesh, pose };
  };
  const shade = (source: THREE.SkinnedMesh, surface: THREE.Material) => {
    const shadow = draw(source, surface);
    shadow.mesh.layers.set(SHADOW_LAYER);
    shadow.mesh.castShadow = true;
    shadow.mesh.customDepthMaterial = posedDepth(table);
    return shadow;
  };
  return { skins, table, draw, shade };
}
type Crew = ReturnType<ReturnType<typeof crew>["draw"]>;

/** All copies of one person, at three levels of detail and as a light shadow. Those with a name bring their own pose and gear. */
async function castOf(name: string, most: number, common: Moves, swimmers?: Swimmers) {
  const [{ scene }, own] = await Promise.all([model(`person-${name}`), NAMED.includes(name) ? model(`cast-${name}`) : null]);
  const moves = own ? readMoves(own) : common;
  const { skins, table, draw, shade } = crew(scene, moves, most);
  const surface = paint(`person-${name}`, { bones: table });
  const level = (detail: string) => skins.find((skin) => skin.name === detail)!;
  const cast = { clips: moves.clips, near: [draw(level("near"), surface)], mid: [draw(level("mid"), surface)], far: [draw(level("far"), surface)], shadow: [shade(level("far"), surface)] };
  if (swimmers && SWIMMERS.includes(name)) {
    const below = swimmers.underwater(`person-${name}`, table);
    for (const detail of ["near", "mid", "far"] as const) cast[detail].push(draw(level(detail), below));
    for (const { mesh } of [...cast.near, ...cast.mid, ...cast.far]) mesh.renderOrder = swimmers.order;
    // The water hides their shadows.
    cast.shadow = [];
  }
  if (own) {
    const gear = crew(own.scene, moves, most);
    for (const skin of gear.skins) {
      const material = paint((skin.material as THREE.Material).name, { bones: gear.table });
      for (const detail of [cast.near, cast.mid]) detail.push(gear.draw(skin, material));
      cast.shadow.push(gear.shade(skin, material));
    }
  }
  return cast;
}

/** People more than 260 m from the start (beyond `REACH.far = 110 m`), streamed in right after frame 1. */
const FAR_PEOPLE = new Set([...NAMED, ...SWIMMERS]);

/** Those nearby who stand still turn to watch Pim go by, and some hop when it was close. */
export async function drawPeople() {
  const moves = readMoves(await model("person-moves"));
  const initial = PEOPLE.filter((who) => !FAR_PEOPLE.has(who));
  const later = PEOPLE.filter((who) => FAR_PEOPLE.has(who));
  const casts = new Map(await Promise.all(initial.map(async (who) => [who, await castOf(who, people.filter((p) => p.who === who).length, moves)] as const)));
  const group = new THREE.Group();
  const crews: Crew[] = [];
  const everyone: (typeof people[number] & { clip: Clip; now: number; cheer: number })[] = [];
  const register = (whoList: string[]) => {
    for (const who of whoList) {
      const cast = casts.get(who)!;
      const added = [...cast.near, ...cast.mid, ...cast.far, ...cast.shadow];
      for (const c of added) {
        crews.push(c);
        group.add(c.mesh);
      }
      for (const person of people) {
        if (person.who !== who) continue;
        everyone.push({ ...person, clip: cast.clips.get(person.move)!, now: person.turn, cheer: 0 });
      }
    }
  };
  register(initial);
  let moreLoaded: Promise<void> | undefined;
  const loadMore = (swimmers?: Swimmers) => (moreLoaded ??= (async () => {
    if (!later.length) return;
    const loaded = await Promise.all(later.map(async (who) => [who, await castOf(who, people.filter((p) => p.who === who).length, moves, swimmers)] as const));
    for (const [who, cast] of loaded) casts.set(who, cast);
    register(later);
  })());
  let last = 0;
  return {
    group,
    loadMore,
    update(time: number, eye: THREE.Vector3, speed: number) {
      const passed = THREE.MathUtils.clamp(time - last, 0, 0.1);
      last = time;
      for (const { mesh } of crews) mesh.count = 0;
      everyone.forEach((p, index) => {
        const { clip, round, scale } = p;
        let { at, now: turn } = p;
        let hop = 0;
        if (round) ({ at, turn } = along(round, (time + p.beat) * clip.speed * scale));
        const distance = Math.hypot(at.x - eye.x, at.y + 1.6 - eye.y, at.z - eye.z);
        if (distance > REACH.far) return;
        if (!round && p.move !== "hold") {
          const near = distance < 16;
          const wanted = near ? Math.atan2(at.x - eye.x, at.z - eye.z) : p.turn;
          turn = p.now += Math.atan2(Math.sin(wanted - p.now), Math.cos(wanted - p.now)) * Math.min(1, passed * (near ? 7 : 1.5));
          // One in three hops, once for every close pass.
          if (distance > 10) p.cheer = 0;
          else if (p.cheer || (distance < 6 && speed > 7 && index % 3 === 0 && p.move !== "stand")) p.cheer = Math.min(1, p.cheer + passed * 2.4);
          hop = Math.sin(p.cheer * Math.PI) * 0.14;
        }
        const place = matrixAt({ x: at.x, y: at.y + hop, z: at.z, turn, scale });
        const show = (crews: Crew[]) => {
          for (const { mesh, pose } of crews) {
            pose.setXYZW(mesh.count, clip.start, clip.frames, FPS, p.beat * FPS);
            mesh.setMatrixAt(mesh.count++, place);
          }
        };
        const cast = casts.get(p.who)!;
        show(distance < REACH.near ? cast.near : distance < REACH.mid ? cast.mid : cast.far);
        if (distance < SHADOW) show(cast.shadow);
      });
      for (const { mesh, pose } of crews) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = pose.needsUpdate = mesh.visible;
      }
    },
  };
}
