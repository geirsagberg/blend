import type { Change, Row } from "./table";

type Entry = Row & { taken?: number };
const main = document.querySelector("main")!;
const alert = document.querySelector("[role=alert]")!;
const dialog = document.querySelector("dialog")!;
const template = document.querySelector("template")!;
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
dialog.onclick = () => dialog.close();

function entry(row: Entry) {
  const article = template.content.querySelector("article")!.cloneNode(true) as HTMLElement;
  const { name, state, taken } = row;
  article.className = state;
  article.querySelector("h2")!.textContent = name;
  const photo = article.querySelector<HTMLButtonElement>(".photo")!;
  if (taken) {
    const img = photo.querySelector("img")!;
    img.src = `pictures/${encodeURIComponent(name)}?v=${taken}`;
    img.alt = name;
    photo.querySelector("time")!.textContent = date.format(taken);
    photo.onclick = () => {
      dialog.querySelector("img")!.src = img.src;
      dialog.showModal();
    };
  } else photo.replaceWith(document.createElement("div"));

  const [priority, close] = article.querySelectorAll<HTMLButtonElement>(".marks button");
  function mark(button: HTMLButtonElement, value: "prioritized" | "closed", action: string) {
    const active = state === value;
    button.textContent = active ? value[0].toUpperCase() + value.slice(1) : action;
    button.setAttribute("aria-pressed", String(active));
    button.onclick = () => save({ name, state: active ? "" : value });
  }
  mark(priority, "prioritized", "Prioritize");
  mark(close, "closed", "Close");

  const [score, geir, astra, neon] = article.querySelectorAll(".scores > *");
  score.textContent = String(row.score ?? "—");
  score.setAttribute("aria-label", `Score ${row.score ?? "unscored"}`);
  geir.textContent = `Geir ${row.geir ?? "—"}`;
  astra.textContent = `Astra ${row.astra ?? "—"}`;
  neon.textContent = `Neon ${row.neon ?? "—"}`;
  const scale = article.querySelector(".scale")!;
  scale.setAttribute("aria-label", `Geir’s score for ${name}`);
  for (const value of [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, null]) {
    const label = document.createElement("label");
    label.textContent = String(value ?? "×");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = name;
    radio.checked = value === row.geir;
    if (value === null) {
      label.title = "Clear score";
      radio.setAttribute("aria-label", label.title);
    }
    radio.onchange = () => save({ name, geir: value });
    label.append(radio);
    scale.append(label);
  }
  article.querySelector("p")!.textContent = row.flaw;
  const next = article.querySelector(".next")!;
  if (row.next) next.textContent = row.next;
  else next.remove();
  return article;
}

let rows: Entry[] = [];
async function save(change?: Change) {
  alert.textContent = "";
  const active = document.activeElement;
  const keyboard = active?.matches(":focus-visible");
  main.inert = true;
  const controls = "button, input";
  const index = Array.from(active?.closest("article")?.querySelectorAll(controls) ?? []).indexOf(active!);
  try {
    const response = await fetch("table", change && { method: "POST", body: JSON.stringify(change) });
    if (!response.ok) throw new Error();
    rows = await response.json();
  } catch {
    alert.textContent = change ? `Couldn’t save ${change.name}. Try again.` : "Couldn’t load the quality table.";
  }
  main.replaceChildren(...rows.map(entry));
  main.inert = false;
  const article = main.children[rows.findIndex(row => row.name === change?.name)];
  article?.querySelectorAll<HTMLElement>(controls)[index]?.focus({ preventScroll: !keyboard });
}

save();
