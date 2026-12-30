// Shows concepts/open-work.md as a dashboard on the play server. Only `serve.ts` knows it, so the published game never holds it.
import { join } from "node:path";
import { FOLDER } from "./reports";

const FILE = join(import.meta.dir, "../concepts/open-work.md");
/** Links in the file are relative to its folder, which the play server doesn't serve as pages. */
const ONLINE = "https://github.com/geirsagberg/blend/blob/main/concepts/";
const REPORT = /\b\d{4}(?:-\d\d){5}\b/g;

/** The headings and labels in the file that hold items, in the order the page shows them. */
const SECTIONS = [
  { from: "In progress", title: "In progress", open: true },
  { from: "Prioritized", title: "Prioritized", open: true },
  { from: "Not prioritized", title: "Noticed in the game", open: true },
  { from: "Waiting for timing and a bake", title: "Waiting for timing and a bake", open: false },
  { from: "Suggestions", title: "Suggestions", open: false },
  { from: "Choices to look at", title: "Choices to look at", open: false },
];

/** The items under each heading (`## Suggestions`) and label (`Prioritized:`), as Markdown without their bullets. */
export function readItems(markdown: string) {
  const sections = new Map<string, string[]>();
  let items: string[] = [];
  for (const line of markdown.split("\n")) {
    const heading = line.match(/^## (.+?)\s*$/)?.[1] ?? line.match(/^(Prioritized|Not prioritized):\s*$/)?.[1];
    const item = line.match(/^(?:[-*]|\d+\.)\s+(.*)$/)?.[1];
    if (heading) sections.set(heading, (items = []));
    else if (item !== undefined) items.push(item);
    else if (items.length && /^\s+\S/.test(line)) items[items.length - 1] += "\n" + line.replace(/^ {1,3}/, "");
  }
  return sections;
}

/** The branches an item is built on. A sentence about work that was turned down names a branch nobody works on. */
export const branchesIn = (item: string) =>
  item
    .split(/(?<=\.)\s/)
    .filter((sentence) => !/turned[- ]down/i.test(sentence))
    .flatMap((sentence) => [...sentence.matchAll(/`((?:t3|geir)\/[^`\s]+)`/g)].map((match) => match[1]));

/** The picture of a report, from before or after the lead has recorded it. Anything but a report's id finds nothing. */
export async function findPicture(id: string, folder = FOLDER) {
  if (id.match(REPORT)?.[0] !== id) return;
  for (const place of ["seen", "."]) {
    const file = Bun.file(join(folder, place, id, "picture.png"));
    if (await file.exists()) return file;
  }
}

const inHtml = (markdown: string) =>
  Bun.markdown.html(markdown, { noHtmlBlocks: true, noHtmlSpans: true }).replace(/href="(?![a-z]+:)([^"]*)"/g, (_, link) => `href="${new URL(link, ONLINE)}"`);

async function showItem(item: string, inProgress: boolean) {
  const reports = [...new Set(item.match(REPORT))];
  const pictured = (await Promise.all(reports.map(async (id) => ((await findPicture(id)) ? [id] : [])))).flat();
  const branches = inProgress ? branchesIn(item).map((branch) => `<p class="branch">${Bun.escapeHTML(branch)}</p>`) : [];
  const pictures = pictured.map((id) => `<a href="/work/reports/${id}"><img src="/work/reports/${id}" alt="Report ${id}" loading="lazy" /></a>`);
  return `<li>${branches.join("")}${inHtml(item)}${pictures.length ? `<div class="pictures">${pictures.join("")}</div>` : ""}</li>`;
}

export async function showWork() {
  const found = readItems(await Bun.file(FILE).text());
  const sections = await Promise.all(
    SECTIONS.map(async ({ from, title, open }) => {
      const items = found.get(from);
      const list = from === "Prioritized" ? "ol" : "ul";
      const shown = await Promise.all((items ?? []).map((item) => showItem(item, from === "In progress")));
      const body = !items ? `<p class="none">“${from}” is missing from open-work.md.</p>` : shown.length ? `<${list}>${shown.join("")}</${list}>` : `<p class="none">None</p>`;
      return `<details${open ? " open" : ""}><summary><h2>${title}</h2> <span>${items?.length ?? "?"}</span></summary>${body}</details>`;
    }),
  );
  return new Response(page(sections.join("\n")), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function showPicture(request: Request) {
  const picture = await findPicture(new URL(request.url).pathname.replace("/work/reports/", ""));
  return picture ? new Response(picture) : new Response(null, { status: 404 });
}

const page = (body: string) => `<!doctype html>
<html lang="en">
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Blend · Open work</title>
<link rel="icon" href="data:," />
<style>
  :root { color-scheme: dark; background: #0e1b1c; color: #f3e6cf; }
  body { max-width: 42rem; margin: auto; padding: 2rem 1.25rem 4rem; font: 1rem/1.6 system-ui, sans-serif; overflow-wrap: break-word; }
  h1 { margin: 0 0 2rem; font-size: 1.5rem; font-weight: 600; }
  details { border-top: 1px solid #f3e6cf22; }
  summary { display: flex; justify-content: space-between; align-items: baseline; padding: 1rem 0; cursor: pointer; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  h2 { margin: 0; font-size: 1.1rem; font-weight: 600; }
  summary span { color: #e2ab52; font-variant-numeric: tabular-nums; }
  ul, ol { margin: 0; padding: 0 0 1rem; }
  ul { list-style: none; }
  ol { padding-left: 1.5rem; }
  ol > li::marker { color: #e2ab52; }
  li { margin-bottom: 1.5rem; color: #f3e6cfbb; }
  li ul { margin-top: 0.5rem; padding-left: 1rem; }
  li li { margin-bottom: 0.5rem; }
  li p { margin: 0; }
  strong { color: #f3e6cf; font-weight: 600; }
  a { color: #e2ab52; text-underline-offset: 0.2em; }
  code { font-size: 0.85em; color: #a9c6bd; }
  .branch { font: 0.8rem ui-monospace, monospace; color: #e2ab52; }
  .pictures { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 0.75rem; }
  .pictures img { display: block; width: 14rem; max-width: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: 6px; }
  .none { margin: 0 0 1rem; color: #f3e6cf88; }
</style>
<h1>Open work</h1>
${body}
</html>`;
