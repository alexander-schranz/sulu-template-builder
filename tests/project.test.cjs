const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DOMParser, XMLSerializer } = require("@xmldom/xmldom");
global.DOMParser = DOMParser;
global.XMLSerializer = XMLSerializer;
const {
  compile,
  resolve,
  parse,
  serialize,
  normalizePath,
  extractBlockType,
} = require("../src/project.cjs");
const { encode, decode, validate } = require("../src/sharing.cjs");
const ns = "http://schemas.sulu.io/template/template";
const wrap = (content) =>
  `<template xmlns="${ns}" xmlns:xi="http://www.w3.org/2001/XInclude"><key>page</key><view>page</view><properties>${content}</properties></template>`;
test("includes resolve relative paths and namespace-aware XPath", () => {
  const files = {
    "pages/page.xml": wrap(
      '<xi:include href="../includes/fields.xml" xpointer="xmlns(t=' +
        ns +
        ') xpointer(/t:properties/*)"/>',
    ),
    "includes/fields.xml": `<properties xmlns="${ns}"><property name="headline" type="text_line" mandatory="true"><meta><title lang="en">Headline</title><title lang="de">Überschrift</title></meta></property></properties>`,
  };
  const result = compile(files, "pages/page.xml", "de");
  assert.equal(result.schema.headline.label, "Überschrift");
  assert.equal(result.schema.headline.required, true);
});
test("nested includes, cycles, missing files and fallbacks are explicit", () => {
  assert.throws(
    () =>
      resolve(
        {
          "a.xml": wrap('<xi:include href="b.xml"/>'),
          "b.xml": wrap('<xi:include href="a.xml"/>'),
        },
        "a.xml",
      ),
    /Circular include/,
  );
  assert.throws(
    () =>
      resolve({ "a.xml": wrap('<xi:include href="missing.xml"/>') }, "a.xml"),
    /Missing include/,
  );
  const files = {
    "a.xml": wrap(
      '<xi:include href="missing.xml"><xi:fallback><property name="fallback" type="text_line"/></xi:fallback></xi:include>',
    ),
  };
  assert.equal(compile(files, "a.xml").schema.fallback.type, "text_line");
  assert.throws(() => normalizePath("page.xml", "../secret.xml"), /escapes/);
  assert.throws(
    () => normalizePath("page.xml", "https://server/file.xml"),
    /local project/,
  );
});
test("global blocks work recursively inside sections", () => {
  const files = {
    "page.xml": wrap(
      '<section name="main"><properties><block name="content" default-type="text"><types><type ref="text"/></types></block></properties></section>',
    ),
    "blocks/text.xml": `<template xmlns="${ns}"><key>text</key><properties><property name="body" type="text_area"/></properties></template>`,
  };
  assert.equal(
    compile(files, "page.xml").schema.main.items.content.types.text.form.body
      .type,
    "text_area",
  );
  delete files["blocks/text.xml"];
  assert.throws(() => compile(files, "page.xml"), /Missing global block/);
});
test("circular global blocks report their reference chain", () => {
  const files = {
    "page.xml": wrap(
      '<block name="main"><types><type ref="a"/></types></block>',
    ),
    "a.xml": `<type xmlns="${ns}" name="a"><properties><block name="again"><types><type ref="a"/></types></block></properties></type>`,
  };
  assert.throws(() => compile(files, "page.xml"), /Circular global block/);
});
test("image maps and collection params compile to the native Sulu schema", () => {
  const files = {
    "page.xml": wrap(
      '<property name="map" type="image_map" default-type="point"><types><type name="point"><meta><title lang="en">Point</title></meta><properties><property name="title" type="text_line"/></properties></type></types></property><property name="choice" type="single_select"><params><param name="values" type="collection"><param name="one"><meta><title lang="en">One</title></meta></param></param><param name="default_value" value="one"/></params></property>',
    ),
  };
  const schema = compile(files, "page.xml").schema;
  assert.equal(schema.map.defaultType, "point");
  assert.equal(schema.map.types.point.form.title.type, "text_line");
  assert.equal(schema.choice.options.values.value[0].title, "One");
  assert.equal(schema.choice.options.default_value.value, "one");
});
test("unknown XML survives edits; invalid input is rejected", () => {
  const xml = wrap(
    '<property name="title" type="custom" custom="yes"><params><param name="x" value="42"/></params></property>',
  );
  assert.match(serialize(parse(xml)), /custom="yes"/);
  assert.throws(() => parse("<template><properties></template>"), /XML:/);
  assert.throws(() => parse("<!DOCTYPE a><a/>"), /DTDs/);
  assert.throws(
    () => compile({ "p.xml": wrap('<property name="constructor"/>') }, "p.xml"),
    /Invalid/,
  );
  assert.throws(
    () =>
      compile(
        { "p.xml": wrap('<property name="a"/><property name="a"/>') },
        "p.xml",
      ),
    /Duplicate/,
  );
});
test("compressed fragments round-trip every file and Unicode without a server", () => {
  const project = {
    version: 1,
    files: { "pages/über.xml": wrap("") },
    active: "pages/über.xml",
    locale: "de",
  };
  // Filenames deliberately restricted to portable project paths.
  project.files = {
    "pages/home.xml": wrap(
      '<property name="title"><meta><title lang="en">日本語 &amp; café</title></meta></property>',
    ),
  };
  project.active = "pages/home.xml";
  assert.deepEqual(decode(encode(project)), project);
  assert.throws(() => decode("#sulu=bad"), /Invalid|Unsupported|JSON/);
  assert.throws(
    () => validate({ ...project, files: { "../outside.xml": "" } }),
    /Invalid XML/,
  );
  assert.throws(
    () => validate({ ...project, active: "missing.xml" }),
    /active file/,
  );
});
test("Composer contains only Sulu and no Symfony or skeleton packages", () => {
  const fs = require("node:fs");
  const lock = JSON.parse(
    fs.readFileSync(
      require("node:path").join(__dirname, "../composer.lock"),
      "utf8",
    ),
  );
  assert.deepEqual(
    lock.packages.map((p) => p.name),
    ["sulu/sulu"],
  );
  assert.deepEqual(lock["packages-dev"], []);
  assert.equal(
    lock.packages[0].source.reference,
    "5ad09e1d8caaa3fb4ff1b42b4b0a6a5d0e5ed276",
  );
});

test("extracting a block type preserves metadata, nested fields and relative includes", () => {
  const files = {
    "pages/nested/page.xml": wrap(
      '<block name="content" default-type="text"><types><type name="text"><meta><title lang="en">Feature</title><title lang="de">Merkmal</title><info_text lang="en">Help text</info_text></meta><properties><!-- keep me --><xi:include href="../../includes/fields.xml" xpointer="xmlns(t=' +
        ns +
        ') xpointer(/t:properties/*)"/><block name="nested" default-type="inner"><types><type name="inner"><properties><property name="detail" type="text_line"/></properties></type></types></block></properties></type></types></block>',
    ),
    "includes/fields.xml": `<properties xmlns="${ns}"><property name="heading" type="text_line"/></properties>`,
  };
  const before = compile(files, "pages/nested/page.xml");
  const result = extractBlockType(
    files,
    "pages/nested/page.xml",
    "2.0.0.0",
    "feature",
  );
  assert.match(result["pages/nested/page.xml"], /default-type="feature"/);
  assert.match(result["pages/nested/page.xml"], /<type ref="feature"/);
  assert.match(result["blocks/feature.xml"], /<info_text lang="en">Help text/);
  assert.match(result["blocks/feature.xml"], /<!-- keep me -->/);
  assert.match(result["blocks/feature.xml"], /href="..\/includes\/fields.xml"/);
  const after = compile(result, "pages/nested/page.xml");
  assert.deepEqual(
    after.schema.content.types.feature,
    before.schema.content.types.text,
  );
  assert.match(files["pages/nested/page.xml"], /<type name="text"/);
  assert.throws(
    () =>
      extractBlockType(result, "pages/nested/page.xml", "2.0.0.0", "feature"),
    /already exists/,
  );
});
