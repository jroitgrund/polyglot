import type { ReactNode } from "react";
import "./screens.css";

/** The layout parts that every screen shares. */
export function Screen({ children }: Readonly<{ children: ReactNode }>) {
  return <main className="scr-screen">{children}</main>;
}

export function Content({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="scr-content">{children}</div>;
}

export function Title({ title, subtitle }: Readonly<{ title: string; subtitle?: string }>) {
  return (
    <div>
      <h1 className="scr-title">{title}</h1>
      {subtitle === undefined ? undefined : <p className="scr-subtitle">{subtitle}</p>}
    </div>
  );
}

/** The mark and the wordmark at the top of the deck list, and the download of a new build. */
export function Masthead({ updating }: Readonly<{ updating: boolean }>) {
  return (
    <header className="scr-masthead">
      <img className="scr-masthead-mark" src="/favicon.svg" alt="" />
      <h1 className="scr-wordmark">Polyglot</h1>
      {updating ? (
        <output className="scr-updating">
          <span className="scr-spinner" aria-hidden="true" />
          Updating…
        </output>
      ) : undefined}
    </header>
  );
}

export function OfflineNote({ children }: Readonly<{ children: ReactNode }>) {
  return <output className="scr-offline">{children}</output>;
}

export function Section({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section>
      <h2 className="scr-section-title">{title}</h2>
      {children}
    </section>
  );
}

export function Group({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="scr-group">{children}</div>;
}
