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

/** The middle of the arc that the crest follows, on the map, and how far the crest lies from it. The water falls towards the middle. */
const MIDDLE = new THREE.Vector2(65, -503), CREST = 110;
/** The far end of the crest, as an angle around the middle. */
const END = 1.34;
/** How far from the middle the water meets the sea. */
const FOOT = CREST - 4.6;
/** Seconds that the water takes to fall. */
const FALL = 1.82;
const around = (a: number, r: number, y: number) => new Vector3(MIDDLE.x + r * Math.cos(a), y, MIDDLE.y - r * Math.sin(a));
/** The wall of the path just inside its face: how far each spot lies from the middle, and at what angle. */
const wall = Array.from({ length: 60 }, (_, i) => {
  const p = path(60 + i, -2.7);
  return [Math.hypot(p.x - MIDDLE.x, p.z - MIDDLE.y), Math.atan2(MIDDLE.y - p.z, p.x - MIDDLE.x)];
});
/** Where water that far from the middle meets the wall of the path. */
function wallAt(r: number) {
  const k = Math.max(1, wall.findIndex(([far]) => far >= r));
  const [[r0, a0], [r1, a1]] = [wall[k - 1], wall[k]];
  return THREE.MathUtils.lerp(a0, a1, THREE.MathUtils.clamp((r - r0) / (r1 - r0), 0, 1));
}

/** The light of the sky on white water. It rises less than the sky does, so that the falls keep their texture in every weather. */
const SKYLIGHT = /* glsl */ `vec3 skylight() { return uAirLight * 1.45 / (1. + 2.4 * dot(uAirLight, vec3(.33))); }`;

/** The falling water. It starts as the surface of the basin, bends over the crest and falls as one body that reaches back to the wall. At the far end it rounds the corner, so its whole depth shows from the side.
 * `aFlow` is where it is along the crest in meters, how many seconds ago it passed the crest, and how freely it moves. */
function sheetShape() {
  const rows = [
    ...[-4.5, -3.6, -2.7, -2, -1.4, -0.9, -0.45].map((out) => [out, -10.94 - 0.26 * THREE.MathUtils.smoothstep(out, -2.7, 0), out / 4]),
    ...Array.from({ length: 37 }, (_, j) => {
      const h = j / 36;
      return [7.6 * h / (1 + 0.65 * h), -11.2 - 16.4 * h * h, FALL * h];
    }),
  ];
  const long = 480, bend = 14, flow: number[] = [];
  const shape = grid(long + bend, rows.length - 1, (i, j) => {
    const [out, y, time] = rows[j];
    const turn = Math.max(0, i - long) / bend * Math.PI / 2;
    const from = wallAt(CREST - out), a = THREE.MathUtils.lerp(from, END, Math.min(1, i / long));
    flow.push((a - 0.113) * CREST + turn * 2.4, time, Math.cos(turn));
    if (!turn) return around(a, CREST - out, y);
    return around(END + 2.1 / CREST * Math.sin(turn), CREST - THREE.MathUtils.lerp(-0.2, out, Math.cos(turn) ** 0.7), y);
  });
  return shape.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 3));
}

const sheet = /* glsl */ `
in vec2 vFlow, vFold; in vec3 vSpot, vOut; in float vLoose;
uniform vec3 uSun, uSunColor, uAirLight;
layout(location=0) out vec4 color;
layout(location=1) out vec4 data;
${AIR}${SEA}${SKYLIGHT}
void main() {
  // Upstream it fades into the basin.
  float x = vFlow.x, h = max(0., vFlow.y) / ${FALL}, t = vFlow.y - uTime;
  if (smoothstep(-1.1, -.68, vFlow.y) < turns(gl_FragCoord.xy)) discard;
  // Grain smaller than a pixel melts together.
  float wide = max(fwidth(x), 1.5 * fwidth(vFlow.y)), near = smoothstep(.16, .03, wide), close = smoothstep(.05, .01, wide), falling = smoothstep(.06, .42, h);
  float rib = noise(vec3(x * .5, t * .6, 8.));
  // Lumps on the crest are as long as they are wide. The fall draws them out into strands.
  float strand = fbm(vec3(x * 1.5 + rib * .8, t * 1.5, 2.));
  float thread = mix(fbm(vec3(x * 3.1 + strand * 2., t * 9., 11.)), fbm(vec3(x * 6.5 + strand * 1.6, t * 4.2, 23.)), falling);
  float bead = mix(.5, noise(vec3(x * 23., t * mix(60., 26., falling), 17.)), close);
  thread = mix(.5, thread, mix(.5, 1., near));
  // Up close, small ripples run over the crest, with threads of foam drawn out between them.
  vec2 fine = near > 0. ? vec2(noise(vec3(x * 7., t * 24., 41.)), noise(vec3(x * 17. + strand * 3., t * 52., 47.))) - .5 : vec2(0.);
  float drawn = near > 0. ? noise(vec3(x * 21. + strand * 6. + rib * 3., t * 4.2, 53.)) * .6 + noise(vec3(x * 9. + strand * 4., t * 2.6, 59.)) * .4 : 0.;
  float foam = near * smoothstep(.58, .86, drawn + .55 * fine.y + .35 * fine.x + .25 * (strand - .5)) * smoothstep(-.9, -.1, vFlow.y);
  vec3 sky = skylight();
  vec3 eye = normalize(cameraPosition - vSpot), n = normalize(vOut);
  if (dot(n, eye) < 0.) n = -n;
  // Ripples and strands tilt the surface.
  vec3 along = normalize(vec3(vSpot.z + 503., 0., 65. - vSpot.x)), down = normalize(cross(n, along));
  float tilt = noise(vec3(x * 3.1 + .35, t * 9., 11.)) - noise(vec3(x * 3.1 - .35, t * 9., 11.)), pitch = noise(vec3(x * 2.3, t * 11. + .4, 31.)) - noise(vec3(x * 2.3, t * 11. - .4, 31.));
  vec3 bent = normalize(n + along * (vFold.y * .9 + tilt * .5 * near + (bead - .5) * .35 + near * fine.x * .7 + close * fine.y * .6) + down * (pitch * .45 * near * (1. - .6 * falling) + (thread - .5) * .4 + near * fine.y * .5));
  // Deep and dark where the body is thick, clear and green where it bends over the crest, with more air in it on the way down.
  float glass = smoothstep(-.12, .10, vFlow.y / ${FALL}) * smoothstep(.55, .08, h);
  vec3 water = mix(vec3(.008,.050,.060), vec3(.030,.175,.155), smoothstep(.3, .72, .45 * strand + .35 * vFold.x + .2 * thread));
  water = mix(water, vec3(.038,.195,.165), glass * smoothstep(.25, .75, .6 * strand + .4 * vFold.x)) * sky * 1.9;
  // Seen from the side, the body of the fall keeps the light out.
  water *= mix(.42, 1., smoothstep(0., .75, vLoose));
  float rim = .03 + .97 * pow(1. - max(0., dot(bent, eye)), 5.);
  water = mix(water, sky * mix(.25, 1.9, smoothstep(-.1, .8, reflect(-eye, bent).y)), min(.5, rim));
  // White strands thicken on the way down, and most between the folds.
  float air = smoothstep(.58, .80, .48 * thread + .34 * strand + .06 * bead + .06 * rib + .30 * h * h + .10 * h - .12 * (vFold.x - .5));
  air = max(air * mix(.35, .95, smoothstep(0., .6, h)), .6 * foam);
  float heave = .6 * noise(vec3(x * .23, uTime * .23, 5.)) + .4 * noise(vec3(x * .9, uTime * .7 - h * 3., 6.));
  float churn = smoothstep(.74, 1.0, h + (heave - .5) * .30 + (thread - .5) * .30);
  vec3 light = vec3(.80,1.0,1.05) * sky * 2.0 + .07 * uSunColor;
  float lit = mix(.62, 1.12, smoothstep(.2, .8, .5 + 1.1 * dot(bent, normalize(vec3(uSun.x, .8, uSun.z)))));
  vec3 white = light * lit * (.72 + .5 * thread + .2 * (bead - .5));
  // The low sun breaks up in the ripples, and shines through the crest where the water is thin.
  float glint = pow(max(0., dot(bent, normalize(uSun + eye))), 90.) * (1. - falling);
  float through = glass * pow(max(0., dot(-eye, uSun)), 3.) * (.4 + .6 * strand);
  vec3 col = mix(water * mix(.75, 1.1, vFold.x), white, max(air, churn));
  col += uSunColor * (glint * .5 + through * vec3(.03, .10, .06)) * (1. - churn);
  color = vec4(col, 1.);
  data = vec4(-.7, .12, 0., 1.);
}`;

function water(world: THREE.Group) {
  // The basin ends under the start of the falling water.
  const edge = (i: number) => crest(i / 320, CREST + 2.6);
  const pool = grid(320, 1, (i, j) => {
    const p = edge(i);
    if (j) p.x = 202;
    return p;
  });
  // Distance to the inside of the inspection path, measured along each row.
  const bank = Array.from({ length: length - 59 }, (_, i) => path(i + 60, -3));
  const uv = pool.getAttribute("uv");
  for (let i = 0; i <= 320; i++) {
    const p = edge(i);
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
  world.add(new THREE.Mesh(sheetShape(), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, ...view }, fragmentShader: sheet,
    vertexShader: /* glsl */ `
      in vec3 aFlow;
      out vec2 vFlow, vFold; out vec3 vSpot, vOut; out float vLoose;
      ${AIR}
      /** The water hangs in broad folds that hardly move along the crest. */
      float fold(float x) { return .5 * noise(vec3(x * .19, uTime * .05, 57.)) + .5 * noise(vec3(x * .62, uTime * .11, 21.)); }
      void main() {
        vFlow = aFlow.xy; vOut = normal; vLoose = aFlow.z;
        float x = aFlow.x, h = max(0., aFlow.y) / ${FALL}, hang = smoothstep(0., .6, h);
        vFold = vec2(fold(x), (fold(x - .4) - fold(x + .4)) * hang);
        vec3 p = position;
        vec2 out_ = normalize(vec2(${MIDDLE.x}., ${MIDDLE.y}.) - p.xz);
        p.xz += out_ * aFlow.z * (1.1 * hang * (vFold.x - .5) + (.02 + .35 * h * h) * (noise(vec3(x * 1.25, 6. * h - 3.3 * uTime, 1.)) - .5));
        vSpot = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
  })));
  // White water boils along the foot. Foam spreads from it over the pool in webs that turn and fade.
  const reach = 56;
  const wash = grid(200, 48, (i, j) => {
    const r = FOOT + 2 - (j / 48) * reach;
    return around(THREE.MathUtils.lerp(wallAt(r), END + 0.4, i / 200), r, WATER + 0.12);
  });
  world.add(new THREE.Mesh(wash, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, ...view }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -200,
    vertexShader: `out vec3 vSpot; uniform float uTime; ${SEA} void main(){ vec3 p = position; p.y += seaAt(p.xz, uTime, runs(fromShaft(p.xz), chart(p.xz).r)); vSpot = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }`,
    fragmentShader: /* glsl */ `
      in vec3 vSpot;
      layout(location=0) out vec4 color;
      layout(location=1) out vec4 data;
      uniform vec3 uAirLight; uniform float uTime;
      ${SEA}${SKYLIGHT}
      /** Foam at a spot: how white its web is, how thick it lies, and its grain. */
      vec3 web(vec2 q, float again, float fresh, float away) {
        vec2 slow = cloud(vec3(q * .10, again + uTime * .035));
        // Eddies wind the threads up.
        q += 7. * (slow - .5);
        vec2 lace = cloud(vec3(q * .21, again + uTime * .06)), fine = cloud(vec3(q * .8, again + uTime * .14));
        float thick = .6 * slow.r + .4 * lace.g, wide = mix(.035, .12, fresh) * mix(.5, 1.5, fine.g) + .0003 * away;
        float big = smoothstep(wide, wide * .3, abs(.8 * lace.r + .2 * fine.r - .5)), small = smoothstep(wide * 1.3, wide * .4, abs(.65 * fine.r + .35 * lace.g - .5));
        return vec3(max(big, small * smoothstep(.45, .75, thick + .35 * fresh) * .8) * smoothstep(.30, .52, thick + .30 * fresh), thick, fine.g);
      }
      void main() {
        vec2 q = vSpot.xz - vec2(${MIDDLE.x}., ${MIDDLE.y}.);
        float turn = clamp(atan(-q.y, q.x), -.3, ${END + 0.01});
        vec2 foot = ${FOOT.toFixed(1)} * vec2(cos(turn), -sin(turn));
        float out_ = distance(q, foot), away = distance(vSpot, cameraPosition), fresh = exp(-out_ / 14.);
        // It drifts away from the foot, faster close by. Two layers take turns, so that neither is drawn out for long.
        vec2 flow = (foot - q) / max(out_, .01) * mix(.5, 2.2, exp(-out_ / 9.)) * 7. * (dot(q, q) < ${(FOOT * FOOT).toFixed(1)} ? 1. : -1.);
        float age = uTime / 7., one = fract(age), two = fract(age + .5), share = smoothstep(.15, .85, abs(2. * one - 1.));
        vec3 foam = mix(web(vSpot.xz + flow * one, floor(age) * 3.7, fresh, away), web(vSpot.xz + flow * two, floor(age + .5) * 3.7 + 1.9, fresh, away), share);
        float crumb = away < 60. ? mix(cloud(vec3(vSpot.xz * 5.5, uTime * .4)).r, .5, smoothstep(15., 60., away)) : .5;
        float thread = foam.x * mix(.65, 1., smoothstep(.3, .6, crumb));
        float boil = smoothstep(.55, .95, 1.35 * exp(-out_ / 7.) + .7 * (foam.y - .5) + .7 * (foam.z - .5) + .3 * (crumb - .5));
        float white = max(thread * mix(.6, .95, fresh), boil), fade = smoothstep(${reach - 6}., 18., out_);
        // The air that was beaten into the water makes it pale around the foam.
        float pale = .6 * exp(-out_ / 11.) * (.5 + foam.y);
        float a = max(white, pale) * fade;
        vec3 sky = skylight(), foamy = vec3(.76,.95,1.) * sky * (1.85 + .5 * foam.z * boil + .5 * (crumb - .5));
        color = vec4(mix(vec3(.09,.34,.32) * sky * 1.5, foamy, white / max(max(white, pale), .001)), a);
        data = vec4(0.);
      }`,
  })));
}

// Spray rises in small bursts that drift out from the base of the fall.
function spray() {
  const count = 380;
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
      ${AIR}${SKYLIGHT}
      void main() {
        float z = texture(uDepth, gl_FragCoord.xy * uPixel).r * 2. - 1.;
        float gap = 720. / (3000.12 - z * 2999.88) - depth;
        if (gap < 0.) discard;
        float fleck = fbm(vec3(vUv * vec2(7.,4.) + seed * 35., age * 2.));
        float edge = length(vUv - .5) + .45 * (.5 - fleck);
        float mist = 1. - smoothstep(.07,.44,edge);
        float fade = smoothstep(0.,.17,age) * (1. - smoothstep(.24,1.,age));
        color = vec4(vec3(.85,1.05,1.15) * skylight() * 2.1 + uSunColor * .09, .46 * mist * fade * smoothstep(0.,.8,gap));
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, count);
  const foot = (i: number) => {
    const r = FOOT - 1.2 + 1.8 * Math.sin(i * 58);
    return around(THREE.MathUtils.lerp(wallAt(r) + 0.01, END + 0.015, i / (count - 1)), r, -27);
  };
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(foot(i)));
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
