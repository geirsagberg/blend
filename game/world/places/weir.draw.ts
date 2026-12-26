import * as THREE from "three";
import { view } from "../../look/drift";
import { AIR } from "../../look/air";
import { paint, shared } from "../../look/paint";
import { scatter } from "../models";
import { matrixAt } from "../place";
import type { Drawing } from "./draw";
import { ground, bridge, bridgeTurn, crest, length, path } from "./weir";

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
  const strip = (name: string, ...profile: number[][]) => {
    const mesh = new THREE.Mesh(grid(length, profile.length - 1, (d, j) => path(d, profile[j][0], profile[j][1])), paint(name));
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
  };
  strip("concrete", [-3, -19], [-3, -0.1], [-2.94, 0], [2.5, 0], [2.5, 0.5], [2.55, 0.55], [2.91, 0.55], [2.95, 0.49], [2.95, 0], [5.2, 0], [5.2, -19]);
  strip("slab", [-2.94, 0], [-2.94, 0.19], [-2.91, 0.22], [-2.53, 0.22], [-2.5, 0.19], [-2.5, 0]);
  for (const [up, radius] of [[0.57, 0.035], [1.035, 0.065]]) {
    const tube = new THREE.CatmullRomCurve3(Array.from({ length: length + 1 }, (_, i) => path(i, -2.72, up)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(tube, length * 2, radius, 12), paint("steel"));
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
  }
}

// Height follows the square of time in free fall. The same coordinates carry the streaks and the wind ripples.
const sheet = /* glsl */ `
in vec2 vAt;
uniform vec3 uSunColor;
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
  vec3 water = mix(vec3(.009,.032,.048), vec3(.043,.177,.157), .56 * stream + .44 * rib);
  vec3 light = vec3(.49,.68,.8) + .09 * uSunColor;
  float glitter = smoothstep(.53,.8,.44 * bead + .36 * thread + .2 * stream);
  float band = exp(-abs(h - .09 + .06 * (stream - .5)) * 12.);
  float sun = band * (.046 + glitter * 2.6) + glitter * .08 * (1. - h);
  color = vec4(mix(water,light, mix(white,1.,churn)) + sun * uSunColor, 1.);
  data = vec4(-.7,.12,0.,1.);
}`;

function water(world: THREE.Group) {
  const pool = grid(320, 1, (i, j) => {
    const p = crest(i / 320);
    if (j) p.x = 202;
    return p;
  });
  const basin = new THREE.Mesh(pool, paint("water"));
  basin.receiveShadow = true;
  world.add(basin);
  const fall = grid(320, 48, (i, j) => {
    const h = j / 48;
    return crest(i / 320, 110 - 9 * h / (1 + h * 0.3), -11 - 16.4 * h * h);
  });
  world.add(new THREE.Mesh(fall, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: shared, fragmentShader: sheet,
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
  const wash = grid(180, 1, (i, j) => crest(i / 180, j ? 50 : 105, -26.96));
  world.add(new THREE.Mesh(wash, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: "out vec2 vAt; void main(){ vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: /* glsl */ `
      in vec2 vAt;
      layout(location=0) out vec4 color;
      layout(location=1) out vec4 data;
      ${AIR}
      void main() {
        vec2 p = vec2(vAt.x * 135., vAt.y * 55.);
        float mask = smoothstep(0., .025, min(vAt.x, 1. - vAt.x)) * (1. - smoothstep(.2, 1., vAt.y));
        float wave = fbm(vec3(p * vec2(.32,.85) - vec2(0.,uTime), uTime * .21));
        float foam = fbm(vec3(p * vec2(1.4,3.2) + wave * 3. - vec2(0.,uTime*2.), uTime * .53));
        float froth = smoothstep(.58, .78, wave * .56 + foam * .44 + .32 * exp(-.19 * p.y));
        color = vec4(vec3(.46,.63,.78), mask * (.1 + .9 * froth));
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
        p.y += age * (1.4 + 6. * seed);
        p.xy += position.xy * (1.4 + 4. * age + seed * 2.);
        depth = -p.z;
        gl_Position = projectionMatrix * p;
        vUv = uv;
      }`,
    fragmentShader: /* glsl */ `
      in vec2 vUv;
      in float age, seed, depth;
      uniform highp sampler2D uDepth;
      uniform vec2 uPixel;
      uniform vec3 uSunColor;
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
        color = vec4(vec3(.6,.8,1.) + uSunColor * .12, .34 * mist * fade * smoothstep(0.,.8,gap));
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
  const hill = grid(80, 70, (i, j) => {
    const z = -480 - i * 2, x = 80 + j * 2;
    return new Vector3(x, ground(x, z), z);
  });
  world.add(new THREE.Mesh(hill, paint("hillside")));
  const train = new THREE.Group();
  for (const i of [-1, 0, 1]) {
    const car = await scatter(i ? "train-nose" : "train-car", [matrixAt({ x: i * 18, y: 0, z: 0, turn: i < 0 ? Math.PI / 2 : -Math.PI / 2 })]);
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
