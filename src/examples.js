const escapeXml = (value) =>
  String(value).replace(
    /[<>&"']/g,
    (character) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[character],
  );
export function pageTemplate(key = "default", title = "Default") {
  return `<?xml version="1.0" encoding="UTF-8"?>
<template xmlns="http://schemas.sulu.io/template/template"
          xmlns:xi="http://www.w3.org/2001/XInclude">
    <key>${escapeXml(key)}</key>
    <view>templates/${escapeXml(key)}</view>
    <controller>Sulu\\Bundle\\WebsiteBundle\\Controller\\DefaultController::indexAction</controller>
    <cacheLifetime>2400</cacheLifetime>
    <meta><title lang="en">${escapeXml(title)}</title></meta>
    <properties>
        <property name="title" type="text_line" mandatory="true">
            <meta><title lang="en">Title</title></meta>
            <tag name="sulu.rlp.part"/>
        </property>
        <property name="url" type="resource_locator" mandatory="true">
            <meta><title lang="en">URL</title></meta>
            <tag name="sulu.rlp"/>
        </property>
    </properties>
</template>`;
}
export const starterFiles = { "pages/default.xml": pageTemplate() };
export const initialData = { title: "", url: "" };
export const fieldTypes = [
  [
    "teaser_selection",
    "Teaser selection",
    "Combine sample pages and articles",
    "su-th-list",
    "Content",
  ],
  [
    "smart_content",
    "Smart content",
    "Filter local sample content",
    "su-search",
    "Content",
  ],
  [
    "page_selection",
    "Page selection",
    "Choose sample pages",
    "su-th-list",
    "Content",
  ],
  [
    "single_page_selection",
    "Single page",
    "Choose one sample page",
    "su-th-list",
    "Content",
  ],
  [
    "snippet_selection",
    "Snippet selection",
    "Reusable sample content",
    "su-th-large",
    "Content",
  ],
  [
    "single_snippet_selection",
    "Single snippet",
    "One sample snippet",
    "su-th-large",
    "Content",
  ],
  [
    "contact_selection",
    "Contact selection",
    "Choose sample contacts",
    "su-user",
    "Content",
  ],
  [
    "single_contact_selection",
    "Single contact",
    "One sample contact",
    "su-user",
    "Content",
  ],
  [
    "account_selection",
    "Account selection",
    "Choose sample accounts",
    "su-document",
    "Content",
  ],
  [
    "single_account_selection",
    "Single account",
    "One sample account",
    "su-document",
    "Content",
  ],
  [
    "category_selection",
    "Category selection",
    "Browse sample categories",
    "su-code",
    "Content",
  ],
  [
    "single_category_selection",
    "Single category",
    "One sample category",
    "su-code",
    "Content",
  ],
  ["tag_selection", "Tag selection", "Choose sample tags", "su-tag", "Content"],
  ["single_tag_selection", "Single tag", "One sample tag", "su-tag", "Content"],
  ["text_line", "Text line", "A short piece of text", "su-align", "Text"],
  ["text_area", "Text area", "Room for a little more", "su-align-left", "Text"],
  ["text_editor", "Rich text", "Formatted content", "su-align-justify", "Text"],
  ["number", "Number", "Numbers and decimals", "su-tag", "Basic"],
  ["checkbox", "Checkbox", "A simple yes or no", "su-check", "Basic"],
  [
    "single_select",
    "Single select",
    "Choose one option",
    "su-caret-down",
    "Basic",
  ],
  [
    "select",
    "Multi select",
    "Choose several options",
    "su-list-check",
    "Basic",
  ],
  ["date", "Date", "Pick a calendar date", "su-calendar", "Basic"],
  ["time", "Time", "Hours and minutes", "su-clock", "Basic"],
  ["datetime", "Date & time", "Date with a time", "su-clock", "Basic"],
  ["color", "Color", "A color picker", "su-paint", "Basic"],
  ["email", "Email", "An email address", "su-envelope", "Basic"],
  ["url", "URL", "An external address", "su-link", "Basic"],
  ["phone", "Phone", "A phone number", "su-phone", "Basic"],
  [
    "resource_locator",
    "Resource locator",
    "The page’s URL path",
    "su-link",
    "Basic",
  ],
  [
    "media_selection",
    "Media selection",
    "Images and documents",
    "su-image",
    "Media",
  ],
  [
    "single_media_selection",
    "Single media",
    "One image or document",
    "su-image",
    "Media",
  ],
  [
    "image_map",
    "Image map",
    "Interactive image hotspots",
    "su-map-pin",
    "Media",
  ],
  ["block", "Block", "Repeatable content types", "su-th-large", "Structure"],
  ["section", "Section", "Group related fields", "su-th-list", "Structure"],
  [
    "include",
    "XML include",
    "Reuse a local XML fragment",
    "su-code",
    "Structure",
  ],
  [
    "global_block",
    "Global block",
    "Reuse a shared block type",
    "su-th-large",
    "Structure",
  ],
];
