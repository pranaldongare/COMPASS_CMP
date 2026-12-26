/** What the editor can hold (ADR 0052): the API's two profiles, as schemas. */
import { Extension, type Extensions } from "@tiptap/core";
import Highlight from "@tiptap/extension-highlight";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import StarterKit from "@tiptap/starter-kit";

export type Profile = "full" | "light";

export const MAX_INDENT = 6;

/** Alignment and indent, as attributes the stored text keeps - not styles. */
const Layout = Extension.create({
  name: "layout",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          align: {
            default: null,
            parseHTML: (el) => {
              const said = el.getAttribute("data-align");
              return said && /^(center|right|justify)$/.test(said) ? said : null;
            },
            renderHTML: ({ align }) => (align ? { "data-align": align } : {}),
          },
          indent: {
            default: 0,
            parseHTML: (el) =>
              Math.min(
                MAX_INDENT,
                Math.max(0, Number(el.getAttribute("data-indent")) || 0),
              ),
            renderHTML: ({ indent }) => (indent ? { "data-indent": indent } : {}),
          },
        },
      },
    ];
  },
});

const MARKERS: Record<string, string> = {
  a: "lower-alpha",
  A: "upper-alpha",
  i: "lower-roman",
  I: "upper-roman",
};

/** The lettering of a list, as a style: `type` alone is undone by the
 *  stylesheet's own `ol`, and a selector on it cannot tell "a" from "A". The
 *  API keeps `type` and drops the style. */
const Lettering = Extension.create({
  name: "lettering",
  addGlobalAttributes() {
    return [
      {
        types: ["orderedList"],
        attributes: {
          lettering: {
            default: null,
            parseHTML: () => null,
            renderHTML: ({ type }) => {
              const marker = MARKERS[String(type)];
              return marker ? { style: `list-style-type: ${marker}` } : {};
            },
          },
        },
      },
    ];
  },
});

export function extensions(profile: Profile): Extensions {
  const light = profile === "light";
  const kit = StarterKit.configure({
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    heading: light ? false : { levels: [1, 2, 3] },
    strike: light ? false : {},
    link: light
      ? false
      : {
          openOnClick: false,
          autolink: false,
          defaultProtocol: "https",
          protocols: ["http", "https", "mailto"],
        },
  });
  if (light) return [kit, Lettering];
  return [
    kit,
    Lettering,
    Layout,
    Highlight,
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
  ];
}
