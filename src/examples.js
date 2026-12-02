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
    "smart_content",
    "Smart content",
    "Filter local sample content",
    "⌕",
    "Content",
  ],
  ["page_selection", "Page selection", "Choose sample pages", "▤", "Content"],
  [
    "single_page_selection",
    "Single page",
    "Choose one sample page",
    "▤",
    "Content",
  ],
  [
    "snippet_selection",
    "Snippet selection",
    "Reusable sample content",
    "⊞",
    "Content",
  ],
  [
    "single_snippet_selection",
    "Single snippet",
    "One sample snippet",
    "⊞",
    "Content",
  ],
  [
    "contact_selection",
    "Contact selection",
    "Choose sample contacts",
    "♙",
    "Content",
  ],
  [
    "single_contact_selection",
    "Single contact",
    "One sample contact",
    "♙",
    "Content",
  ],
  [
    "account_selection",
    "Account selection",
    "Choose sample accounts",
    "▣",
    "Content",
  ],
  [
    "single_account_selection",
    "Single account",
    "One sample account",
    "▣",
    "Content",
  ],
  [
    "category_selection",
    "Category selection",
    "Browse sample categories",
    "⌘",
    "Content",
  ],
  [
    "single_category_selection",
    "Single category",
    "One sample category",
    "⌘",
    "Content",
  ],
  ["tag_selection", "Tag selection", "Choose sample tags", "#", "Content"],
  ["single_tag_selection", "Single tag", "One sample tag", "#", "Content"],
  ["text_line", "Text line", "A short piece of text", "T", "Text"],
  ["text_area", "Text area", "Room for a little more", "¶", "Text"],
  ["text_editor", "Rich text", "Formatted content", "≡", "Text"],
  ["number", "Number", "Numbers and decimals", "#", "Basic"],
  ["checkbox", "Checkbox", "A simple yes or no", "☑", "Basic"],
  ["single_select", "Single select", "Choose one option", "⌄", "Basic"],
  ["select", "Multi select", "Choose several options", "☷", "Basic"],
  ["date", "Date", "Pick a calendar date", "▦", "Basic"],
  ["time", "Time", "Hours and minutes", "◷", "Basic"],
  ["datetime", "Date & time", "Date with a time", "◷", "Basic"],
  ["color", "Color", "A color picker", "◉", "Basic"],
  ["email", "Email", "An email address", "@", "Basic"],
  ["url", "URL", "An external address", "↗", "Basic"],
  ["phone", "Phone", "A phone number", "☏", "Basic"],
  ["resource_locator", "Resource locator", "The page’s URL path", "/", "Basic"],
  ["media_selection", "Media selection", "Images and documents", "▧", "Media"],
  [
    "single_media_selection",
    "Single media",
    "One image or document",
    "▧",
    "Media",
  ],
  ["image_map", "Image map", "Interactive image hotspots", "⌖", "Media"],
  ["block", "Block", "Repeatable content types", "⊞", "Structure"],
  ["section", "Section", "Group related fields", "▤", "Structure"],
  ["include", "XML include", "Reuse a local XML fragment", "⌘", "Structure"],
  [
    "global_block",
    "Global block",
    "Reuse a shared block type",
    "⊞",
    "Structure",
  ],
];
