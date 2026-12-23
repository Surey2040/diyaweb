"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { CrossIcon } from "./icons";

/** A side panel. The browser's own dialog keeps the keyboard inside it and closes it on Escape. */
export function Panel({ title, open, left, edgeBag, tone, onClose, children }: {
  title: string; open: boolean; left?: boolean; edgeBag?: boolean;
  /** "dark": the plum panel (the menu). */
  tone?: "dark";
  onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`panel${left ? " left" : ""}${edgeBag ? " has-edge-bag" : ""}${tone === "dark" ? " dark" : ""}`}
      aria-labelledby={titleId}
      // Moving from one panel to another also fires this, after the new one is open.
      onClose={() => { if (open) onClose(); }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right) onClose();
      }}
    >
      <div className="panel-surface">
        <div className="panel-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn lilac" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}><CrossIcon /></button>
        </div>
        {open && children}
      </div>
      {edgeBag && (
        <img
          className="panel-edge-bag"
          src="/bag-icon.webp"
          alt=""
          aria-hidden="true"
          width={84}
          height={105}
        />
      )}
    </dialog>
  );
}
