const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const fixtures = import(
  "data:text/javascript;base64," +
    Buffer.from(
      fs.readFileSync(require.resolve("../src/content-fixtures.js"), "utf8"),
    ).toString("base64")
);

for (const resource of ["pages", "articles"]) {
  test(`${resource} Smart Content combines source, taxonomy, types and target-group filters`, async () => {
    const { smartContentItems, resourceItems } = await fixtures;
    const all = resourceItems(resource);
    const ids = (options) =>
      smartContentItems(resource, new URLSearchParams(options)).map(
        (item) => item.id,
      );
    assert.deepEqual(
      ids({}),
      all.map((item) => item.id),
    );
    assert.deepEqual(ids({ dataSource: all[0].id }), [all[1].id]);
    assert.deepEqual(
      ids({ dataSource: all[0].id, includeSubFolders: "true" }),
      [all[1].id, all[2].id],
    );
    assert.deepEqual(ids({ categories: "1,2", categoryOperator: "and" }), [
      all[1].id,
    ]);
    assert.deepEqual(ids({ categories: "1,3", categoryOperator: "or" }), [
      all[0].id,
      all[1].id,
      all[2].id,
    ]);
    assert.deepEqual(ids({ tags: "1,2", tagOperator: "and" }), [all[1].id]);
    assert.deepEqual(ids({ types: "default", audienceTargeting: "true" }), [
      all[0].id,
    ]);
    assert.deepEqual(
      ids({
        categories: "1",
        tags: "2",
        types: resource === "pages" ? "landing" : "news",
        audienceTargeting: "true",
      }),
      [all[1].id],
    );
    assert.deepEqual(ids({ categories: "3", tags: "1" }), []);
    assert.deepEqual(ids({ sortBy: "published", sortMethod: "asc" }), [
      all[1].id,
      all[2].id,
      all[0].id,
    ]);
    assert.deepEqual(
      ids({
        sortBy: "created",
        sortMethod: "desc",
        excluded: String(all[2].id),
        limitResult: "1",
      }),
      [all[1].id],
    );
  });
}
