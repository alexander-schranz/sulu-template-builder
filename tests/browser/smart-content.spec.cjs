const { test, expect } = require("@playwright/test");
const { encode, decode } = require("../../src/sharing.cjs");

test.beforeEach(async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole("button", { name: "Skip tour", exact: true }),
    (button) => button.click(),
  );
});
for (const provider of ["pages", "articles"]) {
  test(`${provider} Smart Content exposes native filters and restores selected source and categories`, async ({
    page,
  }) => {
    const errors = [],
      requests = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (request.url().includes("/__studio/")) requests.push(request.url());
    });
    const xml = `<template><key>smart</key><properties><property name="content" type="smart_content"><meta><title lang="en">Content</title></meta><params>
      <param name="provider" value="${provider}"/>
      <param name="present_as" type="collection"><param name="cards"><meta><title lang="en">Cards</title></meta></param><param name="list"><meta><title lang="en">List</title></meta></param></param>
    </params></property></properties></template>`;
    await page.goto(
      "/" +
        encode({
          version: 1,
          files: { "pages/smart.xml": xml },
          active: "pages/smart.xml",
          locale: "en",
        }),
    );
    const preview = page.locator(".sulu-preview");
    const filter = preview
      .locator("button")
      .filter({ has: page.locator(".su-filter") });
    await filter.click();
    for (const name of [
      "Select source",
      "Filter by categories",
      "Filter by tags",
      "Filter by types",
      "Target groups",
      "Sort by",
      "Present as",
      "Limit result to",
    ]) {
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
    }
    await page
      .getByRole("button", { name: "Choose source", exact: true })
      .click();
    const title = provider === "pages" ? "Home" : "Designing for people";
    await page
      .getByRole("row")
      .filter({ has: page.getByTitle(title, { exact: true }) })
      .locator("label")
      .click();
    await page
      .getByRole("button", { name: "Confirm", exact: true })
      .last()
      .click();
    await expect(page.locator('[class*="dialog-container--"]')).toHaveCount(0);
    await page
      .getByRole("button", { name: "Choose categories", exact: true })
      .click();
    await page
      .getByRole("row")
      .filter({ has: page.getByTitle("Stories", { exact: true }) })
      .locator("label")
      .click();
    await page
      .getByRole("button", { name: "Confirm", exact: true })
      .last()
      .click();
    await expect(page.locator('[class*="dialog-container--"]')).toHaveCount(0);
    await page
      .getByRole("button", { name: "Confirm", exact: true })
      .first()
      .click();
    const expectedTitle =
      provider === "pages" ? "About the studio" : "Inside the workshop";
    await expect(
      preview.getByText(expectedTitle, { exact: true }),
    ).toBeVisible();
    await expect
      .poll(
        () =>
          decode(new URL(page.url()).hash).formData?.["pages/smart.xml"]
            ?.content?.categories,
      )
      .toEqual([1]);
    await page.reload();
    await expect(
      preview.getByText(expectedTitle, { exact: true }),
    ).toBeVisible();
    await filter.click();
    await expect(
      page.getByText("Select source: " + title, { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Categories: Stories", { exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
    expect(requests).toEqual([]);
    await expect(page.locator(".preview-error")).toHaveCount(0);
  });
}
