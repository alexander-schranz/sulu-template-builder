const { child, elements } = require("./project.cjs");

// Match the native renderer's schema path, including sections and block types,
// against the editable XML. Stop at the owning block for global references.
function previewSelection(doc, schemaPath) {
  if (!doc || typeof schemaPath !== "string" || !schemaPath.startsWith("/"))
    return null;
  const parts = schemaPath.slice(1).split("/");
  let container =
    doc.documentElement.localName === "properties"
      ? doc.documentElement
      : child(doc.documentElement, "properties");
  let node = null;
  const types = [];
  let reference = null;
  for (let index = 0; index < parts.length;) {
    const field = elements(container).find(
      (candidate) =>
        ["property", "block", "section"].includes(candidate.localName) &&
        candidate.getAttribute("name") === parts[index],
    );
    if (!field) break;
    node = field;
    index++;
    if (index === parts.length) break;
    if (field.localName === "section" && parts[index] === "items") {
      container = child(field, "properties") || field;
      index++;
    } else if (parts[index] === "types") {
      const type = elements(child(field, "types")).find(
        (candidate) =>
          candidate.localName === "type" &&
          (candidate.getAttribute("name") || candidate.getAttribute("ref")) ===
            parts[index + 1],
      );
      if (!type) break;
      if (type.hasAttribute("ref")) {
        reference = type;
        break;
      }
      node = type;
      types.push(type);
      if (parts[index + 2] !== "form") break;
      container = child(type, "properties");
      index += 3;
    } else break;
  }
  return node ? { node, types, reference } : null;
}

module.exports = { previewSelection };
