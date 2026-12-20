import { Fragment, type CSSProperties } from "react";

/**
 * Splits a heading into words, each in its own mask, so CSS can raise them
 * one after another from just under the line (see "v24 Text" in landing.css).
 * `start` carries the word count on across pieces of one heading. The split
 * copy is for the eye only: put the full sentence on the heading as
 * aria-label and wrap the words in aria-hidden.
 */
export function Words({ text, start = 0 }: { text: string; start?: number }) {
  return (
    <>
      {text.split(" ").map((word, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <span className="sw">
            <span className="sw-i" style={{ "--w": start + i } as CSSProperties}>
              {word}
            </span>
          </span>
        </Fragment>
      ))}
    </>
  );
}

export function wordCount(text: string) {
  return text.split(" ").length;
}
