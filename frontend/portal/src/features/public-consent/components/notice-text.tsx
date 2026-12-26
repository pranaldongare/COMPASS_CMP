/**
 * The served notice, laid out to be read.
 *
 * One written with formatting (ADR 0052) is shown with exactly that formatting,
 * and none of what follows applies to it.
 *
 * Any other is stored and hashed as plain text and is shown word for word: nothing is
 * added, left out, reordered or translated here. Two things about it are only how
 * it was typed, and those are what this sets right:
 *
 * - **Its parts.** The console's own pattern opens each paragraph with what it is
 *   about - "Who is asking. …", "How long we keep it. …". Where a notice is written
 *   that way, that opening stands at the left and the rest beside it. Any other
 *   notice is shown in plain paragraphs.
 * - **Its lines.** Text typed at a fixed width breaks in the middle of a sentence.
 *   Such a break flows with the card; one that ends a sentence, or comes before an
 *   item of a list, is kept.
 */
import { LinkedText } from "@/components/data-display/linked-text";
import { cn } from "@/lib/format";
import { RichText } from "@/components/data-display/rich-text";
import { isRich } from "@/lib/rich-text";

/** A short opening that ends like a sentence, with more after it. */
const OPENING = /^([^.:?।\n]{2,36}[.:?।])[ \t]+(?=\S)/;
const SENTENCE_END = /[.:;!?।]\s*$/;
const LIST_ITEM = /^\s*(?:[-*•–]|\d+[.)])\s/;
/** No shorter line was broken for want of room. */
const TYPED_WIDTH = 50;

type Part = { opening?: string; lines: string[] };

export function noticeParts(text: string): {
  title?: string;
  parts: Part[];
  asList: boolean;
} {
  const paragraphs = text.split(/\n[ \t]*\n+/).filter((p) => p.trim());
  // A first line that is no sentence is the notice's own heading.
  const head = paragraphs[0] ?? "";
  const titled =
    paragraphs.length > 1 && !head.trim().includes("\n") && !SENTENCE_END.test(head);
  const parts = (titled ? paragraphs.slice(1) : paragraphs).map(toPart);
  const opened = parts.filter((p) => p.opening).length;
  return {
    title: titled ? head : undefined,
    parts,
    asList: opened > 1 && opened * 2 >= parts.length,
  };
}

function toPart(paragraph: string): Part {
  const lines: string[] = [];
  let before = "";
  for (const line of paragraph.split("\n")) {
    const flows =
      before.length >= TYPED_WIDTH && !SENTENCE_END.test(before) && !LIST_ITEM.test(line);
    if (flows) lines[lines.length - 1] += `\n${line}`;
    else lines.push(line);
    before = line;
  }
  const opening = lines[0]?.match(OPENING);
  if (!opening) return { lines };
  return {
    opening: opening[1],
    lines: [lines[0].slice(opening[0].length), ...lines.slice(1)],
  };
}

export function NoticeText({ text, lang }: { text: string; lang?: string }) {
  if (isRich(text)) return <RichText text={text} lang={lang} className="notice-text" />;
  const { title, parts, asList } = noticeParts(text);
  return (
    <div lang={lang} className={cn("notice-text", asList && "is-list")}>
      {title && <p className="notice-name">{title}</p>}
      {parts.map(({ opening, lines }, i) => (
        <div key={i} className="notice-part">
          {opening && asList && <b>{opening}</b>}
          <div>
            {lines.map((line, n) => (
              <p key={n}>
                <LinkedText
                  text={n === 0 && opening && !asList ? `${opening} ${line}` : line}
                />
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
