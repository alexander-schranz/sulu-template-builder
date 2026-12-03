# Sulu Template Builder

Build, edit and preview Sulu XML templates entirely in your browser.

[Open Sulu Template Builder](https://alexander-schranz.github.io/sulu-template-builder/)

![Sulu Template Builder with the field library, template structure, property settings and native form preview](docs/images/workspace.png)

## Build visually, preview instantly

Drag Sulu content types from the library into the template structure. Reorder fields, nest them inside sections or block types, and see the proposed placement before you drop.

The settings column lets you edit titles, translations, layout, required fields, visibility and disabled conditions. The preview uses Sulu’s actual form components and styling, including blocks, rich text and image maps.

## Refine parameters and options

![Editing select options and their default value alongside the live Sulu form](docs/images/options.png)

Give select options their values and translated titles, add parameters in place, and try the result in the form preview.

Click a block type to edit its title and info text. Convert a local type into a reusable global block without losing its fields or metadata.

## Keep XML and visual editing together

Open **XML & Files** to edit source XML, import templates or manage multiple files. Use `xi:include` to split a form across files, or share global block types between templates. Switching files updates the structure, settings and preview together.

Start a fresh `default` template with only title and URL, or undo changes to return to an earlier version.

## Share the whole project with a link

Your first edit adds a compressed `#…` fragment to the URL. It updates automatically as you work and contains all project XML files and each file’s preview data, including entered values and added blocks. Bookmark the address, send it to someone else, or reload it to continue editing. Choose **Form preview only** in the share dialog to hide the three editing columns when someone opens your link. You can also download XML or export the whole project, including preview data, as JSON.

Everything runs in the browser. Templates are not uploaded to an application backend, and project data is not saved in browser storage. Uploaded media files stay in the current browser session and are not embedded in shared links.

## A guided first visit

![The walkthrough highlighting how to drag fields from the library into the template structure](docs/images/walkthrough.png)

A short walkthrough introduces dragging fields, editing settings and parameters, trying the form, managing XML and sharing projects. It remembers that you have seen it and can be replayed from **Guide → Start walkthrough**.
