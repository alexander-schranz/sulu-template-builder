import {
  Button,
  Input,
  Select,
  TextArea,
  Label,
  Modal,
  Icon,
  TypeIcon,
  surfaces,
  ToolbarAction,
  ListRow,
} from "./ui";
import Toolbar from "sulu-admin-bundle/components/Toolbar";
import Snackbar from "sulu-admin-bundle/components/Snackbar";
import View from "sulu-admin-bundle/components/View";
import formViewStyles from "sulu-admin-bundle/views/Form/form.scss";
import Divider from "sulu-admin-bundle/components/Divider";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { unstable_batchedUpdates } from "react-dom";
import Walkthrough, { shouldShowWalkthrough } from "./Walkthrough";
import ConditionInput from "./ConditionInput";
import { conditionSuggestions } from "./conditions.cjs";
import { previewSelection } from "./preview-selection.cjs";
import {
  compile,
  extractBlockType,
  parse,
  serialize,
  elements,
  children,
  child,
  localized,
  NS,
  XI,
} from "./project.cjs";
import { encode, decode, validate } from "./sharing.cjs";
import {
  starterFiles,
  initialData,
  fieldTypes,
  pageTemplate,
} from "./examples";
import { SuluPreview, PreviewBoundary, supportedTypes } from "./sulu";

const defaultProject = () => ({
  version: 1,
  files: { ...starterFiles },
  active: "pages/default.xml",
  locale: "en",
});
function load() {
  try {
    if (location.hash) return { project: decode(location.hash) };
  } catch (error) {
    return { project: defaultProject(), error: error.message };
  }
  return { project: defaultProject() };
}
const nodePath = (node) => {
  const result = [];
  while (node?.parentNode?.nodeType === 1) {
    result.unshift(elements(node.parentNode).indexOf(node));
    node = node.parentNode;
  }
  return result.join(".");
};
const byPath = (doc, path) =>
  path === ""
    ? doc.documentElement
    : path
        .split(".")
        .reduce((n, i) => elements(n)[Number(i)], doc.documentElement);
function labelNode(doc, node, value, locale, field = "title") {
  let meta = child(node, "meta");
  if (!meta) {
    meta = doc.createElementNS(NS, "meta");
    node.insertBefore(meta, node.firstChild);
  }
  let title = children(meta, field).find(
    (n) => n.getAttribute("lang") === locale,
  );
  if (!title) {
    title = doc.createElementNS(NS, field);
    title.setAttribute("lang", locale);
    meta.appendChild(title);
  }
  title.textContent = value;
}
function fieldXml(type, name) {
  if (type === "section")
    return `<section name="${name}"><meta><title lang="en">New section</title></meta><properties/></section>`;
  if (type === "include")
    return `<xi:include xmlns:xi="${XI}" href="../includes/seo.xml" xpointer="xmlns(sulu=${NS}) xpointer(/sulu:properties/*)"/>`;
  if (type === "global_block")
    return `<block name="${name}" default-type="text"><meta><title lang="en">Shared content</title></meta><types><type ref="text"/></types></block>`;
  let extra = "";
  if (["single_select", "select"].includes(type))
    extra =
      '<params><param name="values" type="collection"><param name="first"><meta><title lang="en">First option</title></meta></param><param name="second"><meta><title lang="en">Second option</title></meta></param></param></params>';
  if (["block", "image_map"].includes(type))
    extra =
      '<types><type name="text"><meta><title lang="en">Text</title></meta><properties><property name="title" type="text_line"><meta><title lang="en">Title</title></meta></property></properties></type></types>';
  const tag = type === "block" ? "block" : "property";
  const title = fieldTypes.find((t) => t[0] === type)?.[1] || type;
  return `<${tag} name="${name}"${tag === "property" ? ` type="${type}"` : ""}${["block", "image_map"].includes(type) ? ' default-type="text"' : ""}><meta><title lang="en">${title}</title></meta>${extra}</${tag}>`;
}
function formatXml(xml) {
  const doc = parse(xml); // Only change whitespace, never reconstruct attributes or metadata.
  function whitespace(node, depth) {
    const els = elements(node);
    if (
      !els.length ||
      Array.from(node.childNodes).some(
        (n) => n.nodeType === 3 && n.nodeValue.trim(),
      )
    )
      return;
    Array.from(node.childNodes)
      .filter((n) => n.nodeType === 3 && !n.nodeValue.trim())
      .forEach((n) => node.removeChild(n));
    for (const n of Array.from(node.childNodes)) {
      node.insertBefore(doc.createTextNode("\n" + "    ".repeat(depth + 1)), n);
      if (n.nodeType === 1) whitespace(n, depth + 1);
    }
    node.appendChild(doc.createTextNode("\n" + "    ".repeat(depth)));
  }
  whitespace(doc.documentElement, 0);
  return serialize(doc);
}
function XmlEditor({ value, onChange }) {
  const gutter = useRef();
  return (
    <div className="xml-editor">
      <pre ref={gutter} aria-hidden="true">
        {value
          .split("\n")
          .map((_, i) => i + 1)
          .join("\n")}
      </pre>
      <TextArea
        aria-label="XML source"
        spellCheck="false"
        value={value}
        onScroll={(e) => {
          gutter.current.scrollTop = e.target.scrollTop;
        }}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            const el = e.target;
            const a = el.selectionStart,
              b = el.selectionEnd;
            onChange(value.slice(0, a) + "    " + value.slice(b));
            requestAnimationFrame(() => {
              el.selectionStart = el.selectionEnd = a + 4;
            });
          }
        }}
      />
    </div>
  );
}
export default function App() {
  const [boot] = useState(load);
  const [tourOpen, setTourOpen] = useState(shouldShowWalkthrough);
  const [project, setProject] = useState(boot.project);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerHeight, setDrawerHeight] = useState(280);
  const [paneWidths, setPaneWidths] = useState([null, null, 240]);
  const [paramDraft, setParamDraft] = useState(null);
  const dragSource = useRef(null);
  const [dragHover, setDragHover] = useState(null);
  const [previewHover, setPreviewHover] = useState(null);
  useEffect(() => {
    if (!dragHover) {
      setPreviewHover(null);
      return;
    }
    const timer = setTimeout(() => setPreviewHover(dragHover), 65);
    return () => clearTimeout(timer);
  }, [dragHover]);
  const workbenchRef = useRef();
  const [selected, setSelected] = useState(null);
  const [fileTrail, setFileTrail] = useState([]);
  const structureTreeRef = useRef();
  const settingsRef = useRef();
  const [previewReference, setPreviewReference] = useState(null);
  const fileData = useRef({ ...boot.project.formData });
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState(boot.error || "");
  const [dialog, setDialog] = useState(null);
  const [newName, setNewName] = useState("");
  const [expandedTypes, setExpandedTypes] = useState({});
  const directoryInput = useRef();
  const [dialogError, setDialogError] = useState("");
  const [data, setData] = useState(
    () => boot.project.formData?.[boot.project.active] || initialData,
  );
  const [previewRevision, setPreviewRevision] = useState(0);
  const [showData, setShowData] = useState(false);
  const [shareLink, setShareLink] = useState("");
  const [sharePreviewOnly, setSharePreviewOnly] = useState(false);
  const fileInput = useRef();
  const source = project.files[project.active];
  const previewFile = project.active;
  const result = useMemo(() => {
    try {
      return compile(project.files, previewFile, project.locale);
    } catch (error) {
      return { error: error.message };
    }
  }, [project, previewFile]);
  const structureResult = useMemo(() => {
    try {
      return compile(project.files, project.active, project.locale);
    } catch (error) {
      return { error: error.message };
    }
  }, [project]);
  const raw = useMemo(() => {
    try {
      return parse(source);
    } catch {
      return null;
    }
  }, [source]);
  useEffect(() => setParamDraft(null), [selected, project.active]);
  const selectedNode = raw && selected !== null ? byPath(raw, selected) : null;
  useEffect(() => setPreviewReference(null), [project.active]);
  function focusPreviewField(schemaPath) {
    if (previewHover || project.previewOnly) return;
    const match = previewSelection(raw, schemaPath);
    if (!match) return;
    const path = nodePath(match.node);
    setExpandedTypes((previous) => {
      const next = { ...previous };
      match.types.forEach((type) => {
        next[nodePath(type)] = true;
      });
      return next;
    });
    setSelected(path);
    setPreviewReference(match.reference ? nodePath(match.reference) : null);
    requestAnimationFrame(() => {
      const target = structureTreeRef.current?.querySelector(
        `[data-structure-path="${path}"]`,
      );
      target?.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (settingsRef.current && path !== selected)
        settingsRef.current.scrollTop = 0;
    });
  }
  const conditionOptions = useMemo(
    () =>
      conditionSuggestions(result.schema, selectedNode, data, project.locale),
    [result.schema, selectedNode, data, project.locale],
  );
  const liveResult = useMemo(() => {
    if (!previewHover) return result;
    try {
      const doc = parse(source);
      placeField(
        doc,
        previewHover.source,
        previewHover.target,
        previewHover.before,
      );
      return compile(
        { ...project.files, [project.active]: serialize(doc) },
        previewFile,
        project.locale,
      );
    } catch {
      return result;
    }
  }, [result, previewHover, source, project, previewFile]);
  const unsupported = useMemo(() => {
    const found = new Set();
    function visit(schema) {
      Object.values(schema || {}).forEach((e) => {
        if (e.type !== "section" && !supportedTypes.includes(e.type))
          found.add(e.type);
        visit(e.items);
        Object.values(e.types || {}).forEach((t) => visit(t.form));
      });
    }
    visit(liveResult.schema);
    return [...found];
  }, [liveResult]);
  function projectSnapshot() {
    const stored = { ...fileData.current, [project.active]: data };
    return {
      ...project,
      formData: Object.fromEntries(
        Object.entries(stored).filter(([filename]) =>
          Object.hasOwn(project.files, filename),
        ),
      ),
    };
  }
  function restoreFormData(next) {
    fileData.current = { ...next.formData };
    setData(next.formData?.[next.active] || { ...initialData });
    setPreviewRevision((revision) => revision + 1);
  }
  function commit(next, restore = false) {
    unstable_batchedUpdates(() => {
      setHistory((h) => [...h.slice(-49), projectSnapshot()]);
      setFuture([]);
      setProject(next);
      if (restore) restoreFormData(next);
      else if (next.active !== project.active) {
        fileData.current[project.active] = data;
        setData(fileData.current[next.active] || {});
      }
    });
  }
  function updateXml(xml) {
    commit({ ...project, files: { ...project.files, [project.active]: xml } });
  }
  function mutate(fn) {
    try {
      const doc = parse(source);
      fn(doc);
      updateXml(serialize(doc));
    } catch (error) {
      setNotice(error.message);
    }
  }
  function newProject() {
    commit(defaultProject(), true);
    setSelected(null);
    setFileTrail([]);
    fileData.current = {};
    setData({ ...initialData });
    setExpandedTypes({});
    setParamDraft(null);
    setQuery("");
    setShowData(false);
    setDrawerOpen(false);
    setDialog(null);
    setShareLink("");
    endDrag();
    setNotice("New project started. Undo restores your previous project.");
    requestAnimationFrame(() =>
      document
        .querySelectorAll(".workbench > aside,.workbench > main")
        .forEach((element) => {
          element.scrollTop = 0;
        }),
    );
  }
  function undo() {
    if (!history.length) return;
    setFuture((f) => [projectSnapshot(), ...f]);
    const previous = history[history.length - 1];
    unstable_batchedUpdates(() => {
      setProject(previous);
      restoreFormData(previous);
    });
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
  }
  function redo() {
    if (!future.length) return;
    setHistory((h) => [...h, projectSnapshot()]);
    unstable_batchedUpdates(() => {
      setProject(future[0]);
      restoreFormData(future[0]);
    });
    setFuture((f) => f.slice(1));
    setSelected(null);
  }
  const initialFragmentError = useRef(Boolean(boot.error));
  useEffect(() => {
    if (initialFragmentError.current) {
      initialFragmentError.current = false;
      return;
    }
    // Keep an untouched fresh workspace at its original, shareable base URL.
    if (
      !location.hash &&
      JSON.stringify(project) === JSON.stringify(defaultProject()) &&
      JSON.stringify(data) === JSON.stringify(initialData) &&
      !Object.keys(fileData.current).length
    )
      return;
    try {
      const fragment = encode(projectSnapshot());
      if (location.hash !== fragment)
        window.history.replaceState(
          null,
          "",
          location.pathname + location.search + fragment,
        );
    } catch (error) {
      setNotice("Could not update the URL: " + error.message);
    }
  }, [project, data]);
  useEffect(() => {
    const listener = () => {
      try {
        const next = location.hash ? decode(location.hash) : defaultProject();
        unstable_batchedUpdates(() => {
          setProject(next);
          setFileTrail([]);
          restoreFormData(next);
          setSelected(null);
          setHistory([]);
          setFuture([]);
        });
      } catch (error) {
        setNotice(error.message);
      }
    };
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    const handler = (e) => {
      const editing =
        ["INPUT", "TEXTAREA"].includes(e.target.tagName) ||
        e.target.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        exportFile();
      }
      if (!editing && (e.metaKey || e.ctrlKey) && e.key === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 6500);
    return () => clearTimeout(timeout);
  }, [notice]);
  function switchFile(active, reference = false) {
    if (active === project.active) return;
    fileData.current[project.active] = data;
    setFileTrail((trail) =>
      reference
        ? [
            ...trail,
            {
              file: project.active,
              selected,
              scrollTop: structureTreeRef.current?.scrollTop || 0,
            },
          ]
        : [],
    );
    setProject((p) => ({ ...p, active }));
    setSelected(null);
    setData(fileData.current[active] || {});
    requestAnimationFrame(() => {
      if (structureTreeRef.current) structureTreeRef.current.scrollTop = 0;
    });
  }
  const parentEntry = [...fileTrail]
    .reverse()
    .find(
      (entry) =>
        entry.file !== project.active &&
        Object.hasOwn(project.files, entry.file),
    );
  const fallbackParent = !child(raw?.documentElement, "view")
    ? Object.keys(project.files).find((file) => {
        if (file === project.active) return false;
        try {
          return !!child(parse(project.files[file]).documentElement, "view");
        } catch {
          return false;
        }
      })
    : null;
  const backFile = parentEntry?.file || fallbackParent;
  function goBackToFile() {
    if (!backFile) return;
    fileData.current[project.active] = data;
    const index = fileTrail.findLastIndex((entry) => entry === parentEntry);
    setFileTrail(index >= 0 ? fileTrail.slice(0, index) : []);
    setProject((p) => ({ ...p, active: backFile }));
    setSelected(parentEntry?.selected ?? null);
    setData(fileData.current[backFile] || {});
    requestAnimationFrame(() => {
      if (structureTreeRef.current)
        structureTreeRef.current.scrollTop = parentEntry?.scrollTop || 0;
    });
  }
  function propertiesContainer(doc, target = null) {
    if (!doc) return null;
    const root = target === null ? doc.documentElement : byPath(doc, target);
    if (root?.localName === "properties") return root;
    return child(root, "properties");
  }
  function placeField(doc, spec, target = null, before = null) {
    let parent = propertiesContainer(doc, target);
    if (!parent) {
      const owner = target === null ? doc.documentElement : byPath(doc, target);
      if (!owner) throw new Error("Missing drop container");
      parent = doc.createElementNS(NS, "properties");
      owner.appendChild(parent);
    }
    let node;
    if (spec.type) {
      const names = Array.from(doc.getElementsByTagName("*")).map((node) =>
        node.getAttribute("name"),
      );
      const base = spec.type.replace(/_/g, "");
      let name = base,
        index = 2;
      while (names.includes(name)) name = base + index++;
      node = doc.importNode(
        parse(`<root xmlns="${NS}">${fieldXml(spec.type, name)}</root>`)
          .documentElement.firstChild,
        true,
      );
      if (spec.type === "include") {
        const file = Object.keys(project.files).find(
          (file) => file !== project.active && file.startsWith("includes/"),
        );
        if (file) {
          const from = project.active.split("/").slice(0, -1),
            to = file.split("/");
          while (from.length && to.length && from[0] === to[0]) {
            from.shift();
            to.shift();
          }
          node.setAttribute("href", [...from.map(() => ".."), ...to].join("/"));
        }
      }
    } else {
      node = byPath(doc, spec.path);
      if (!node || node === parent || node.contains(parent))
        throw new Error("A component cannot be moved into itself.");
    }
    const next = before ? byPath(doc, before) : null;
    if (node === next) return node;
    parent.insertBefore(node, next);
    return node;
  }
  function addField(type, target = null, before = null) {
    mutate((doc) =>
      setSelected(nodePath(placeField(doc, { type }, target, before))),
    );
  }
  function beginDrag(event, spec) {
    if (!raw) {
      event.preventDefault();
      setNotice("Fix the XML before adding components.");
      return;
    }
    event.stopPropagation();
    dragSource.current = spec;
    event.dataTransfer.setData(
      spec.type ? "studio/type" : "studio/node",
      spec.type || spec.path,
    );
    event.dataTransfer.effectAllowed = spec.type ? "copy" : "move";
    setDragHover(null);
  }
  function endDrag() {
    dragSource.current = null;
    setDragHover(null);
    setPreviewHover(null);
  }
  function hoverAt(event, target = null, before = null, label = "") {
    if (!dragSource.current) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = dragSource.current.type ? "copy" : "move";
    const spec = dragSource.current;
    if (spec.path) {
      const node = byPath(raw, spec.path),
        parent = propertiesContainer(raw, target);
      if (node === parent || node?.contains(parent)) {
        event.dataTransfer.dropEffect = "none";
        return;
      }
    }
    const key = `${target ?? "root"}:${before ?? "end"}`;
    setDragHover((current) =>
      current?.key === key
        ? current
        : { key, source: spec, target, before, label },
    );
  }
  function hoverNode(
    event,
    node,
    bounds = event.currentTarget.getBoundingClientRect(),
  ) {
    const fraction = (event.clientY - bounds.top) / bounds.height;
    const container = node.localName === "section";
    if (container && fraction > 0.25 && fraction < 0.75) {
      hoverAt(
        event,
        nodePath(node),
        null,
        "Inside " +
          (localized(node, "title", project.locale) ||
            node.getAttribute("name")),
      );
      return;
    }
    const siblings = elements(node.parentNode),
      index = siblings.indexOf(node);
    const next = fraction > 0.5 ? siblings[index + 1] : node;
    hoverAt(
      event,
      nodePath(node.parentNode),
      next ? nodePath(next) : null,
      fraction > 0.5
        ? "After " + node.getAttribute("name")
        : "Before " + node.getAttribute("name"),
    );
  }
  function hoverPreview(event) {
    if (!dragSource.current) return;
    const field = event.target.closest?.('[class*="field--"]');
    const id = field?.querySelector("label[for]")?.getAttribute("for");
    if (id && /^\/[^/]+$/.test(id)) {
      const node = Array.from(raw?.getElementsByTagName("*") || []).find(
        (node) =>
          node.getAttribute("name") === id.slice(1) &&
          ["property", "block"].includes(node.localName),
      );
      if (node) {
        hoverNode(event, node, field.getBoundingClientRect());
        return;
      }
    }
    hoverAt(event, null, null, "End of template");
  }
  function drop(event, target = null, before = null) {
    event.preventDefault();
    event.stopPropagation();
    const spec =
      dragSource.current ||
      (event.dataTransfer.getData("studio/type")
        ? { type: event.dataTransfer.getData("studio/type") }
        : { path: event.dataTransfer.getData("studio/node") });
    const position = dragHover || { target, before };
    endDrag();
    if (!spec.type && !spec.path) return;
    mutate((doc) =>
      setSelected(
        nodePath(placeField(doc, spec, position.target, position.before)),
      ),
    );
  }
  function dropMarker(parent = null, before = null) {
    if (!dragHover) return null;
    const matches = before
      ? dragHover.before === before
      : !dragHover.before &&
        propertiesContainer(raw, dragHover.target) ===
          propertiesContainer(raw, parent);
    if (!matches) return null;
    const type = dragHover.source.type;
    const label = type
      ? fieldTypes.find((item) => item[0] === type)?.[1] || type
      : byPath(raw, dragHover.source.path)?.getAttribute("name");
    return (
      <div
        className="drop-indicator"
        data-testid="drop-indicator"
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onDrop={drop}
      >
        <Icon name="plus" size={13} />
        <span>{label}</span>
        <small>{dragHover.label}</small>
      </div>
    );
  }
  function saveParameter(event) {
    event.preventDefault();
    const name = paramDraft.name.trim();
    if (!/^[a-zA-Z][\w-]*$/.test(name)) {
      setParamDraft((d) => ({
        ...d,
        error: "Use a parameter name such as default_value.",
      }));
      return;
    }
    const parent = paramDraft.target
      ? byPath(raw, paramDraft.target)
      : child(selectedNode, "params");
    if (
      children(parent, "param").some(
        (param) => param.getAttribute("name") === name,
      )
    ) {
      setParamDraft((d) => ({ ...d, error: "This parameter already exists." }));
      return;
    }
    mutate((doc) => {
      let parent = paramDraft.target
        ? byPath(doc, paramDraft.target)
        : child(byPath(doc, selected), "params");
      if (!parent) {
        parent = doc.createElementNS(NS, "params");
        byPath(doc, selected).appendChild(parent);
      }
      const param = doc.createElementNS(NS, "param");
      param.setAttribute("name", name);
      if (paramDraft.option)
        labelNode(doc, param, paramDraft.value || name, project.locale);
      else param.setAttribute("value", paramDraft.value || "");
      parent.appendChild(param);
    });
    setParamDraft(null);
  }
  function changeAttr(name, value) {
    mutate((doc) => {
      const node = byPath(doc, selected);
      if (value === "" || value === false) node.removeAttribute(name);
      else node.setAttribute(name, String(value));
    });
  }
  function exportFile() {
    download(project.active.split("/").pop(), source, "application/xml");
  }
  function download(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function share() {
    let link;
    try {
      link = createShareLink(Boolean(project.previewOnly));
    } catch (error) {
      setNotice(error.message);
      return;
    }
    setSharePreviewOnly(Boolean(project.previewOnly));
    historyReplace(link);
    setShareLink(link);
    setDialog("share");
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Share link copied. All XML files and form data are included.");
    } catch {
      setNotice("Copy the link from the share dialog.");
    }
  }
  function createShareLink(previewOnly) {
    return (
      location.href.split("#")[0] +
      encode({ ...projectSnapshot(), previewOnly })
    );
  }
  function historyReplace(link) {
    window.history.replaceState(null, "", link);
  }
  async function importFiles(event) {
    try {
      const files = Array.from(event.target.files);
      const incoming = {};
      for (const file of files) {
        if (file.name.endsWith(".json")) {
          const imported = validate(JSON.parse(await file.text()));
          commit(imported, true);
          setSelected(null);
          return;
        }
        const path = file.webkitRelativePath
          ? file.webkitRelativePath.split("/").slice(1).join("/")
          : file.name;
        if (!path.endsWith(".xml")) continue;
        incoming[path] = await file.text();
        parse(incoming[path], path);
      }
      const next = validate({
        ...project,
        files: { ...project.files, ...incoming },
        active: Object.keys(incoming)[0] || project.active,
      });
      commit(next);
      setSelected(null);
      setNotice(
        "Imported " + files.length + " file(s). Paths are kept for includes.",
      );
    } catch (error) {
      setNotice(error.message);
    }
    event.target.value = "";
  }
  function createFile(e) {
    e.preventDefault();
    try {
      const name = newName.trim();
      if (dialog === "extract") {
        const files = extractBlockType(
          project.files,
          project.active,
          selected,
          name,
        );
        const doc = parse(source);
        const parentPath = nodePath(
          byPath(doc, selected).parentNode.parentNode,
        );
        commit(validate({ ...project, files }));
        setSelected(parentPath);
        setExpandedTypes({});
        setDialog(null);
        setNotice(
          "Global type created in blocks/" +
            name +
            ".xml. Click its type to edit it.",
        );
        return;
      }
      if (dialog === "type") {
        if (!/^[a-zA-Z][\w-]*$/.test(name))
          throw new Error("Use a name such as text, gallery, or hero.");
        mutate((doc) => {
          const node = byPath(doc, selected);
          let types = child(node, "types");
          if (!types) {
            types = doc.createElementNS(NS, "types");
            node.appendChild(types);
          }
          if (
            children(types, "type").some(
              (t) => (t.getAttribute("name") || t.getAttribute("ref")) === name,
            )
          )
            throw new Error("This type already exists.");
          const type = doc.createElementNS(NS, "type");
          type.setAttribute("name", name);
          labelNode(doc, type, name, project.locale);
          type.appendChild(doc.createElementNS(NS, "properties"));
          types.appendChild(type);
          setSelected(nodePath(type));
          setExpandedTypes((p) => ({ ...p, [nodePath(type)]: true }));
        });
        setDialog(null);
        return;
      }
      if (dialog === "rename") {
        if (name === project.active) {
          setDialog(null);
          return;
        }
        if (Object.hasOwn(project.files, name))
          throw new Error("A file with this name already exists.");
        const files = { ...project.files, [name]: source };
        delete files[project.active];
        const formData = { ...projectSnapshot().formData, [name]: data };
        delete formData[project.active];
        commit(validate({ ...project, files, active: name, formData }), true);
        setSelected(null);
        setDialog(null);
        setNotice(
          "File renamed. Update any includes that reference its old path.",
        );
        return;
      }
      if (Object.hasOwn(project.files, name))
        throw new Error("A file with this name already exists.");
      const content = name.startsWith("pages/")
        ? pageTemplate(
            name
              .split("/")
              .pop()
              .replace(/\.xml$/, ""),
            "New page",
          )
        : name.startsWith("blocks/")
          ? `<?xml version="1.0"?><template xmlns="${NS}"><key>${name
              .split("/")
              .pop()
              .replace(".xml", "")
              .replace(
                /[<>&\"']/g,
                "",
              )}</key><meta><title lang="en">New block</title></meta><properties/></template>`
          : `<?xml version="1.0"?><properties xmlns="${NS}"/>`;
      const next = validate({
        ...project,
        files: { ...project.files, [name]: content },
        active: name,
      });
      commit(next);
      setSelected(null);
      setDialog(null);
    } catch (error) {
      setDialogError(error.message);
    }
  }
  function resizePane(index, event) {
    event.preventDefault();
    const rect = workbenchRef.current.getBoundingClientRect();
    const start = event.clientX;
    const width = paneWidths[index] ?? Math.min(280, rect.width * 0.25);
    function move(e) {
      setPaneWidths((current) =>
        current.map((value, i) =>
          i === index
            ? Math.max(150, Math.min(280, width + e.clientX - start))
            : value,
        ),
      );
    }
    function stop() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }
  function splitter(index, label) {
    return (
      <div
        className="pane-splitter"
        role="separator"
        tabIndex={0}
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={150}
        aria-valuemax={280}
        aria-valuenow={
          paneWidths[index] ??
          Math.min(280, (workbenchRef.current?.clientWidth || 1120) * 0.25)
        }
        onPointerDown={(event) => resizePane(index, event)}
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          setPaneWidths((current) =>
            current.map((value, i) =>
              i === index
                ? Math.max(
                    150,
                    Math.min(
                      280,
                      (value ??
                        Math.min(
                          280,
                          workbenchRef.current.clientWidth * 0.25,
                        )) + (event.key === "ArrowRight" ? 16 : -16),
                    ),
                  )
                : value,
            ),
          );
        }}
      >
        <Divider />
      </div>
    );
  }
  function parameterDraft(target = null, option = false) {
    if (!paramDraft || paramDraft.target !== target) return null;
    return (
      <form className="inline-param-editor" onSubmit={saveParameter}>
        <div className="parameter-draft-heading">
          <strong>{option ? "New option" : "New parameter"}</strong>
          <button
            type="button"
            className="parameter-remove"
            aria-label="Cancel adding parameter"
            onClick={() => setParamDraft(null)}
          >
            <Icon name="su-times" size={12} />
          </button>
        </div>
        <Label>
          {option ? "Option value" : "Parameter name"}
          <Input
            autoFocus
            placeholder={option ? "e.g. featured" : "e.g. default_value"}
            value={paramDraft.name}
            onChange={(event) =>
              setParamDraft((d) => ({
                ...d,
                name: event.target.value,
                error: "",
              }))
            }
          />
        </Label>
        <Label>
          {option ? "Option title" : "Value"}{" "}
          {option && (
            <span className="input-locale">{project.locale.toUpperCase()}</span>
          )}
          <Input
            placeholder={option ? "e.g. Featured" : "Parameter value"}
            value={paramDraft.value || ""}
            onChange={(event) =>
              setParamDraft((d) => ({ ...d, value: event.target.value }))
            }
          />
        </Label>
        {paramDraft.error && <p role="alert">{paramDraft.error}</p>}
        <footer>
          <Button type="button" onClick={() => setParamDraft(null)}>
            Cancel
          </Button>
          <Button type="submit" className="primary">
            {option ? "Add option" : "Add parameter"}
          </Button>
        </footer>
      </form>
    );
  }
  function renderParams(container) {
    const options =
      container?.localName === "param" &&
      container.getAttribute("name") === "values" &&
      ["single_select", "select"].includes(selectedNode?.getAttribute("type"));
    return children(container, "param").map((param, index) => {
      const path = nodePath(param),
        name = param.getAttribute("name");
      const collection = param.getAttribute("type") === "collection";
      const optionCollection =
        collection &&
        name === "values" &&
        ["single_select", "select"].includes(
          selectedNode?.getAttribute("type"),
        );
      const value = param.hasAttribute("value")
        ? param.getAttribute("value")
        : Array.from(param.childNodes)
            .filter((node) => node.nodeType === 3)
            .map((node) => node.nodeValue)
            .join("")
            .trim();
      const remove = (
        <button
          type="button"
          className="parameter-remove"
          aria-label={"Remove parameter " + name}
          title={"Remove " + name}
          onClick={() =>
            mutate((doc) => {
              const target = byPath(doc, path);
              target.parentNode.removeChild(target);
            })
          }
        >
          <Icon name="su-trash-alt" size={13} />
        </button>
      );
      return (
        <div
          className={
            "parameter-row" +
            (collection ? " parameter-collection" : "") +
            (options ? " option-editor-row" : "")
          }
          key={path}
        >
          <div className="parameter-heading">
            {collection ? (
              <strong>
                {optionCollection ? "Options" : name}
                <small>{children(param, "param").length}</small>
              </strong>
            ) : options ? (
              <span>Option {index + 1}</span>
            ) : (
              <code>{name}</code>
            )}
            {remove}
          </div>
          {collection ? (
            <>
              <div className="parameter-items">{renderParams(param)}</div>
              {parameterDraft(path, optionCollection)}
              {paramDraft?.target !== path && (
                <button
                  type="button"
                  className="parameter-add"
                  onClick={() =>
                    setParamDraft({
                      target: path,
                      name: "",
                      value: "",
                      option: optionCollection,
                    })
                  }
                >
                  <Icon name="su-plus" size={12} />{" "}
                  {optionCollection ? "Add option" : "Add item"}
                </button>
              )}
            </>
          ) : (
            <>
              {options ? (
                <Label>
                  Option value
                  <Input
                    value={name}
                    onChange={(event) =>
                      mutate((doc) =>
                        byPath(doc, path).setAttribute(
                          "name",
                          event.target.value,
                        ),
                      )
                    }
                  />
                </Label>
              ) : (
                <Label>
                  Value
                  <Input
                    aria-label={name}
                    value={value}
                    onChange={(event) =>
                      mutate((doc) =>
                        byPath(doc, path).setAttribute(
                          "value",
                          event.target.value,
                        ),
                      )
                    }
                  />
                </Label>
              )}
              {(options || child(param, "meta")) && (
                <Label>
                  Option title{" "}
                  <span className="input-locale">
                    {project.locale.toUpperCase()}
                  </span>
                  <Input
                    value={localized(param, "title", project.locale) || ""}
                    onChange={(event) =>
                      mutate((doc) =>
                        labelNode(
                          doc,
                          byPath(doc, path),
                          event.target.value,
                          project.locale,
                        ),
                      )
                    }
                  />
                </Label>
              )}
            </>
          )}
        </div>
      );
    });
  }
  function metadataFields(node, path, title = "Type title") {
    return [
      ["title", title],
      ["info_text", "Info text"],
    ].map(([field, label]) => (
      <Label key={field}>
        {label}{" "}
        <span className="input-locale">{project.locale.toUpperCase()}</span>
        {React.createElement(field === "info_text" ? TextArea : Input, {
          value: node ? localized(node, field, project.locale) || "" : "",
          rows: field === "info_text" ? 3 : undefined,
          onChange: (event) =>
            mutate((doc) =>
              labelNode(
                doc,
                path === null ? doc.documentElement : byPath(doc, path),
                event.target.value,
                project.locale,
                field,
              ),
            ),
        })}
      </Label>
    ));
  }
  function tree(container, depth = 0) {
    return elements(container)
      .filter((n) =>
        ["property", "block", "section", "include"].includes(n.localName),
      )
      .map((node) => {
        const path = nodePath(node),
          active = selected === path,
          isInclude = node.namespaceURI === XI;
        const type = isInclude
          ? "include"
          : node.localName === "property"
            ? node.getAttribute("type")
            : node.localName;
        const label = isInclude
          ? node.getAttribute("href")
          : localized(node, "title", project.locale) ||
            node.getAttribute("name");
        const group = node.localName === "section";
        const block = ["block", "image_map"].includes(type);
        return (
          <div
            key={path}
            className={
              "field-card structure-node " +
              (active ? "active " : "") +
              (group ? "group " : "") +
              (isInclude ? "include-card" : "")
            }
            draggable
            onDragStart={(event) => beginDrag(event, { path })}
            onDragEnd={endDrag}
            onDrop={drop}
          >
            {dropMarker(null, path)}
            <ListRow
              className="native-tree-row"
              label={label}
              description={type}
              icon={<TypeIcon type={type || "text_line"} />}
              active={active}
              data-structure-path={path}
              hasChildren={group || block}
              onClick={() => {
                setPreviewReference(null);
                setSelected(path);
              }}
              onDragOver={(event) => hoverNode(event, node)}
              onDrop={drop}
            />
            {group ? (
              <div
                className="nested-fields"
                onDragOver={(event) =>
                  hoverAt(event, path, null, "Inside " + label)
                }
                onDrop={drop}
              >
                {tree(child(node, "properties") || node, depth + 1)}
                {dropMarker(path)}
                <Button
                  className="nested-add"
                  onClick={() => addField("text_line", path)}
                >
                  <Icon name="su-plus" size={12} /> Add a field to this section
                </Button>
              </div>
            ) : isInclude ? (
              <div className="include-hint">
                <Icon name="code" size={14} /> Resolved from your project files
              </div>
            ) : block ? (
              <div className="block-design">
                <div className="block-types">
                  {children(child(node, "types"), "type").map((t) => (
                    <Button
                      className={
                        "block-type-tab" +
                        (selected === nodePath(t) ||
                        (active && previewReference === nodePath(t))
                          ? " is-selected"
                          : "")
                      }
                      key={t.getAttribute("name") || t.getAttribute("ref")}
                      onClick={() => {
                        setPreviewReference(null);
                        if (t.hasAttribute("ref")) {
                          const ref = t.getAttribute("ref");
                          const file = Object.keys(project.files).find(
                            (file) => {
                              try {
                                return (
                                  child(
                                    parse(project.files[file]).documentElement,
                                    "key",
                                  )?.textContent === ref ||
                                  parse(
                                    project.files[file],
                                  ).documentElement.getAttribute("name") === ref
                                );
                              } catch {
                                return false;
                              }
                            },
                          );
                          if (file) switchFile(file, true);
                          else
                            setNotice(
                              "Add the XML file for global block " + ref + ".",
                            );
                        } else {
                          setSelected(nodePath(t));
                          setExpandedTypes((p) => ({
                            ...p,
                            [nodePath(t)]: true,
                          }));
                        }
                      }}
                    >
                      <Icon name="su-th-large" size={12} />{" "}
                      {t.getAttribute("ref") || t.getAttribute("name")}
                      {t.hasAttribute("ref") && <small>global</small>}
                    </Button>
                  ))}
                  <Button
                    onClick={() => {
                      setSelected(path);
                      setNewName("new_type");
                      setDialogError("");
                      setDialog("type");
                    }}
                  >
                    <Icon name="su-plus" size={12} /> Add type
                  </Button>
                </div>
                {children(child(node, "types"), "type")
                  .filter(
                    (t) => !t.hasAttribute("ref") && expandedTypes[nodePath(t)],
                  )
                  .map((t) => (
                    <div className="type-properties" key={nodePath(t)}>
                      <div className="type-properties-heading">
                        {t.getAttribute("name")} · properties
                        <Button
                          aria-label={"Remove type " + t.getAttribute("name")}
                          onClick={() =>
                            mutate((doc) => {
                              const type = byPath(doc, nodePath(t));
                              if (
                                children(type.parentNode, "type").length === 1
                              )
                                throw new Error(
                                  "Keep at least one block type.",
                                );
                              type.parentNode.removeChild(type);
                            })
                          }
                        >
                          <Icon name="su-times" size={12} />
                        </Button>
                      </div>
                      <div
                        className="nested-fields"
                        onDragOver={(event) =>
                          hoverAt(
                            event,
                            nodePath(t),
                            null,
                            "Inside " + t.getAttribute("name"),
                          )
                        }
                        onDrop={drop}
                      >
                        {tree(child(t, "properties"), depth + 1)}
                        {dropMarker(nodePath(t))}
                        <Button
                          className="nested-add"
                          onClick={() => addField("text_line", nodePath(t))}
                        >
                          <Icon name="su-plus" size={12} /> Add a field to this
                          type
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            ) : null}
          </div>
        );
      });
  }
  const rawProperties =
    raw &&
    (raw.documentElement.localName === "properties"
      ? raw.documentElement
      : child(raw.documentElement, "properties"));
  const selectedType =
    selectedNode?.namespaceURI === XI
      ? "include"
      : selectedNode?.localName === "property"
        ? selectedNode.getAttribute("type")
        : selectedNode?.localName;
  return (
    <div
      className={"studio " + (dragHover ? "is-dragging" : "")}
      onDragEnd={endDrag}
    >
      <Toolbar skin="light">
        <Toolbar.Controls grow>
          <button
            className="app-brand"
            onClick={() => setSelected(null)}
            aria-label="Sulu Template Builder"
          >
            <Icon name="su-sulu-logo" size={96} />
            <span>Template Builder</span>
          </button>
        </Toolbar.Controls>
        <Toolbar.Controls>
          {project.previewOnly ? (
            <ToolbarAction
              icon="su-pen"
              label="Open in editor"
              onClick={() => setProject({ ...project, previewOnly: false })}
            />
          ) : (
            <>
              <ToolbarAction
                icon="su-plus"
                label="New project"
                onClick={newProject}
              />
              <ToolbarAction
                icon="su-arrow-left"
                label="Undo"
                showText={false}
                disabled={!history.length}
                onClick={undo}
              />
              <ToolbarAction
                icon="su-arrow-right"
                label="Redo"
                showText={false}
                disabled={!future.length}
                onClick={redo}
              />
              <ToolbarAction
                icon="su-code"
                label="XML & Files"
                active={drawerOpen}
                onClick={() => setDrawerOpen(!drawerOpen)}
              />
              <ToolbarAction
                icon="su-information"
                label="Guide"
                onClick={() => setDialog("help")}
              />
              <ToolbarAction
                icon="su-download"
                label="Export project"
                onClick={() =>
                  download(
                    "sulu-project.json",
                    JSON.stringify(
                      { ...projectSnapshot(), preview: previewFile },
                      null,
                      2,
                    ),
                    "application/json",
                  )
                }
              />
            </>
          )}
          <ToolbarAction
            primary
            icon="su-share"
            label="Share template"
            onClick={share}
          />
        </Toolbar.Controls>
      </Toolbar>
      <Input
        hidden
        type="file"
        multiple
        accept=".xml,.json"
        ref={fileInput}
        onChange={importFiles}
      />
      <Input
        hidden
        type="file"
        webkitdirectory=""
        multiple
        ref={directoryInput}
        onChange={importFiles}
      />
      <div
        className="workbench"
        ref={workbenchRef}
        style={{
          gridTemplateColumns: project.previewOnly
            ? "minmax(0, 1fr)"
            : `${paneWidths[0] === null ? "min(25%, 280px)" : paneWidths[0] + "px"} 6px ${paneWidths[1] === null ? "min(25%, 280px)" : paneWidths[1] + "px"} 6px ${paneWidths[2] + "px"} 6px minmax(0, 1fr)`,
        }}
      >
        {!project.previewOnly && (
          <>
            <aside className={"library " + surfaces.light}>
              <div className="library-scroll">
                <div className="aside-heading">
                  <span>FIELD LIBRARY</span>
                  <span className="count">{fieldTypes.length}</span>
                </div>
                <p className="library-intro">Sulu content types</p>
                <div className="search">
                  <Icon name="search" size={16} />
                  <Input
                    aria-label="Search fields"
                    placeholder="Find a field…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <kbd>/</kbd>
                </div>
                <div className="field-library">
                  {["Text", "Basic", "Media", "Structure", "Content"].map(
                    (category) => {
                      const types = fieldTypes.filter(
                        (t) =>
                          t[4] === category &&
                          t
                            .slice(0, 3)
                            .join(" ")
                            .toLowerCase()
                            .includes(query.toLowerCase()),
                      );
                      return (
                        !!types.length && (
                          <div className="field-category" key={category}>
                            <h3>{category}</h3>
                            {types.map(([type, title, description]) => (
                              <ListRow
                                key={type}
                                className="component-row"
                                label={title}
                                description={description}
                                icon={<TypeIcon type={type} />}
                                title={"Add " + title}
                                draggable
                                onDragStart={(event) =>
                                  beginDrag(event, { type })
                                }
                                onDragEnd={endDrag}
                                onClick={() => addField(type)}
                              />
                            ))}
                          </div>
                        )
                      );
                    },
                  )}
                </div>
              </div>
              <footer className="library-footer">
                <span className="tiny-grid">⠿</span> Drag fields into the
                structure or preview
              </footer>
            </aside>
            {splitter(0, "Resize component library")}
            <aside
              ref={structureTreeRef}
              className={surfaces.light + " structure-pane"}
            >
              <div className="structure-heading">
                <div>
                  <h3>Structure</h3>
                  <small>{project.active.split("/").pop()}</small>
                </div>
                <Button onClick={() => setSelected(null)}>File settings</Button>
              </div>
              <nav
                className="structure-file-navigation"
                aria-label="Structure file navigation"
              >
                {backFile && (
                  <button
                    type="button"
                    className="structure-back"
                    onClick={goBackToFile}
                    aria-label={"Back to " + backFile.split("/").pop()}
                  >
                    <Icon name="su-arrow-left" size={12} />
                    <span>Back to {backFile.split("/").pop()}</span>
                  </button>
                )}
                <span className="structure-current-file" title={project.active}>
                  {project.active}
                </span>
              </nav>
              <div
                className="structure-tree"
                onDragOver={(event) =>
                  hoverAt(event, null, null, "End of template")
                }
                onDrop={drop}
              >
                {tree(rawProperties)}
                {dropMarker(null)}
                <Button
                  className="nested-add"
                  onClick={() => addField("text_line")}
                >
                  <Icon name="su-plus" size={12} /> Add property
                </Button>
              </div>
            </aside>
            {splitter(1, "Resize structure")}
            <aside className={surfaces.light + " inspector"} ref={settingsRef}>
              <div className="settings-scroll">
                {selectedNode && (
                  <Button
                    className="template-settings-back"
                    skin="link"
                    onClick={() => setSelected(null)}
                  >
                    <Icon name="su-arrow-left" size={12} /> Back to Template
                    settings
                  </Button>
                )}
                <h3>
                  {selectedNode?.localName === "type"
                    ? "Block type settings"
                    : selectedNode
                      ? "Property settings"
                      : "Template settings"}
                </h3>
                {selectedNode?.localName === "type" ? (
                  <div className="inspector-content">
                    <p>{selectedNode.getAttribute("name")}</p>
                    {metadataFields(selectedNode, selected)}
                    <Button
                      onClick={() => {
                        setNewName(selectedNode.getAttribute("name"));
                        setDialogError("");
                        setDialog("extract");
                      }}
                    >
                      <Icon name="su-exchange" size={14} /> Convert to global
                      type
                    </Button>
                  </div>
                ) : selectedNode ? (
                  <>
                    <div className="inspector-selection">
                      <span className="large-symbol">
                        <TypeIcon type={selectedType || "text_line"} />
                      </span>
                      <div>
                        <strong>
                          {fieldTypes.find((t) => t[0] === selectedType)?.[1] ||
                            selectedType}
                        </strong>
                        <small>
                          {selectedNode.getAttribute("name") ||
                            "Shared XML fragment"}
                        </small>
                      </div>
                    </div>
                    <div className="inspector-content">
                      {selectedType === "include" ? (
                        <>
                          <Label>
                            File path
                            <Input
                              value={selectedNode.getAttribute("href")}
                              onChange={(e) =>
                                changeAttr("href", e.target.value)
                              }
                            />
                          </Label>
                          <Label>
                            XPointer
                            <TextArea
                              rows="5"
                              value={
                                selectedNode.getAttribute("xpointer") || ""
                              }
                              onChange={(e) =>
                                changeAttr("xpointer", e.target.value)
                              }
                            />
                          </Label>
                          <p className="setting-hint">
                            Paths are relative to the current file. The include
                            is resolved locally.
                          </p>
                        </>
                      ) : (
                        <>
                          <Label>
                            Field name
                            <Input
                              value={selectedNode.getAttribute("name") || ""}
                              onChange={(e) =>
                                changeAttr("name", e.target.value)
                              }
                            />
                            <small>The key used to store content.</small>
                          </Label>
                          <Label>
                            Label{" "}
                            <span className="input-locale">
                              {project.locale.toUpperCase()}
                            </span>
                            <Input
                              value={
                                localized(
                                  selectedNode,
                                  "title",
                                  project.locale,
                                ) || ""
                              }
                              onChange={(e) =>
                                mutate((doc) =>
                                  labelNode(
                                    doc,
                                    byPath(doc, selected),
                                    e.target.value,
                                    project.locale,
                                  ),
                                )
                              }
                            />
                          </Label>
                          {selectedNode.localName === "property" && (
                            <Label>
                              Content type
                              <Select
                                value={selectedType}
                                onChange={(e) =>
                                  changeAttr("type", e.target.value)
                                }
                              >
                                {supportedTypes.map((type) => (
                                  <option key={type}>{type}</option>
                                ))}
                              </Select>
                            </Label>
                          )}
                          <Divider />
                          <h3>Layout</h3>
                          <Label>
                            Column width
                            <Select
                              value={
                                selectedNode.getAttribute("colspan") || "12"
                              }
                              onChange={(e) =>
                                changeAttr("colspan", e.target.value)
                              }
                            >
                              {[12, 8, 6, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>
                                  {n === 12
                                    ? "Full width"
                                    : n === 6
                                      ? "Half width"
                                      : n === 4
                                        ? "One third"
                                        : n + " columns"}{" "}
                                  · {n}/12
                                </option>
                              ))}
                            </Select>
                          </Label>
                          <div className="column-preview">
                            {Array.from({ length: 12 }, (_, i) => (
                              <span
                                key={i}
                                className={
                                  i <
                                  Number(
                                    selectedNode.getAttribute("colspan") || 12,
                                  )
                                    ? "filled"
                                    : ""
                                }
                              />
                            ))}
                          </div>
                          <Divider />
                          <h3>Behavior</h3>
                          <Label className="checkbox-setting">
                            <span>
                              Required field
                              <small>Content must be provided.</small>
                            </span>
                            <Input
                              type="checkbox"
                              checked={
                                selectedNode.getAttribute("mandatory") ===
                                "true"
                              }
                              onChange={(e) =>
                                changeAttr("mandatory", e.target.checked)
                              }
                            />
                          </Label>
                          <ConditionInput
                            key={selected + "-visible"}
                            id="visibility-condition"
                            label="Visibility condition"
                            value={
                              selectedNode.getAttribute("visibleCondition") ||
                              ""
                            }
                            onChange={(value) =>
                              changeAttr("visibleCondition", value)
                            }
                            suggestions={conditionOptions}
                            section={selectedNode.localName === "section"}
                          />
                          {selectedNode.localName !== "section" && (
                            <ConditionInput
                              key={selected + "-disabled"}
                              id="disabled-condition"
                              label="Disabled condition"
                              value={
                                selectedNode.getAttribute(
                                  "disabledCondition",
                                ) || ""
                              }
                              onChange={(value) =>
                                changeAttr("disabledCondition", value)
                              }
                              suggestions={conditionOptions}
                            />
                          )}
                          {["block", "image_map"].includes(selectedType) && (
                            <>
                              <Label>
                                Default type
                                <Input
                                  value={
                                    selectedNode.getAttribute("default-type") ||
                                    ""
                                  }
                                  onChange={(e) =>
                                    changeAttr("default-type", e.target.value)
                                  }
                                />
                              </Label>
                              <div className="paired">
                                <Label>
                                  Min. items
                                  <Input
                                    type="number"
                                    min="0"
                                    value={
                                      selectedNode.getAttribute("minOccurs") ||
                                      0
                                    }
                                    onChange={(e) =>
                                      changeAttr("minOccurs", e.target.value)
                                    }
                                  />
                                </Label>
                                <Label>
                                  Max. items
                                  <Input
                                    type="number"
                                    min="1"
                                    value={
                                      selectedNode.getAttribute("maxOccurs") ||
                                      999
                                    }
                                    onChange={(e) =>
                                      changeAttr("maxOccurs", e.target.value)
                                    }
                                  />
                                </Label>
                              </div>
                              <Button
                                className="plain-action"
                                onClick={() => {
                                  setDrawerOpen(true);
                                }}
                              >
                                Edit nested types in XML
                              </Button>
                            </>
                          )}
                        </>
                      )}
                      <Divider />
                      <h3>Parameters</h3>
                      {renderParams(child(selectedNode, "params"))}
                      {parameterDraft()}
                      {paramDraft?.target !== null && (
                        <button
                          type="button"
                          className="parameter-add"
                          onClick={() =>
                            setParamDraft({ target: null, name: "", value: "" })
                          }
                        >
                          <Icon name="su-plus" size={12} /> Add parameter
                        </button>
                      )}
                      <Divider />
                      <div className="field-actions">
                        <Button
                          onClick={() =>
                            mutate((doc) => {
                              const node = byPath(doc, selected);
                              const copy = node.cloneNode(true);
                              if (copy.hasAttribute("name")) {
                                let name = copy.getAttribute("name") + "Copy";
                                const names = Array.from(
                                  doc.getElementsByTagName("*"),
                                ).map((n) => n.getAttribute("name"));
                                while (names.includes(name)) name += "Copy";
                                copy.setAttribute("name", name);
                              }
                              node.parentNode.insertBefore(
                                copy,
                                node.nextSibling,
                              );
                              setSelected(nodePath(copy));
                            })
                          }
                        >
                          Duplicate field
                        </Button>
                        <Button
                          className="delete-button"
                          onClick={() =>
                            mutate((doc) => {
                              const node = byPath(doc, selected);
                              node.parentNode.removeChild(node);
                              setSelected(null);
                            })
                          }
                        >
                          <Icon name="trash" size={15} />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="inspector-content">
                    <p>{project.active}</p>
                    <p>
                      Select a field to edit its properties, or edit the XML
                      source directly.
                    </p>
                    <Label>
                      Template key
                      <Input
                        value={
                          raw
                            ? child(raw.documentElement, "key")?.textContent ||
                              ""
                            : ""
                        }
                        placeholder="No template key"
                        onChange={(e) =>
                          mutate((doc) => {
                            let key = child(doc.documentElement, "key");
                            if (!key) {
                              key = doc.createElementNS(NS, "key");
                              doc.documentElement.insertBefore(
                                key,
                                doc.documentElement.firstChild,
                              );
                            }
                            key.textContent = e.target.value;
                          })
                        }
                      />
                    </Label>
                    {metadataFields(
                      raw?.documentElement,
                      null,
                      "Template title",
                    )}
                    <Divider />
                  </div>
                )}
              </div>
            </aside>
            {splitter(2, "Resize property settings")}
          </>
        )}
        <main className="live-preview">
          <div className="preview-toolbar">
            <div>
              <strong>Form preview</strong>
              <small>{previewFile}</small>
            </div>
            <div className="preview-controls">
              <Select
                aria-label="Current XML file"
                value={previewFile}
                onChange={(event) => switchFile(event.target.value)}
              >
                {Object.keys(project.files).map((file) => (
                  <option key={file} value={file}>
                    {file}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Content language"
                value={project.locale}
                onChange={(event) =>
                  setProject({ ...project, locale: event.target.value })
                }
              >
                <option value="en">English</option>
                <option value="de">Deutsch</option>
              </Select>
              <button
                type="button"
                className={
                  "data-toggle builder-toolbar-action" +
                  (showData ? " builder-primary" : "")
                }
                aria-pressed={showData}
                aria-controls="preview-form-data"
                onClick={() => setShowData(!showData)}
              >
                <Icon name="su-code" size={14} />
                <span>{showData ? "Hide" : "Inspect"} form data</span>
              </button>
            </div>
          </div>
          <div
            className="native-preview-scroll"
            onDragOver={hoverPreview}
            onDrop={drop}
          >
            <View>
              <div className={formViewStyles.form}>
                {liveResult.error ? (
                  <div className="error-panel" role="alert">
                    <strong>XML needs attention</strong>
                    <p>{liveResult.error}</p>
                    <Button
                      onClick={() => {
                        setProject({ ...project, previewOnly: false });
                        setDrawerOpen(true);
                      }}
                    >
                      Open {project.previewOnly ? "in editor" : "XML editor"}
                    </Button>
                  </div>
                ) : unsupported.length ? (
                  <div role="alert">
                    Unregistered field types: {unsupported.join(", ")}
                  </div>
                ) : (
                  <PreviewBoundary
                    key={
                      JSON.stringify(project.files) +
                      (previewHover?.key || "") +
                      previewFile +
                      previewRevision +
                      project.locale
                    }
                  >
                    <div className="sulu-preview">
                      <SuluPreview
                        schema={liveResult.schema}
                        locale={project.locale}
                        data={data}
                        onData={previewHover ? () => {} : setData}
                        onFieldFocus={focusPreviewField}
                      />
                    </div>
                  </PreviewBoundary>
                )}
                {showData && (
                  <pre className="form-data" id="preview-form-data">
                    {JSON.stringify(data, null, 2)}
                  </pre>
                )}
              </div>
            </View>
          </div>
        </main>
      </div>
      {!project.previewOnly && drawerOpen && (
        <section
          className="xml-drawer"
          style={{ height: drawerHeight }}
          aria-label="XML and project files"
        >
          <div
            className="drawer-splitter"
            role="separator"
            tabIndex={0}
            aria-label="Resize XML drawer"
            aria-orientation="horizontal"
            aria-valuemin={180}
            aria-valuemax={Math.floor(window.innerHeight * 0.6)}
            aria-valuenow={drawerHeight}
            onPointerDown={(event) => {
              event.preventDefault();
              const start = event.clientY,
                height = drawerHeight;
              const move = (e) =>
                setDrawerHeight(
                  Math.max(
                    180,
                    Math.min(
                      window.innerHeight * 0.6,
                      height + start - e.clientY,
                    ),
                  ),
                );
              const stop = () => {
                window.removeEventListener("pointermove", move);
                window.removeEventListener("pointerup", stop);
              };
              window.addEventListener("pointermove", move);
              window.addEventListener("pointerup", stop);
            }}
            onKeyDown={(event) => {
              if (["ArrowUp", "ArrowDown"].includes(event.key)) {
                event.preventDefault();
                setDrawerHeight((height) =>
                  Math.max(
                    180,
                    Math.min(
                      window.innerHeight * 0.6,
                      height + (event.key === "ArrowUp" ? 20 : -20),
                    ),
                  ),
                );
              }
            }}
          >
            <Divider />
          </div>
          <div className="drawer-heading">
            <strong>XML & Files</strong>
            <span>{project.active}</span>
            <Button
              aria-label="Close XML and files"
              onClick={() => setDrawerOpen(false)}
            >
              <Icon name="su-times" size={14} />
            </Button>
          </div>
          <div className="drawer-body">
            <aside className={"drawer-files " + surfaces.card}>
              {" "}
              <div className="aside-heading">
                <span>PROJECT FILES</span>
                <div>
                  <Button
                    title="Import XML or project"
                    aria-label="Import files"
                    onClick={() => fileInput.current.click()}
                  >
                    <Icon name="upload" size={15} />
                  </Button>
                  <Button
                    title="Add XML file"
                    aria-label="Add XML file"
                    onClick={() => {
                      setNewName("includes/new.xml");
                      setDialogError("");
                      setDialog("file");
                    }}
                  >
                    <Icon name="plus" size={17} />
                  </Button>
                </div>
              </div>
              <Button
                className="import-folder"
                onClick={() => directoryInput.current.click()}
              >
                <Icon name="folder" size={13} /> Import a folder
              </Button>
              <div className="file-list">
                {Object.keys(project.files).map((file) => (
                  <Button
                    key={file}
                    title={file}
                    className={
                      file === project.active ? "file-link active" : "file-link"
                    }
                    onClick={() => switchFile(file)}
                  >
                    <Icon name="file" size={16} />
                    <span>
                      <small>
                        {file.includes("/")
                          ? file.split("/").slice(0, -1).join("/") + "/"
                          : ""}
                      </small>
                      {file.split("/").pop()}
                    </span>
                    {file === project.active && (
                      <span className="file-active" />
                    )}
                  </Button>
                ))}
              </div>
              <div className="file-management">
                <Button
                  onClick={() => {
                    setNewName(project.active);
                    setDialogError("");
                    setDialog("rename");
                  }}
                >
                  Rename file
                </Button>
                <Button
                  className="delete-button"
                  onClick={() => {
                    if (Object.keys(project.files).length === 1) {
                      setNotice("Keep at least one project file.");
                      return;
                    }
                    setDialog("delete");
                  }}
                >
                  Delete file
                </Button>
              </div>
              <Button onClick={exportFile}>Download XML</Button>
            </aside>
            <div className="drawer-editor">
              <div className="source-heading">
                <strong>{project.active}</strong>
                <Button
                  onClick={() => {
                    try {
                      updateXml(formatXml(source));
                    } catch (error) {
                      setNotice(error.message);
                    }
                  }}
                >
                  Format XML
                </Button>
              </div>
              <XmlEditor
                value={source}
                onChange={(xml) => {
                  setSelected(null);
                  updateXml(xml);
                }}
              />
            </div>
          </div>
        </section>
      )}
      <footer className="statusbar">
        <span>
          <Icon name={structureResult.error ? "code" : "check"} size={14} />
          {structureResult.error ? "XML needs attention" : "XML parsed"} ·{" "}
          {project.active}
        </span>
        <span>{Object.keys(project.files).length} files · Sulu 3.0.11</span>
      </footer>
      <Snackbar
        message={notice}
        actions={
          notice === "New project started. Undo restores your previous project."
            ? [
                {
                  label: "Undo",
                  onClick: () => {
                    undo();
                    setNotice("");
                  },
                },
              ]
            : []
        }
        type="info"
        skin="floating"
        visible={!!notice}
        onCloseClick={() => setNotice("")}
      />
      {!project.previewOnly && tourOpen && (
        <Walkthrough
          onClose={() => setTourOpen(false)}
          onStep={(step) => {
            if (step === 1 && raw) {
              const first = elements(
                child(raw.documentElement, "properties"),
              ).find((n) =>
                ["property", "block", "section"].includes(n.localName),
              );
              if (first) setSelected(nodePath(first));
            }
          }}
        />
      )}
      {dialog && (
        <Modal
          title={
            dialog === "param"
              ? "Add parameter"
              : dialog === "file"
                ? "Create XML file"
                : dialog === "extract"
                  ? "Convert to global type"
                  : dialog === "type"
                    ? "Add block type"
                    : dialog === "rename"
                      ? "Rename XML file"
                      : dialog === "delete"
                        ? "Delete XML file"
                        : dialog === "share"
                          ? "Share template"
                          : "Template builder guide"
          }
          onClose={() => setDialog(null)}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              dialog === "file"
                ? "Create XML file"
                : dialog === "share"
                  ? "Share template"
                  : "Studio guide"
            }
          >
            {dialog === "delete" ? (
              <>
                <p>
                  Delete {project.active} from this project? Includes or global
                  block references to this file will need updating. You can undo
                  this change.
                </p>
                <footer>
                  <Button onClick={() => setDialog(null)}>Cancel</Button>
                  <Button
                    className="primary"
                    onClick={() => {
                      const files = { ...project.files };
                      delete files[project.active];
                      commit({
                        ...project,
                        files,
                        active: Object.keys(files)[0],
                      });
                      setSelected(null);
                      setDialog(null);
                    }}
                  >
                    Delete file
                  </Button>
                </footer>
              </>
            ) : ["file", "rename", "type", "param", "extract"].includes(
                dialog,
              ) ? (
              <form onSubmit={createFile}>
                <p>
                  {dialog === "extract"
                    ? "Create blocks/<name>.xml and replace this local type with a global reference. Existing metadata and fields are kept."
                    : dialog === "type"
                      ? "Add a local type, then drop fields into its properties."
                      : "Use folders to organize includes and global block types."}
                </p>
                <Label>
                  {dialog === "param"
                    ? "Parameter name"
                    : dialog === "extract"
                      ? "Global type name"
                      : dialog === "type"
                        ? "Type name"
                        : "File path"}
                  <Input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="includes/seo.xml"
                  />
                </Label>
                {dialogError && (
                  <p role="alert" className="dialog-error">
                    {dialogError}
                  </p>
                )}
                <footer>
                  <Button type="button" onClick={() => setDialog(null)}>
                    Cancel
                  </Button>
                  <Button className="primary">
                    {dialog === "param"
                      ? "Add parameter"
                      : dialog === "extract"
                        ? "Convert type"
                        : dialog === "type"
                          ? "Add type"
                          : dialog === "rename"
                            ? "Rename file"
                            : "Create file"}
                  </Button>
                </footer>
              </form>
            ) : dialog === "share" ? (
              <>
                <p>
                  All {Object.keys(project.files).length} XML files and form
                  data, including added blocks, travel in the URL fragment. No
                  upload, account, or server needed.
                </p>
                <Label className="checkbox-setting">
                  <span>
                    Form preview only
                    <small>
                      Hide the field library, structure and settings.
                    </small>
                  </span>
                  <Input
                    type="checkbox"
                    checked={sharePreviewOnly}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      try {
                        const link = createShareLink(checked);
                        setSharePreviewOnly(checked);
                        setShareLink(link);
                        setNotice(
                          "Link updated. Use Copy link to share this view.",
                        );
                      } catch (error) {
                        setNotice(error.message);
                      }
                    }}
                  />
                </Label>
                <Label>
                  Share link
                  <Input
                    readOnly
                    value={shareLink}
                    onFocus={(e) => e.target.select()}
                  />
                </Label>
                <p className="setting-hint">
                  Anyone with the link can open and edit a copy. Uploaded media
                  files are not included. Long projects may exceed some apps’
                  URL limits; export the project as JSON in that case.
                </p>
                <footer>
                  <Button
                    onClick={() => {
                      navigator.clipboard
                        .writeText(shareLink)
                        .then(() => setNotice("Link copied."))
                        .catch(() =>
                          setNotice("Select and copy the share link above."),
                        );
                    }}
                  >
                    Copy link
                  </Button>
                  <Button className="primary" onClick={() => setDialog(null)}>
                    Done
                  </Button>
                </footer>
              </>
            ) : (
              <>
                <p>
                  Design Sulu templates with native JavaScript form components.
                  Everything runs in this browser.
                </p>
                <ul className="guide-list">
                  <li>
                    <strong>Compose.</strong> Click or drag fields into the
                    canvas. Drop inside a section to nest them. Drag existing
                    fields to reorder.
                  </li>
                  <li>
                    <strong>Edit.</strong> Use the inspector for common
                    settings, or XML for complete control over types, tags,
                    params, and multilingual metadata.
                  </li>
                  <li>
                    <strong>Reuse.</strong> Import XML files with their relative
                    paths, or create files in the explorer. Includes support
                    namespace-aware XPointer expressions. Global blocks use{" "}
                    <code>&lt;type ref="text"/&gt;</code>.
                  </li>
                  <li>
                    <strong>Try.</strong> Form preview uses Sulu’s
                    MemoryFormStore. Blocks and image maps have their native
                    editors. Media comes from a browser-local library.
                  </li>
                  <li>
                    <strong>Keep.</strong> Every project edit updates the URL
                    fragment automatically. Bookmark or copy the URL, download
                    XML, or export the whole project as JSON. No project data is
                    saved in browser storage.
                  </li>
                </ul>
                <p className="setting-hint">
                  XML is parsed locally; this is not PHP/XSD validation. Custom
                  types and types that query a CMS need JavaScript registration
                  and local data adapters. No Symfony application is running.
                </p>
                <footer>
                  <Button
                    onClick={() => {
                      setDialog(null);
                      fileInput.current.click();
                    }}
                  >
                    Import a project
                  </Button>
                  <Button
                    className="primary"
                    onClick={() => {
                      setDialog(null);
                      setTourOpen(true);
                    }}
                  >
                    Start walkthrough
                  </Button>
                </footer>
              </>
            )}
          </section>
        </Modal>
      )}
    </div>
  );
}
