"use client";

/**
 * The whole of a text that a line has cut short (2026-12-26). A name, an address
 * or a file's name that ends in dots is shown in full under the pointer, once for
 * both apps rather than a `title` remembered in each place - and only where it is
 * really cut, which only the browser knows.
 *
 * It looks through what covers a line (a list's row is one big button), so it asks
 * what stands under the pointer instead of waiting for the text's own events.
 * Reading it needs no pointer: the text itself is whole for a screen reader, and a
 * record's open part and its page show it in full on a phone.
 */

import * as React from "react";
import { createPortal } from "react-dom";

/** How long the pointer rests before the text appears. */
const REST_MS = 220;

interface Shown {
  text: string;
  x: number;
  y: number;
  below: boolean;
}

/** The cut text at a point, if there is one. */
function cutAt(x: number, y: number): HTMLElement | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.title) return null;
    const style = getComputedStyle(el);
    const line = style.textOverflow === "ellipsis" && style.overflowX !== "visible";
    const lines = style.webkitLineClamp !== "none" && style.webkitLineClamp !== "";
    if (!line && !lines) continue;
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) return null;
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)
      return el;
  }
  return null;
}

export function WholeText() {
  const [shown, setShown] = React.useState<Shown | null>(null);

  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let at: HTMLElement | null = null;

    const hide = () => {
      clearTimeout(timer);
      at = null;
      setShown(null);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (at) {
        const box = at.getBoundingClientRect();
        const over =
          e.clientX >= box.left &&
          e.clientX <= box.right &&
          e.clientY >= box.top &&
          e.clientY <= box.bottom;
        if (over) return;
        hide();
      }
      clearTimeout(timer);
      const { clientX, clientY } = e;
      timer = setTimeout(() => {
        const el = cutAt(clientX, clientY);
        const text = el?.textContent?.replace(/\s+/g, " ").trim();
        if (!el || !text) return;
        at = el;
        const box = el.getBoundingClientRect();
        const below = box.top < 80;
        setShown({ text, x: box.left, y: below ? box.bottom : box.top, below });
      }, REST_MS);
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", hide, { passive: true });
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    window.addEventListener("keydown", hide);
    document.documentElement.addEventListener("pointerleave", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", hide);
      window.removeEventListener("scroll", hide, { capture: true });
      window.removeEventListener("keydown", hide);
      document.documentElement.removeEventListener("pointerleave", hide);
    };
  }, []);

  // Kept inside the window: a tip at the right edge moves left by what is over it.
  const keepIn = React.useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const over = el.getBoundingClientRect().right - (window.innerWidth - 8);
    if (over > 0) el.style.marginLeft = `${-over}px`;
  }, []);

  if (!shown) return null;
  return createPortal(
    <div
      key={`${shown.x}:${shown.y}:${shown.text}`}
      ref={keepIn}
      aria-hidden="true"
      className="whole-text"
      data-below={shown.below || undefined}
      style={{ left: shown.x, top: shown.y }}
    >
      {shown.text}
    </div>,
    document.body,
  );
}
