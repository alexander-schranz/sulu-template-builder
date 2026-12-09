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
  const excluded = (parameters.get("excluded") || "").split(",");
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
