import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import { Words, wordCount } from "./Words";

export type Fact = { v: string; k: string };

/**
 * A short accent tick, a two-tone heading and an optional link (Mintlify-style
 * section opener). Paragraph and facts stay optional. On first view
 * the heading leads and the rest follow (see .sh in landing.css).
 */
export function SectionHead({
  id,
  title,
  dim,
  text,
  link,
  facts,
  wide = false,
  className = "",
}: {
  id: string;
  title: ReactNode;
  dim?: ReactNode;
  text?: ReactNode;
  link?: { href: string; label: string };
  facts?: Fact[];
  wide?: boolean;
  className?: string;
}) {
  return (
    <Reveal className={`lp-head sh${wide ? " lp-head-wide" : ""} ${className}`} threshold={0.25}>
      <span className="sh-tick" aria-hidden="true" />
      {typeof title === "string" && (dim === undefined || typeof dim === "string") ? (
        // Plain strings: the words rise one after another. The heading keeps
        // its full text as its name; the split copy is hidden from readers.
        <h2 id={id} className="lp-h2 sh-lead" aria-label={dim ? `${title} ${dim}` : title}>
          <span aria-hidden="true" className="sh-words">
            <Words text={title} />
            {dim && (
              <>
                {" "}
                <span className="dim">
                  <Words text={dim} start={wordCount(title)} />
                </span>
              </>
            )}
          </span>
        </h2>
      ) : (
        <h2 id={id} className="lp-h2 sh-lead">
          {title} {dim && <span className="dim">{dim}</span>}
        </h2>
      )}
      {text && <p className="lp-p sh-text">{text}</p>}
      {link &&
        (link.href.startsWith("#") ? (
          <a href={link.href} className="lp-more sh-link">
            {link.label} <span aria-hidden="true">›</span>
          </a>
        ) : (
          <Link href={link.href} className="lp-more sh-link">
            {link.label} <span aria-hidden="true">›</span>
          </Link>
        ))}
      {facts && (
        <dl className="lp-facts sh-facts">
          {facts.map((f) => (
            <div key={f.k}>
              <dt>{f.k}</dt>
              <dd className="num">{f.v}</dd>
            </div>
          ))}
        </dl>
      )}
    </Reveal>
  );
}
