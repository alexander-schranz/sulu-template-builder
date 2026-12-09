const NS = "http://schemas.sulu.io/template/template";
const XI = "http://www.w3.org/2001/XInclude";
const elements = (node) =>
  Array.from(node?.childNodes || []).filter((n) => n.nodeType === 1);
const children = (node, name) =>
  elements(node).filter((n) => n.localName === name);
const child = (node, name) => children(node, name)[0];
const text = (node, name) => child(node, name)?.textContent?.trim();
const attr = (node, name, fallback) => node.getAttribute(name) || fallback;
const dangerous = new Set(["__proto__", "prototype", "constructor"]);
function key(value) {
  if (!value || value.split("/").some((part) => dangerous.has(part)))
    throw new Error("Invalid or missing field/type name: " + value);
  return value;
}
function parse(xml, filename = "XML") {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw new Error(filename + ": DTDs and entities are not supported.");
  let error = "";
  const doc = new DOMParser({
    errorHandler: {
      warning: (m) => {
        error = m;
      },
      error: (m) => {
        error = m;
      },
      fatalError: (m) => {
        error = m;
      },
    },
  }).parseFromString(xml, "application/xml");
  if (
    error ||
    doc.getElementsByTagName("parsererror").length ||
    !doc.documentElement
  )
    throw new Error(
      filename +
        ": " +
        (error || doc.documentElement?.textContent || "Invalid XML"),
    );
  return doc;
}
function normalizePath(base, href) {
  if (/^(?:[a-z]+:|\/|\\)/i.test(href))
    throw new Error("Includes must reference a local project file: " + href);
  const parts = base.split("/").slice(0, -1);
  for (const part of href.split("/")) {
    if (part === "..") {
      if (!parts.length) throw new Error("Include escapes project: " + href);
      parts.pop();
    } else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}
function resolve(files, filename, stack = []) {
  if (stack.includes(filename))
    throw new Error("Circular include: " + [...stack, filename].join(" → "));
  if (!Object.hasOwn(files, filename))
    throw new Error("Missing include: " + filename);
  const doc = parse(files[filename], filename);
  function walk(node) {
    for (const el of elements(node)) {
      if (el.namespaceURI === XI && el.localName === "include") {
        try {
          if (attr(el, "parse", "xml") !== "xml")
            throw new Error("Only XML includes are supported");
          const included = resolve(
            files,
            normalizePath(filename, attr(el, "href", "")),
            [...stack, filename],
          );
          let nodes = [included.documentElement];
          const pointer = el.getAttribute("xpointer");
          if (pointer) {
            const match = pointer.match(
              /^(?:xmlns\((\w+)=(.*?)\)\s*)?xpointer\((.*)\)$/s,
            );
            if (!match) throw new Error("Unsupported XPointer: " + pointer);
            const select = require("xpath").useNamespaces({
              sulu: NS,
              template: NS,
              ...(match[1] ? { [match[1]]: match[2] } : {}),
            });
            nodes = select(match[3], included);
            if (
              !Array.isArray(nodes) ||
              !nodes.length ||
              nodes.some((n) => n.nodeType !== 1)
            )
              throw new Error("XPointer must select XML elements: " + pointer);
          }
          nodes.forEach((n) =>
            el.parentNode.insertBefore(doc.importNode(n, true), el),
          );
        } catch (error) {
          const fallback = elements(el).find(
            (n) => n.namespaceURI === XI && n.localName === "fallback",
          );
          if (!fallback) throw error;
          elements(fallback).forEach((n) =>
            el.parentNode.insertBefore(doc.importNode(n, true), el),
          );
        }
        el.parentNode.removeChild(el);
      } else walk(el);
    }
  }
  walk(doc);
  return doc;
}
function localized(node, name, locale) {
  const options = children(child(node, "meta"), name);
  return (
    options.find((n) => n.getAttribute("lang") === locale) ||
    options.find((n) => n.getAttribute("lang") === "en") ||
    options[0]
  )?.textContent?.trim();
}
function params(node, locale) {
  const result = Object.create(null);
  for (const p of children(node, "param")) {
    const name = key(attr(p, "name"));
    let value = p.getAttribute("value") || p.textContent.trim();
    if (p.getAttribute("type") === "collection")
      value = Object.values(params(p, locale));
    else if (value === "true" || value === "false") value = value === "true";
    result[name] = { name, value, title: localized(p, "title", locale) };
  }
  return result;
}
function compile(files, filename, locale = "en") {
  const globals = Object.create(null);
  for (const file of Object.keys(files)) {
    if (file === filename) continue;
    // Unused unfinished files should not block the active template.
    let doc;
    try {
      doc = resolve(files, file);
    } catch {
      continue;
    }
    const root = doc.documentElement;
    if (root.localName === "type")
      globals[key(attr(root, "name") || text(root, "key"))] = root;
    if (
      root.localName === "template" &&
      child(root, "key") &&
      !child(root, "view")
    )
      globals[key(text(root, "key"))] = root;
  }
  const doc = resolve(files, filename);
  const root = doc.documentElement;
  if (!["template", "form", "type", "properties"].includes(root.localName))
    throw new Error("Expected a Sulu template, form, type or properties root.");
  function schema(container, stack = []) {
    const result = Object.create(null);
    for (const el of elements(container)) {
      if (!["property", "block", "section"].includes(el.localName)) continue;
      const name = key(attr(el, "name"));
      if (result[name]) throw new Error("Duplicate field name: " + name);
      const type =
        el.localName === "property"
          ? attr(el, "type", "text_line")
          : el.localName;
      const entry = {
        type,
        label: localized(el, "title", locale) || name,
        description: localized(el, "info_text", locale),
        required: attr(el, "mandatory") === "true",
        colSpan: Number(attr(el, "colspan", 12)),
        spaceAfter: Number(attr(el, "space-after", 0)),
        options: params(child(el, "params"), locale),
        tags: children(el, "tag").map((t) => ({
          name: attr(t, "name"),
          priority: Number(attr(t, "priority", 0)),
        })),
      };
      if (entry.colSpan < 1 || entry.colSpan > 12)
        throw new Error(name + ": colspan must be between 1 and 12");
      ["visibleCondition", "disabledCondition", "onInvalid"].forEach((k) => {
        if (el.hasAttribute(k)) entry[k] = el.getAttribute(k);
      });
      if (type === "section")
        entry.items = schema(child(el, "properties") || el, stack);
      if (type === "block" || type === "image_map") {
        entry.types = Object.create(null);
        for (const t of children(child(el, "types"), "type")) {
          const typeName = key(attr(t, "ref") || attr(t, "name"));
          let target = t;
          if (t.hasAttribute("ref")) {
            if (stack.includes(typeName))
              throw new Error(
                "Circular global block: " + [...stack, typeName].join(" → "),
              );
            target = globals[typeName];
            if (!target)
              throw new Error(
                "Missing global block: " +
                  typeName +
                  ". Add its XML file to the project.",
              );
          }
          entry.types[typeName] = {
            title: localized(target, "title", locale) || typeName,
            form: schema(child(target, "properties"), [...stack, typeName]),
          };
        }
        entry.defaultType = attr(
          el,
          "default-type",
          Object.keys(entry.types)[0],
        );
        if (!entry.defaultType || !entry.types[entry.defaultType])
          throw new Error(
            name + ": configure at least one type and a valid default-type",
          );
        entry.minOccurs = Number(attr(el, "minOccurs", 0));
        entry.maxOccurs = Number(attr(el, "maxOccurs", 999));
      }
      result[name] = entry;
    }
    return result;
  }
  return {
    title: localized(root, "title", locale) || text(root, "key") || filename,
    schema: schema(
      root.localName === "properties" ? root : child(root, "properties"),
    ),
    doc,
  };
}
// Extract in one project transaction so Undo restores both files together.
function extractBlockType(files, filename, path, name) {
  if (!/^[a-zA-Z][\w-]*$/.test(name))
    throw new Error("Use a global type name such as hero or text_feature.");
  const destination = `blocks/${name}.xml`;
  if (Object.hasOwn(files, destination))
    throw new Error("This global block file already exists.");
  for (const [file, xml] of Object.entries(files)) {
    let root;
    try {
      root = parse(xml, file).documentElement;
    } catch {
      continue;
    }
    if (
      (root.localName === "type" ||
        (root.localName === "template" && !child(root, "view"))) &&
      (root.getAttribute("name") || text(root, "key")) === name
    )
      throw new Error("A global type with this name already exists.");
  }
  const doc = parse(files[filename], filename);
  const type = path
    .split(".")
    .reduce(
      (node, index) => elements(node)[Number(index)],
      doc.documentElement,
    );
  if (type?.localName !== "type" || type.hasAttribute("ref"))
    throw new Error("Select a local block type.");
  const oldName = type.getAttribute("name");
  if (
    children(type.parentNode, "type").some(
      (t) =>
        t !== type &&
        (t.getAttribute("name") || t.getAttribute("ref")) === name,
    )
  )
    throw new Error("This block already has a type with that name.");
  const global = parse(`<template xmlns="${NS}"><key/></template>`);
  const root = global.documentElement;
  child(root, "key").textContent = name;
  // Retain namespace bindings used by prefixed metadata or include selectors.
  const ancestors = [];
  for (let n = type; n?.nodeType === 1; n = n.parentNode) ancestors.unshift(n);
  for (const ancestor of ancestors)
    for (const attribute of Array.from(ancestor.attributes || []))
      if (attribute.name.startsWith("xmlns:"))
        root.setAttributeNS(
          attribute.namespaceURI,
          attribute.name,
          attribute.value,
        );
  for (const attribute of Array.from(type.attributes))
    if (attribute.namespaceURI === "http://www.w3.org/XML/1998/namespace")
      root.setAttributeNS(
        attribute.namespaceURI,
        attribute.name,
        attribute.value,
      );
  for (const node of Array.from(type.childNodes))
    root.appendChild(global.importNode(node, true));
  // Includes retain the same target after moving from pages/ to blocks/.
  for (const include of Array.from(
    root.getElementsByTagNameNS(XI, "include"),
  )) {
    const target = normalizePath(filename, include.getAttribute("href") || "");
    include.setAttribute("href", "../" + target);
  }
  const block = type.parentNode.parentNode;
  if (block.getAttribute("default-type") === oldName)
    block.setAttribute("default-type", name);
  const reference = doc.createElementNS(NS, "type");
  reference.setAttribute("ref", name);
  type.parentNode.replaceChild(reference, type);
  return {
    ...files,
    [filename]: serialize(doc),
    [destination]:
      '<?xml version="1.0" encoding="UTF-8"?>\n' + serialize(global),
  };
}
function serialize(doc) {
  return new XMLSerializer().serializeToString(doc);
}
module.exports = {
  NS,
  XI,
  elements,
  children,
  child,
  text,
  attr,
  parse,
  resolve,
  compile,
  serialize,
  localized,
  normalizePath,
  extractBlockType,
};
