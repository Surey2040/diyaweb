"use client";

import { useState, useTransition } from "react";
import { setOrderStatus } from "@/app/admin/actions";
import { STATUS_LABELS } from "@/lib/format";

export function StatusPicker({ id, code, status }: { id: number; code: string; status: keyof typeof STATUS_LABELS }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  // Bumped when a change is refused, so the select shows the saved status again.
  const [reset, setReset] = useState(0);
  return (
    <>
      <select key={reset} aria-label={`Status of order ${code}`} defaultValue={status} disabled={busy}
        onChange={(e) => {
          const form = new FormData();
          form.set("id", String(id));
          form.set("status", e.target.value);
          setError("");
          start(async () => {
            const result = await setOrderStatus(form);
            if (result.error) { setError(result.error); setReset((n) => n + 1); }
          });
        }}>
        {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      {error && <p className="gentle-hint" role="alert">{error}</p>}
    </>
  );
}
