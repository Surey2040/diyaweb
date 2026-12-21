"use client";

import { startTransition, useActionState, useRef, type ReactNode } from "react";
import type { FormState } from "@/app/admin/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  button: string;
  /** Clears the form after a save: for "add new" forms. */
  clearAfter?: boolean;
  children: ReactNode;
};

export function ActionForm({ action, button, clearAfter, children }: Props) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, run, busy] = useActionState(async (old: FormState, form: FormData) => {
    const next = await action(old, form);
    if (next.saved && clearAfter) ref.current?.reset();
    return next;
  }, {});

  return (
    // onSubmit instead of action: React would clear the typed text when there is an error.
    <form ref={ref} className="form" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); startTransition(() => run(form)); }}>
      {children}
      {state.error && <p className="error" role="alert">{state.error}</p>}
      <div className="row">
        <button className="btn" disabled={busy}>{busy ? "Saving…" : button}</button>
        {state.saved && !busy && <p key={state.at} role="status">{state.saved}</p>}
      </div>
    </form>
  );
}
