import type { Change, Row } from "./table";

type Entry = Row & { taken?: number };
const main = document.querySelector("main")!;
const alert = document.querySelector("[role=alert]")!;
const dialog = document.querySelector("dialog")!;
const template = document.querySelector("template")!;
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
dialog.onclick = () => dialog.close();

/** One of several choices that exclude each other. */
function choice(group: string, text: string, checked: boolean, pick: () => void) {
  const label = document.createElement("label");
  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = group;
  radio.checked = checked;
  radio.onchange = pick;
  label.append(text, radio);
  return label;
}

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

  const marks = article.querySelector(".marks")!;
  marks.setAttribute("aria-label", `What to do with ${name}`);
  for (const [value, text] of [["closed", "Close"], ["", "Default"], ["prioritized", "Priority"]] as const)
    marks.append(choice(`${name} state`, text, value === state, () => save({ name, state: value })));

  const [score, geir, astra, neon] = article.querySelectorAll(".scores > *");
  score.textContent = String(row.score ?? "—");
  score.setAttribute("aria-label", `Score ${row.score ?? "unscored"}`);
  geir.textContent = `Geir ${row.geir ?? "—"}`;
  astra.textContent = `Astra ${row.astra ?? "—"}`;
  neon.textContent = `Neon ${row.neon ?? "—"}`;
  const scale = article.querySelector(".scale")!;
  scale.setAttribute("aria-label", `Geir’s score for ${name}`);
  for (const value of [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, null]) {
    const label = choice(name, String(value ?? "×"), value === row.geir, () => save({ name, geir: value }));
    if (value === null) {
      label.title = "Clear score";
      label.querySelector("input")!.setAttribute("aria-label", label.title);
    }
    scale.append(label);
  }
  const comment = article.querySelector("textarea")!;
  comment.setAttribute("aria-label", `Comment on ${name}`);
  comment.value = row.comment;
  comment.onchange = () => send({ name, comment: comment.value });
  comment.onkeydown = (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      comment.blur();
    }
  };
  article.querySelector("p")!.textContent = row.flaw;
  const next = article.querySelector(".next")!;
  if (row.next) next.textContent = row.next;
  else next.remove();
  return article;
}

let rows: Entry[] = [];
let sent: Promise<unknown> = Promise.resolve();
/** Changes reach the table one at a time, in the order they were made. */
function send(change?: Change) {
  alert.textContent = "";
  const done = sent.then(async () => {
    const response = await fetch("table", change && { method: "POST", body: JSON.stringify(change) });
    if (!response.ok) throw new Error();
    rows = await response.json();
  }).catch(() => {
    alert.textContent = change ? `Couldn’t save ${change.name}. Try again.` : "Couldn’t load the quality table.";
  });
  sent = done;
  return done;
}

/** Saves what moves a row, and shows the rows in their new order. */
async function save(change?: Change) {
  const active = document.activeElement;
  const keyboard = active?.matches(":focus-visible");
  main.inert = true;
  const controls = "button, input, textarea";
  const index = Array.from(active?.closest("article")?.querySelectorAll(controls) ?? []).indexOf(active!);
  await send(change);
  main.replaceChildren(...rows.map(entry));
  main.inert = false;
  const article = main.children[rows.findIndex(row => row.name === change?.name)];
  article?.querySelectorAll<HTMLElement>(controls)[index]?.focus({ preventScroll: !keyboard });
}

save();
