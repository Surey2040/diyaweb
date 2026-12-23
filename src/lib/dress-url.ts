/**
 * Dress addresses: /dress/maroon-paisley-kurti-12. The number at the end is what finds the dress; the words are
 * for people and search engines. An old /dress/12, or a name changed since, is sent on to today's address.
 */

/** "Maroon Paisley Kurti!" → "maroon-paisley-kurti". Letters outside a–z (a Tamil name) leave nothing. */
export function nameSlug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

/** The address of a dress page; just /dress/12 when the name has no a–z letters. */
export function dressPath(id: number, name: string): string {
  const words = nameSlug(name);
  return `/dress/${words ? `${words}-${id}` : id}`;
}

/** The dress number in an address part ("maroon-kurti-12" or "12"), or null when there is none. */
export function dressIdFrom(part: string): number | null {
  const m = /^(?:[a-z0-9-]*-)?(\d{1,10})$/i.exec(part);
  if (!m) return null;
  const id = Number(m[1]);
  return Number.isInteger(id) && id > 0 && id < 2 ** 31 ? id : null;
}
