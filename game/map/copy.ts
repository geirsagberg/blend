// Copies the paintings that the map shows into the published folder.
import { places, spots } from "./places";

for (const path of new Set([...places, ...spots].flatMap((entry) => entry.paintings.map((painting) => painting.path)))) await Bun.write(`dist/${path}`, Bun.file(path));
