// What is overhead, for the whole city: a picture taken from straight above, once, that holds how high the topmost solid thing is.
// Rain stops there, and less of the sky reaches what lies under it.
import * as THREE from "three";

/** The part of the map it covers, and from how high to how low it looks. */
const AREA = { x: [-240, 400], z: [-740, 220] };
const [TOP, BOTTOM] = [160, -60];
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

/** Foliage, nets and water let the rain through. */
const OPEN = new Set(["leaf", "net", "wires", "mark", "sea", "canopy", "pool"]);

export function mapRoofs(renderer: THREE.WebGLRenderer, still: THREE.Object3D[]) {
  const target = new THREE.WebGLRenderTarget(WIDE * FINE, LONG * FINE, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const height = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying float vHigh; void main() { vec4 at = vec4(position, 1.);
      #ifdef USE_INSTANCING
        at = instanceMatrix * at;
      #endif
      at = modelMatrix * at; vHigh = at.y; gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: "varying float vHigh; void main() { gl_FragColor = vec4(vHigh); }",
  });
  const eye = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, LONG / 2, -LONG / 2, 0, TOP - BOTTOM);
  eye.up.set(0, 0, -1);
  eye.position.set((AREA.x[0] + AREA.x[1]) / 2, TOP, (AREA.z[0] + AREA.z[1]) / 2);
  eye.lookAt(eye.position.x, BOTTOM, eye.position.z);

  // The still parts of the city are shown in a scene of their own, all at once.
  const scene = new THREE.Scene();
  scene.overrideMaterial = height;
  const homes = still.map((part) => part.parent);
  const changed: { node: THREE.Object3D; visible: boolean; frustumCulled: boolean }[] = [];
  scene.add(...still);
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    changed.push({ node, visible: node.visible, frustumCulled: node.frustumCulled });
    const [material] = [node.material].flat() as THREE.Material[];
    node.visible = !OPEN.has(material.userData.kind) && !(material instanceof THREE.ShaderMaterial);
  });
  const { shadowMap } = renderer;
  const { needsUpdate } = shadowMap;
  shadowMap.needsUpdate = false;
  renderer.setRenderTarget(target);
  renderer.setClearColor(new THREE.Color(BOTTOM, BOTTOM, BOTTOM), 1);
  renderer.clear();
  renderer.render(scene, eye);
  renderer.setRenderTarget(null);
  shadowMap.needsUpdate = needsUpdate;
  for (const { node, ...was } of changed) Object.assign(node, was);
  still.forEach((part, i) => homes[i]?.add(part));
  height.dispose();
  return target.texture;
}
