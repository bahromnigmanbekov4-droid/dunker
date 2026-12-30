// Dev helper: search @iconify-json/game-icons by keywords.
// usage: node scripts/glyph-search.mjs kw1 kw2 kw3 ...
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const data = JSON.parse(fs.readFileSync(require.resolve("@iconify-json/game-icons/icons.json"), "utf8"));
const names = Object.keys(data.icons);
const LIMIT = 10;

for (const raw of process.argv.slice(2)) {
  const parts = raw.toLowerCase().split("|");
  const hits = names.filter((n) => parts.some((p) => n.includes(p)));
  hits.sort((a, b) => a.length - b.length);
  console.log(`${raw} (${hits.length}): ${hits.slice(0, LIMIT).join(", ")}`);
}
