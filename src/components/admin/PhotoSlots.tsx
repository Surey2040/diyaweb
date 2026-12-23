"use client";

import { useRef, useState } from "react";
import { uploadPhoto } from "@/app/admin/actions";
import { photoUrl } from "@/lib/format";
import { shrink } from "./PhotoPicker";

const SLOTS = [
  { name: "photo_front", label: "Front", hint: "Whole dress from the front. This is the main photo." },
  { name: "photo_back", label: "Back", hint: "Whole dress from the back." },
  { name: "photo_side", label: "Side", hint: "Whole dress from the side." },
] as const;

/** Three photo places, front, back and side, each kept in its own hidden input. */
export function PhotoSlots({ initial }: { initial: (string | null)[] }) {
  return (
    <fieldset className="slots">
      <legend>Photos</legend>
      <p className="note">Tall photos on a plain, light background look best. Add the front photo first; back and side are optional.</p>
      <div className="slots-grid">
        {SLOTS.map((slot, i) => <Slot key={slot.name} {...slot} initial={initial[i] ?? null} />)}
      </div>
    </fieldset>
  );
}

function Slot({ name, label, hint, initial }: { name: string; label: string; hint: string; initial: string | null }) {
  const [id, setId] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("photo", await shrink(file), "photo.jpg");
    try {
      const result = await uploadPhoto(form);
      if ("error" in result) setError(result.error);
      else setId(result.id);
    } catch {
      setError("The upload stopped. Check your internet and try again.");
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  return (
    <div className="slot">
      <input type="hidden" name={name} value={id ?? ""} />
      <button type="button" className={`slot-photo${id ? "" : " empty"}`} disabled={busy} onClick={() => input.current?.click()}
        aria-label={id ? `Change the ${label.toLowerCase()} photo` : `Add the ${label.toLowerCase()} photo`}>
        {id ? <img src={photoUrl(id)!} alt="" /> : <span>{busy ? "Uploading…" : `+ ${label}`}</span>}
        <b className="slot-label">{label}</b>
      </button>
      <div className="slot-tools">
        <button type="button" className="plain" disabled={busy} onClick={() => input.current?.click()}>{id ? "Change" : "Add"}</button>
        {id && <button type="button" className="plain" disabled={busy} onClick={() => setId(null)}>Remove</button>}
      </div>
      <small className="slot-hint">{hint}</small>
      {error && <p className="error" role="alert">{error}</p>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy}
        onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); }} />
    </div>
  );
}
