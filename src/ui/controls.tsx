import type { ReactNode } from "react";
import "./controls.css";
import { ChevronLeftIcon, CloseIcon } from "./icons.tsx";

/** Children go on the leading side, the title in the middle. */
export function TopBar({ title, children }: Readonly<{ title?: string; children?: ReactNode }>) {
  return (
    <header className="ctl-top-bar">
      <div>{children}</div>
      <div className="ctl-top-title">{title}</div>
      <div />
    </header>
  );
}

export function BackButton({ label, onClick }: Readonly<{ label: string; onClick: () => void }>) {
  return (
    <button type="button" className="ctl-icon-button" aria-label={label} onClick={onClick}>
      <ChevronLeftIcon />
    </button>
  );
}

export function CloseButton({ label, onClick }: Readonly<{ label: string; onClick: () => void }>) {
  return (
    <button type="button" className="ctl-icon-button" aria-label={label} onClick={onClick}>
      <CloseIcon />
    </button>
  );
}

export type ButtonVariant = "primary" | "secondary" | "forgot" | "remembered";

export function Button({
  variant,
  onClick,
  disabled = false,
  describedBy,
  children,
}: Readonly<{
  variant: ButtonVariant;
  onClick: () => void;
  disabled?: boolean;
  /** The ID of the text that explains the button. */
  describedBy?: string | undefined;
  children: ReactNode;
}>) {
  return (
    <button
      type="button"
      className={`ctl-button ctl-${variant}`}
      disabled={disabled}
      aria-describedby={describedBy}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** The thumb-reach buttons at the bottom of a screen. */
export function ActionBar({ children }: Readonly<{ children: ReactNode }>) {
  return <footer className="ctl-action-bar">{children}</footer>;
}
