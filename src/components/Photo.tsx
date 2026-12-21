import { photoUrl } from "@/lib/format";

/** Photos are already resized when uploaded, so a plain img is enough. */
export function Photo({ id, alt = "", full = false, eager = false }: { id: string | null; alt?: string; full?: boolean; eager?: boolean }) {
  const src = photoUrl(id, full ? "full" : "thumb");
  if (!src) return <div className="photo-blank" role={alt ? "img" : undefined} aria-label={alt || undefined} />;
  return <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" />;
}
