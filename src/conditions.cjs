const identifier = /^[A-Za-z_$][\w$]*$/;

// Sections affect schema paths, but never add a level to form data paths.
function fields(schema) {
  return Object.entries(schema || {}).flatMap(([name, entry]) =>
    entry.type === "section" ? fields(entry.items) : [[name, entry]],
  );
}

function conditionSuggestions(schema, node, data, locale) {
  const suggestions = new Map();
  function add(path, entry, values, scope) {
    if (!path) return;
    const known = values.filter((value) => value !== undefined);
    suggestions.set(path, {
      path,
      type: entry?.type || (known.length ? typeof known[0] : "field"),
      values: known,
      scope,
    });
  }
  function runtime(value, path, scope, depth = 0) {
    if (!value || typeof value !== "object" || depth > 4) return;
    for (const [key, child] of Object.entries(value)) {
      if (!(Array.isArray(value) ? /^\d+$/.test(key) : identifier.test(key)))
        continue;
      const next = Array.isArray(value)
        ? `${path}[${key}]`
        : path
          ? `${path}.${key}`
          : key;
      add(next, null, [child], scope);
      runtime(child, next, scope, depth + 1);
    }
  }
  function scopeFields(scopeSchema, values, prefix, scope) {
    for (const value of values) runtime(value, prefix, scope);
    for (const [name, entry] of fields(scopeSchema)) {
      if (!identifier.test(name)) continue;
      add(
        prefix ? `${prefix}.${name}` : name,
        entry,
        values.map((value) => value?.[name]),
        scope,
      );
    }
  }

  scopeFields(schema, [data], "", "Root form");
  add("__locale", { type: "string" }, [locale], "Content language");

  const ancestors = [];
  for (
    let ancestor = node?.parentNode;
    ancestor?.nodeType === 1;
    ancestor = ancestor.parentNode
  )
    ancestors.unshift(ancestor);
  let currentSchema = schema;
  let values = [data];
  let block;
  const blocks = [];
  for (const ancestor of ancestors) {
    const name = ancestor.getAttribute("name");
    if (ancestor.localName === "section")
      currentSchema = currentSchema?.[name]?.items;
    if (
      ancestor.localName === "block" ||
      (ancestor.localName === "property" &&
        ["block", "image_map"].includes(ancestor.getAttribute("type")))
    ) {
      block = currentSchema?.[name];
      values = values.flatMap((value) =>
        Array.isArray(value?.[name]) ? value[name] : [],
      );
    }
    if (ancestor.localName === "type" && block) {
      const type = ancestor.getAttribute("ref") || name;
      currentSchema = block.types?.[type]?.form;
      values = values.filter((value) => value.type === type);
      blocks.push({ schema: currentSchema, values });
      block = null;
    }
  }

  // Section passes undefined as dataPath to Sulu's parent condition provider.
  if (node?.localName === "section" || !blocks.length) {
    scopeFields(schema, [data], "__parent", "Root form");
  } else {
    blocks.reverse().forEach((scope, index) =>
      scopeFields(
        scope.schema,
        scope.values,
        Array(index + 1)
          .fill("__parent")
          .join("."),
        index ? `Enclosing block ${index}` : "Current block",
      ),
    );
  }
  return [...suggestions.values()];
}

// Complete the identifier at the caret, preserving the rest of the expression.
function completionToken(value, caret) {
  const before = value.slice(0, caret);
  let quote = null;
  let escaped = false;
  for (const character of before) {
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === "'" || character === '"') quote = character;
  }
  if (quote) return null;
  const match = before.match(/[A-Za-z_$][\w$]*(?:(?:\[\d+\])?\.[\w$]*)*$/);
  const text = match?.[0] || "";
  return {
    text,
    start: caret - text.length,
    end: caret + (value.slice(caret).match(/^[\w$]*/)?.[0].length || 0),
  };
}

module.exports = { conditionSuggestions, completionToken };
