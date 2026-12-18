import type { ReactNode } from "react";

// Small highlighter for the two snippets on the landing page (JSONL and JavaScript).
// One regex, one pass. Not a full parser, just enough to colour keys, strings,
// numbers, keywords, function calls, comments and punctuation.
const TOKEN =
  /(\/\/[^\n]*)|("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|\b(import|from|export|function|const|let|return|if|else|true|false|null|new)\b|\b([A-Za-z_$][\w$]*)(?=\()|([{}[\]():,.;=!<>|&+-]+)/g;

const CLASSES = ["tok-com", "tok-key", "tok-str", "tok-num", "tok-kw", "tok-fn", "tok-punc"];

export function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of code.matchAll(TOKEN)) {
    const start = m.index ?? 0;
    if (start > last) out.push(code.slice(last, start));
    const group = m.slice(1).findIndex((g) => g !== undefined);
    out.push(
      <span key={i++} className={CLASSES[group]}>
        {m[0]}
      </span>,
    );
    last = start + m[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}
