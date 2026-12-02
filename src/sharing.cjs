const {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} = require("lz-string");
function validate(project) {
  if (
    !project ||
    project.version !== 1 ||
    !project.files ||
    typeof project.files !== "object" ||
    Array.isArray(project.files)
  )
    throw new Error("Unsupported project format.");
  const entries = Object.entries(project.files);
  if (!entries.length || entries.length > 100)
    throw new Error("A project must contain 1–100 XML files.");
  let total = 0;
  for (const [name, content] of entries) {
    if (
      !/^[\w ./-]+\.xml$/.test(name) ||
      name.split("/").includes("..") ||
      name.startsWith("/") ||
      typeof content !== "string"
    )
      throw new Error("Invalid XML file: " + name);
    total += content.length;
  }
  if (total > 2_000_000) throw new Error("Project exceeds the 2 MB XML limit.");
  if (!Object.hasOwn(project.files, project.active))
    throw new Error("The active file does not exist.");
  return {
    version: 1,
    files: Object.fromEntries(entries),
    active: project.active,
    locale: /^[a-z]{2}(?:-[A-Z]{2})?$/.test(project.locale)
      ? project.locale
      : "en",
    ...(project.preview && Object.hasOwn(project.files, project.preview)
      ? { preview: project.preview }
      : {}),
  };
}
function encode(project) {
  return (
    "#sulu=" + compressToEncodedURIComponent(JSON.stringify(validate(project)))
  );
}
function decode(hash) {
  if (!hash.startsWith("#sulu="))
    throw new Error("This URL does not contain a Sulu Studio project.");
  if (hash.length > 3_000_000) throw new Error("Share URL is too large.");
  const json = decompressFromEncodedURIComponent(hash.slice(6));
  if (!json || json.length > 2_000_000)
    throw new Error("Invalid or oversized share URL.");
  return validate(JSON.parse(json));
}
module.exports = { encode, decode, validate };
