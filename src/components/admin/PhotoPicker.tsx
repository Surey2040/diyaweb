"use client";

import { useEffect, useRef, useState } from "react";
import { uploadPhoto } from "@/app/admin/actions";
import { photoUrl } from "@/lib/format";

const LONGEST_SIDE = 2000;

/**
 * Phone photos are often over 5 MB. Making them smaller here keeps the upload quick and within hosting limits.
 * `keepClear` keeps a see-through background (PNG) instead of laying the photo on white (JPEG).
 */
export async function shrink(file: File, keepClear = false): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d")!;
    if (!keepClear) {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((done) => canvas.toBlob((blob) => done(blob ?? file), keepClear ? "image/png" : "image/jpeg", 0.88));
  } catch {
    return file; // The server checks it and gives a clear message.
  }
}

/** Keeps the chosen photos in hidden inputs named `name` ("photos" unless given), in order. */
export function PhotoPicker({ label, initial, max = 1, hint, name = "photos", keepClear = false }: { label: string; initial: string[]; max?: number; hint?: string; name?: string; keepClear?: boolean }) {
  const [ids, setIds] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = input.current?.form;
    const reset = () => setIds(initial);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [initial]);

  async function add(files: File[]) {
    setBusy(true);
    setError("");
    let next = max === 1 ? [] : ids;
    for (const file of files) {
      if (next.length >= max) { setError(`${max} photos is the most here. Remove one first.`); break; }
      const form = new FormData();
      form.set("photo", await shrink(file, keepClear), keepClear ? "photo.png" : "photo.jpg");
      try {
        const result = await uploadPhoto(form);
        if ("error" in result) setError(result.error);
        else { next = [...next, result.id]; setIds(next); }
      } catch {
        setError("The upload stopped. Check your internet and try again.");
      }
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  const move = (from: number, to: number) => setIds((old) => {
    const next = [...old];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });

  return (
    <fieldset className="picker">
      <legend>{label}</legend>
      {hint && <p className="note">{hint}</p>}
      {ids.length > 0 && (
        <ol className="picker-list">
          {ids.map((id, i) => (
            <li key={id}>
              <input type="hidden" name={name} value={id} />
              <img src={photoUrl(id)!} alt={`Photo ${i + 1}`} />
              {max > 1 && <span className="picker-number">{i + 1}</span>}
              <div className="picker-tools">
                {i > 0 && <button type="button" aria-label={`Move photo ${i + 1} earlier`} onClick={() => move(i, i - 1)}>←</button>}
                {i < ids.length - 1 && <button type="button" aria-label={`Move photo ${i + 1} later`} onClick={() => move(i, i + 1)}>→</button>}
                <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setIds(ids.filter((x) => x !== id))}>✕</button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={max > 1} disabled={busy} aria-label={`Choose ${label.toLowerCase()}`}
        onChange={(e) => { const files = [...(e.target.files ?? [])]; if (files.length) void add(files); }} />
      {busy && <p role="status">Uploading…</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </fieldset>
  );
}
