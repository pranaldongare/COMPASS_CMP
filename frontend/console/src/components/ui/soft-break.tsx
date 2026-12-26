/**
 * Where a long address may break. A browser finds no place to break in
 * "ayesha.deshpande@participants.example" and cuts it inside a word; here it
 * breaks before the @, after a slash and after an underscore.
 */
import * as React from "react";

/** The same words, with places to break in one that is an address or a path. */
export function softBreak(value: React.ReactNode): React.ReactNode {
  if (typeof value !== "string" || /\s/.test(value) || !/[@/_]/.test(value)) return value;
  return value.split(/(?=@)|(?<=[/_])/).map((part, i) => (
    <React.Fragment key={i}>
      {i > 0 && <wbr />}
      {part}
    </React.Fragment>
  ));
}
