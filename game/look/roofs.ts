// What is overhead and underfoot, for the whole city: two pictures taken from straight above, once.
// One holds how high the topmost solid thing is. Rain stops there, and less of the sky reaches what lies under it.
// The other holds how high the ground is, so that dirt and moss gather where a wall meets it.
import * as THREE from "three";
import { SURFACES } from "./surfaces";

/** The part of the map it covers, and from how high to how low it looks. */
const AREA = { x: [-240, 400], z: [-740, 220] };
const [TOP, BOTTOM] = [160, -60];
/** Ground above this height belongs to the upper city, and may have streets below it. */
const UPPER = 10;
/** Pixels per meter. */
const FINE = 3.2;
const [WIDE, LONG] = [AREA.x[1] - AREA.x[0], AREA.z[1] - AREA.z[0]];

export const ROOFS = /* glsl */ `
uniform sampler2D uRoofs;
/** How high the topmost solid thing is at a spot on the map. */
float topAt(vec2 at) { return textureLod(uRoofs, vec2(at.x - ${AREA.x[0].toFixed(1)}, ${AREA.z[1].toFixed(1)} - at.y) / vec2(${WIDE.toFixed(1)}, ${LONG.toFixed(1)}), 0.).r; }
/** Whether something is over a spot, softened. */
float roofed(vec3 p) { return smoothstep(.5, 1.5, topAt(p.xz) - p.y); }
/** How closed-in a spot is from above: 0 in the open, about a half under an arcade, 1 deep under a roof or in a tunnel. */
float sheltered(vec3 p) {
  float sum = 0.;
  for (int i = 0; i < 4; i++) {
    float a = 1.5708 * float(i);
    sum += roofed(p + vec3(cos(a + .4), 0., sin(a + .4)) * 1.8) + roofed(p + vec3(cos(a + 1.1), 0., sin(a + 1.1)) * 6.5);
  }
  return sum * .125;
}
`;

export const FLOORS = /* glsl */ `
uniform sampler2D uFloors;
/** How high a spot is over the ground beside it. Far below zero where there is none. */
float overGround(vec3 p) {
  vec2 floors = textureLod(uFloors, vec2(p.x - ${AREA.x[0].toFixed(1)}, ${AREA.z[1].toFixed(1)} - p.z) / vec2(${WIDE.toFixed(1)}, ${LONG.toFixed(1)}), 0.).rg;
  return p.y - (floors.r > p.y + .4 || floors.r < ${(BOTTOM + 1).toFixed(1)} ? floors.g : floors.r);
}
`;

/** Foliage, nets and water let the rain through. */
const OPEN = new Set(["leaf", "net", "wires", "mark", "sea", "canopy", "pool"]);

/** What people walk on, and the earth. */
const SOIL = new Set(["earth", "stones", "slope", "sand"]);
const isGround = ({ name }: THREE.Material) => !!SURFACES[name]?.trodden || SOIL.has(SURFACES[name]?.kind ?? "");

export function mapHeights(renderer: THREE.WebGLRenderer, still: THREE.Object3D[]) {
  const picture = (format: THREE.PixelFormat) => new THREE.WebGLRenderTarget(WIDE * FINE, LONG * FINE, { type: THREE.HalfFloatType, format, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const heights = (fragment: string, options: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, ...options,
    vertexShader: `varying float vHigh; void main() { vec4 at = vec4(position, 1.);
      #ifdef USE_INSTANCING
        at = instanceMatrix * at;
      #endif
      at = modelMatrix * at; vHigh = at.y; gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `varying float vHigh; void main() { gl_FragColor = ${fragment}; }`,
  });
  const none = BOTTOM.toFixed(1);
  const roofs = { target: picture(THREE.RedFormat), material: heights("vec4(vHigh)"), counts: (material: THREE.Material) => !OPEN.has(material.userData.kind) };
  // The upper and the lower city each keep their own highest ground.
  const floors = {
    target: picture(THREE.RGFormat),
    material: heights(`vHigh > ${UPPER.toFixed(1)} ? vec4(vHigh, ${none}, 0., 1.) : vec4(${none}, vHigh, 0., 1.)`, { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
    counts: isGround,
  };
  const eye = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, LONG / 2, -LONG / 2, 0, TOP - BOTTOM);
  eye.up.set(0, 0, -1);
  eye.position.set((AREA.x[0] + AREA.x[1]) / 2, TOP, (AREA.z[0] + AREA.z[1]) / 2);
  eye.lookAt(eye.position.x, BOTTOM, eye.position.z);

  // The still parts of the city are shown in a scene of their own, all at once.
  const scene = new THREE.Scene();
  const homes = still.map((part) => part.parent);
  const changed: { node: THREE.Object3D; visible: boolean; frustumCulled: boolean }[] = [];
  scene.add(...still);
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    changed.push({ node, visible: node.visible, frustumCulled: node.frustumCulled });
  });
  const { shadowMap } = renderer;
  const { needsUpdate } = shadowMap;
  shadowMap.needsUpdate = false;
  renderer.setClearColor(new THREE.Color(BOTTOM, BOTTOM, BOTTOM), 1);
  for (const { target, material, counts } of [roofs, floors]) {
    for (const { node } of changed) {
      const [own] = [(node as THREE.Mesh).material].flat() as THREE.Material[];
      node.visible = counts(own) && !(own instanceof THREE.ShaderMaterial);
    }
    scene.overrideMaterial = material;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, eye);
    material.dispose();
  }
  renderer.setRenderTarget(null);
  shadowMap.needsUpdate = needsUpdate;
  for (const { node, ...was } of changed) Object.assign(node, was);
  still.forEach((part, i) => homes[i]?.add(part));
  return { roofs: roofs.target.texture, floors: floors.target.texture };
}
