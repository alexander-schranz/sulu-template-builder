const { test } = require("node:test");
const assert = require("node:assert/strict");
const { encode, decode, validate } = require("../src/sharing.cjs");
const project = {
  version: 1,
  files: { "pages/home.xml": "<template/>", "blocks/text.xml": "<template/>" },
  active: "pages/home.xml",
  locale: "en",
};

test("shared projects round-trip per-file form values, nested blocks and block settings", () => {
  const shared = {
    ...project,
    previewOnly: true,
    formData: {
      "pages/home.xml": {
        title: "A café ☕",
        enabled: false,
        count: 0,
        image: null,
        content: [
          {
            type: "hero",
            __settings: { theme: "dark" },
            items: [{ type: "text", title: "Nested" }],
          },
          { type: "text", title: "Second block" },
        ],
      },
      "blocks/text.xml": { title: "Standalone block", tags: [1, 2] },
    },
  };
  assert.deepEqual(decode(encode(shared)), shared);
});

test("older XML-only links remain unchanged and preview-only is opt-in", () => {
  assert.deepEqual(decode(encode(project)), project);
  assert.deepEqual(decode(encode({ ...project, previewOnly: false })), project);
  assert.deepEqual(
    decode(encode({ ...project, previewOnly: "true" })),
    project,
  );
});

test("form data must be keyed by project files and contain form objects", () => {
  assert.throws(
    () => validate({ ...project, formData: [] }),
    /Invalid project form data/,
  );
  assert.throws(
    () => validate({ ...project, formData: { "pages/home.xml": [] } }),
    /Invalid form data/,
  );
  assert.throws(
    () => validate({ ...project, formData: { "pages/home.xml": null } }),
    /Invalid form data/,
  );
  assert.deepEqual(
    validate({ ...project, formData: { "deleted.xml": { title: "Old" } } })
      .formData,
    {},
  );
});

test("the shared project size limit also covers form data", () => {
  assert.throws(
    () =>
      encode({
        ...project,
        formData: { "pages/home.xml": { title: "x".repeat(2_000_000) } },
      }),
    /2 MB/,
  );
});
