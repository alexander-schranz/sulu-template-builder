// Predictable content for backend-backed native Sulu controls. Never production CMS data.
export const resourceFixtures = {
  pages: ["Home", "About the studio", "Get in touch"],
  snippets: ["Contact details", "Footer links", "Opening hours"],
  contacts: ["Alex Morgan", "Sam Taylor", "Jordan Lee"],
  accounts: ["Studio North", "Paper & Form", "Little Works"],
  categories: ["Stories", "Projects", "Journal"],
  tags: ["Design", "Editorial", "Featured"],
};
export function resourceItems(resource, parameters = new URLSearchParams()) {
  let items = (resourceFixtures[resource] || resourceFixtures.pages).map(
    (title, index) => ({ id: index + 1, title }),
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
