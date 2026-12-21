"use client";

/** A delete button that asks first. */
export function ConfirmButton({ action, id, question, children }: {
  action: (form: FormData) => Promise<void>; id: number; question: string; children: string;
}) {
  return (
    <form action={action} onSubmit={(e) => { if (!window.confirm(question)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="plain">{children}</button>
    </form>
  );
}
