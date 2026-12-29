import { painting, scenes, slug } from "./paintings";

const art = document.querySelector("main")!;
const details = document.querySelector("section")!;
const slider = document.querySelector("input")!;
const reference = details.querySelector("select")!;
const picker = document.querySelector<HTMLSelectElement>("#scenes")!;
const models = document.getElementById("models")!;
let scene = scenes[2];
let model = "Seedream 5.5";

function focusAt(x = 0.5, y = 0.5) {
  details.style.setProperty("--x", `${x * 1792}px`);
  details.style.setProperty("--y", `${y * 1008}px`);
}

function show() {
  const [left, right] = details.querySelectorAll("img");
  document.querySelector<HTMLImageElement>("#original")!.src = left.src = "../" + painting(scene, reference.value);
  document.querySelector<HTMLImageElement>("#repaint")!.src = right.src = "../" + painting(scene, model);
  details.querySelector("span")!.textContent = model;
  for (const button of document.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.textContent === model));
  }
}

function option(group: HTMLElement, label: string, select: () => void) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = select;
  group.append(button);
}

function chooseScene() {
  scene = scenes.find(item => slug(item.name) === location.hash.slice(1)) ?? scenes[2];
  picker.value = slug(scene.name);
  reference.replaceChildren(...scene.models.map(name => new Option(name, name)));

  if (!scene.painting) model = "GPT Image 2.6 Sunburst";
  else if (!scene.models.includes(model)) model = "Seedream 5.5";
  models.replaceChildren();
  for (const name of scene.models.filter(name => name !== "Original")) option(models, name, () => {
    if (name === reference.value) reference.value = model;
    model = name;
    show();
  });
  focusAt(scene.x, scene.y);
  show();
}

picker.append(...scenes.map(item => new Option(item.name, slug(item.name))));
picker.onchange = () => location.hash = picker.value;

window.onhashchange = chooseScene;
reference.onchange = () => {
  if (reference.value === model) model = scene.models.find(name => name !== "Original" && name !== reference.value) ?? "Original";
  show();
};
art.onclick = (event) => focusAt(event.offsetX / art.clientWidth, event.offsetY / art.clientHeight);
function split() {
  art.style.setProperty("--split", slider.value + "%");
}
slider.oninput = split;
split();
chooseScene();
