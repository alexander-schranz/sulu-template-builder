const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DOMParser, XMLSerializer } = require("@xmldom/xmldom");
global.DOMParser = DOMParser;
global.XMLSerializer = XMLSerializer;
const { compile, parse } = require("../src/project.cjs");
const {
  conditionSuggestions,
  completionToken,
} = require("../src/conditions.cjs");

const xml = `<template xmlns="http://schemas.sulu.io/template/template"><key>test</key><properties>
  <property name="title" type="text_line"/>
  <section name="intro"><properties><property name="theme" type="text_line"/></properties></section>
  <block name="content" default-type="hero"><types><type name="hero"><properties>
    <property name="showImage" type="checkbox"/>
    <section name="details"><properties><property name="image" type="single_media_selection"/></properties></section>
    <block name="nested" default-type="text"><types><type name="text"><properties>
      <property name="caption" type="text_line"/>
      <property name="copy" type="text_area"/>
    </properties></type></types></block>
  </properties></type><type name="other"><properties><property name="otherOnly" type="checkbox"/></properties></type></types></block>
</properties></template>`;
const doc = parse(xml);
const schema = compile({ "pages/test.xml": xml }, "pages/test.xml").schema;
const data = {
  title: "Page",
  theme: "dark",
  content: [
    {
      type: "hero",
      showImage: true,
      nested: [{ type: "text", caption: "Nested" }],
    },
    { type: "other", otherOnly: true },
  ],
};
function suggestions(name, values = data) {
  const node = Array.from(doc.getElementsByTagName("*")).find(
    (node) => node.getAttribute("name") === name,
  );
  return new Map(
    conditionSuggestions(schema, node, values, "de").map((item) => [
      item.path,
      item,
    ]),
  );
}

test("root and section fields share a data namespace and expose live values", () => {
  const items = suggestions("theme");
  assert.deepEqual(items.get("title").values, ["Page"]);
  assert.deepEqual(items.get("theme").values, ["dark"]);
  assert.deepEqual(items.get("__locale").values, ["de"]);
  assert.equal(items.get("__parent.theme").scope, "Root form");
  assert.equal(items.has("intro.theme"), false);
  assert.equal(items.has("__user"), false);
  assert.equal(items.has("__block"), false);
  assert.deepEqual(items.get("content[0].showImage").values, [true]);
});

test("fields inside block sections use the current block, not the section or root", () => {
  const items = suggestions("image");
  assert.equal(items.get("title").scope, "Root form");
  assert.equal(items.get("__parent.showImage").scope, "Current block");
  assert.deepEqual(items.get("__parent.showImage").values, [true]);
  assert.equal(items.has("__parent.title"), false);
  assert.equal(items.has("__parent.details.image"), false);
  assert.equal(items.has("__parent.otherOnly"), false);
  assert.equal(items.has("showImage"), false);
});

test("nested blocks suggest each enclosing block with the correct parent depth", () => {
  const items = suggestions("copy");
  assert.deepEqual(items.get("__parent.caption").values, ["Nested"]);
  assert.deepEqual(items.get("__parent.__parent.showImage").values, [true]);
  assert.equal(items.has("__parent.showImage"), false);
  assert.equal(items.has("__parent.__parent.title"), false);
  assert.equal(items.has("__parent.__parent.__parent.title"), false);
});

test("a section's own visibility uses root __parent, even inside a block", () => {
  const items = suggestions("details");
  assert.deepEqual(items.get("__parent.title").values, ["Page"]);
  assert.equal(items.has("__parent.showImage"), false);
});

test("schema suggestions work before any block instance or field value exists", () => {
  const items = suggestions("copy", {});
  assert.deepEqual(items.get("__parent.caption").values, []);
  assert.deepEqual(items.get("__parent.__parent.showImage").values, []);
  assert.equal(items.get("__parent.__parent.showImage").type, "checkbox");
});

test("completion replaces only the identifier at the caret and ignores strings", () => {
  const expression = "title == 'Hello' AND __parent.cap == 'Text'";
  const caret = expression.indexOf("cap") + 2;
  const token = completionToken(expression, caret);
  assert.equal(token.text, "__parent.ca");
  assert.equal(
    expression.slice(0, token.start) +
      "__parent.caption" +
      expression.slice(token.end),
    "title == 'Hello' AND __parent.caption == 'Text'",
  );
  assert.equal(completionToken("title == 'a\\'b", 14), null);
  assert.equal(completionToken('title == "hello', 15), null);
  assert.equal(completionToken("content[0].tit", 14).text, "content[0].tit");
});
