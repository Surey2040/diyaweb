"use client";

import { useTransition } from "react";
import { setOrderStatus } from "@/app/admin/actions";
import { STATUS_LABELS } from "@/lib/format";

export function StatusPicker({ id, code, status }: { id: number; code: string; status: keyof typeof STATUS_LABELS }) {
  const [busy, start] = useTransition();
  return (
    <select aria-label={`Status of order ${code}`} defaultValue={status} disabled={busy}
      onChange={(e) => {
        const form = new FormData();
        form.set("id", String(id));
        form.set("status", e.target.value);
        start(() => setOrderStatus(form));
      }}>
      {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
  );
}
