/** Writing in a formatted text box from a test: jsdom has no caret to type
 *  with, so the words arrive as a paste does. */
import { act, fireEvent } from "@testing-library/react";

export function pasteInto(box: HTMLElement, data: { text?: string; html?: string }) {
  act(() => {
    fireEvent.focus(box);
    fireEvent.paste(box, {
      clipboardData: {
        getData: (type: string) =>
          type === "text/html"
            ? (data.html ?? "")
            : type.startsWith("text")
              ? (data.text ?? "")
              : "",
        types: ["text/plain", "text/html"],
        files: [],
        items: [],
      },
    });
  });
}
