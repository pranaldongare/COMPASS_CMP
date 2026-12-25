/**
 * The note over a mark: its number, and its name under it. It is drawn by the
 * chart, not by the mark, and stays within the chart at either edge.
 */
"use client";

import * as React from "react";

import { TIP } from "@/components/charts/panel";

interface Tip {
  /** Along the chart, from nought to one. */
  x: number;
  /** Down the chart, in pixels. */
  y: number;
  value: string;
  name: string;
}

export function useTip() {
  const host = React.useRef<HTMLDivElement>(null);
  const [tip, setTip] = React.useState<Tip | null>(null);

  function show(mark: Element, value: string, name: string) {
    const frame = host.current?.getBoundingClientRect();
    if (!frame) return;
    const box = mark.getBoundingClientRect();
    const x = (box.left + box.width / 2 - frame.left) / frame.width;
    setTip({ x: Math.max(0, Math.min(1, x)), y: box.top - frame.top, value, name });
  }

  /** For a mark: the note on hover, and on focus where it can have it. */
  const on = (value: string, name: string, heard?: (inside: boolean) => void) => {
    const enter = (e: React.PointerEvent | React.FocusEvent) => {
      show(e.currentTarget, value, name);
      heard?.(true);
    };
    const leave = () => {
      setTip(null);
      heard?.(false);
    };
    return { onPointerEnter: enter, onPointerLeave: leave, onFocus: enter, onBlur: leave };
  };

  const note = tip && (
    <span
      aria-hidden="true"
      className={TIP}
      style={{
        top: tip.y - 6,
        left: `${tip.x * 100}%`,
        transform: `translate(${-tip.x * 100}%, -100%)`,
      }}
    >
      <span className="block font-bold text-text">{tip.value}</span>
      <span className="block text-text-muted">{tip.name}</span>
    </span>
  );
  return { host, on, note };
}
