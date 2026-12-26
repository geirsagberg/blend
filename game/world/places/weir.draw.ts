import * as THREE from "three";
import { view } from "../../look/drift";
import { AIR } from "../../look/air";
import { paint, shared } from "../../look/paint";
import { scatter } from "../models";
import { QUAY, WATER } from "../level";
import { matrixAt } from "../place";
import type { Drawing } from "./draw";
import { woodsAt } from "../hills";
import { LAND, RAIL, isOurs, ground, bridge, bridgeTurn, crest, length, path } from "./weir";

const { Vector3 } = THREE;

/** Rows across a surface. UVs are distances along the two axes of the grid, from 0 to 1. */
function grid(n: number, m: number, point: (i: number, j: number) => THREE.Vector3) {
  const positions = [], uv = [], indices = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    positions.push(...point(i, j).toArray());
    uv.push(i / n, j / m);
    if (!i || !j) continue;
    const a = i * (m + 1) + j;
    indices.push(a - m - 2, a - 1, a, a, a - m - 1, a - m - 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function walk(world: THREE.Group) {
  const add = (geometry: THREE.BufferGeometry, surface: string) => {
    const mesh = new THREE.Mesh(geometry, paint(surface));
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
  };
  /** Sweeps a profile along the path. Its corners stay sharp, and the edges wander a little, as worn concrete does. */
  const strip = (name: string, ...profile: number[][]) => profile.slice(1).forEach((to, j) => {
    const from = profile[j];
    const geometry = grid(length * 2, 1, (i, k) => {
      const [side, up] = k ? to : from;
      const worn = Math.abs(up) < 0.6 && up !== 0 ? 0.014 * Math.sin(i * 1.7 + side) * Math.sin(i * 0.37) : 0;
      return path(i / 2, side + worn, up + worn);
    });
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length, uv.getY(i) ? to[0] : from[0]);
    add(geometry, name);
  });
  strip("weir_path", [-3, -19], [-3, 0], [2.5, 0]);
  strip("weir_path", [2.95, 0], [5.4, 0], [5.4, -19]);
  strip("weir_kerb", [2.5, 0], [2.5, 0.48], [2.56, 0.55], [2.9, 0.55], [2.95, 0.48], [2.95, 0]);
  strip("weir_kerb", [-3.04, -0.12], [-3.04, 0.18], [-3, 0.22], [-2.5, 0.22], [-2.44, 0.16], [-2.44, 0]);
  for (const [up, radius] of [[0.57, 0.026], [1.035, 0.044]]) {
    const along = Array.from({ length: length + 1 }, (_, i) => path(i, RAIL, up));
    // Round the corner and across the end of the path.
    along.push(...[-0.9, 0.95, 3.1].map((side) => path(length, side, up)));
    const tube = new THREE.CatmullRomCurve3(along, false, "centripetal");
    add(new THREE.TubeGeometry(tube, length * 2, radius, 12), "weir_rail");
  }
}

// Height follows the square of time in free fall. The same coordinates carry the streaks and the wind ripples.
const sheet = /* glsl */ `
in vec2 vAt;
uniform vec3 uSunColor, uAirLight;
layout(location=0) out vec4 color;
layout(location=1) out vec4 data;
${AIR}
void main() {
  float x = vAt.x * 135., h = vAt.y;
  float t = 1.82 * h - uTime;
  float rib = noise(vec3(x * .55, t * .7, 8.));
  float stream = fbm(vec3(x * 1.9 + rib * .5, t * 2., 2.));
  float thread = fbm(vec3(x * 8. + stream * 1.6, t * 12., 11.));
  float bead = noise(vec3(x * 27., t * 46., 17.));
  float white = smoothstep(.63, .91, .26 * rib + .31 * stream + .43 * thread + h * .12);
  float churn = smoothstep(.92, 1.12, h + (thread - .49) * .32 + (rib - .5) * .14);
  float bulk = smoothstep(.3, .7, noise(vec3(x * .16, t * .25, 3.)));
  vec3 water = mix(vec3(.016,.085,.10), vec3(.065,.31,.25), pow(smoothstep(.28,.72,.45 * stream + .2 * rib + .2 * bulk + .15 * thread), 1.4)) * mix(1.1, .8, h) * uAirLight * 1.9;
  vec3 light = vec3(.8,1.02,1.08) * uAirLight * 2.2 + .1 * uSunColor;
  float glitter = smoothstep(.53,.8,.44 * bead + .36 * thread + .2 * stream);
  float band = exp(-abs(h - .07 + .07 * (stream - .5)) * 9.);
  float sun = band * (.13 + glitter * 4.6) * mix(.35, 1.4, bulk) + glitter * .12 * (1. - h);
  color = vec4(mix(water,light, mix(white,1.,churn)) + sun * uSunColor * vec3(1.8, 1.2, .42), 1.);
  data = vec4(-.7,.12,0.,1.);
}`;

function water(world: THREE.Group) {
  const pool = grid(320, 1, (i, j) => {
    const p = crest(i / 320);
    if (j) p.x = 202;
    return p;
  });
  const basin = new THREE.Mesh(pool, paint("weir_basin"));
  // The sea in front of the weir lies over the plain water of the estuary.
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(3600, 2400).rotateX(-Math.PI / 2).translate(0, WATER + 0.03, QUAY - 1200), paint("weir_sea"));
  basin.receiveShadow = sea.receiveShadow = true;
  world.add(basin, sea);
  const fall = grid(320, 48, (i, j) => {
    const h = j / 48;
    return crest(i / 320, 110 - 9 * h / (1 + h * 0.3), -11 - 16.4 * h * h);
  });
  world.add(new THREE.Mesh(fall, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, ...view }, fragmentShader: sheet,
    vertexShader: /* glsl */ `
      out vec2 vAt;
      ${AIR}
      void main() {
        vAt = uv;
        vec3 p = position;
        vec2 across = normalize(p.xz - vec2(65., -503.));
        p.xz += across * (.04 + .8 * uv.y * uv.y) * (noise(vec3(uv.x * 168., 6. * uv.y - 3.3 * uTime, 1.)) - .5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
  })));
  // Lacy wash spreading from the line of impact.
  const wash = grid(180, 1, (i, j) => crest(i / 180, j ? 50 : 105, WATER + 0.07));
  world.add(new THREE.Mesh(wash, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, ...view }, transparent: true, depthWrite: false,
    vertexShader: "out vec2 vAt; void main(){ vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: /* glsl */ `
      in vec2 vAt;
      layout(location=0) out vec4 color;
      layout(location=1) out vec4 data;
      uniform vec3 uAirLight;
      ${AIR}
      void main() {
        vec2 p = vec2(vAt.x * 135., vAt.y * 55.);
        float mask = smoothstep(0., .025, min(vAt.x, 1. - vAt.x)) * (1. - smoothstep(.2, 1., vAt.y));
        float wave = fbm(vec3(p * vec2(.32,.85) - vec2(0.,uTime), uTime * .21));
        float foam = fbm(vec3(p * vec2(1.4,3.2) + wave * 3. - vec2(0.,uTime*2.), uTime * .53));
        float froth = smoothstep(.58, .78, wave * .56 + foam * .44 + .32 * exp(-.19 * p.y));
        color = vec4(vec3(.72,.92,1.) * uAirLight * 2.2, mask * (.1 + .9 * froth));
        data = vec4(0.);
      }`,
  })));
}

// Spray rises in small bursts that drift out from the base of the fall.
function spray() {
  const count = 310;
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, uniforms: { ...shared, ...view },
    vertexShader: /* glsl */ `
      uniform float uTime;
      out vec2 vUv;
      out float age, seed, depth;
      void main() {
        seed = fract(sin(float(gl_InstanceID) * 16.87) * 2468.);
        age = fract(seed * 17. + uTime * (.31 + seed * .27));
        vec4 p = viewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
        p.y += age * (1.6 + 7.5 * seed);
        p.xy += position.xy * (1.6 + 4.4 * age + seed * 2.);
        depth = -p.z;
        gl_Position = projectionMatrix * p;
        vUv = uv;
      }`,
    fragmentShader: /* glsl */ `
      in vec2 vUv;
      in float age, seed, depth;
      uniform highp sampler2D uDepth;
      uniform vec2 uPixel;
      uniform vec3 uSunColor, uAirLight;
      out vec4 color;
      ${AIR}
      void main() {
        float z = texture(uDepth, gl_FragCoord.xy * uPixel).r * 2. - 1.;
        float gap = 720. / (3000.12 - z * 2999.88) - depth;
        if (gap < 0.) discard;
        float fleck = fbm(vec3(vUv * vec2(7.,4.) + seed * 35., age * 2.));
        float edge = length(vUv - .5) + .45 * (.5 - fleck);
        float mist = 1. - smoothstep(.07,.44,edge);
        float fade = smoothstep(0.,.17,age) * (1. - smoothstep(.24,1.,age));
        color = vec4(vec3(.85,1.05,1.15) * uAirLight * 2.2 + uSunColor * .09, .46 * mist * fade * smoothstep(0.,.8,gap));
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, count);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(crest(i / count, 101 + 2.3 * Math.sin(i * 58), -27)));
  return mesh;
}

export async function drawWeir(): Promise<Drawing> {
  const world = new THREE.Group();
  walk(world);
  water(world);
  const [wide, deep] = [LAND.x[1] - LAND.x[0], LAND.z[1] - LAND.z[0]];
  // Three meters more than the place itself, so that no gap shows where the hills go on.
  const hill = grid(deep, wide, (i, j) => {
    const [x, z] = [LAND.x[0] + j, LAND.z[0] + i];
    return new Vector3(x, isOurs(x, z) ? ground(x, z) : -60, z);
  });
  const at = hill.getAttribute("position"), uv = hill.getAttribute("uv");
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    // Gullies are closed in and spurs are open to the sky, as on the hills.
    const around = [[-3, 0], [3, 0], [0, -3], [0, 3]].reduce((sum, [dx, dz]) => sum + ground(x + dx, z + dz) - y, 0) / 12;
    uv.setXY(i, THREE.MathUtils.clamp(0.78 - around * 1.4, 0.2, 1), woodsAt(x, z) / 2);
  }
  const rock = new THREE.Mesh(hill, paint("slope"));
  rock.receiveShadow = true;
  world.add(rock);
  const train = new THREE.Group();
  for (const i of [-1, 0, 1]) {
    const car = await scatter(i ? "train-nose" : "train-car", [matrixAt({ x: i * 18, y: 0, z: 0, turn: i < 0 ? Math.PI / 2 : -Math.PI / 2 })], "moves");
    train.add(car.group);
  }
  // Stop drawing at the back of the two tunnel mouths, including when seen from the sea.
  train.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = false;
    const material: THREE.MeshStandardMaterial = node.material;
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "tunnel";
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace("#include <clipping_planes_fragment>", `
        if (abs(dot(vWorld.xz - vec2(156.5,-579.5), normalize(vec2(75.,101.)))) > 65.7) discard;
      `);
    };
  });
  train.rotation.y = bridgeTurn;
  world.add(train);
  return {
    world, air: spray(),
    update(time) {
      const along = ((time * 12 + 104) % 320) - 120;
      train.position.copy(bridge(along, 5.05));
      train.visible = Math.abs(along) < 95;
    },
  };
}
