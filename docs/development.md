# Development notes

A static, browser-only XML template builder using Sulu’s real React `Form` and `MemoryFormStore`. PHP and Composer download Sulu’s sources at installation; no PHP runtime, Symfony application, skeleton, database, or API server runs the builder.

## Run

```sh
composer install --no-scripts --no-plugins
npm ci --legacy-peer-deps
npm run dev
```

Open http://127.0.0.1:5173. Node 22.15+ is recommended.

```sh
npm run build       # HTML, JavaScript, CSS, and bundled fonts in dist/
npm run preview     # static production preview on http://127.0.0.1:4173
npm test            # XML compilation, includes, blocks, sharing, dependency checks
npx playwright install chromium
npm run test:browser # against a running npm run dev
```

To check the production build, run `STUDIO_URL=http://127.0.0.1:4173 npm run test:browser`. Optionally set `PLAYWRIGHT_EXECUTABLE_PATH` to an installed Chrome executable instead of installing Playwright’s browser.

Deploy `dist/` to any static web host, including a subdirectory. No server routes, PHP, external fonts, or runtime asset services are needed. Serve over HTTP(S) for consistent browser APIs.

New projects start with `pages/default.xml`, containing only the required `title` and `url` properties. New page files use the same minimal fields. Shared and explicitly saved projects retain their contents.

## Workspace

Four independently resizable panes keep editing and preview visible together:

1. **Component library:** search Sulu content types, click to add, or drag into the structure or form preview. Rows use a lightweight style consistent with Sulu’s colours and typography.
2. **Structure:** select, reorder, and nest properties, sections, local block types and includes. The first two panes default to 25% of the workspace, capped at 280px. Splitters support dragging and the arrow keys.
3. **Settings:** edit the selected field’s name, localized label, width, conditions, required state, block constraints, and parameters. Parameter creation is inline, including collection options. This pane starts at 240px and also resizes.
4. **Form preview:** the real Sulu components on their native grey background. It uses Sulu’s `Application/global.scss`, Open Sans fonts, `View` padding, form-view dimensions, field components and CSS without a custom form skin. There is no mobile/desktop switcher.

During dragging, an insertion placeholder shows the proposed location and the form renders the hypothetical schema. The original XML changes only on drop. Canceling a drag leaves the template unchanged. Sections and block types accept nested fields; dropping at a row’s edge inserts before or after it.

**XML & Files** in the toolbar opens a resizable bottom drawer. The drawer contains the file explorer, import/create/rename/delete/download actions, and the active file’s XML editor. Selecting an XML file switches structure, settings and preview together. Opening a referenced global block adds a clear back control in the structure pane; returning restores the parent selection, scroll position and sample content. The file selector in the form header controls the same active XML file. Undo/redo applies to project edits.

The library, structure and settings use project-specific CSS. The preview retains native Sulu styling. App dialogs use a lightweight, keyboard-accessible dialog instead of Sulu Overlay; native Sulu fields retain their own internal UI.

The first-visit walkthrough stores only its seen flag in `localStorage` (`sulu-template-builder:walkthrough:v1`). The flag contains no project data. The guide can be replayed from the toolbar.

## Files and sharing

Use **New project** in the toolbar for a fresh workspace containing only `pages/default.xml`, title and URL. It replaces the URL fragment with a fresh project and clears sample content. **Undo** restores the previous project during the current session.

- Import individual XML files or an entire folder. Folder import removes the selected root folder and preserves paths below it. Use project-relative paths for includes.
- Click a local block type in Structure to edit its localized title and info text in the settings column. **Convert to global type** extracts it into `blocks/<name>.xml` and replaces it with a reference; Undo restores the inline type. Click a global type to open and edit its file.
- Create page templates under `pages/`, global blocks under `blocks/`, and XML fragments under `includes/`.
- Renaming a file does not rewrite existing includes automatically. File deletion can be undone.
- Download the active file as XML, or export/import the full workspace as JSON.
- Share compresses every XML file, the active file and locale into `#sulu=…`. A recipient opens an independent copy. No XML is uploaded to an application backend.
- The URL fragment is the only persistent project storage and updates automatically after every XML edit, preview data change, file change, undo and redo. It includes a `formData` map keyed by XML filename. Reloading or opening that URL restores the project and its preview values, blocks and block settings. A URL without a fragment starts fresh and stays unchanged until the first edit. No localStorage, sessionStorage, cookies or database stores the project. Older fragments without `formData` remain supported.
- The share dialog can include `previewOnly: true` in its link to show just the form preview. **Open in editor** restores the editing columns without clearing the form. Project JSON exports also include form data. Uploaded media files are excluded from links and exports and last for the browser session. Large projects may exceed browser or messaging-service URL limits; use project export instead.

Visual edits operate on the original XML DOM. Attributes, tags, params, locales and comments outside the edited property survive. Invalid XML remains editable and produces an error. **“XML parsed” indicates local XML parsing and metadata compilation, not PHP/XSD validation.**

## Includes and global blocks

Includes resolve relative to the containing file using the project’s virtual filesystem. Namespace-aware XPath 1.0 expressions inside XPointer and `xi:fallback` are supported. Missing files and circular references produce errors. External URLs, paths outside the project, DTDs and XML entities are not loaded.

```xml
<xi:include
    xmlns:xi="http://www.w3.org/2001/XInclude"
    href="../includes/seo.xml"
    xpointer="xmlns(sulu=http://schemas.sulu.io/template/template) xpointer(/sulu:properties/*)"
/>
```

A global block is a project XML file with a Sulu `<template>` root, `<key>text</key>`, metadata and properties, without a page `<view>`. A `<type name="text">` root is also accepted as an authoring convenience. Reference it using Sulu’s normal syntax:

```xml
<block name="content" default-type="text">
    <types><type ref="text"/></types>
</block>
```

## Frontend integration

The Webpack setup follows [sulu/skeleton’s assets/admin/webpack.config.js](https://github.com/sulu/skeleton/blob/3.0/assets/admin/webpack.config.js): call the configuration exported by `vendor/sulu/sulu/webpack.config.js` with `project_root_path` and `node_modules_path`, then supply the project entry. Sulu’s Babel transforms, CSS modules, PostCSS, SVG handling and fonts are retained. The skeleton itself is not installed. npm links the same local Sulu bundles as the skeleton’s admin package.

- `src/App.js`: workspace, placement previews, XML edits and project operations.
- `src/project.cjs`: include resolution and browser-side Sulu metadata compilation.
- `src/sulu.js`: native field registration, frontend defaults, and a narrowly scoped virtual backend for block IDs, content fixtures and media.
- `src/local-router.js`: browser-local replacement for FOS’s JavaScript routing bridge. The native image-map redirect resolves to a local data URL.
- `src/LocalMediaOverlay.js`: browser-local media library, retaining Sulu’s actual media fields and image-map editor.
- `src/sharing.cjs`: validation and versioned compressed project fragments.
- `src/memory-logger.js`: console logger without persistent log levels or cookies.
- `src/memory-clipboard.js`: in-memory block clipboard replacing Sulu’s storage-backed clipboard, so native block controls do not access localStorage.
- `src/studio.css`: workspace layout; `src/workbench.css`: editor chrome and lightweight dialogs. Neither redefines native form-field styling.

Includes and global blocks resolve before creating MemoryFormStore. Only the reserved same-origin `/__studio/` endpoint namespace is intercepted for native components that need asynchronous data; unrelated fetches are untouched.

The registry covers text, rich text, number, date/time, checkbox, color, email, phone, URL, select, resource locator, heading, QR code, icon, link, media, blocks, image maps, smart content, teaser selection with page and article providers, and page/snippet/contact/account/category/tag selectors. Resource selectors use native autocomplete controls with explicit local sample records. Smart content for pages and articles provides native source selection, categories and tags with AND/OR operators, content types, target groups, default/title/date sorting, limits, and XML-defined presentation options. Filters run against deterministic local records with sample parent relationships and target-group matches. New Smart content fields include Cards and List presentation options.

This is not a full CMS simulator. Location services and custom project types need their native components and local metadata/data adapters. Unknown types remain intact in XML and use Sulu’s per-field error renderer without blocking other fields. Set `onInvalid="ignore"` on a property to omit an unknown field from the preview. Teaser selection uses local sample pages and articles, including provider selection, search, ordering and title/description overrides. Permissions, production content queries, CMS uploads and server persistence are not simulated as if they were real.

To extend it, import the native field and call `fieldRegistry.add(typeName, Component, fieldTypeOptions)` in `src/sulu.js`, supply XML defaults in the library, and register any needed local endpoints.

## Composer installs only Sulu

The upstream Sulu Composer package requires the full PHP CMS. Composer cannot install an ordinary package while skipping its dependencies. This project therefore declares a **frontend-only package repository definition** for `sulu/sulu`, pinned to the original **3.0.11** distribution and commit `5ad09e1d8caaa3fb4ff1b42b4b0a6a5d0e5ed276`, with no PHP requirements. `composer.lock` contains exactly `sulu/sulu`. No Symfony dependency, Composer plugin, Flex recipe or skeleton is installed.

The unmodified Sulu archive includes PHP source alongside JavaScript. Composer downloads that archive, but none of its PHP code is used, executed or published. The configuration does not falsely declare Symfony dependencies installed via `replace`.

To upgrade, update the repository package’s version/distribution/source reference and root requirement together, refresh Composer, reinstall the local npm bundles, and run the checks.

Sulu is MIT licensed; CKEditor has its own GPL/commercial terms. This build uses its GPL configuration as Sulu does. Retain upstream license notices in redistributed builds.

## Continuous integration and GitHub Pages

`.github/workflows/ci.yml` installs the single Composer package, installs npm dependencies from the lock file, runs the XML tests, builds `dist/`, and runs the browser tests against that production build. PHP is used only for Composer. Pull requests run the same checks and publish a downloadable `static-application` artifact. Browser reports are retained for seven days.

Successful pushes to `main` (or manual runs on `main`) deploy the tested build through the `github-pages` environment when the repository Actions variable `PAGES_ENABLED` is `true`. This gate keeps builds passing when Pages is unavailable for a private repository’s account plan. In repository Settings → Pages, the publishing source must be **GitHub Actions**. The repository visibility is unchanged.
