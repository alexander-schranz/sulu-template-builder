import React, { useEffect, useRef, useState } from "react";
import { Input, Label } from "./ui";
import { completionToken } from "./conditions.cjs";

function valueSummary(values) {
  if (!values.length) return "No preview value yet";
  const distinct = [...new Set(values.map((value) => JSON.stringify(value)))];
  const text = distinct.slice(0, 3).join(", ");
  return text.length > 80 ? text.slice(0, 77) + "…" : text;
}

export default function ConditionInput({
  id,
  label,
  value,
  onChange,
  suggestions,
  section,
}) {
  const input = useRef();
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState(value.length);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const token = completionToken(value, caret);
  const matches = token
    ? suggestions
        .filter(
          (item) =>
            item.path.toLowerCase().startsWith(token.text.toLowerCase()) &&
            item.path !== token.text,
        )
        .slice(0, 12)
    : [];
  const open = focused && !dismissed && matches.length > 0;
  const selectedIndex = Math.min(active, Math.max(0, matches.length - 1));

  function choose(item) {
    const next =
      value.slice(0, token.start) + item.path + value.slice(token.end);
    const position = token.start + item.path.length;
    onChange(next);
    setCaret(position);
    setDismissed(true);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(position, position);
    });
  }
  function updateCaret(event) {
    setCaret(event.target.selectionStart);
    setActive(0);
    setDismissed(false);
  }
  useEffect(() => {
    const element = input.current;
    element.setAttribute("role", "combobox");
    element.setAttribute("aria-autocomplete", "list");
    element.setAttribute("aria-expanded", String(open));
    element.setAttribute("aria-controls", id + "-suggestions");
    element.setAttribute("aria-describedby", id + "-hint");
    if (open)
      element.setAttribute(
        "aria-activedescendant",
        `${id}-option-${selectedIndex}`,
      );
    else element.removeAttribute("aria-activedescendant");
    const keydown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setDismissed(true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!open) {
          setDismissed(false);
          setActive(0);
        } else
          setActive(
            (selectedIndex +
              (event.key === "ArrowDown" ? 1 : -1) +
              matches.length) %
              matches.length,
          );
      } else if (open && event.key === "Enter") {
        event.preventDefault();
        choose(matches[selectedIndex]);
      } else if (event.key === " " && event.ctrlKey) {
        event.preventDefault();
        setDismissed(false);
      }
    };
    element.addEventListener("keydown", keydown);
    element.addEventListener("click", updateCaret);
    element.addEventListener("keyup", updateSelection);
    function updateSelection(event) {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
        updateCaret(event);
    }
    return () => {
      element.removeEventListener("keydown", keydown);
      element.removeEventListener("click", updateCaret);
      element.removeEventListener("keyup", updateSelection);
    };
  });

  return (
    <div className="condition-editor">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        ref={input}
        autocomplete="off"
        value={value}
        placeholder="Start typing a field or __parent"
        onFocus={(event) => {
          setFocused(true);
          updateCaret(event);
        }}
        onBlur={() => setFocused(false)}
        onChange={(event) => {
          updateCaret(event);
          onChange(event.target.value);
        }}
      />
      {open && (
        <ul
          id={id + "-suggestions"}
          role="listbox"
          aria-label={label + " suggestions"}
          className="condition-suggestions"
        >
          {matches.map((item, index) => (
            <li
              key={item.path}
              role="option"
              id={`${id}-option-${index}`}
              aria-selected={index === selectedIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(item)}
            >
              <code>{item.path}</code>
              <small>
                {item.scope} · {item.type}
              </small>
              <small className="condition-value">
                {valueSummary(item.values)}
              </small>
            </li>
          ))}
        </ul>
      )}
      <small id={id + "-hint"} className="condition-hint">
        {section
          ? "Sections use root data, including __parent. Sections do not create a data namespace."
          : "Root fields are available directly. Inside blocks, use __parent for siblings and __parent.__parent for the enclosing block."}{" "}
        ↑ ↓ to choose, Enter to insert, Esc to dismiss.
      </small>
    </div>
  );
}
