// Predictable content for backend-backed native Sulu controls. Never production CMS data.
export const resourceFixtures = {
  pages: ["Home", "About the studio", "Get in touch"],
  articles: [
    "Designing for people",
    "Inside the workshop",
    "A new perspective",
  ],
  snippets: ["Contact details", "Footer links", "Opening hours"],
  contacts: ["Alex Morgan", "Sam Taylor", "Jordan Lee"],
  accounts: ["Studio North", "Paper & Form", "Little Works"],
  categories: ["Stories", "Projects", "Journal"],
  tags: ["Design", "Editorial", "Featured"],
};
export function resourceItems(resource, parameters = new URLSearchParams()) {
  let items = (resourceFixtures[resource] || resourceFixtures.pages).map(
    (title, index) => ({
      id: index + (resource === "articles" ? 101 : 1),
      title,
      ...(["tags", "categories"].includes(resource)
        ? { name: title, hasChildren: false }
        : {}),
    }),
  );
  if (parameters.has("ids"))
    items = items.filter((item) =>
      parameters.get("ids").split(",").includes(String(item.id)),
    );
  const search = parameters.get("search");
  if (search)
    items = items.filter((item) =>
      item.title.toLowerCase().includes(search.toLowerCase()),
    );
  const excluded = [parameters.get("excluded"), parameters.get("excludedIds")]
    .filter(Boolean)
    .join(",")
    .split(",");
  items = items.filter((item) => !excluded.includes(String(item.id)));
  if (parameters.get("sortBy"))
    items.sort(
      (a, b) =>
        a.title.localeCompare(b.title) *
        (parameters.get("sortMethod") === "desc" ? -1 : 1),
    );
  const limit = Number(parameters.get("limitResult"));
  if (limit > 0) items = items.slice(0, limit);
  return items;
}

// Teaser IDs include the provider because pages and articles can share an ID.
export function teaserItems(parameters = new URLSearchParams()) {
  const ids = (parameters.get("ids") || "").split(",");
  return ["pages", "articles"].flatMap((type) =>
    resourceItems(type)
      .filter((item) => ids.includes(type + ";" + item.id))
      .map((item) => ({
        ...item,
        type,
        description:
          "Sample " +
          (type === "pages" ? "page" : "article") +
          ": " +
          item.title,
      })),
  );
}

const sorting = [
  { name: "", value: "sulu_admin.default" },
  ...["published", "authored", "created", "changed", "title"].map((name) => ({
    name,
    value: "sulu_admin." + name,
  })),
];
export const smartContentConfigs = Object.fromEntries(
  ["pages", "articles"].map((resource) => [
    resource,
    {
      audienceTargeting: true,
      categories: true,
      tags: true,
      limit: true,
      presentAs: true,
      datasourceResourceKey: resource,
      datasourceListKey: resource,
      datasourceAdapter: "table",
      sorting,
      types: [
        { name: "Default", value: "default" },
        resource === "pages"
          ? { name: "Landing page", value: "landing" }
          : { name: "News", value: "news" },
      ],
    },
  ]),
);

// Local relationships let native Smart Content controls affect the preview.
function contentRecords(resource) {
  return resourceItems(resource).map((item, index, items) => ({
    ...item,
    parentId: index ? items[index - 1].id : null,
    type:
      index === 1 ? (resource === "articles" ? "news" : "landing") : "default",
    categories: index === 0 ? [1] : index === 1 ? [1, 2] : [3],
    tags: index === 0 ? [1] : index === 1 ? [1, 2] : [3],
    audience: index !== 2,
    published: ["2026-03-01", "2026-01-01", "2026-02-01"][index],
    authored: ["2026-02-01", "2026-01-01", "2026-03-01"][index],
    created: ["2026-01-01", "2026-02-01", "2026-03-01"][index],
    changed: ["2026-03-01", "2026-02-01", "2026-01-01"][index],
  }));
}
export function smartContentItems(
  resource,
  parameters = new URLSearchParams(),
) {
  const records = contentRecords(resource);
  let items = records;
  const dataSource = parameters.get("dataSource");
  if (dataSource) {
    const parents = new Set([String(dataSource)]);
    if (parameters.get("includeSubFolders") === "true") {
      for (const item of records) {
        if (parents.has(String(item.parentId))) parents.add(String(item.id));
      }
    }
    items = items.filter((item) => parents.has(String(item.parentId)));
  }
  for (const [field, operator] of [
    ["categories", "categoryOperator"],
    ["tags", "tagOperator"],
  ]) {
    const selected = (parameters.get(field) || "").split(",").filter(Boolean);
    if (selected.length)
      items = items.filter((item) => {
        const matches = (id) => item[field].map(String).includes(id);
        return parameters.get(operator) === "and"
          ? selected.every(matches)
          : selected.some(matches);
      });
  }
  const types = (parameters.get("types") || "").split(",").filter(Boolean);
  if (types.length) items = items.filter((item) => types.includes(item.type));
  if (parameters.get("audienceTargeting") === "true")
    items = items.filter((item) => item.audience);
  const excluded = [parameters.get("excluded"), parameters.get("excludedIds")]
    .filter(Boolean)
    .join(",")
    .split(",");
  items = items.filter((item) => !excluded.includes(String(item.id)));
  const sortBy = parameters.get("sortBy");
  if (sorting.some((sorting) => sorting.name === sortBy) && sortBy) {
    items = [...items].sort(
      (a, b) =>
        String(a[sortBy]).localeCompare(String(b[sortBy])) *
        (parameters.get("sortMethod") === "desc" ? -1 : 1),
    );
  }
  const limit = Number(parameters.get("limitResult"));
  if (limit > 0) items = items.slice(0, limit);
  return items.map(({ id, title }) => ({ id, title }));
}
