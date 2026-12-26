/**
 * The documents that go out with a response or a refusal (2026-11-12): an
 * extract a holder returned, a corrected document, the letter a refusal
 * rests on.
 *
 * A button that reads as one. The browser's own "Choose files" was a small
 * grey control under the response, and the officer did not see that a file
 * could go with it. What the server would refuse - too large, a kind it does
 * not take - is said here, before anything is sent; a file chosen in error
 * comes off the list.
 */
"use client";

import { Paperclip, Upload, X } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/primitives";
import { formatBytes } from "@/lib/format";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.csv,.txt";
const MAX_BYTES = 25 * 1024 * 1024;
const TYPES = ACCEPT.split(",");

export function ReleaseFiles({
  label,
  hint,
  files,
  onChange,
}: {
  label: string;
  hint: string;
  files: File[];
  onChange: (next: File[]) => void;
}) {
  const id = React.useId();
  const input = React.useRef<HTMLInputElement>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [over, setOver] = React.useState(false);

  function add(chosen: FileList | null) {
    if (!chosen) return;
    const next = [...files];
    const refused: string[] = [];
    for (const file of Array.from(chosen)) {
      const name = file.name.toLowerCase();
      if (!TYPES.some((ext) => name.endsWith(ext)))
        refused.push(`${file.name} is not a PDF, image, CSV or text file`);
      else if (file.size === 0) refused.push(`${file.name} is empty`);
      else if (file.size > MAX_BYTES)
        refused.push(`${file.name} is ${formatBytes(file.size)}; the limit is 25 MB`);
      else if (!next.some((o) => o.name === file.name && o.size === file.size)) next.push(file);
    }
    setProblem(refused.length ? `${refused.join(". ")}.` : null);
    onChange(next);
    // The same file chosen again after being taken off is a choice too.
    if (input.current) input.current.value = "";
  }

  return (
    <div className="field is-full">
      <p id={`${id}-label`} className="field-label">
        {label}
      </p>
      {/* The button is the way in by keyboard; the box around it takes a drop. */}
      <div
        className="drop"
        data-over={over || undefined}
        data-invalid={problem ? "" : undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
      >
        <span aria-hidden="true" className="form-disc">
          <Upload />
        </span>
        <span className="drop-words">
          <button
            type="button"
            className="drop-name"
            aria-describedby={`${id}-hint`}
            onClick={() => input.current?.click()}
          >
            {files.length ? "Attach more files" : "Attach files"}
          </button>
          <span aria-hidden="true" className="drop-note">
            or drop them here
          </span>
        </span>
      </div>
      <input
        ref={input}
        id={id}
        type="file"
        multiple
        accept={`${ACCEPT},application/pdf,image/png,image/jpeg,text/csv,text/plain`}
        className="sr-only"
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
        onChange={(e) => add(e.target.files)}
        tabIndex={-1}
      />
      <p id={`${id}-hint`} className="field-hint">
        {hint}
      </p>
      {problem && (
        <p role="alert" className="field-error">
          {problem}
        </p>
      )}
      {files.length > 0 && (
        <ul className="kept mt-2.5" aria-labelledby={`${id}-label`}>
          {files.map((file) => (
            <li key={`${file.name}-${file.size}`}>
              <span aria-hidden="true" className="form-disc is-small">
                <Paperclip />
              </span>
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-text-muted">{formatBytes(file.size)}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Remove ${file.name}`}
                onClick={() => onChange(files.filter((o) => o !== file))}
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
