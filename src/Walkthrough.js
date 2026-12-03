import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, Icon } from "./ui";

const SEEN = "sulu-template-builder:walkthrough:v1";
export function shouldShowWalkthrough() {
  try {
    return localStorage.getItem(SEEN) !== "1";
  } catch {
    return !location.hash;
  }
}
const steps = [
  {
    targets: [".library", ".structure-pane"],
    icon: "su-arrow-right",
    title: "Drag a field into your template",
    text: "Choose a field in the first column and drop it into Structure in the second. The insertion line shows where it will go. You can also click a field to add it.",
    hint: "Library to Structure",
  },
  {
    targets: [".inspector"],
    icon: "su-pen",
    title: "Make each field your own",
    text: "Select a field in Structure, then edit its title, width, conditions and parameters here. Select options have their own values and translated titles. Click a block type to edit its title and info text.",
    hint: "Select a field, then edit its settings",
  },
  {
    targets: [".live-preview"],
    icon: "su-eye",
    title: "Try the real Sulu form",
    text: "Your form updates as you edit. Try entering content, adding blocks or choosing an image to see how the template feels. Preview content stays separate from your template XML.",
    hint: "Changes appear immediately",
  },
  {
    targets: ['button[aria-label="XML & Files"]'],
    icon: "su-code",
    title: "Work visually or edit the XML",
    text: "XML & Files opens the source editor and file explorer. Create or import multiple XML files, reuse them with xi:include, or extract block types into shared global blocks.",
    hint: "One workspace for all your XML files",
  },
  {
    targets: ['button[aria-label="Share template"]'],
    icon: "su-share",
    title: "Your project travels in the URL",
    text: "The URL fragment keeps your XML and form data, including added blocks. Copy the address or use Share, where Form preview only creates a link without the editing columns. New project gives you a fresh default template with title and URL.",
    hint: "Bookmark the URL to keep your work",
  },
];
export default function Walkthrough({ onClose, onStep }) {
  const [step, setStep] = useState(0);
  const [layout, setLayout] = useState(null);
  const card = useRef();
  const current = steps[step];
  const finish = () => {
    try {
      localStorage.setItem(SEEN, "1");
    } catch {
      /* The guide also works with storage disabled. */
    }
    onClose();
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    const previous = document.activeElement;
    card.current?.querySelector("button")?.focus();
    const keyboard = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finishRef.current();
      }
      if (event.key === "Tab") {
        const buttons = Array.from(
          card.current?.querySelectorAll("button") || [],
        );
        const first = buttons[0],
          last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("keydown", keyboard);
      previous?.isConnected && previous.focus();
    };
  }, []);
  useEffect(() => {
    onStep?.(step);
  }, [step]);
  useLayoutEffect(() => {
    const measure = () => {
      const rectangles = current.targets
        .map((selector) =>
          document.querySelector(selector)?.getBoundingClientRect(),
        )
        .filter(Boolean);
      if (!rectangles.length) return;
      const left = Math.max(4, Math.min(...rectangles.map((r) => r.left)) + 4);
      const top = Math.max(4, Math.min(...rectangles.map((r) => r.top)) + 4);
      const right = Math.min(
        innerWidth - 4,
        Math.max(...rectangles.map((r) => r.right)) - 4,
      );
      const bottom = Math.min(
        innerHeight - 4,
        Math.max(...rectangles.map((r) => r.bottom)) - 4,
      );
      const width = Math.min(340, innerWidth - 32);
      const height = card.current?.offsetHeight || 320;
      let x = right + 18,
        y = top + 24;
      if (x + width > innerWidth - 16) x = left - width - 18;
      if (x < 16) {
        x = Math.max(16, Math.min(innerWidth - width - 16, left));
        y = bottom + 16;
      }
      y = Math.max(16, Math.min(innerHeight - height - 16, y));
      setLayout({
        spotlight: {
          left,
          top,
          width: Math.max(0, right - left),
          height: Math.max(0, bottom - top),
        },
        card: { left: x, top: y, width },
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.documentElement);
    if (card.current) observer.observe(card.current);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [step]);
  return createPortal(
    <div className="walkthrough" role="presentation">
      <div className="walkthrough-spotlight" style={layout?.spotlight} />
      <section
        ref={card}
        className="walkthrough-card"
        style={layout?.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-title"
        aria-describedby="walkthrough-description"
      >
        <header>
          <span>
            GETTING STARTED · {step + 1} / {steps.length}
          </span>
          <button
            type="button"
            className="parameter-remove"
            aria-label="Skip tour"
            onClick={finish}
          >
            <Icon name="su-times" size={14} />
          </button>
        </header>
        <div className="walkthrough-symbol">
          <Icon name={current.icon} size={22} />
        </div>
        <h2 id="walkthrough-title">{current.title}</h2>
        <p id="walkthrough-description">{current.text}</p>
        <p className="walkthrough-hint">{current.hint}</p>
        <footer>
          <Button onClick={step ? () => setStep(step - 1) : finish}>
            {step ? "Back" : "Skip"}
          </Button>
          <Button
            className="primary"
            onClick={
              step === steps.length - 1 ? finish : () => setStep(step + 1)
            }
          >
            {step === steps.length - 1 ? "Start building" : "Next"}
            <Icon name="su-arrow-right" size={12} />
          </Button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
