// A small, dependency-free JSON Schema validator covering the keywords used in schema/*.json:
// type, properties, required, additionalProperties, items, enum, const, minimum, exclusiveMinimum, maximum,
// minLength, pattern, minItems, uniqueItems, format (uri, date), $ref (local "#/$defs/..."), anyOf.
// Unknown keywords are ignored, as the JSON Schema spec allows for annotations.

const TYPES = {
  object: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
  array: Array.isArray,
  string: (v) => typeof v === "string",
  number: (v) => typeof v === "number" && Number.isFinite(v),
  integer: Number.isInteger,
  boolean: (v) => typeof v === "boolean",
  null: (v) => v === null,
};
const FORMATS = {
  uri: (v) => { try { const u = new URL(v); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; } },
  date: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")),
};

export function validate(schema, data) {
  const errors = [];
  const resolve = (ref) => {
    if (!ref.startsWith("#/")) throw new Error(`Only local $ref is supported: ${ref}`);
    return ref.slice(2).split("/").reduce((o, k) => o[k], schema);
  };
  const walk = (s, v, path) => {
    if (s.$ref) return walk(resolve(s.$ref), v, path);
    const before = errors.length;
    if (s.anyOf) {
      const ok = s.anyOf.some((sub) => { const e = errors.length; walk(sub, v, path); const pass = errors.length === e; errors.length = e; return pass; });
      if (!ok) errors.push(`${path}: does not match any allowed shape`);
      return;
    }
    if (s.type) {
      const types = Array.isArray(s.type) ? s.type : [s.type];
      if (!types.some((t) => TYPES[t](v))) { errors.push(`${path}: expected ${types.join(" or ")}, got ${JSON.stringify(v)}`); return; }
    }
    if ("const" in s && v !== s.const) errors.push(`${path}: must be ${JSON.stringify(s.const)}`);
    if (s.enum && !s.enum.includes(v)) errors.push(`${path}: ${JSON.stringify(v)} is not one of ${JSON.stringify(s.enum)}`);
    if (typeof v === "number") {
      if (s.minimum !== undefined && v < s.minimum) errors.push(`${path}: ${v} < minimum ${s.minimum}`);
      if (s.exclusiveMinimum !== undefined && v <= s.exclusiveMinimum) errors.push(`${path}: ${v} must be > ${s.exclusiveMinimum}`);
      if (s.maximum !== undefined && v > s.maximum) errors.push(`${path}: ${v} > maximum ${s.maximum}`);
    }
    if (typeof v === "string") {
      if (s.minLength !== undefined && v.length < s.minLength) errors.push(`${path}: shorter than ${s.minLength}`);
      if (s.pattern && !new RegExp(s.pattern, "u").test(v)) errors.push(`${path}: ${JSON.stringify(v)} does not match ${s.pattern}`);
      if (s.format && FORMATS[s.format] && !FORMATS[s.format](v)) errors.push(`${path}: ${JSON.stringify(v)} is not a valid ${s.format}`);
    }
    if (Array.isArray(v)) {
      if (s.minItems !== undefined && v.length < s.minItems) errors.push(`${path}: needs at least ${s.minItems} items`);
      if (s.uniqueItems && new Set(v.map((x) => JSON.stringify(x))).size !== v.length) errors.push(`${path}: items must be unique`);
      if (s.items) v.forEach((x, i) => walk(s.items, x, `${path}[${i}]`));
    }
    if (TYPES.object(v)) {
      for (const k of s.required || []) if (!(k in v)) errors.push(`${path}: missing required "${k}"`);
      const props = s.properties || {};
      for (const [k, x] of Object.entries(v)) {
        if (props[k]) walk(props[k], x, `${path}.${k}`);
        else if (s.additionalProperties === false) errors.push(`${path}: unexpected property "${k}"`);
        else if (typeof s.additionalProperties === "object") walk(s.additionalProperties, x, `${path}.${k}`);
      }
    }
    return errors.length === before;
  };
  walk(schema, data, "$");
  return errors;
}
