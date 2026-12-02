import React from "react";
import Toolbar from "sulu-admin-bundle/components/Toolbar";
import SuluButton from "sulu-admin-bundle/components/Button";
import SuluInput from "sulu-admin-bundle/components/Input";
import SuluSingleSelect from "sulu-admin-bundle/components/SingleSelect";
import SuluIcon from "sulu-admin-bundle/components/Icon";
import { createPortal } from "react-dom";
import cardStyles from "sulu-admin-bundle/components/Card/card.scss";
import fieldStyles from "sulu-admin-bundle/components/Form/field.scss";
import textAreaStyles from "sulu-admin-bundle/components/TextArea/textArea.scss";
import toolbarStyles from "sulu-admin-bundle/components/Toolbar/toolbar.scss";
import "sulu-admin-bundle/containers/Application/global.scss";

// Keep HTML event semantics for the editor while delegating rendering and styling to Sulu.
export function Button({
  children,
  className = "",
  skin,
  title,
  "aria-label": ariaLabel,
  draggable,
  onDragStart,
  ...props
}) {
  const compact =
    /field-select|library-field|file-link|history|nested-add|plain-action|import-folder|data-toggle|block-type-tab/.test(
      className,
    );
  return (
    <SuluButton
      {...props}
      type={props.type || (props.onClick ? "button" : "submit")}
      className={className}
      active={/\b(active|selected)\b/.test(className)}
      skin={
        skin ||
        (/\b(primary|share-button)\b/.test(className)
          ? "primary"
          : compact
            ? "icon"
            : "text")
      }
      buttonRef={(node) => {
        if (!node) return;
        if (title) node.title = title;
        if (ariaLabel) node.setAttribute("aria-label", ariaLabel);
        if (draggable) node.draggable = true;
        node.ondragstart = onDragStart || null;
      }}
    >
      {children}
    </SuluButton>
  );
}
export const Input = React.forwardRef(function Input(
  { onChange, "aria-label": ariaLabel, readOnly, hidden, type, ...props },
  ref,
) {
  if (hidden || type === "file" || type === "checkbox")
    return (
      <input
        {...props}
        ref={ref}
        type={type}
        hidden={hidden}
        aria-label={ariaLabel}
        onChange={onChange}
      />
    );
  return (
    <SuluInput
      {...props}
      type={type || "text"}
      value={props.value ?? ""}
      onChange={(_, event) => onChange?.(event)}
      inputRef={(node) => {
        if (!node) return;
        if (ariaLabel) node.setAttribute("aria-label", ariaLabel);
        node.readOnly = !!readOnly;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
    />
  );
});
export function Select({ children, value, onChange, "aria-label": ariaLabel }) {
  return (
    <span className="native-select" role="group" aria-label={ariaLabel}>
      <SuluSingleSelect
        value={String(value)}
        onChange={(next) => onChange({ target: { value: String(next) } })}
      >
        {React.Children.map(
          children,
          (option) =>
            option && (
              <SuluSingleSelect.Option
                value={String(option.props.value ?? option.props.children)}
              >
                {option.props.children}
              </SuluSingleSelect.Option>
            ),
        )}
      </SuluSingleSelect>
    </span>
  );
}
export function TextArea(props) {
  return (
    <textarea
      {...props}
      className={[textAreaStyles.textArea, props.className]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
export function Label({ children, ...props }) {
  return (
    <label
      {...props}
      className={[fieldStyles.label, props.className].filter(Boolean).join(" ")}
    >
      {children}
    </label>
  );
}
export function Modal({ children, title, onClose }) {
  const dialog = React.useRef();
  React.useEffect(() => {
    const previous = document.activeElement;
    const focus = requestAnimationFrame(() =>
      dialog.current
        ?.querySelector('input:not([type="hidden"]),textarea,button')
        ?.focus(),
    );
    const handle = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
      if (event.key === "Tab") {
        const items = Array.from(
          dialog.current.querySelectorAll(
            'button:not(:disabled),input:not([type="hidden"]),textarea,a[href]',
          ),
        );
        const first = items[0],
          last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handle);
    return () => {
      cancelAnimationFrame(focus);
      document.removeEventListener("keydown", handle);
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return createPortal(
    <div
      className="studio-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="studio-dialog" ref={dialog}>
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            className="dialog-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <SuluIcon name="su-times" />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}
export function ListRow({
  label,
  description,
  icon,
  active,
  hasChildren,
  className = "",
  ...props
}) {
  return (
    <button
      type="button"
      {...props}
      className={"studio-list-row " + className + (active ? " is-active" : "")}
      aria-pressed={active}
    >
      <span className="row-icon">{icon}</span>
      <span className="row-copy">
        <span>{label}</span>
        {description && <small>{description}</small>}
      </span>
      {hasChildren && <SuluIcon name="su-angle-down" />}
    </button>
  );
}
export const surfaces = { card: cardStyles.card, light: toolbarStyles.light };
const icons = {
  plus: "su-plus",
  code: "fa-code",
  eye: "su-eye",
  share: "su-share",
  download: "su-download",
  file: "su-code",
  search: "su-search",
  undo: "fa-undo",
  redo: "fa-redo",
  trash: "su-trash-alt",
  chevron: "su-angle-right",
  grid: "su-th-large",
  check: "su-check",
  folder: "su-folder",
  upload: "su-upload",
  mobile: "fa-mobile-alt",
  desktop: "fa-desktop",
  help: "fa-question-circle",
};
export function Icon({ name, size = 18 }) {
  return <SuluIcon name={icons[name] || name} style={{ fontSize: size }} />;
}
export function TypeIcon({ type }) {
  const types = {
    text_line: "fa-font",
    text_area: "su-align-left",
    text_editor: "su-align-justify",
    number: "fa-hashtag",
    checkbox: "su-check",
    single_select: "su-caret-down",
    select: "su-list-check",
    date: "su-calendar",
    time: "su-clock",
    datetime: "su-calendar",
    color: "fa-palette",
    email: "su-envelope",
    phone: "su-phone",
    url: "su-link",
    resource_locator: "su-link",
    block: "su-th-large",
    global_block: "su-th-large",
    section: "su-th-list",
    include: "su-code",
    image_map: "su-map-pin",
    smart_content: "su-filter",
  };
  const name =
    types[type] ||
    (type.includes("media")
      ? "su-image"
      : type.includes("tag")
        ? "su-tag"
        : type.includes("category")
          ? "su-folder"
          : type.includes("contact")
            ? "su-user"
            : type.includes("selection")
              ? "su-list-ul"
              : "su-file-word");
  return <SuluIcon name={name} />;
}

export function ToolbarAction(props) {
  const [narrow, setNarrow] = React.useState(
    () => window.matchMedia("(max-width: 650px)").matches,
  );
  React.useEffect(() => {
    const media = window.matchMedia("(max-width: 650px)");
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  if (
    narrow &&
    ["Undo", "Redo", "Guide", "Export project"].includes(props.label)
  )
    return null;
  return (
    <Toolbar.Button
      {...props}
      showText={props.showText ?? !narrow}
      buttonRef={(node) => {
        if (node && props.label) node.setAttribute("aria-label", props.label);
      }}
    />
  );
}
