import { models, painting, scenes } from "./paintings";

const art = document.querySelector("main")!;
const details = document.querySelector("section")!;
const slider = document.querySelector("input")!;
let scene = scenes[2];
let model = models[2];

function focusAt(x: number, y: number) {
  details.style.setProperty("--x", `${x * 1792}px`);
  details.style.setProperty("--y", `${y * 1008}px`);
}

function show() {
  const [left, right] = details.querySelectorAll("img");
  document.querySelector<HTMLImageElement>("#original")!.src = left.src = "../" + painting(scene);
  document.querySelector<HTMLImageElement>("#repaint")!.src = right.src = "../" + painting(scene, model);
  details.querySelector("span")!.textContent = model;
  for (const button of document.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.textContent === scene.name || button.textContent === model));
  }
}

function option(group: string, label: string, select: () => void) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = () => {
    select();
    show();
  };
  document.getElementById(group)!.append(button);
}

for (const item of scenes) option("scenes", item.name, () => {
  scene = item;
  focusAt(scene.x, scene.y);
});
for (const item of models) option("models", item, () => model = item);

art.onclick = (event) => focusAt(event.offsetX / art.clientWidth, event.offsetY / art.clientHeight);
function split() {
  art.style.setProperty("--split", slider.value + "%");
}
slider.oninput = split;
split();
focusAt(scene.x, scene.y);
show();
