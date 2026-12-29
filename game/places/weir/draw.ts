import * as THREE from "three";
import { view } from "../../look/drift";
import { AIR } from "../../look/air";
import { paint, shared } from "../../look/paint";
import { SEA } from "../../look/sea";
import { WATER } from "../../world/level";
import type { Drawing } from "../place";
import { woodsAt } from "../../world/hills";
import { dig } from "../../world/hills.draw";
import { LAND, RAIL, isOurs, ground, crest, length, path } from "./weir";

const { Vector3 } = THREE;

/** Rows across a surface. UVs are distances along the two axes of the grid, from 0 to 1. */
function grid(n: number, m: number, point: (i: number, j: number) => THREE.Vector3) {
  const verts = (n + 1) * (m + 1);
  const positions = new Float32Array(verts * 3);
  const uv = new Float32Array(verts * 2);
  const indices = new Uint32Array(n * m * 6);
  let pOff = 0, uOff = 0, iOff = 0;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    for (let j = 0; j <= m; j++) {
      const p = point(i, j);
      positions[pOff++] = p.x;
      positions[pOff++] = p.y;
      positions[pOff++] = p.z;
      uv[uOff++] = u;
      uv[uOff++] = j / m;
      if (!i || !j) continue;
      const a = i * (m + 1) + j;
      indices[iOff++] = a - m - 2;
      indices[iOff++] = a - 1;
      indices[iOff++] = a;
      indices[iOff++] = a;
      indices[iOff++] = a - m - 1;
      indices[iOff++] = a - m - 2;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.computeVertexNormals();
  return g;
}

function walk(world: THREE.Group) {
  const add = (geometry: THREE.BufferGeometry, surface: string, casts = true) => {
    const mesh = new THREE.Mesh(geometry, paint(surface));
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    world.add(mesh);
  };
  /** Sweeps a profile along the path. Its corners stay sharp, and the edges wander a little, as worn concrete does. */
  const strip = (name: string, casts: boolean, ...profile: number[][]) => profile.slice(1).forEach((to, j) => {
    const from = profile[j];
    const geometry = grid(length * 2, 1, (i, k) => {
      const [side, up] = k ? to : from;
      const worn = Math.abs(up) < 0.6 && up !== 0 ? 0.014 * Math.sin(i * 1.7 + side) * Math.sin(i * 0.37) : 0;
      return path(i / 2, side + worn, up + worn);
    });
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length, uv.getY(i) ? to[0] : from[0]);
    add(geometry, name, casts);
  });
  // The faces of the wall would throw shadows on themselves, so a core inside it does that for them.
  strip("weir_path", false, [-3, -19], [-3, 0], [2.5, 0]);
  strip("weir_path", false, [2.95, 0], [5.4, 0], [5.4, -19]);
  strip("weir_path", true, [-2.5, -19], [-2.5, -0.5], [4.9, -0.5], [4.9, -19]);
  strip("weir_kerb", true, [2.5, 0], [2.5, 0.48], [2.56, 0.55], [2.9, 0.55], [2.95, 0.48], [2.95, 0]);
  strip("weir_kerb", true, [-3.04, -0.12], [-3.04, 0.18], [-3, 0.22], [-2.5, 0.22], [-2.44, 0.16], [-2.44, 0]);
  for (const [up, radius] of [[0.57, 0.026], [1.035, 0.044]]) {
    const along = Array.from({ length: length + 1 }, (_, i) => path(i, RAIL, up));
    // Round the corner and across the end of the path.
    along.push(...[-0.9, 0.95, 3.1].map((side) => path(length, side, up)));
    const tube = new THREE.CatmullRomCurve3(along, false, "centripetal");
    add(new THREE.TubeGeometry(tube, length * 2, radius, 12), "weir_rail");
  }
}

/** How much water runs over the crest at a spot along it. It gathers in chutes, and thins out between them. */
const CHUTES = /* glsl */ `
float dipAt(float x) { return .42 * noise(vec3(x * .087, 7., 13.)) + .36 * noise(vec3(x * .37, 2., 21.)) + .22 * noise(vec3(x * 1.31, 5., 33.)); }
/** How far the water stands out from the wall, from 0 to 1. */
float thick(float x) { return smoothstep(.42, .64, dipAt(x)) * (.8 + .4 * noise(vec3(x * 1.9, 3., 71.))); }
`;

// Height follows the square of time in free fall. The same coordinates carry the streaks and the wind ripples.
const sheet = /* glsl */ `
in vec2 vAt; in vec3 vSpot, vChute;
uniform vec3 uSun, uSunColor, uAirLight;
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
  // Every chute is a rope of water of its own, that breaks up at its own height, and shades the side away from the light.
  float bulk_ = noise(vec3(x * .8 + rib * .3, 1., 57.)), body = vChute.y, side = vChute.z * smoothstep(0., .3, h);
  float white = smoothstep(.63, .91, .26 * rib + .31 * stream + .43 * thread + h * mix(.03, .22, bulk_));
  float churn = smoothstep(.92, 1.12, h + (thread - .49) * .32 + (rib - .5) * .14);
  float bulk = smoothstep(.3, .7, noise(vec3(x * .16, t * .25, 3.)));
  vec3 water = mix(vec3(.016,.085,.10), vec3(.065,.31,.25), pow(smoothstep(.28,.72,.45 * stream + .2 * rib + .2 * bulk + .15 * thread), 1.4)) * mix(1.1, .8, h) * uAirLight * 1.9;
  vec3 light = vec3(.8,1.02,1.08) * uAirLight * 2.2 + .1 * uSunColor;
  float glitter = smoothstep(.56,.8,.44 * bead + .36 * thread + .2 * stream);
  float band = exp(-abs(h - .07 + .07 * (stream - .5)) * 9.);
  float sun = band * (.13 + glitter * 2.4) * mix(.35, 1.4, bulk) + glitter * .05 * (1. - h);
  // The crest has settled unevenly. Water gathers in chutes, and between them it only trickles over the stone of the spillway.
  float dip = vChute.x;
  float full = smoothstep(.43, .50, dip + .16 * (noise(vec3(x * 2.3, h * 5. - uTime * .4, 40.)) - .5) + .1 * (thread - .5));
  // On the way down a chute tears into strands, and the strands into clots with air between them. The thinner it is, the sooner.
  float strand = noise(vec3(x * 1.7 + rib * .6, t * .35, 63.)), clot = noise(vec3(x * 3.4 + stream, t * 3.1, 29.));
  float torn = smoothstep(.12, .85, h + .45 * (bulk_ - .5) - .5 * (dip - .5)), held = .55 * strand + .30 * clot + .15 * thread;
  full *= smoothstep(0., .09, held - mix(0., .53, torn) + .05);
  // The torn edges of a strand are white.
  white = max(white, torn * smoothstep(.17, .05, held - mix(0., .53, torn)) * .85);
  // Here and there a stone stands out and breaks the thinner water into white.
  float place = x / 2.6 + .5 * noise(vec3(x * .5, 8., 1.)), jut = hash(vec3(floor(place), 9., 9.)), top = .22 + .5 * jut + .05 * pow(abs(fract(place) - .5) * 2., 2.);
  float ledge = (1. - smoothstep(.45, .66, dip)) * step(.35, fract(jut * 13.)) * smoothstep(top, top + .05, h + .05 * (thread - .5)) * smoothstep(top + .4, top + .05, h) * smoothstep(0., .22, .5 - abs(fract(place) - .5));
  white = max(white, ledge * smoothstep(.3, .62, .5 * thread + .5 * stream));
  // The edge is chipped, so the water turns white where it lets go.
  white = max(white, smoothstep(.085, .01, abs(h - .035 - .05 * (stream - .5))) * smoothstep(.34, .62, .6 * thread + .4 * noise(vec3(x * 3.1, 4., 90.))));
  // Which way along the crest the light comes from.
  vec2 crest_ = normalize(dFdx(vSpot.xz) * dFdx(x) + dFdy(vSpot.xz) * dFdy(x));
  float way = -dot(crest_, normalize(uSun.xz));
  vec2 block = vec2(x / 1.9, h * 16.4 / .85); block.x += .5 * mod(floor(block.y), 2.);
  vec2 joint = min(fract(block), 1. - fract(block)) * vec2(1.9, .85);
  float own = hash(vec3(floor(block), 6.)), grain = noise(vec3(x * 5., h * 70., 3.));
  vec3 stone = mix(vec3(.030, .034, .036), vec3(.085, .083, .072), own) * (.5 + grain);
  stone = mix(stone, vec3(.020, .043, .016) * (.6 + grain), smoothstep(.42, .66, noise(vec3(x * .9, h * 13., 9.)) + .2 * h));
  stone *= mix(.3, 1., smoothstep(.015, .07, min(joint.x, joint.y)));
  float trickle = smoothstep(.55, .74, thread * .65 + .35 * noise(vec3(x * 6., 1., 50.)));
  stone = stone * uAirLight * 1.3 + (trickle * .2 + .1 * bead * grain) * light;
  float shape = mix(1., mix(.5, 1.12, body) * clamp(1. + 1.1 * side * way, .45, 1.5), 1. - churn);
  vec3 falling = mix(water, light, mix(white, 1., churn)) * shape + sun * uSunColor * mix(vec3(1.8, 1.2, .42), vec3(1.), smoothstep(.25, .5, uSun.y));
  color = vec4(mix(stone, falling, max(full, churn)), 1.);
  data = vec4(-.7, .12, .06 * (1. - full), 1.);
}`;

function water(world: THREE.Group) {
  const pool = grid(320, 1, (i, j) => {
    const p = crest(i / 320);
    if (j) p.x = 202;
    return p;
  });
  // Distance to the inside of the inspection path, measured along each row.
  const bank = Array.from({ length: length - 59 }, (_, i) => path(i + 60, -3));
  const uv = pool.getAttribute("uv");
  for (let i = 0; i <= 320; i++) {
    const p = crest(i / 320);
    const k = bank.findIndex((b) => b.z <= p.z);
    if (k < 1) {
      uv.setX(2 * i, 10);
      uv.setX(2 * i + 1, 10);
      continue;
    }
    const a = bank[k - 1], b = bank[k];
    const dx = b.x - a.x, dz = b.z - a.z;
    const gap = (x: number) => ((x - a.x) * dz - (p.z - a.z) * dx) / Math.hypot(dx, dz);
    uv.setX(2 * i, gap(p.x));
    uv.setX(2 * i + 1, gap(202));
  }
  const basin = new THREE.Mesh(pool, paint("weir_basin"));
  basin.receiveShadow = true;
  world.add(basin);
  const fall = grid(480, 32, (i, j) => {
    const h = j / 32;
    return crest(i / 480, 110 - 9 * h / (1 + h * 0.3), -11 - 16.4 * h * h);
  });
  world.add(new THREE.Mesh(fall, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, ...view }, fragmentShader: sheet,
    vertexShader: /* glsl */ `
      out vec2 vAt; out vec3 vSpot, vChute;
      ${AIR}${CHUTES}
      void main() {
        vAt = uv;
        vec3 p = position;
        vec2 across = normalize(p.xz - vec2(65., -503.));
        p.xz += across * (.04 + .8 * uv.y * uv.y) * (noise(vec3(uv.x * 168., 6. * uv.y - 3.3 * uTime, 1.)) - .5);
        // How low the crest lies, how thick the water is, and to which side it thins. They change too slowly along the crest to work them out for every pixel.
        float x = uv.x * 135.;
        vChute = vec3(dipAt(x), thick(x), thick(x + .45) - thick(x - .45));
        p.xz -= across * 1.5 * vChute.y * smoothstep(0., .35, uv.y);
        vSpot = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
  })));
  // Lacy wash spreading from the line of impact.
  const wash = grid(180, 40, (i, j) => crest(i / 180, 105 - (j / 40) * 55, WATER + 0.12));
  world.add(new THREE.Mesh(wash, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, ...view }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -200,
    vertexShader: `out vec2 vAt; uniform float uTime; ${SEA} void main(){ vAt = uv; vec3 p = position; p.y += seaAt(p.xz, uTime, runs(fromShaft(p.xz), chart(p.xz).r)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }`,
    fragmentShader: /* glsl */ `
      in vec2 vAt;
      layout(location=0) out vec4 color;
      layout(location=1) out vec4 data;
      uniform vec3 uAirLight;
      ${AIR}
      void main() {
        vec2 p = vec2(vAt.x * 135., vAt.y * 55.);
        float mask = smoothstep(0., .2, min(vAt.x, 1. - vAt.x)) * (1. - smoothstep(.2, 1., vAt.y));
        float wave = fbm(vec3(p * vec2(.32,.85) - vec2(0.,uTime), uTime * .21));
        float foam = fbm(vec3(p * vec2(1.4,3.2) + wave * 3. - vec2(0.,uTime*2.), uTime * .53));
        float froth = smoothstep(.58, .78, wave * .56 + foam * .44 + .32 * exp(-.19 * p.y));
        color = vec4(vec3(.72,.92,1.) * uAirLight * 2.2, mask * froth);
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
  // Precompute ground(x, z) once on a 3-meter padded grid so both vertex heights and the 4-neighbor `around` slope reuse it.
  const pad = 3, pWide = wide + 1 + pad * 2, pDeep = deep + 1 + pad * 2;
  const gGrid = new Float32Array(pWide * pDeep);
  for (let i = 0; i < pDeep; i++) {
    const z = LAND.z[0] + i - pad;
    const row = i * pWide;
    for (let j = 0; j < pWide; j++) gGrid[row + j] = ground(LAND.x[0] + j - pad, z);
  }
  const verts = (deep + 1) * (wide + 1);
  const positions = new Float32Array(verts * 3);
  const uv = new Float32Array(verts * 2);
  const indices = new Uint32Array(deep * wide * 6);
  let pOff = 0, uOff = 0, iOff = 0;
  for (let i = 0; i <= deep; i++) {
    const z = LAND.z[0] + i;
    const pRow = (i + pad) * pWide;
    for (let j = 0; j <= wide; j++) {
      const x = LAND.x[0] + j;
      const gIdx = pRow + j + pad;
      const ours = isOurs(x, z);
      const y = ours ? gGrid[gIdx] : -60;
      positions[pOff++] = x;
      positions[pOff++] = y;
      positions[pOff++] = z;
      const around = (gGrid[gIdx - 3] + gGrid[gIdx + 3] + gGrid[gIdx - 3 * pWide] + gGrid[gIdx + 3 * pWide] - 4 * y) / 12;
      uv[uOff++] = THREE.MathUtils.clamp(0.78 - around * 1.4, 0.2, 1);
      uv[uOff++] = woodsAt(x, z) / 2;
      if (i && j) {
        const a = i * (wide + 1) + j;
        indices[iOff++] = a - wide - 2;
        indices[iOff++] = a - 1;
        indices[iOff++] = a;
        indices[iOff++] = a;
        indices[iOff++] = a - wide - 1;
        indices[iOff++] = a - wide - 2;
      }
    }
  }
  const hill = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(positions, 3))
    .setAttribute("uv", new THREE.BufferAttribute(uv, 2))
    .setIndex(new THREE.BufferAttribute(indices, 1));
  hill.computeVertexNormals();
  const rock = new THREE.Mesh(hill, dig(hill));
  rock.receiveShadow = true;
  world.add(rock);
  return { world, air: spray() };
}
