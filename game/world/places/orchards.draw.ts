import { CanvasTexture, CatmullRomCurve3, Group, Matrix4, Mesh, PlaneGeometry, TubeGeometry, Vector3 } from "three";
import { direction } from "../../look/air";
import { WEATHERS } from "../../look/weather";
import { paint, shared } from "../../look/paint";
import { scatter } from "../models";
import { matrixAt } from "../place";
import type { Drawing } from "./draw";
import { feeder, heading, trees } from "./orchards";

// The city shadow map is coarser than a leaf. Bake the afternoon light between the
// leaves onto the paving once, using the very same triangles as the moving crowns.
function paving(groves: { spots: Matrix4[]; grove: Awaited<ReturnType<typeof scatter>> }[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / 42, canvas.height / 46);
  ctx.translate(110, 22);
  ctx.fillStyle = "#ffbb78";
  ctx.fillRect(-110, -22, 42, 46);
  ctx.fillStyle = "#100e09";
  ctx.fillRect(-85, -4, 12, 9);
  const { around, up } = WEATHERS.afternoon.sun;
  const sun = direction(around, up);
  const point = new Vector3();
  for (const { spots, grove } of groves) for (const mesh of grove.group.children) {
    if (!(mesh instanceof Mesh) || !mesh.material.name.startsWith("orchards_")) continue;
    const positions = mesh.geometry.getAttribute("position");
    const index = mesh.geometry.index;
    for (const spot of spots) {
      for (let i = 0; i < index.count; i++) {
        point.fromBufferAttribute(positions, index.getX(i)).applyMatrix4(spot);
        point.addScaledVector(sun, (40 - point.y) / sun.y);
        if (i % 3 === 0) ctx.beginPath();
        ctx.lineTo(point.x, point.z);
        if (i % 3 === 2) ctx.fill();
      }
    }
  }
  const stone = paint("orchards_stone");
  stone.lightMap = new CanvasTexture(canvas);
  const path = new Mesh(new PlaneGeometry(42, 46).rotateX(-Math.PI / 2).translate(-89, 40, 1), stone);
  path.receiveShadow = true;
  return path;
}

export async function drawOrchards(): Promise<Drawing> {
  const world = new Group();
  const tube = (points: Vector3[], radius: number, surface: string) => {
    const mesh = new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 64, radius, 6), paint(surface));
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
  };
  for (const side of [-.5, .5]) tube(Array.from({ length: 17 }, (_, i) => feeder(i / 16, side)), .036, "cable");
  const rail = new CatmullRomCurve3([[-104, 21], [-84, 21], [-76, 20], [-72.96, 16], [-72.58, 10], [-77, 6], [-77, 1]].map(([x, z]) => new Vector3(x, 40, z)));
  for (const side of [-.3, .3]) {
    const points = rail.getPoints(64).map((point, i) => point.addScaledVector(rail.getTangent(i / 64).cross(new Vector3(0, 1, 0)), side));
    tube(points.map(p => p.setY(39.962)), .068, "steel");
    tube(points.map(p => p.setY(40.005)), .035, "zinc");
  }
  const carrier = await scatter("orchards-carrier", [new Matrix4()], "moves");
  world.add(carrier.group);
  const groves = await Promise.all([0, 1, 2].map(async kind => {
    const spots = trees.filter(tree => tree.kind === kind).map(matrixAt);
    const grove = await scatter(`orchards-tree-${kind}`, spots, "moves");
    for (const mesh of grove.group.children) mesh.castShadow = false;
    world.add(grove.group);
    return { spots, grove };
  }));
  const path = paving(groves);
  world.add(path);
  const sway = new Matrix4(), bend = new Matrix4();
  return { world, update(time) {
    path.material.lightMapIntensity = shared.uSunColor.value.x * 1.35;
    path.material.lightMap!.offset.set(.001 * Math.sin(time * 1.7), .0005 * Math.sin(time * 2.8));
    for (const { grove, spots } of groves) spots.forEach((spot, i) => {
      const phase = time * 1.7 + spot.elements[12] + spot.elements[14] * .6;
      grove.move(i, sway.copy(spot).multiply(bend.makeRotationZ(.018 * Math.sin(phase))));
    });
    const t = .5 - .46 * Math.cos(time * .28 + .36);
    carrier.move(0, new Matrix4().makeRotationY(heading).setPosition(feeder(t)));
  } };
}
