type State = "" | "prioritized" | "closed";
export type Change = { name: string } & ({ geir: number | null } | { comment: string } | { state: State });
export type Row = {
  name: string;
  score: number | null;
  astra: number | null;
  neon: number | null;
  geir: number | null;
  comment: string;
  flaw: string;
  next: string;
  state: State;
};

export function isChange(value: unknown): value is Change {
  if (!value || typeof value !== "object" || !("name" in value) || typeof value.name !== "string" || Object.keys(value).length !== 2) return false;
  if ("state" in value) return value.state === "" || value.state === "prioritized" || value.state === "closed";
  if ("comment" in value) return typeof value.comment === "string";
  if (!("geir" in value)) return false;
  const score = value.geir;
  return score === null || (typeof score === "number" && score >= 1 && score <= 5 && Number.isInteger(score * 2));
}

const order = { prioritized: 0, "": 1, closed: 2 };
function rating(cell: string) {
  if (!cell) return null;
  const number = Number(cell);
  if (!Number.isFinite(number)) throw new Error("Invalid rating");
  return number;
}

export function quality(text: string, change?: Change) {
  const lines = text.split("\n");
  const start = lines.findIndex(line => line.startsWith("| | What | Score |")) + 2;
  if (start < 2 || !lines[start]?.startsWith("|")) throw new Error("Missing quality table");
  const entries = [];
  for (let i = start; lines[i]?.startsWith("|"); i++) {
    const cells = lines[i].split(/(?<!\\)\|/);
    const [, , name, , a, n, g, note, flaw, next, mark] = cells.map(cell => cell.trim());
    if (cells.length !== 12 || !name || !Object.hasOwn(order, mark)) throw new Error("Invalid quality row");
    const edit = change?.name === name ? change : undefined;
    const geir = edit && "geir" in edit ? edit.geir : rating(g);
    const state = (edit && "state" in edit ? edit.state : mark) as State;
    // A row is one line, and a bar would end the cell.
    const comment = edit && "comment" in edit ? edit.comment.replace(/\s+/g, " ").trim() : note.replaceAll("\\|", "|");
    const astra = rating(a);
    const neon = rating(n);
    const average = astra === null || neon === null ? astra ?? neon : Number(((astra + neon) / 2).toFixed(10));
    const score = geir ?? average;
    if (edit && "geir" in edit) cells[6] = geir === null ? " " : ` ${geir} `;
    if (edit && "comment" in edit) cells[7] = comment ? ` ${comment.replaceAll("|", "\\|")} ` : " ";
    if (edit && "state" in edit) cells[10] = state ? ` ${state} ` : " ";
    entries.push({ cells, row: { name, score, astra, neon, geir, comment, flaw, next, state } });
  }
  if (change && entries.filter(({ row }) => row.name === change.name).length !== 1) return null;
  entries.sort(({ row: a }, { row: b }) => order[a.state] - order[b.state] || (a.score ?? 0) - (b.score ?? 0));
  entries.forEach(({ cells, row }, index) => {
    cells[1] = ` ${index + 1} `;
    cells[3] = row.score === null ? " " : ` ${row.score} `;
    lines[start + index] = cells.join("|");
  });
  return { rows: entries.map(entry => entry.row), text: lines.join("\n") };
}
