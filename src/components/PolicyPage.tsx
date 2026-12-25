import Link from "next/link";
import type { ReactNode } from "react";

export type PolicySection = { id: string; heading: string; body: ReactNode };

/**
 * A plain page of short sections under the help desk's purple head: the privacy, terms, returns, contact and
 * account pages share it. Each section is a heading and a few lines, nothing more.
 */
export function PolicyPage({ eyebrow, title, lead, sections, children }: {
  eyebrow: string;
  title: ReactNode;
  lead: string;
  sections?: PolicySection[];
  children?: ReactNode;
}) {
  return (
    <main className="help-page hp policy-page wrap">
      <Link className="col-back" href="/">← Home</Link>
      <header className="hp-hero">
        <p className="hp-eyebrow">{eyebrow}</p>
        <h1 className="hp-title">{title}</h1>
        <p className="hp-lead">{lead}</p>
      </header>
      {children}
      {sections && sections.length > 0 && (
        <div className="policy-sections">
          {sections.map((s) => (
            <section key={s.id} className="policy-section" id={s.id} aria-labelledby={`h-${s.id}`}>
              <h2 id={`h-${s.id}`}>{s.heading}</h2>
              <div className="policy-body">{s.body}</div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
