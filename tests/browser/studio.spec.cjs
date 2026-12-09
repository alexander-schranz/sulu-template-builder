const { test, expect } = require("@playwright/test");
const { encode, decode } = require("../../src/sharing.cjs");
test.beforeEach(async ({ page }, testInfo) => {
  if (!testInfo.title.includes("walkthrough introduces"))
    await page.addLocatorHandler(
      page.getByRole("button", { name: "Skip tour", exact: true }),
      async (button) => button.click(),
    );
});

async function open(page) {
  await page.goto("/" + encode(require("./fixtures/project.cjs")));
  await expect(page.locator(".sulu-preview")).toBeVisible();
}
async function drawer(page) {
  if (!(await page.locator(".xml-drawer").count()))
    await page
      .getByRole("button", { name: "XML & Files", exact: true })
      .click();
}
async function clearPopovers(page) {
  for (let i = 0; i < 4; i++) {
    const backdrop = page.locator('button[class*="backdrop"]');
    if (!(await backdrop.count())) break;
    await backdrop.last().click({ position: { x: 1, y: 1 }, force: true });
  }
}
test("condition autocomplete inserts root fields at the caret and shows live values", async ({
  page,
}) => {
  await open(page);
  await page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: "Headline", exact: true })
    .fill("Live headline");
  await page
    .locator(".native-tree-row")
    .filter({ hasText: "Description" })
    .click();
  const condition = page.getByLabel("Visibility condition", { exact: true });
  await condition.fill("headl");
  const option = page
    .getByRole("option")
    .filter({ has: page.locator("code", { hasText: /^headline$/ }) });
  await expect(option).toContainText('"Live headline"');
  await page.screenshot({ path: "test-results/condition-autocomplete.png" });
  await condition.press("Enter");
  await expect(condition).toHaveValue("headline");
  await condition.fill("theme == 'dark' OR headl == 'Live headline'");
  await condition.evaluate((element) => {
    const position = element.value.indexOf("headl") + 3;
    element.setSelectionRange(position, position);
  });
  await condition.press("ArrowRight");
  await expect(option).toBeVisible();
  await option.click();
  await expect(condition).toHaveValue(
    "theme == 'dark' OR headline == 'Live headline'",
  );
  await drawer(page);
  await expect(page.getByLabel("XML source")).toHaveValue(
    /visibleCondition="theme == 'dark' OR headline == 'Live headline'"/,
  );
});

test("condition autocomplete respects nested blocks and the section condition context", async ({
  page,
}) => {
  const xml = `<template xmlns="http://schemas.sulu.io/template/template"><key>conditions</key><properties>
    <property name="rootTitle" type="text_line"/>
    <block name="outer" default-type="hero"><types><type name="hero"><properties>
      <property name="showImage" type="checkbox"/>
      <block name="inner" default-type="text"><types><type name="text"><properties>
        <property name="caption" type="text_line"/>
        <section name="details"><properties><property name="copy" type="text_area"/></properties></section>
      </properties></type></types></block>
    </properties></type></types></block>
  </properties></template>`;
  await page.goto(
    "/" +
      encode({
        version: 1,
        files: { "pages/conditions.xml": xml },
        active: "pages/conditions.xml",
        locale: "en",
      }),
  );
  await page.locator(".block-type-tab").filter({ hasText: "hero" }).click();
  await page.locator(".block-type-tab").filter({ hasText: "text" }).click();
  await page.locator(".native-tree-row").filter({ hasText: /^copy/ }).click();
  const condition = page.getByLabel("Visibility condition", { exact: true });
  await condition.fill("__parent.");
  await expect(
    page
      .getByRole("option")
      .filter({ has: page.locator("code", { hasText: /^__parent.caption$/ }) }),
  ).toContainText("Current block");
  await expect(
    page.getByRole("option").filter({
      has: page.locator("code", { hasText: /^__parent.__parent.showImage$/ }),
    }),
  ).toContainText("Enclosing block 1");
  await expect(
    page.getByRole("option").filter({
      has: page.locator("code", { hasText: /^__parent.rootTitle$/ }),
    }),
  ).toHaveCount(0);
  await condition.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page
    .locator(".native-tree-row")
    .filter({ hasText: /^details/ })
    .click();
  await condition.fill("__parent.");
  await expect(
    page.getByRole("option").filter({
      has: page.locator("code", { hasText: /^__parent.rootTitle$/ }),
    }),
  ).toContainText("Root form");
  await expect(
    page
      .getByRole("option")
      .filter({ has: page.locator("code", { hasText: /^__parent.caption$/ }) }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("Disabled condition", { exact: true }),
  ).toHaveCount(0);
});

test("preview focus selects section fields without interrupting typing", async ({
  page,
}) => {
  await open(page);
  await page
    .locator(".native-tree-row")
    .filter({ hasText: "Description" })
    .click();
  await page.locator(".inspector").evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const headline = page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: "Headline", exact: true });
  await headline.focus();
  await expect(page.getByLabel(/^Field name/)).toHaveValue("headline");
  await expect
    .poll(() =>
      page.locator(".inspector").evaluate((element) => element.scrollTop),
    )
    .toBe(0);
  await expect(page.locator(".native-tree-row.is-active")).toContainText(
    "Headline",
  );
  await headline.pressSequentially("Keep typing");
  await expect(headline).toBeFocused();
  await expect(headline).toHaveValue("Keep typing");
});

test("preview focus expands nested block types and also selects checkbox fields", async ({
  page,
}) => {
  const xml = `<template xmlns="http://schemas.sulu.io/template/template"><key>focus</key><properties>
    <block name="outer" default-type="hero" minOccurs="1"><types><type name="hero"><properties>
      <block name="inner" default-type="text" minOccurs="1"><types><type name="text"><properties>
        <property name="caption" type="text_line"><meta><title lang="en">Caption</title></meta></property>
        <property name="enabled" type="checkbox"><meta><title lang="en">Enabled</title></meta></property>
      </properties></type></types></block>
    </properties></type></types></block>
  </properties></template>`;
  await page.goto(
    "/" +
      encode({
        version: 1,
        files: { "pages/focus.xml": xml },
        active: "pages/focus.xml",
        locale: "en",
      }),
  );
  await expect(
    page.locator(".native-tree-row").filter({ hasText: "Caption" }),
  ).toHaveCount(0);
  const caption = page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: "Caption", exact: true });
  await caption.focus();
  await expect(page.locator(".native-tree-row.is-active")).toContainText(
    "Caption",
  );
  await expect(page.getByLabel(/^Field name/)).toHaveValue("caption");
  await expect(caption).toBeFocused();
  await page.locator(".sulu-preview").getByRole("checkbox").focus();
  await expect(page.getByLabel(/^Field name/)).toHaveValue("enabled");
  await expect(page.locator(".native-tree-row.is-active")).toContainText(
    "Enabled",
  );
});

test("preview focus in a global block highlights its reference without switching files", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: /Add block/ }).click();
  const heading = page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: "Heading", exact: true });
  await heading.focus();
  await expect(page.getByLabel(/^Field name/)).toHaveValue("content");
  await expect(page.locator(".block-type-tab.is-selected")).toContainText(
    "text",
  );
  await expect(page.locator(".structure-current-file")).toHaveText(
    "pages/default.xml",
  );
  await expect(heading).toBeFocused();
});

test("URL hashes and shared links restore entered values and added blocks in a fresh context", async ({
  page,
  browser,
}) => {
  await open(page);
  await page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: /Page title/ })
    .fill("Shared preview");
  await page.getByRole("button", { name: /Add block/ }).click();
  await page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: "Heading", exact: true })
    .fill("First block");
  await page.locator(".ck-editor__editable").fill("Rich text content");
  await page.getByRole("button", { name: /Add block/ }).click();
  await page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: "Heading", exact: true })
    .last()
    .fill("Second block");
  await expect
    .poll(
      () =>
        decode(new URL(page.url()).hash).formData?.["pages/default.xml"].content
          ?.length,
    )
    .toBe(2);
  await page.reload();
  await page.getByRole("button", { name: /Expand all blocks/ }).click();
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Page title/ }),
  ).toHaveValue("Shared preview");
  await expect(
    page
      .locator(".sulu-preview")
      .getByRole("textbox", { name: "Heading", exact: true })
      .first(),
  ).toHaveValue("First block");
  await expect(
    page
      .locator(".sulu-preview")
      .getByRole("textbox", { name: "Heading", exact: true })
      .last(),
  ).toHaveValue("Second block");
  await page
    .getByRole("button", { name: "Share template", exact: true })
    .click();
  const link = await page
    .getByLabel("Share link", { exact: true })
    .inputValue();
  const freshContext = await browser.newContext();
  const fresh = await freshContext.newPage();
  await fresh.goto(link);
  await fresh.getByRole("button", { name: "Skip tour", exact: true }).click();
  await fresh.getByRole("button", { name: /Expand all blocks/ }).click();
  await expect(
    fresh.locator(".sulu-preview").getByRole("textbox", { name: /Page title/ }),
  ).toHaveValue("Shared preview");
  await expect(
    fresh
      .locator(".sulu-preview")
      .getByRole("textbox", { name: "Heading", exact: true })
      .first(),
  ).toHaveValue("First block");
  await expect(
    fresh
      .locator(".sulu-preview")
      .getByRole("textbox", { name: "Heading", exact: true })
      .last(),
  ).toHaveValue("Second block");
  await expect(fresh.locator(".ck-editor__editable").first()).toContainText(
    "Rich text content",
  );
  await freshContext.close();
});

test("preview-only share links hide editing columns and retain data when opening the editor", async ({
  page,
  browser,
}) => {
  await open(page);
  await page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: /Page title/ })
    .fill("Preview only");
  await page
    .getByRole("button", { name: "Share template", exact: true })
    .click();
  await page.getByRole("checkbox", { name: /Form preview only/ }).check();
  const link = await page
    .getByLabel("Share link", { exact: true })
    .inputValue();
  expect(decode(new URL(link).hash).previewOnly).toBe(true);
  await expect(page.locator(".library")).toBeVisible();
  const freshContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const fresh = await freshContext.newPage();
  await fresh.goto(link);
  await expect(fresh.locator(".sulu-preview")).toBeVisible();
  await expect(
    fresh.locator(".library,.structure-pane,.inspector"),
  ).toHaveCount(0);
  await expect(fresh.getByRole("separator")).toHaveCount(0);
  await expect(
    fresh.getByRole("button", { name: "Skip tour", exact: true }),
  ).toHaveCount(0);
  const title = fresh
    .locator(".sulu-preview")
    .getByRole("textbox", { name: /Page title/ });
  await expect(title).toHaveValue("Preview only");
  await title.fill("Edited in preview");
  await fresh.screenshot({ path: "test-results/preview-only-share.png" });
  await fresh.reload();
  await expect(title).toHaveValue("Edited in preview");
  await fresh
    .getByRole("button", { name: "Open in editor", exact: true })
    .click();
  await fresh.getByRole("button", { name: "Skip tour", exact: true }).click();
  await expect(fresh.locator(".library")).toBeVisible();
  await expect(title).toHaveValue("Edited in preview");
  expect(decode(new URL(fresh.url()).hash).previewOnly).toBeUndefined();
  await freshContext.close();
});

test("sharing after switching files preserves each file's form data", async ({
  page,
}) => {
  await open(page);
  await page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: /Page title/ })
    .fill("Parent content");
  await page.locator(".block-type-tab").first().click();
  await page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: "Heading", exact: true })
    .fill("Block content");
  await page.reload();
  await expect(
    page
      .locator(".sulu-preview")
      .getByRole("textbox", { name: "Heading", exact: true }),
  ).toHaveValue("Block content");
  await page
    .getByRole("button", { name: "Back to default.xml", exact: true })
    .click();
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Page title/ }),
  ).toHaveValue("Parent content");
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Page title/ }),
  ).toHaveValue("Parent content");
});

test("data-only hash changes and JSON imports replace preview values without changing XML", async ({
  page,
}) => {
  await open(page);
  const title = page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: /Page title/ });
  await title.fill("Before import");
  const next = decode(new URL(page.url()).hash);
  next.formData["pages/default.xml"].title = "Loaded from hash";
  await page.evaluate((hash) => {
    location.hash = hash;
  }, encode(next));
  await expect(title).toHaveValue("Loaded from hash");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export project", exact: true }).click(),
  ]);
  const exported = JSON.parse(
    require("node:fs").readFileSync(await download.path(), "utf8"),
  );
  expect(exported.formData["pages/default.xml"].title).toBe("Loaded from hash");
  exported.formData["pages/default.xml"].title = "Imported JSON";
  await page.locator('input[accept=".xml,.json"]').setInputFiles({
    name: "project.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await expect(title).toHaveValue("Imported JSON");
});

test("inspect form data uses the builder toolbar style and a pressed state", async ({
  page,
}) => {
  await open(page);
  const inspect = page.getByRole("button", {
    name: "Inspect form data",
    exact: true,
  });
  await expect(inspect).toHaveCSS("border-top-width", "0px");
  await expect(inspect).toHaveCSS("color", "rgb(17, 42, 70)");
  await expect(inspect).toHaveAttribute("aria-pressed", "false");
  await inspect.click();
  const hide = page.getByRole("button", {
    name: "Hide form data",
    exact: true,
  });
  await expect(hide).toHaveAttribute("aria-pressed", "true");
  await expect(hide).toHaveCSS("background-color", "rgb(17, 42, 70)");
  await expect(page.locator(".form-data")).toBeVisible();
  await hide.click();
  await expect(page.locator(".form-data")).toHaveCount(0);
});

test("four resizable panes keep the native grey form preview live", async ({
  page,
}) => {
  await open(page);
  await page
    .locator(".native-tree-row")
    .filter({ hasText: "Headline" })
    .click();
  await page.screenshot({ path: "test-results/workbench.png" });
  expect(
    await page
      .locator(".library")
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBeLessThanOrEqual(280);
  expect(
    await page
      .locator(".inspector")
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBeLessThanOrEqual(280);
  await expect(page.getByRole("separator")).toHaveCount(3);
  const splitter = page.getByRole("separator", {
    name: "Resize component library",
  });
  await splitter.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(splitter).toHaveAttribute("aria-valuenow", "264");
  const handle = await splitter.boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + 30);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 - 40, handle.y + 30);
  await page.mouse.up();
  await expect(splitter).toHaveAttribute("aria-valuenow", "224");
  await page.getByTitle("Add Number", { exact: true }).click();
  await page.getByLabel(/^Field name/).fill("price");
  await page.getByLabel(/^Label EN/).fill("Price");
  await expect(page.getByRole("spinbutton", { name: /Price/ })).toBeVisible();
  await drawer(page);
  await expect(page.getByLabel("XML source")).toHaveValue(/name="price"/);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByLabel("XML source")).not.toHaveValue(
    />Price<\/title>/,
  );
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.getByLabel("XML source")).toHaveValue(/>Price<\/title>/);
  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(245, 245, 245)");
  const layout = await page.locator(".sulu-preview").evaluate((el) => ({
    padding: getComputedStyle(el.parentElement.parentElement).padding,
    font: getComputedStyle(el).fontFamily,
  }));
  expect(layout.padding).toBe("40px 60px");
  expect(layout.font).toContain("Open Sans");
});
test("dragging fields into the structure nests them and updates XML and preview", async ({
  page,
}) => {
  await open(page);
  await page
    .getByTitle("Add Checkbox", { exact: true })
    .dragTo(page.locator(".group .nested-fields").first());
  await expect(
    page.locator(".group .field-card").filter({ hasText: "Checkbox" }),
  ).toHaveCount(1);
  await drawer(page);
  await expect(page.getByLabel("XML source")).toHaveValue(/name="checkbox"/);
});
test("native global blocks and rich text stay interactive", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page);
  await page.getByRole("button", { name: /Add block/ }).click();
  await page.getByRole("textbox", { name: /Heading/ }).fill("A shared block");
  await page.locator(".ck-editor__editable").fill("Browser only rich text.");
  await page
    .getByRole("button", { name: "Inspect form data", exact: true })
    .click();
  await expect(page.locator(".form-data")).toContainText("A shared block");
  await expect(page.locator(".form-data")).toContainText(
    "Browser only rich text.",
  );
  expect(errors).toEqual([]);
});
test("native image maps use the local library and editable hotspots", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page);
  await page.getByTitle("Add Image map", { exact: true }).click();
  await page.getByRole("button", { name: "su-image", exact: true }).click();
  await page.getByRole("button", { name: "Select image", exact: true }).click();
  await expect(page.locator(".sulu-preview img").last()).toBeVisible();
  await page
    .getByRole("button", { name: "su-plus-circle", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Inspect form data", exact: true })
    .click();
  await expect(page.locator(".form-data")).toContainText("hotspots");
  expect(errors).toEqual([]);
});
test("parameters update the actual native field", async ({ page }) => {
  await open(page);
  await page.getByTitle("Add Single select", { exact: true }).click();
  await page
    .getByLabel(/^Option title/)
    .first()
    .fill("First choice");
  await expect(
    page
      .locator(".sulu-preview")
      .getByRole("button", {
        name: /First choice|please choose|Please choose|Choose/,
      })
      .last(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add parameter", exact: true })
    .click();
  await page.getByLabel(/^Parameter name/).fill("default_value");
  await page
    .locator(".inline-param-editor")
    .getByRole("button", { name: "Add parameter", exact: true })
    .click();
  await page.getByLabel(/^default_value/).fill("first");
  await expect(
    page.locator(".sulu-preview").getByRole("button", { name: /First choice/ }),
  ).toBeVisible();
  await drawer(page);
  await expect(page.getByLabel("XML source")).toHaveValue(
    /name="default_value" value="first"/,
  );
});
test("visual block types accept nested fields and the file drawer manages XML files", async ({
  page,
}) => {
  await open(page);
  await page.getByTitle("Add Block", { exact: true }).click();
  const block = page
    .locator(".field-card")
    .filter({ has: page.locator(".block-type-tab") })
    .last();
  await block.getByRole("button", { name: "Add type", exact: true }).click();
  await page.getByLabel(/^Type name/).fill("hero");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add type", exact: true })
    .click();
  await expect(block.locator(".type-properties")).toBeVisible();
  await page
    .getByTitle("Add Number", { exact: true })
    .dragTo(block.locator(".type-properties .nested-fields"));
  await expect(block.locator(".type-properties")).toContainText("Number");
  await drawer(page);
  await page.getByRole("button", { name: "Add XML file", exact: true }).click();
  await page.getByLabel(/^File path/).fill("pages/new.xml");
  await page.getByRole("button", { name: "Create file", exact: true }).click();
  await expect(page.getByLabel("XML source")).toHaveValue(
    /<view>templates\/new<\/view>/,
  );
  await page.getByRole("button", { name: "Rename file", exact: true }).click();
  await page.getByLabel(/^File path/).fill("pages/renamed.xml");
  await page
    .getByRole("button", { name: "Rename file", exact: true })
    .last()
    .click();
  await expect(
    page
      .locator(".drawer-files")
      .getByTitle("pages/renamed.xml", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete file", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete file", exact: true })
    .click();
  await expect(
    page
      .locator(".drawer-files")
      .getByTitle("pages/renamed.xml", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page
      .locator(".drawer-files")
      .getByTitle("pages/renamed.xml", { exact: true }),
  ).toBeVisible();
});
test("file drawer switches structure settings and preview together", async ({
  page,
}) => {
  await open(page);
  await drawer(page);
  await page.getByTitle("includes/seo.xml", { exact: true }).click();
  const editor = page.getByLabel("XML source");
  await editor.fill(
    (await editor.inputValue()).replace("SEO title", "Search title"),
  );
  await expect(
    page
      .locator(".sulu-preview")
      .getByRole("textbox", { name: /Search title/ }),
  ).toBeVisible();
  await expect(page.locator(".preview-toolbar")).toContainText(
    "includes/seo.xml",
  );
  await expect(page.locator(".structure-tree")).toContainText("Search title");
  await expect(page.locator(".inspector")).toContainText("includes/seo.xml");
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Page title/ }),
  ).toHaveCount(0);
});
test("fragments restore every XML file in a fresh browser context", async ({
  page,
  browser,
}) => {
  await open(page);
  await page.getByTitle("Add Number", { exact: true }).click();
  await drawer(page);
  const xml = await page.getByLabel("XML source").inputValue();
  await page
    .getByRole("button", { name: "Share template", exact: true })
    .click();
  const link = await page.getByLabel(/^Share link/).inputValue();
  const context = await browser.newContext();
  const fresh = await context.newPage();
  await fresh.goto(link);
  await expect(fresh.locator(".sulu-preview")).toBeVisible();
  await fresh.getByRole("button", { name: "Skip tour", exact: true }).click();
  await drawer(fresh);
  await expect(fresh.getByLabel("XML source")).toHaveValue(xml);
  await expect(
    fresh.getByTitle("includes/seo.xml", { exact: true }),
  ).toBeVisible();
  await context.close();
});
test("invalid XML is recoverable and mobile layout stays inside the viewport", async ({
  page,
}) => {
  await open(page);
  await drawer(page);
  const editor = page.getByLabel("XML source"),
    original = await editor.inputValue();
  await editor.fill("<template>");
  await expect(page.getByRole("alert")).toContainText("XML needs attention");
  await editor.fill(original);
  await expect(page.locator(".sulu-preview")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "Share template", exact: true }),
  ).toBeVisible();
});
test("all supported palette fields share a native form without a backend", async ({
  page,
}) => {
  const errors = [],
    requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.url().includes("/__studio/")) requests.push(request.url());
  });
  await open(page);
  for (const name of [
    "Text area",
    "Rich text",
    "Number",
    "Checkbox",
    "Single select",
    "Multi select",
    "Date",
    "Time",
    "Date & time",
    "Color",
    "Email",
    "URL",
    "Phone",
    "Media selection",
    "Single media",
    "Image map",
    "Block",
    "Smart content",
    "Teaser selection",
    "Page selection",
    "Single page",
    "Snippet selection",
    "Single snippet",
    "Contact selection",
    "Single contact",
    "Account selection",
    "Single account",
    "Category selection",
    "Single category",
    "Tag selection",
    "Single tag",
  ])
    await page.getByTitle("Add " + name, { exact: true }).click();
  await expect(page.locator(".preview-error")).toHaveCount(0);
  await expect(page.locator(".ck-editor__editable")).toBeVisible();
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});
test("dragging shows the insertion point and prospective form before changing XML", async ({
  page,
}) => {
  await open(page);
  await drawer(page);
  const xml = await page.getByLabel("XML source").inputValue();
  const transfer = await page.evaluateHandle(() => new DataTransfer());
  const source = page.getByTitle("Add Number", { exact: true });
  await source.dispatchEvent("dragstart", { dataTransfer: transfer });
  const target = page
    .locator(".native-tree-row")
    .filter({ hasText: "Page title" })
    .first();
  const bounds = await target.boundingBox();
  await target.dispatchEvent("dragover", {
    dataTransfer: transfer,
    clientY: bounds.y + 2,
    clientX: bounds.x + 10,
  });
  await expect(page.getByTestId("drop-indicator")).toBeVisible();
  await expect(
    page.locator(".sulu-preview").getByRole("spinbutton", { name: /Number/ }),
  ).toBeVisible();
  await expect(page.getByLabel("XML source")).toHaveValue(xml);
  await target.dispatchEvent("drop", { dataTransfer: transfer });
  await source.dispatchEvent("dragend", { dataTransfer: transfer });
  await expect(page.getByTestId("drop-indicator")).toHaveCount(0);
  await expect(page.getByLabel("XML source")).toHaveValue(/type="number"/);
});
test("app dialogs are lightweight, parameter creation is inline, and toolbar stays below dropdowns", async ({
  page,
}) => {
  await open(page);
  expect(
    await page
      .locator(".studio>nav")
      .evaluate((el) => getComputedStyle(el).zIndex),
  ).toBe("auto");
  await expect(
    page.getByRole("button", { name: "Desktop preview", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Mobile preview", exact: true }),
  ).toHaveCount(0);
  await page.getByTitle("Add Text line", { exact: true }).click();
  await page
    .getByRole("button", { name: "Add parameter", exact: true })
    .click();
  await expect(page.locator(".inline-param-editor")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Share template", exact: true })
    .click();
  await expect(page.locator(".studio-dialog")).toBeVisible();
  await expect(page.locator('[class*="overlay--"]')).toHaveCount(0);
});
test("referenced blocks have a clear back control and retain parent context", async ({
  page,
}) => {
  await open(page);
  await page
    .locator(".sulu-preview")
    .getByRole("textbox", { name: /Page title/ })
    .fill("Keep this content");
  await page
    .locator(".native-tree-row")
    .filter({ hasText: "Content blocks" })
    .click();
  await page.locator(".block-type-tab").first().click();
  await expect(page.locator(".structure-current-file")).toHaveText(
    "blocks/text.xml",
  );
  await expect(page.locator(".preview-toolbar")).toContainText(
    "blocks/text.xml",
  );
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Heading/ }),
  ).toBeVisible();
  await page.getByTitle("Add Number", { exact: true }).click();
  await page
    .getByRole("button", { name: "Back to default.xml", exact: true })
    .click();
  await expect(page.locator(".structure-current-file")).toHaveText(
    "pages/default.xml",
  );
  await expect(page.locator(".structure-tree")).toContainText("Introduction");
  await expect(page.locator(".native-tree-row.is-active")).toContainText(
    "Content blocks",
  );
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Page title/ }),
  ).toHaveValue("Keep this content");
  await page.locator(".block-type-tab").first().click();
  await expect(page.locator(".structure-tree")).toContainText("Number");
});
test("XML selector controls all editing panels", async ({ page }) => {
  await open(page);
  await page
    .getByRole("group", { name: "Current XML file" })
    .getByRole("button")
    .click();
  await page
    .getByRole("button", { name: "blocks/text.xml", exact: true })
    .click();
  await expect(page.locator(".structure-current-file")).toHaveText(
    "blocks/text.xml",
  );
  await expect(page.locator(".inspector")).toContainText("blocks/text.xml");
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Heading/ }),
  ).toBeVisible();
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Page title/ }),
  ).toHaveCount(0);
  await page
    .getByRole("group", { name: "Current XML file" })
    .getByRole("button")
    .click();
  await page
    .getByRole("button", { name: "pages/default.xml", exact: true })
    .click();
  await expect(page.locator(".structure-current-file")).toHaveText(
    "pages/default.xml",
  );
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Page title/ }),
  ).toBeVisible();
});
test("fresh projects start with default and only title and URL", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".structure-current-file")).toHaveText(
    "pages/default.xml",
  );
  await expect(page.locator(".native-tree-row")).toHaveCount(2);
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Title/ }),
  ).toBeVisible();
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /URL/ }),
  ).toBeVisible();
  await drawer(page);
  await expect(page.locator(".drawer-files .file-link")).toHaveCount(1);
  await expect(page.getByLabel("XML source")).toHaveValue(
    /<key>default<\/key>/,
  );
  await expect(page.getByLabel("XML source")).not.toHaveValue(
    /<block|<section|<xi:include/,
  );
  await page.getByRole("button", { name: "Add XML file", exact: true }).click();
  await page.getByLabel(/^File path/).fill("pages/another.xml");
  await page.getByRole("button", { name: "Create file", exact: true }).click();
  await expect(page.locator(".native-tree-row")).toHaveCount(2);
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Title/ }),
  ).toBeVisible();
});
test("New project replaces the fragment with a fresh workspace and can be undone", async ({
  page,
}) => {
  await open(page);
  await page.getByTitle("Add Number", { exact: true }).click();
  await page
    .getByRole("button", { name: "Share template", exact: true })
    .click();
  const link = await page.getByLabel(/^Share link/).inputValue();
  expect(link).toContain("#sulu=");
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await expect(page.locator(".native-tree-row")).toHaveCount(2);
  await expect(page.locator(".structure-current-file")).toHaveText(
    "pages/default.xml",
  );
  expect(Object.keys(decode(new URL(page.url()).hash).files)).toEqual([
    "pages/default.xml",
  ]);
  await expect(
    page.locator(".sulu-preview").getByRole("textbox", { name: /Title/ }),
  ).toHaveValue("");
  await drawer(page);
  await expect(page.locator(".drawer-files .file-link")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(page.locator(".structure-tree")).toContainText("Number");
  await expect(page.locator(".drawer-files .file-link")).toHaveCount(3);
});
test("URL fragment automatically persists edits, undo, redo and reload without browser storage", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__storageAccess = [];
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem(key) {
          if (key === "sulu-template-builder:walkthrough:v1") return "1";
          window.__storageAccess.push("localStorage read: " + key);
          throw new Error("Project storage is disabled");
        },
        setItem(key) {
          if (key === "sulu-template-builder:walkthrough:v1") return;
          window.__storageAccess.push("localStorage write: " + key);
          throw new Error("Project storage is disabled");
        },
      },
    });
    for (const name of ["sessionStorage", "indexedDB"])
      Object.defineProperty(window, name, {
        configurable: true,
        get() {
          window.__storageAccess.push(name);
          throw new Error("Persistent browser storage is disabled: " + name);
        },
      });
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get() {
        window.__storageAccess.push("cookie read");
        return "";
      },
      set() {
        window.__storageAccess.push("cookie write");
        throw new Error("Cookies are disabled");
      },
    });
  });
  await page.goto("/");
  await expect(page.locator(".sulu-preview")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  await page.locator(".native-tree-row").first().click();
  await page.getByRole("button", { name: "XML & Files", exact: true }).click();
  expect(new URL(page.url()).hash).toBe("");
  await page.getByTitle("Add Number", { exact: true }).click();
  await expect.poll(() => new URL(page.url()).hash).toMatch(/^#sulu=/);
  await expect
    .poll(() => decode(new URL(page.url()).hash).files["pages/default.xml"])
    .toContain('type="number"');
  const edited = new URL(page.url()).hash;
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".native-tree-row")).toHaveCount(2);
  await expect
    .poll(() => decode(new URL(page.url()).hash).files["pages/default.xml"])
    .not.toContain('type="number"');
  const original = new URL(page.url()).hash;
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect.poll(() => new URL(page.url()).hash).toBe(edited);
  await page.reload();
  await expect(page.locator(".structure-tree")).toContainText("Number");
  await page.getByTitle("Add Block", { exact: true }).click();
  await page.getByTitle("Add Rich text", { exact: true }).click();
  await expect(page.locator(".ck-editor__editable")).toBeVisible();
  expect(await page.evaluate(() => window.__storageAccess)).toEqual([]);
  await page.evaluate((hash) => {
    location.hash = hash;
  }, original);
  await expect(page.locator(".native-tree-row")).toHaveCount(2);
  await page.evaluate(() => {
    location.hash = "";
  });
  await expect(page.locator(".native-tree-row")).toHaveCount(2);
  await expect.poll(() => new URL(page.url()).hash).toBe("");
});

test("clicking block types edits localized metadata and converts them into global types", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("Add Block", { exact: true }).click();
  await page.locator(".block-type-tab").click();
  await expect(
    page.getByRole("heading", { name: "Block type settings" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Share template", exact: true }),
  ).toHaveCSS("background-color", "rgb(17, 42, 70)");
  await expect(
    page.locator(
      ".workbench > aside .fa,.workbench > aside .fas,.studio > nav .fa,.studio > nav .fas",
    ),
  ).toHaveCount(0);

  await page.getByLabel(/^Type title/).fill("Hero feature");
  await page
    .getByLabel(/^Info text/)
    .fill("Use this type for a featured story.");
  await page
    .getByRole("button", { name: "Convert to global type", exact: true })
    .click();
  await page.getByLabel(/^Global type name/).fill("hero");
  await page.getByRole("button", { name: "Convert type", exact: true }).click();
  await expect(page.locator(".block-type-tab")).toContainText("hero");
  const files = decode(new URL(page.url()).hash).files;
  expect(files["pages/default.xml"]).toContain('<type ref="hero"');
  expect(files["blocks/hero.xml"]).toContain("Hero feature");
  expect(files["blocks/hero.xml"]).toContain(
    "Use this type for a featured story.",
  );
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".block-type-tab")).toContainText("text");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await page.locator(".block-type-tab").click();
  await expect(page.locator(".structure-current-file")).toHaveText(
    "blocks/hero.xml",
  );
  await expect(page.getByLabel(/^Template title/)).toHaveValue("Hero feature");
  await expect(page.getByLabel(/^Info text/)).toHaveValue(
    "Use this type for a featured story.",
  );
  await page.getByLabel(/^Info text/).fill("Shared guidance");
  await page
    .getByRole("button", { name: "Back to default.xml", exact: true })
    .click();
  await expect(page.locator(".block-type-tab")).toContainText("hero");
});

test("disabled conditions update XML and react to native preview data", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("Add Checkbox", { exact: true }).click();
  await page.getByTitle("Add Number", { exact: true }).click();
  await page
    .getByLabel("Disabled condition", { exact: true })
    .fill("checkbox == true");
  const number = page.locator(".sulu-preview").getByRole("spinbutton");
  await expect(number).toBeEnabled();
  await page.locator(".sulu-preview").getByRole("checkbox").press("Space");
  await expect(number).toBeDisabled();
  await page.locator(".sulu-preview").getByRole("checkbox").press("Space");
  await expect(number).toBeEnabled();
  expect(decode(new URL(page.url()).hash).files["pages/default.xml"]).toContain(
    'disabledCondition="checkbox == true"',
  );
  await page.reload();
  await page.locator(".native-tree-row").filter({ hasText: "Number" }).click();
  await expect(
    page.getByLabel("Disabled condition", { exact: true }),
  ).toHaveValue("checkbox == true");
  await page.getByLabel("Disabled condition", { exact: true }).fill("");
  await expect(number).toBeEnabled();
});

test("select options are added in place with a value and localized title", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByTitle("Add Single select", { exact: true }).click();
  await expect(page.locator(".option-editor-row")).toHaveCount(2);
  await page.getByRole("button", { name: "Add option", exact: true }).click();
  const draft = page.locator(".parameter-collection .inline-param-editor");
  await expect(draft).toBeVisible();
  await draft.getByLabel("Option value", { exact: true }).fill("featured");
  await draft.getByLabel(/^Option title/).fill("Featured story");
  await draft.getByRole("button", { name: "Add option", exact: true }).click();
  await expect(page.locator(".option-editor-row")).toHaveCount(3);
  await expect(draft).toHaveCount(0);
  await page
    .getByRole("button", { name: "Add parameter", exact: true })
    .click();
  const parameter = page.locator(".inline-param-editor");
  await parameter
    .getByLabel("Parameter name", { exact: true })
    .fill("default_value");
  await parameter.getByLabel("Value", { exact: true }).fill("featured");
  await parameter
    .getByRole("button", { name: "Add parameter", exact: true })
    .click();
  await expect(
    page
      .locator(".sulu-preview")
      .getByRole("button", { name: /Featured story/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Remove parameter featured", exact: true })
    .click();
  await expect(page.locator(".option-editor-row")).toHaveCount(2);
});

test("walkthrough introduces the workspace once and can be replayed without changing the URL", async ({
  page,
}) => {
  await page.goto("/");
  const tour = page.getByRole("dialog", {
    name: "Drag a field into your template",
  });
  await expect(tour).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Make each field your own" }),
  ).toBeVisible();
  await expect(page.getByLabel(/^Label EN/)).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Try the real Sulu form" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Work visually or edit the XML" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your project travels in the URL" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Start building", exact: true })
    .click();
  await expect(page.locator(".walkthrough")).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe("");
  expect(
    await page.evaluate(() =>
      localStorage.getItem("sulu-template-builder:walkthrough:v1"),
    ),
  ).toBe("1");
  await page.reload();
  await expect(page.locator(".sulu-preview")).toBeVisible();
  await expect(page.locator(".walkthrough")).toHaveCount(0);
  await page.getByRole("button", { name: "Guide", exact: true }).click();
  await page
    .getByRole("button", { name: "Start walkthrough", exact: true })
    .click();
  await expect(tour).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(async () => {
      const box = await tour.boundingBox();
      return (
        box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844
      );
    })
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator(".walkthrough")).toHaveCount(0);
});
