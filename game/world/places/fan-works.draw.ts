import * as THREE from "three";
import { AIR } from "../../look/air";
import { shared, texture } from "../../look/paint";
import { load } from "../models";
import type { Drawing } from "./draw";
import { bearing, shaft } from "./fan-works";

// All the light in the chamber is measured from the shaft. Positive z points out of the duct.
const vertexShader = /* glsl */ `
uniform vec3 shaft;
uniform mat3 basis;
uniform float uTime;
out vec3 p, n, local;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  local = position;
  #ifdef WATER
    float crest = sin(local.z * 1.18 + uTime * 2.7 + 1.6 * sin(.55 * local.x + uTime));
    float coast = smoothstep(7., 14., abs(local.x)) * smoothstep(37., 22., world.x - shaft.x);
    world.y += (.38 + .48 * coast) * crest + .17 * sin(local.x * 2.2 + local.z * 3.4 + uTime * 3.) + coast * .57;
  #endif
  vec3 delta = world.xyz - shaft;
  p = basis * delta;
  vec3 norm = mat3(modelMatrix) * normal;
  n = basis * norm;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */ `
${AIR}
in vec3 p, n, local;
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 data;
uniform vec3 shaft;
uniform mat3 basis;
uniform float angle, polish;
uniform sampler2D paintMap, rustMap;
const vec3 gold = vec3(1., .41, -.149);

// Project the swept, pitched blades onto the lining from the light behind them.
float beam(vec3 q) {
  vec2 at = mix(vec2(16.,-14.), q.xy, 16. / (16. + max(0., q.z)));
  float r = length(at), blur = .23 + abs(q.z) * .11;
  float t = clamp((r - 3.75) / 25.95, 0., 1.);
  float a = atan(at.y, at.x) - angle + .04 * sin(t * 3.14159);
  float off = (fract(a * .95493 + .5) - .5) * 1.0472 * r;
  float edge = abs(off) - (1.4 + 4.1 * t + .8 * sin(t * 3.14159));
  return smoothstep(-blur, blur, edge);
}

float vapor(vec3 pos) {
  vec3 q = pos * .49 + vec3(.12, -.32, -.22) * uTime;
  q.xy += fbm(q * .7 + 3.) * 1.6;
  return fbm(q) * .81 + fbm(q * 5.) * .19;
}

void main() {
  vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.);
  vec3 e = cameraPosition - shaft;
  vec3 eye = basis * e, view = normalize(eye - p);
  vec3 c;
  float wet = 0.;
  #ifdef CLIFF
    vec2 crag = p.xy * vec2(.31,.078) + p.z * .09 + .055 * fbm(p);
    float split = texture(rustMap, crag * .52).r * 3.6;
    float face = dot(N, normalize(vec3(.56, 1., .2)));
    c = vec3(.024,.026,.032) * (.52 + .52 * face) * (.2 + 1.4 * split) * (.26 + fbm(p * .36)) * (1.2 + .5 * noise(p * 3.));
    if (p.y > 20. && N.y > .55) c *= vec3(1.45,1.43,.48);
  #elif defined(WHITE)
    c = vec3(1.28,.98,.51);
  #elif defined(LAMP)
    c = vec3(3.4, .72, -.08);
  #else
    vec2 uv = abs(N.x) > .7 ? local.zy : abs(N.y) > .7 ? local.xz : local.xy;
    float fleck = texture(paintMap, uv / 4.).r * 4.;
    float rust = texture(rustMap, uv / 8.).r * 4.;
    float wear = (.38 + .62 * fleck) * (.73 + .27 * rust);
    vec3 light = normalize(vec3(16., -14., -16.) - p);
    float streaks = noise(vec3(uv.x * 9., uv.y * .28, 3.));
    wear *= .68 + .6 * streaks;
    float wash = smoothstep(-8., 1., p.z) * (.02 + beam(p)) * exp(-.085 * max(0., p.z));
    float rim = pow(1. - clamp(dot(view, N), 0., 1.), 3.);
    c = vec3(.024, .020, .024) * wear * polish * (.45 + .75 * max(0., dot(N, normalize(vec3(-.3,.8,.4)))));
    float shineEdge = pow(max(dot(reflect(-view, N), normalize(vec3(-.45, .6, -.72))), 0.), 24.);
    c += vec3(.47,.27,.12) * shineEdge * wear * polish;
    c += gold * wear * (.052 * wash * max(0., dot(N, light)) + .015 * rim * polish);
    c += vec3(.029, .018, .011) * wash * wear * max(0., 1. - abs(length(p.xy) - 30.) * .32);
    #ifdef ROTOR
      c += vec3(.005,.003,.002) * wear * pow(abs(dot(N, view)), 8.) * (.25 + .75 * streaks);
    #endif
    // Pools from the caged lamps on the upper gallery.
    if (p.x > 23. && p.y > -12. && p.x < 30.) {
      float dz = min(abs(p.z - 28.), min(abs(p.z - 21.), min(abs(p.z - 16.), min(abs(p.z - 10.), abs(p.z - 6.)))));
      vec3 bulb = vec3(28.65 - p.x, -4.78 - p.y, dz);
      float pool = max(0., 1. - dot(bulb, bulb) / 14.) * smoothstep(.06, .19, dot(bulb,bulb));
      c += vec3(1.,.37,.005) * wear * pool * pool * (.16 + .56 * abs(N.y)) / (.44 + dot(bulb, bulb));
      if (N.y > .91 && abs(p.y + 7.) < .05) {
        vec2 grid = abs(fract(p.xz * 21.) - .5);
        c *= mix(.18, 1.2, smoothstep(.28, .46, max(grid.x,grid.y)));
        c += gold * pow(max(0.,1. - abs(p.x - 28.55)), 5.) * fleck * .15;
      }
    }
    if (p.x > 30. && p.x < 36. && p.y > -8. && p.y < -3. && p.z < 10.) {
      vec3 bulb = vec3(35.13 - p.x, -4.78 - p.y, mod(p.z + 1., 6.) - 3.);
      float r = dot(bulb, bulb);
      c += vec3(1.,.4,.07) * wear * smoothstep(.06,.18,r) * (.35 + .6 * abs(N.y)) / (.5 + r);
    }
    #ifdef WATER
      float roll = fbm(p * vec3(1.2, 2., 3.1) + vec3(.25, 0., 2.) * uTime);
      float comb = fbm(p * vec3(4., 6., 12.) + uTime * .9);
      float foam = smoothstep(.28, 1.42, p.y + 27.94 + 1.6 * (comb - .5));
      float shine = smoothstep(.55, .75, .54 * roll + .46 * comb);
      N = normalize(N + vec3(roll - .5, 0., comb - .5) * .51);
      float lit = beam(p) * exp(-.12 * abs(p.z + 4.)) * smoothstep(-12., 6., p.x);
      c = vec3(.014,.013,.012) * wear + vec3(.2,.15,.12) * foam * comb * (.22 + .78 * smoothstep(10.,-10.,p.x));
      c += gold * lit * (.014 + shine * .94);
      wet = .09;
    #endif
  #endif
  float deep = max(0., -p.z);
  c = mix(c, vec3(.038,.031,.024), smoothstep(24.,104.,deep) * .6);
  // Light scattered by the bank of steam behind the blades.
  #if !defined(ROTOR) && !defined(CLIFF)
  if (p.z < -1.1 && view.z > 0.) {
    vec3 q = eye - view * ((eye.z + 2.) / view.z);
    float d = vapor(q);
    float fall = 1. - smoothstep(3., 27., length((q.xy - vec2(20.,-16.)) * vec2(1.06,1.04)) + (d - .5) * 18.);
    fall *= smoothstep(-6., 11., q.x) * smoothstep(-30., -24., q.y);
    float glow = 1. - smoothstep(7., 30., length(q.xy) + (d - .5) * 21.);
    fall = max(fall, .98 * smoothstep(10., 23., eye.x) * (1. - smoothstep(6., 24., length(q.xy - vec2(17., -4.)) + (d-.5)*17.)));
    fall = mix(fall, glow, smoothstep(25., 54., eye.z));
    c *= exp(-8. * fall);
    c += mix(gold, vec3(1.,.28,-.088), smoothstep(30.,55.,eye.z)) * fall * fall * (.21 + 4.55 * d * d);
  }
  #endif
  if (p.y < -20.) {
    float spray = vapor(p * 1.62);
    float coast = smoothstep(4., 13., abs(p.x));
    float froth = smoothstep(.34,.74,spray) * smoothstep(8., 0., p.y + 27.) * coast;
    c += vec3(.26,.205,.15) * froth * smoothstep(19., -10., p.x) * smoothstep(31., 18., p.z);
  }
  #ifdef WATER
    float outside = smoothstep(22., 34., p.z);
    c = mix(c, vec3(.018,.028,.051) * (.2 + 1.7 * roll) + vec3(.26,.33,.36) * foam * comb * comb, outside);
    float streak = pow(max(0., 1. - abs(p.x + 1.) / 12.), 3.);
    c += gold * streak * smoothstep(5., 31., eye.z) * smoothstep(.46,.82,noise(p * vec3(.8,2.,5.) + uTime)) * .86;
  #endif
  float mist = smoothstep(-10., -26., p.y) * smoothstep(3., 28., distance(eye, p)) * smoothstep(33., 19., p.z);
  float drift = vapor(p * .52);
  c += vec3(.09,.072,.051) * mist * drift;
  c += gold * mist * smoothstep(.4,.86,drift) * smoothstep(-4.,13.,p.x) * .26;
  #if !defined(CLIFF) && !defined(WATER)
    // Light caught in wet air just ahead of the casing.
    vec3 q = mix(p, eye, .11);
    float haze = exp(-.11 * abs(q.z)) * smoothstep(32., 19., length(q.xy));
    c += vec3(.045,.021,.006) * haze * beam(q) * vapor(q);
  #endif
  color = vec4(c, 1.);
  N = N * basis;
  vec3 oct = N / dot(abs(N), vec3(1.));
  data = vec4(oct.z >= 0. ? oct.xy : (1. - abs(oct.yx)) * sign(oct.xy + .00001), wet, 1.);
}`;

export async function drawFanWorks(): Promise<Drawing> {
  const world = new THREE.Group();
  world.position.copy(shaft);
  world.rotation.y = bearing;
  const basis = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(-bearing));
  const angle = { value: 0 };
  const material = (polish: number, kind = "METAL") => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader, fragmentShader, side: THREE.DoubleSide, defines: { [kind]: 1 },
    uniforms: {
      basis: { value: basis }, uTime: shared.uTime, shaft: { value: shaft }, angle, polish: { value: polish },
      paintMap: { value: texture("paint", true) }, rustMap: { value: texture("rust", true) },
    },
  });
  const materials: Record<string, THREE.Material> = {
    glaze: material(6), concrete_dark: material(1, "CLIFF"), ceramic: material(1, "WHITE"), concrete: material(.48), frame: material(.38), steel: material(.38), brass: material(2.5), zinc: material(1.6), roof: material(.9), lamp: material(1, "LAMP"),
  };
  const parts = await Promise.all(["rotor", "duct", "walks", "headland"].map((part) => load("fan-works-" + part)));
  const blade = material(.47, "ROTOR");
  for (const part of parts) {
    part.traverse((node) => {
      if (node instanceof THREE.Mesh) node.material = part === parts[0] ? blade : materials[node.material.name];
    });
    world.add(part);
  }
  const waves = new THREE.Mesh(new THREE.PlaneGeometry(88, 176, 180, 380).rotateX(-Math.PI / 2), material(1, "WATER"));
  waves.position.set(0, -28.15, -15);
  world.add(waves);
  const gull = await load("bird");
  const birds = [[-7,-22,5],[-9,-20,3],[-7,-23,6],[15,-9,3],[17,-10,4],[13,-6,4]].map(([x,y,z]) => {
    const body = gull.clone();
    body.traverse((node) => {
      if (node instanceof THREE.Mesh) node.material = x < 0 ? materials.brass : materials.frame;
    });
    body.scale.setScalar(x < 0 ? .86 : .59);
    world.add(body);
    return { body, x, y, z };
  });
  return {
    world,
    update(time) {
      for (const { body, x, y, z } of birds) {
        const a = (time - 1) * .57 + x;
        body.position.set(x + 1.2 * Math.sin(a), y + .53 * Math.sin(a * 1.9), z + 1.8 * Math.cos(a));
        body.rotation.set(.25, a, .36 * Math.sin(a));
      }
      parts[0].rotation.z = angle.value = .038 - (time - 1) * .057;
    },
  };
}
