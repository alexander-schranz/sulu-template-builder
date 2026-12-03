const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DOMParser } = require("@xmldom/xmldom");
global.DOMParser = DOMParser;
const { parse } = require("../src/project.cjs");
const { previewSelection } = require("../src/preview-selection.cjs");

const doc = parse(`<template><properties>
  <section name="intro"><properties><property name="title" type="text_line"/></properties></section>
  <block name="content"><types><type name="hero"><properties>
    <block name="inner"><types><type name="text"><properties>
      <section name="details"><properties><property name="caption" type="text_line"/></properties></section>
    </properties></type></types></block>
    <xi:include xmlns:xi="http://www.w3.org/2001/XInclude" href="fields.xml"/>
  </properties></type><type ref="shared"/></types></block>
</properties></template>`);

test("preview schema paths follow section items without matching labels", () => {
  const result = previewSelection(doc, "/intro/items/title");
  assert.equal(result.node.getAttribute("name"), "title");
  assert.deepEqual(result.types, []);
});

test("nested preview fields expand all of their inline block types", () => {
  const result = previewSelection(
    doc,
    "/content/types/hero/form/inner/types/text/form/details/items/caption",
  );
  assert.equal(result.node.getAttribute("name"), "caption");
  assert.deepEqual(
    result.types.map((type) => type.getAttribute("name")),
    ["hero", "text"],
  );
});

test("global fields select their owning block and identify the reference", () => {
  const result = previewSelection(doc, "/content/types/shared/form/title");
  assert.equal(result.node.getAttribute("name"), "content");
  assert.equal(result.reference.getAttribute("ref"), "shared");
});

test("unmapped nested fields fall back to their block type; unknown root fields are ignored", () => {
  assert.equal(
    previewSelection(
      doc,
      "/content/types/hero/form/included",
    ).node.getAttribute("name"),
    "hero",
  );
  assert.equal(previewSelection(doc, "/unknown"), null);
  assert.equal(previewSelection(doc, undefined), null);
});
