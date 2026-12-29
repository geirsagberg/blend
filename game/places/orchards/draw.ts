import { BoxGeometry, type BufferGeometry, CanvasTexture, CatmullRomCurve3, Group, type InstancedMesh, type Material, Matrix4, Mesh, PlaneGeometry, Sphere, TubeGeometry, Vector3 } from "three";
import { direction } from "../../look/air";
import { WEATHERS } from "../../look/weather";
import { paint } from "../../look/paint";
import { city } from "../../world/city";
import { load, scatter } from "../../world/models";
import { matrixAt, random } from "../../world/place";
import type { Drawing } from "../place";
import { feeder, heading, pots, trees } from "./orchards";

type Grove = { spots: Matrix4[]; shapes: Mesh[] };
const SHEET = 2048;
/** The deck on the map: x, z, width and depth. */
const DECK = [-110, -22, 42, 46] as const;

/** Where more leafy shadows start, in whole meters. */
const LOADING = [[-66, 4], [-69, 5], [-67, 7], [-70, 8], [-68, 10], [-71, 11], [-66, 12], [-69, 13], [-72, 14], [-67, 15], [-70, 17], [-67, 19], [-73, 8], [-74, 12], [-73, 17]];

/** The city shadow map is coarser than a leaf. So the shadows on the paving
 * are drawn once, by the sun of `harvest`, from the models themselves. One tree of each kind is a stamp for the others. */
async function shadows(groves: Grove[]) {
  const scale = SHEET / DECK[2];
  const picture = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SHEET;
    return canvas.getContext("2d")!;
  };
  const { around, up } = WEATHERS.harvest.sun;
  const sun = direction(around, up);
  const corners = [new Vector3(), new Vector3(), new Vector3()];
  /** Lets every triangle throw its shadow on the paving, `floor` above the ground of the model. */
  const cast = (pen: CanvasRenderingContext2D, geometry: BufferGeometry, place: Matrix4, floor: number, x: number, z: number) => {
    const positions = geometry.getAttribute("position");
    const index = geometry.index!;
    pen.beginPath();
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = corners.map((corner, k) => {
        corner.fromBufferAttribute(positions, index.getX(i + k)).applyMatrix4(place);
        return corner.addScaledVector(sun, -Math.max(0, corner.y - floor) / sun.y);
      });
      // Overlapping shadows add up only when they all turn the same way.
      const [d, e] = (b.x - a.x) * (c.z - a.z) > (b.z - a.z) * (c.x - a.x) ? [b, c] : [c, b];
      pen.moveTo((a.x - x) * scale, (a.z - z) * scale);
      pen.lineTo((d.x - x) * scale, (d.z - z) * scale);
      pen.lineTo((e.x - x) * scale, (e.z - z) * scale);
    }
    pen.fill();
  };
  const sheet = picture();
  sheet.fillStyle = "#fff";
  sheet.fillRect(0, 0, SHEET, SHEET);
  sheet.setTransform(1, 0, 0, DECK[2] / DECK[3], 0, 0);
  sheet.fillStyle = "#000";
  const middle = SHEET / 2 / scale;
  const stamps: HTMLCanvasElement[] = [];
  for (const { spots, shapes } of groves) {
    const stamp = picture();
    stamps.push(stamp.canvas);
    for (const { geometry, material } of shapes) {
      if (/_(citrus|shoot|bark|fruit)$/.test((material as Material).name)) cast(stamp, geometry, new Matrix4(), -.67, -middle, -middle);
    }
    for (const { elements: e } of spots) sheet.drawImage(stamp.canvas, (e[12] - DECK[0] - middle) * scale, (e[14] - DECK[1] - middle) * scale);
  }
  // The loading bay lies in the broken light of the leaves around it: shade, with round flecks where the sun gets through.
  sheet.globalAlpha = .75;
  for (const [x, z] of LOADING) sheet.drawImage(stamps[(x + z) & 1], (x - DECK[0] - middle) * scale, (z - DECK[1] - middle) * scale);
  sheet.globalAlpha = 1;
  sheet.fillStyle = "#fff";
  const roll = random(12);
  const slant = Math.atan2(sun.z, sun.x);
  for (let i = 0; i < 16000; i++) {
    const [x, z] = [-77 + 9 * roll(), 4 + 16 * roll()];
    // Flecks gather in drifts, as leaves do.
    if (Math.sin(x * 2.3 + 2 * Math.sin(z * 1.9)) + Math.sin(z * 3.1 - x * 1.7) < roll() * 2.2 - .75) continue;
    const size = .015 + .05 * roll() ** 2;
    sheet.beginPath();
    sheet.ellipse((x - DECK[0]) * scale, (z - DECK[1]) * scale, size * 2.4 * scale, size * scale, slant + 1.1 * (roll() - .5), 0, 7);
    sheet.fill();
  }
  sheet.fillStyle = "#000";
  const here = ({ x, y, z }: Vector3) => x > -111 && x < -66 && z > -23 && z < 25 && y > 39.5 && y < 48;
  for (const [, boxes] of city.built) for (const { center, half, turn } of boxes) {
    if (here(center) && center.y + half.y > 40.1) cast(sheet, new BoxGeometry(half.x * 2, half.y * 2, half.z * 2), new Matrix4().compose(center, turn, new Vector3(1, 1, 1)), 40, DECK[0], DECK[1]);
  }
  for (const [name, places] of city.spots) {
    if (!/^orchards-(shed|frame|bin|fan|post|rail)$/.test(name)) continue;
    const model = await load(name);
    model.updateMatrixWorld(true);
    model.traverse((node) => {
      if (!(node instanceof Mesh) || node.material.name === "orchards_amber") return;
      for (const place of places) if (here(new Vector3().setFromMatrixPosition(place))) cast(sheet, node.geometry, place.clone().multiply(node.matrixWorld), 40, DECK[0], DECK[1]);
    });
  }
  const map = new CanvasTexture(sheet.canvas);
  map.flipY = false;
  map.anisotropy = 8;
  return map;
}

/** The paving, which lets the sun through where the leaves do. */
function paving(map: CanvasTexture) {
  const stone = paint("orchards_stone", { unique: true });
  const compile = stone.onBeforeCompile;
  const sway = { value: 0 };
  stone.onBeforeCompile = (shader, renderer) => {
    compile.call(stone, shader, renderer);
    Object.assign(shader.uniforms, { uDapples: { value: map }, uSway: sway });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uDapples; uniform float uSway;")
      .replace("#include <aomap_fragment>", `
        vec2 leafy = (vWorld.xz - vec2(${DECK[0]}., ${DECK[1]}.)) / vec2(${DECK[2]}., ${DECK[3]}.);
        float sunny = texture(uDapples, leafy + vec2(.0010, .0006) * vec2(sin(uSway), sin(uSway * 1.6 + vWorld.x))).r;
        reflectedLight.directDiffuse *= sunny * vec3(1.7, 1.5, 1.2); reflectedLight.directSpecular *= sunny; reflectedLight.indirectDiffuse *= vec3(.55, .62, .8);`);
  };
  stone.customProgramCacheKey = () => "orchards paving";
  const path = new Mesh(new PlaneGeometry(DECK[2], DECK[3]).rotateX(-Math.PI / 2).translate(-89, 40, 1), stone);
  return { path, sway };
}

/** From this close, trees have all their leaves and sway. */
const NEAR = 14;
/** From further away than this, trees have no leaves of their own. */
const FAR = 170;

export async function drawOrchards(): Promise<Drawing> {
  const world = new Group();
  const tube = (points: Vector3[], radius: number, surface: string) => {
    const mesh = new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 64, radius, 6), paint(surface));
    mesh.receiveShadow = true;
    world.add(mesh);
  };
  for (const side of [-.5, .5]) tube(Array.from({ length: 17 }, (_, i) => feeder(i / 16.5 - .02, side)), .036, "cable");
  const rail = new CatmullRomCurve3([[-104, 21], [-84, 21], [-76, 20], [-72.96, 16], [-72.58, 10], [-77, 6], [-77, 1]].map(([x, z]) => new Vector3(x, 40, z)));
  for (const side of [-.3, .3]) {
    const points = rail.getPoints(64).map((point, i) => point.addScaledVector(rail.getTangent(i / 64).cross(new Vector3(0, 1, 0)), side));
    tube(points.map(p => p.setY(39.962)), .068, "orchards_track");
    tube(points.map(p => p.setY(40.005)), .04, "orchards_track");
  }
  /** Copies whose shadows are drawn on the paving or missed by nobody. All of them are left out when `around` is out of view. */
  const copies = async (name: string, spots: Matrix4[], around?: Sphere) => {
    const { group, move } = await scatter(name, spots);
    const meshes = group.children as InstancedMesh[];
    for (const mesh of meshes) {
      mesh.castShadow = false;
      if (around) Object.assign(mesh, { boundingSphere: around, frustumCulled: true });
    }
    world.add(group);
    return { group, meshes, move(i: number, place: Matrix4) {
      move(i, place);
      for (const mesh of meshes) mesh.frustumCulled = true;
    } };
  };
  const carrier = await copies("orchards-carrier", [new Matrix4()], new Sphere(feeder(.5), 14));
  const groves = await Promise.all([0, 1, 2, 3, 4].map(async kind => {
    const spots = [...trees, ...pots].filter(tree => tree.kind === kind).map(matrixAt);
    const [tree, near] = await Promise.all([copies(`orchards-tree-${kind}`, spots), copies(`orchards-tree-near-${kind}`, spots)]);
    return { spots, tree, near, shapes: near.meshes, close: [] as Matrix4[] };
  }));
  const distant = await copies("orchards-tree-far", groves.flatMap(({ spots }) => spots), new Sphere(new Vector3(-80, 42, 4), 60));
  const { path, sway: breeze } = paving(await shadows(groves));
  // The leaves have their shadows drawn on it. What passes overhead, such as an airship, throws its own.
  path.receiveShadow = true;
  world.add(path);
  const sway = new Matrix4(), bend = new Matrix4();
  const show = ({ group, meshes }: { group: Group; meshes: InstancedMesh[] }, count: number) => {
    group.visible = count > 0;
    for (const mesh of meshes) mesh.count = count;
  };
  return { world, update(time, eye) {
    breeze.value = time * 1.7;
    const far = Math.hypot(eye.x + 89, eye.z - 1) > FAR;
    carrier.group.visible = !far;
    distant.group.visible = far;
    for (const grove of groves) {
      const { spots, tree, near } = grove;
      tree.group.visible = !far;
      const close = spots.filter(({ elements: e }) => Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z) < NEAR);
      close.forEach((spot, i) => near.move(i, sway.copy(spot).multiply(bend.makeRotationZ(.018 * Math.sin(time * 1.7 + spot.elements[12] + spot.elements[14] * .6)))));
      show(near, close.length);
      // The others stand still, so they only move up when one of them changes places.
      if (close.length === grove.close.length && close.every((spot, i) => spot === grove.close[i])) continue;
      grove.close = close;
      const rest = spots.filter((spot) => !close.includes(spot));
      rest.forEach((spot, i) => tree.move(i, spot));
      show(tree, rest.length);
    }
    const t = .5 - .46 * Math.cos(time * .28 + .36);
    carrier.move(0, sway.makeRotationY(heading).setPosition(feeder(t)));
  } };
}
