/** How large a chart's frame is, in pixels, for one laid out by its size. */
"use client";

import * as React from "react";

export function useSize(host: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    const frame = host.current;
    if (!frame) return;
    const seen = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    seen.observe(frame);
    return () => seen.disconnect();
  }, [host]);
  return size;
}
