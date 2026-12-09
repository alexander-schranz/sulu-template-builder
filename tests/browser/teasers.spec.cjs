const { test, expect } = require("@playwright/test");
const { encode, decode } = require("../../src/sharing.cjs");

test.beforeEach(async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole("button", { name: "Skip tour", exact: true }),
    (button) => button.click(),
  );
});

test("native teasers select pages and articles, edit, restore and remove", async ({
  page,
}) => {
  const errors = [],
    backendRequests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.url().includes("/__studio/"))
      backendRequests.push(request.url());
  });
  await page.goto("/");
  await page.getByTitle("Add Teaser selection", { exact: true }).click();
  const preview = page.locator(".sulu-preview");
  const add = preview
    .locator("button")
    .filter({ has: page.locator(".su-plus-circle") });
  for (const [provider, title] of [
    ["Pages", "Home"],
    ["Articles", "Designing for people"],
  ]) {
    await add.click();
    await page.getByText(provider, { exact: true }).last().click();
    await expect(
      page.getByText("Select " + provider.toLowerCase(), { exact: true }),
    ).toBeVisible();
    const row = page
      .getByRole("row")
      .filter({ has: page.getByTitle(title, { exact: true }) });
    await row.locator("label").click();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(preview.getByText(title, { exact: true })).toBeVisible();
  }
  await preview
    .locator("button")
    .filter({ has: page.locator(".su-pen") })
    .first()
    .click();
  await preview.locator("input").last().fill("Custom page teaser");
  await preview.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(
    preview.getByText("Custom page teaser", { exact: true }),
  ).toBeVisible();
  await preview
    .locator("button")
    .filter({ has: page.locator(".su-pen") })
    .last()
    .click();
  await preview.locator("input").last().fill("Custom article teaser");
  await preview.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(
    preview.getByText("Custom article teaser", { exact: true }),
  ).toBeVisible();
  await expect(
    preview.getByText("Custom page teaser", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(
      () =>
        Object.values(
          decode(new URL(page.url()).hash).formData["pages/default.xml"],
        ).find((value) => value?.items)?.items.length,
    )
    .toBe(2);
  await page.reload();
  await expect(
    preview.getByText("Custom page teaser", { exact: true }),
  ).toBeVisible();
  await expect(
    preview.getByText("Custom article teaser", { exact: true }),
  ).toBeVisible();
  await preview
    .locator("button")
    .filter({ has: page.locator(".su-trash-alt") })
    .first()
    .click();
  await expect(
    preview.getByText("Custom page teaser", { exact: true }),
  ).toHaveCount(0);
  await expect(
    preview.getByText("Custom article teaser", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".preview-error")).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(backendRequests).toEqual([]);
});

test("unknown fields use the native per-field fallback and support onInvalid ignore", async ({
  page,
}) => {
  const xml = `<template><key>unknown</key><properties>
    <property name="title" type="text_line"/>
    <property name="custom" type="missing_custom_type"/>
    <section name="details"><properties>
      <property name="ignored" type="ignored_custom_type" onInvalid="ignore"/>
      <property name="description" type="text_area"/>
    </properties></section>
    <block name="content" default-type="text"><types><type name="text"><properties>
      <property name="nested" type="nested_custom_type"/>
      <property name="caption" type="text_line"/>
    </properties></type></types></block>
  </properties></template>`;
  await page.goto(
    "/" +
      encode({
        version: 1,
        files: { "pages/unknown.xml": xml },
        active: "pages/unknown.xml",
        locale: "en",
        formData: { "pages/unknown.xml": { content: [{ type: "text" }] } },
      }),
  );
  const preview = page.locator(".sulu-preview");
  await expect(
    preview.getByRole("textbox", { name: "title", exact: true }),
  ).toBeVisible();
  await expect(
    preview.getByRole("textbox", { name: "description", exact: true }),
  ).toBeVisible();
  await preview.getByRole("switch", { name: /text/ }).click();
  await expect(
    preview.getByRole("textbox", { name: "caption", exact: true }),
  ).toBeVisible();
  await expect(
    preview.getByText("Error while rendering field!", { exact: true }),
  ).toHaveCount(2);
  await expect(
    preview.getByText("ignored_custom_type", { exact: false }),
  ).toHaveCount(0);
  await expect(page.locator(".preview-error")).toHaveCount(0);
});
