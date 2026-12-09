import React from "react";
import { observable, configure, reaction, toJS } from "mobx";
import Form, * as Fields from "sulu-admin-bundle/containers/Form";
import FieldBlocks from "sulu-admin-bundle/containers/FieldBlocks/FieldBlocks";
import ImageMap from "sulu-media-bundle/containers/Form/fields/ImageMap";
import SingleMediaSelection from "sulu-media-bundle/containers/Form/fields/SingleMediaSelection";
import MediaSelection from "sulu-media-bundle/containers/Form/fields/MediaSelection";
import TeaserSelection from "sulu-page-bundle/containers/Form/fields/TeaserSelection";
import { teaserProviderRegistry } from "sulu-page-bundle/containers/TeaserSelection";
import {
  listAdapterRegistry,
  listFieldTransformerRegistry,
  TableAdapter,
  TreeTableAdapter,
  StringFieldTransformer,
} from "sulu-admin-bundle/containers/List";
import ResourceLocator from "sulu-route-bundle/containers/Form/fields/ResourceLocator";
import CKEditor5 from "sulu-admin-bundle/containers/TextEditor/adapters/CKEditor5";
import textEditorRegistry from "sulu-admin-bundle/containers/TextEditor/registries/textEditorRegistry";
import { setTranslations } from "sulu-admin-bundle/utils/Translator";
import initializeJexl from "sulu-admin-bundle/utils/jexl/initializeJexl";
import smartContentConfigStore from "sulu-admin-bundle/containers/SmartContent/stores/smartContentConfigStore";
import {
  resourceFixtures,
  resourceItems,
  teaserItems,
  smartContentItems,
  smartContentConfigs,
} from "./content-fixtures";
import Config from "sulu-admin-bundle/services/Config";
import resourceRouteRegistry from "sulu-admin-bundle/services/ResourceRequester/registries/resourceRouteRegistry";
import localizationStore from "sulu-admin-bundle/stores/localizationStore";
import { media } from "./media";
import adminTranslations from "../vendor/sulu/sulu/src/Sulu/Bundle/AdminBundle/Resources/translations/admin.en.json";
import mediaTranslations from "../vendor/sulu/sulu/src/Sulu/Bundle/MediaBundle/Resources/translations/admin.en.json";
import categoryTranslations from "../vendor/sulu/sulu/src/Sulu/Bundle/CategoryBundle/Resources/translations/admin.en.json";
import pageTranslations from "../vendor/sulu/sulu/packages/page/translations/admin.en.json";
const routeTranslations = {};
import linkTypeRegistry from "sulu-admin-bundle/containers/Link/registries/linkTypeRegistry";
import ExternalLinkTypeOverlay from "sulu-admin-bundle/containers/Link/overlays/ExternalLinkTypeOverlay";

configure({ enforceActions: "never" });
Config.fallbackLocale = "en";
Config.endpoints = {
  items: "/__studio/studio.items",
  profileSettings: "/__studio/studio.profile-settings",
};
smartContentConfigStore.setConfig(
  new Proxy(smartContentConfigs, {
    get: (configs, provider) => configs[provider] || configs.pages,
  }),
);
localizationStore.setLocalizations([
  { locale: "en", language: "en", localization: "English" },
  { locale: "de", language: "de", localization: "Deutsch" },
]);
setTranslations(
  {
    ...adminTranslations,
    ...mediaTranslations,
    ...pageTranslations,
    ...categoryTranslations,
    ...routeTranslations,
  },
  "en",
);
initializeJexl();
linkTypeRegistry.add("external", ExternalLinkTypeOverlay, "External link", {
  allowed_targets: ["_self", "_blank"],
  allowed_rel: ["nofollow", "noopener", "noreferrer"],
});
listAdapterRegistry.add("table", TableAdapter);
listAdapterRegistry.add("tree_table", TreeTableAdapter);
listFieldTransformerRegistry.add("string", new StringFieldTransformer());
for (const [resource, title] of [
  ["pages", "Pages"],
  ["articles", "Articles"],
]) {
  teaserProviderRegistry.add(resource, {
    title,
    overlayTitle: "Select " + resource,
    resourceKey: resource,
    listAdapter: "table",
    displayProperties: ["title"],
  });
}
const registry = Fields.fieldRegistry;
const PreviewFocusContext = React.createContext(null);
const handledPreviewEvents = new WeakSet();
function registerPreviewField(name, Component, options = {}) {
  function PreviewField(props) {
    const onFieldFocus = React.useContext(PreviewFocusContext);
    const handleFocus = (event) => {
      // Nested block fields and portalled controls bubble through multiple fields.
      // Let the closest field report the event without stopping native handlers.
      if (
        !onFieldFocus ||
        props.formInspector?.options?.__block ||
        handledPreviewEvents.has(event.nativeEvent)
      )
        return;
      handledPreviewEvents.add(event.nativeEvent);
      onFieldFocus(props.schemaPath);
    };
    return (
      <div
        style={{ display: "contents" }}
        onFocus={handleFocus}
        onClick={handleFocus}
      >
        <Component {...props} />
      </div>
    );
  }
  registry.add(name, PreviewField, options);
}
const types = {
  text_line: Fields.Input,
  text_area: Fields.TextArea,
  text_editor: Fields.TextEditor,
  number: Fields.Number,
  checkbox: Fields.Checkbox,
  color: Fields.ColorPicker,
  email: Fields.Email,
  phone: Fields.Phone,
  url: Fields.Url,
  select: Fields.Select,
  single_select: Fields.SingleSelect,
  block: FieldBlocks,
  image_map: ImageMap,
  single_media_selection: SingleMediaSelection,
  media_selection: MediaSelection,
  resource_locator: ResourceLocator,
  password_confirmation: Fields.PasswordConfirmation,
  heading: Fields.Heading,
  qrcode: Fields.QRCode,
  single_icon_selection: Fields.SingleIconSelection,
  link: Fields.Link,
  smart_content: Fields.SmartContent,
  teaser_selection: TeaserSelection,
};
Object.entries(types).forEach(([name, component]) =>
  registerPreviewField(
    name,
    component,
    name === "resource_locator" ? { defaultMode: "full" } : {},
  ),
);
registerPreviewField("date", Fields.DatePicker, {
  dateFormat: true,
  timeFormat: false,
});
registerPreviewField("time", Fields.DatePicker, {
  dateFormat: false,
  timeFormat: true,
});
registerPreviewField("datetime", Fields.DatePicker, {
  dateFormat: true,
  timeFormat: true,
});
Object.entries({
  page: "pages",
  snippet: "snippets",
  contact: "contacts",
  account: "accounts",
  category: "categories",
  tag: "tags",
}).forEach(([name, resource]) => {
  const options = {
    default_type: "auto_complete",
    resource_key: resource,
    types: {
      auto_complete: {
        allow_add: false,
        id_property: "id",
        filter_parameter: "ids",
        display_property: "title",
        search_properties: ["title"],
      },
    },
  };
  registerPreviewField(name + "_selection", Fields.Selection, options);
  registerPreviewField(
    "single_" + name + "_selection",
    Fields.SingleSelection,
    options,
  );
});
textEditorRegistry.add("ckeditor5", CKEditor5);
Fields.conditionDataProviderRegistry.add(Fields.parentConditionDataProvider);
Fields.conditionDataProviderRegistry.add(Fields.blockConditionDataProvider);
Fields.conditionDataProviderRegistry.add(Fields.localeConditionDataProvider);
resourceRouteRegistry.setEndpoints({
  ...Object.fromEntries(
    Object.keys(resourceFixtures).map((resource) => [
      resource,
      {
        routes: {
          detail: "studio." + resource + ".detail",
          list: "studio." + resource + ".list",
        },
      },
    ]),
  ),
  teasers: { routes: { list: "studio.teasers" } },
  media: { routes: { detail: "studio.media", list: "studio.media-list" } },
  collections: {
    routes: { detail: "studio.collections", list: "studio.collections" },
  },
});

// Only intercept our virtual backend. Asset requests and unrelated fetches are untouched.
const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(
    typeof input === "string" ? input : input.url,
    location.href,
  );
  if (url.origin !== location.origin || !url.pathname.startsWith("/__studio/"))
    return originalFetch(input, init);
  const name = decodeURIComponent(url.pathname.split("/__studio/")[1]);
  let body;
  const resourceRoute = name.match(/^studio\.(\w+)\.(list|detail)$/);
  if (name === "sulu_admin.metadata" && url.searchParams.get("type") === "list")
    body = {
      id: { label: "ID", type: "string", visibility: "no", sortable: true },
      title: {
        label:
          url.searchParams.get("key") === "categories" ? "Category" : "Title",
        type: "string",
        visibility: "always",
        sortable: true,
      },
    };
  else if (name === "studio.profile-settings") body = {};
  else if (name === "studio.items")
    body = {
      _embedded: {
        items: smartContentItems(
          url.searchParams.get("provider") || "pages",
          url.searchParams,
        ),
      },
    };
  else if (name === "studio.teasers")
    body = { _embedded: { teasers: teaserItems(url.searchParams) } };
  else if (resourceRoute) {
    const [, resource, mode] = resourceRoute;
    const items = resourceItems(resource, url.searchParams);
    body =
      mode === "detail" && !url.searchParams.has("ids")
        ? items.find(
            (item) => item.id === Number(url.searchParams.get("id")),
          ) || items[0]
        : {
            _embedded: { [resource]: items },
            page: 1,
            pages: 1,
            total: items.length,
            limit: 10,
          };
  } else if (name === "sulu_admin.post_block_ids")
    body = {
      _embedded: {
        blockIds: Array.from(
          { length: Number(url.searchParams.get("length") || 1) },
          () => ({ id: crypto.randomUUID() }),
        ),
      },
    };
  else if (name === "studio.media")
    body =
      media.find((m) => m.id === Number(url.searchParams.get("id"))) ||
      media[0];
  else if (name === "studio.media-list")
    body = {
      _embedded: {
        media: url.searchParams.has("ids")
          ? media.filter((m) =>
              url.searchParams.get("ids").split(",").includes(String(m.id)),
            )
          : media,
      },
      total: media.length,
      page: 1,
      pages: 1,
    };
  else if (name.includes("generate"))
    body = {
      resourceLocator:
        "/" +
        (url.searchParams.get("parts") || "page")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-"),
    };
  else
    return new Response(
      JSON.stringify({ message: "No local fixture for " + name }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    );
  return new Response(JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
};
export const supportedTypes = Object.keys(registry.fields);
export class PreviewBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? (
      <div className="preview-error" role="alert">
        <strong>This field needs additional configuration.</strong>
        <p>{this.state.error.message}</p>
        <p>
          Check its XML parameters. Backend-backed custom types need a local
          adapter in src/sulu.js.
        </p>
      </div>
    ) : (
      this.props.children
    );
  }
}
export function SuluPreview({ schema, locale, data, onData, onFieldFocus }) {
  const [store] = React.useState(
    () =>
      new Fields.MemoryFormStore(
        JSON.parse(JSON.stringify(data)),
        schema,
        null,
        observable.box(locale),
      ),
  );
  React.useEffect(() => {
    onData(toJS(store.data));
    const dispose = reaction(() => toJS(store.data), onData);
    return () => {
      dispose();
      store.destroy();
    };
  }, [store]);
  // Editor focus and form-data updates must not reset native overlay drafts.
  const focusRef = React.useRef(onFieldFocus);
  focusRef.current = onFieldFocus;
  const handleFieldFocus = React.useCallback(
    (path) => focusRef.current?.(path),
    [],
  );
  const form = React.useMemo(
    () => <Form store={store} onSubmit={() => {}} />,
    [store],
  );
  return (
    <PreviewFocusContext.Provider value={handleFieldFocus}>
      {form}
    </PreviewFocusContext.Provider>
  );
}
