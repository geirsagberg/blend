import { BackSide, BoxGeometry, type BufferGeometry, CustomBlending, GLSL3, MathUtils, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SphereGeometry, CanvasTexture, CatmullRomCurve3, Group, Matrix4, Mesh, PlaneGeometry, TubeGeometry, Vector3 } from "three";
import { AIR, direction } from "../../look/air";
import { WEATHERS } from "../../look/weather";
import { view } from "../../look/drift";
import { paint, shared } from "../../look/paint";
import { city } from "../city";
import { load, scatter } from "../models";
import { matrixAt, random } from "../place";
import type { Drawing } from "./draw";
import { feeder, heading, hedges, pots, trees } from "./orchards";

type Grove = { spots: Matrix4[]; grove: Awaited<ReturnType<typeof scatter>> };
const SHEET = 2048;
/** The deck on the map: x, z, width and depth. */
const DECK = [-110, -22, 42, 46] as const;

/** Where more leafy shadows start, in whole meters. */
const LOADING = [[-65, 1], [-66, 5], [-65, 8], [-67, 11], [-65, 14], [-66, 17], [-70, 19], [-69, 9], [-70, 13]];

/** The city shadow map is coarser than a leaf, and takes the glass of the next fan for a wall. So the shadows on the paving
 * are drawn once, by the afternoon sun, from the models themselves. One tree of each kind is a stamp for the others. */
async function shadows(groves: Grove[]) {
  const scale = SHEET / DECK[2];
  const picture = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SHEET;
    return canvas.getContext("2d")!;
  };
  const { around, up } = WEATHERS.afternoon.sun;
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
  for (const { spots, grove } of groves) {
    const stamp = picture();
    stamps.push(stamp.canvas);
    for (const mesh of grove.group.children) {
      if (mesh instanceof Mesh && /_(citrus|shoot|bark|fruit)$/.test(mesh.material.name)) cast(stamp, mesh.geometry, new Matrix4(), -.67, -middle, -middle);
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
  for (let i = 0; i < 9000; i++) {
    const [x, z] = [-77 + 9 * roll(), 5.5 + 18 * roll()];
    // Flecks gather in drifts, as leaves do.
    if (Math.sin(x * 2.3 + 2 * Math.sin(z * 1.9)) + Math.sin(z * 3.1 - x * 1.7) < roll() * 2.2 - .75) continue;
    const size = .02 + .06 * roll() ** 2;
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
  const stone = paint("orchards_stone");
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
        reflectedLight.directDiffuse *= sunny * vec3(4.1, 3.4, 2.6); reflectedLight.directSpecular *= sunny; reflectedLight.indirectDiffuse *= vec3(.74, .62, .52);`);
  };
  stone.customProgramCacheKey = () => "orchards paving";
  const path = new Mesh(new PlaneGeometry(DECK[2], DECK[3]).rotateX(-Math.PI / 2).translate(-89, 40, 1), stone);
  return { path, sway };
}

/** High streaks of cloud in the afternoon sky, as long as Pim is near the orchards. */
function streaks() {
  const show = { value: 0 };
  const material = new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...shared, ...view, uShow: show }, side: BackSide,
    depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: "out vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
precision highp float; in vec3 vWay; out vec4 c;
uniform sampler2D uData; uniform vec2 uPixel; uniform vec3 uAirLight, uSunColor, uSun; uniform float uShow;
${AIR}
void main() {
  vec3 d = normalize(vWay);
  if (texture(uData, gl_FragCoord.xy * uPixel).w > .5 || d.y < .02) discard;
  // Seen on a high, flat layer, combed by the wind from the sea.
  vec2 at = d.xz / (d.y + .22);
  at = mat2(.82, -.57, .57, .82) * at + uTime * .0012;
  at += .35 * vec2(noise(vec3(at * 1.6, 4.)), noise(vec3(at * 1.6, 9.)));
  float banks = smoothstep(.36, .66, noise(vec3(at * vec2(1.1, 1.9), 2.)));
  float combed = fbm(vec3(at * vec2(2.4, 11.), 6.)) * .6 + fbm(vec3(at * vec2(7., 19.), 1.)) * .4;
  float a = banks * smoothstep(.40, .68, combed) * smoothstep(.02, .16, d.y) * .82 * uShow;
  c = vec4((uAirLight * 1.35 + uSunColor * (.15 + .25 * pow(max(0., dot(d, uSun)), 6.))) * a, a);
}`,
  });
  const mesh = new Mesh(new SphereGeometry(900, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), material);
  mesh.frustumCulled = false;
  return { mesh, show };
}

export async function drawOrchards(): Promise<Drawing> {
  const world = new Group();
  const tube = (points: Vector3[], radius: number, surface: string) => {
    const mesh = new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 64, radius, 6), paint(surface));
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
  };
  for (const side of [-.5, .5]) tube(Array.from({ length: 17 }, (_, i) => feeder(i / 16.5 - .02, side)), .036, "cable");
  const rail = new CatmullRomCurve3([[-104, 21], [-84, 21], [-76, 20], [-72.96, 16], [-72.58, 10], [-77, 6], [-77, 1]].map(([x, z]) => new Vector3(x, 40, z)));
  for (const side of [-.3, .3]) {
    const points = rail.getPoints(64).map((point, i) => point.addScaledVector(rail.getTangent(i / 64).cross(new Vector3(0, 1, 0)), side));
    tube(points.map(p => p.setY(39.962)), .068, "orchards_track");
    tube(points.map(p => p.setY(40.005)), .04, "orchards_track");
  }
  const carrier = await scatter("orchards-carrier", [new Matrix4()], "moves");
  world.add(carrier.group);
  const groves = await Promise.all([0, 1, 2, 3].map(async kind => {
    const spots = (kind === 3 ? hedges : [...trees, ...pots].filter(tree => tree.kind === kind)).map(matrixAt);
    const grove = await scatter(kind === 3 ? "orchards-hedge" : `orchards-tree-${kind}`, spots, "moves");
    for (const mesh of grove.group.children) mesh.castShadow = false;
    world.add(grove.group);
    return { spots, grove };
  }));
  const { path, sway: breeze } = paving(await shadows(groves.slice(0, 3)));
  world.add(path);
  const sway = new Matrix4(), bend = new Matrix4();
  const sky = streaks();
  return { world, air: sky.mesh, update(time, eye) {
    sky.mesh.position.copy(eye);
    // Only a full sun, as in the afternoon, has them.
    const near = MathUtils.smoothstep(170 - Math.hypot(eye.x + 80, eye.z - 5), 0, 60) * MathUtils.smoothstep(eye.y, 14, 30);
    sky.show.value = near * MathUtils.smoothstep(shared.uSunColor.value.y / Math.max(.01, shared.uSunColor.value.x), .55, .7) * MathUtils.smoothstep(shared.uSunColor.value.x, 1.5, 3);
    sky.mesh.visible = sky.show.value > .01;
    breeze.value = time * 1.7;
    for (const { grove, spots } of groves) spots.forEach((spot, i) => {
      const phase = time * 1.7 + spot.elements[12] + spot.elements[14] * .6;
      grove.move(i, sway.copy(spot).multiply(bend.makeRotationZ(.018 * Math.sin(phase))));
    });
    const t = .5 - .46 * Math.cos(time * .28 + .36);
    carrier.move(0, new Matrix4().makeRotationY(heading).setPosition(feeder(t)));
  } };
}
