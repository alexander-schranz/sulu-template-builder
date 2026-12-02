export const exampleFiles = {
  "pages/landing.xml": `<?xml version="1.0" encoding="UTF-8"?>
<template xmlns="http://schemas.sulu.io/template/template"
          xmlns:xi="http://www.w3.org/2001/XInclude">
    <key>landing</key>
    <view>templates/landing</view>
    <controller>Sulu\\Bundle\\WebsiteBundle\\Controller\\DefaultController::indexAction</controller>
    <cacheLifetime>2400</cacheLifetime>
    <meta><title lang="en">Landing page</title><title lang="de">Landingpage</title></meta>
    <properties>
        <property name="title" type="text_line" mandatory="true">
            <meta><title lang="en">Page title</title><title lang="de">Seitentitel</title></meta>
            <tag name="sulu.rlp.part"/>
        </property>
        <property name="url" type="resource_locator" mandatory="true">
            <meta><title lang="en">Resource locator</title></meta>
            <tag name="sulu.rlp"/>
        </property>
        <section name="intro">
            <meta><title lang="en">Introduction</title></meta>
            <properties>
                <property name="headline" type="text_line" colspan="8">
                    <meta><title lang="en">Headline</title></meta>
                </property>
                <property name="theme" type="single_select" colspan="4">
                    <meta><title lang="en">Color theme</title></meta>
                    <params><param name="values" type="collection">
                        <param name="light"><meta><title lang="en">Light</title></meta></param>
                        <param name="dark"><meta><title lang="en">Dark</title></meta></param>
                    </param><param name="default_value" value="light"/></params>
                </property>
                <property name="description" type="text_area">
                    <meta><title lang="en">Description</title></meta>
                </property>
            </properties>
        </section>
        <block name="content" default-type="text" minOccurs="0">
            <meta><title lang="en">Content blocks</title></meta>
            <types><type ref="text"/></types>
        </block>
        <xi:include href="../includes/seo.xml" xpointer="xmlns(sulu=http://schemas.sulu.io/template/template) xpointer(/sulu:properties/*)"/>
    </properties>
</template>`,
  "includes/seo.xml": `<?xml version="1.0" encoding="UTF-8"?>
<properties xmlns="http://schemas.sulu.io/template/template">
    <section name="seo">
        <meta><title lang="en">Search engine optimization</title></meta>
        <properties>
            <property name="seoTitle" type="text_line"><meta><title lang="en">SEO title</title></meta></property>
            <property name="seoDescription" type="text_area"><meta><title lang="en">Meta description</title></meta></property>
        </properties>
    </section>
</properties>`,
  "blocks/text.xml": `<?xml version="1.0" encoding="UTF-8"?>
<template xmlns="http://schemas.sulu.io/template/template">
    <key>text</key>
    <meta><title lang="en">Text</title></meta>
    <properties>
        <property name="heading" type="text_line"><meta><title lang="en">Heading</title></meta><tag name="sulu.block_preview"/></property>
        <property name="text" type="text_editor"><meta><title lang="en">Text</title></meta></property>
    </properties>
</template>`,
};
export const initialData = {
  title: "A little room for big ideas.",
  url: "/your-next-chapter",
  headline: "Make something wonderful.",
  theme: "light",
  description: "A thoughtfully built page starts with a great template.",
  content: [],
};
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
