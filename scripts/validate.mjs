// Validates data/api_prices.json against the schema, plus sanity checks a schema can't express.
// node scripts/validate.mjs     (exit code 1 on any problem)
import { readFileSync } from "node:fs";
import { validate } from "./lib/schema.mjs";

const root = new URL("../", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const schema = read("schema/api_prices.schema.json");
const data = read("data/api_prices.json");

const errors = validate(schema, data);
const warnings = [];
const ids = new Set();
for (const m of data.models || []) {
  if (ids.has(m.id)) errors.push(`duplicate id "${m.id}"`);
  ids.add(m.id);
  if (!data.sources[m.maker]) errors.push(`${m.id}: maker "${m.maker}" has no pricing page in "sources"`);
  if (m.cached > m.in) errors.push(`${m.id}: cached input (${m.cached}) costs more than normal input (${m.in})`);
  if (m.long) {
    if (m.long.in < m.in || m.long.out < m.out) errors.push(`${m.id}: long-context prices are lower than standard prices`);
    if (m.long.cached > m.long.in) errors.push(`${m.id}: long-context cached price is above long-context input`);
  }
  if (m.out < m.in) warnings.push(`${m.id}: output is cheaper than input (unusual, please double-check)`);
}
const age = (Date.now() - Date.parse(data.checked + "T00:00:00Z")) / 864e5;
if (age > 45) warnings.push(`prices were last checked ${Math.floor(age)} days ago (${data.checked}); please re-check them against the makers' pages`);
if (age < -2) errors.push(`"checked" (${data.checked}) is in the future`);

for (const w of warnings) console.warn(`⚠ ${w}`);
if (errors.length) {
  console.error(`✖ ${errors.length} problem(s):\n  ` + errors.join("\n  "));
  process.exit(1);
}
console.log(`✔ data/api_prices.json is valid: ${data.models.length} models from ${Object.keys(data.sources).length} makers, checked ${data.checked}`);
