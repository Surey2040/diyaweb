"use client";

import { useState, useTransition } from "react";
import { setOrderStatus } from "@/app/admin/actions";
import { STATUS_LABELS } from "@/lib/format";
import { PickMenu } from "../PickMenu";

export function StatusPicker({ id, code, status }: { id: number; code: string; status: keyof typeof STATUS_LABELS }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  // Shows the new status at once; a refused change puts the saved one back.
  const [shown, setShown] = useState<string>(status);
  return (
    <>
      <PickMenu
        label={`Status of order ${code}`}
        value={shown}
        disabled={busy}
        options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))}
        onChange={(next) => {
          const form = new FormData();
          form.set("id", String(id));
          form.set("status", next);
          setError("");
          setShown(next);
          start(async () => {
            const result = await setOrderStatus(form);
            if (result.error) { setError(result.error); setShown(status); }
          });
        }}
      />
      {error && <p className="gentle-hint" role="alert">{error}</p>}
    </>
  );
}
