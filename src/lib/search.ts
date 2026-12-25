/**
 * Search words: what a typed search matches, and the suggestions shown while typing. Everything comes from the
 * shop's own dresses (collection, variety, fabric, colour, craft words, names), so a suggestion always finds something.
 *
 * Spellings are forgiving the way people type them here: "kurthis", "kurtis" and "kurti" are one word, as are
 * "saree", "sarees" and "sari". A typed word matches the start of a word ("kur" finds Kurti).
 */
export type Searchable = {
  title?: string;
  collectionName?: string;
  fabric?: string;
  colourName?: string;
  tags?: string[];
  /** Variety slugs, like "short-kurthi". */
  subcategories?: string[];
};

/** One word in its plain spelling: no h, no doubled vowels, no plural s. */
export function plainWord(word: string): string {
  let w = word.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  if (/^\d+$/.test(w)) return w;
  w = w.replace(/h/g, "").replace(/ee/g, "i").replace(/aa/g, "a").replace(/oo/g, "u");
  if (w.length > 3 && w.endsWith("s")) w = w.slice(0, -1);
  if (w.length > 2 && /(ie|y)$/.test(w)) w = w.replace(/(ie|y)$/, "i");
  return w;
}

export const plainWords = (text: string): string[] => text.split(/[^\p{L}\p{N}]+/u).map(plainWord).filter(Boolean);

const slugWords = (slug: string) => slug.replace(/-/g, " ");

/** Every word of a dress that a search looks at, in plain spelling. */
export function searchWords(item: Searchable): string[] {
  return plainWords([item.title, item.collectionName, item.fabric, item.colourName, ...(item.tags ?? []), ...(item.subcategories ?? []).map(slugWords)].join(" "));
}

/** True when every typed word starts one of the dress's words. An empty search matches everything. */
export function matchesSearch(item: Searchable, query: string): boolean {
  const typed = plainWords(query);
  if (!typed.length) return true;
  const words = searchWords(item);
  return typed.every((t) => words.some((w) => w.startsWith(t)));
}

export type Suggestion = { text: string; kind: string; count: number };

const titleCase = (s: string) => s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());

/** What the shop's words offer for `query` while typing, best first: collections and varieties, then fabric, colour and craft, then dress names. */
export function searchSuggestions<T extends Searchable>(items: T[], query: string, max = 8): Suggestion[] {
  const typed = plainWords(query);
  if (!typed.length) return [];
  const seen = new Map<string, { text: string; kind: string; rank: number }>();
  const add = (text: string | undefined, kind: string, rank: number) => {
    const clean = text?.trim().replace(/\s+/g, " ");
    if (!clean) return;
    const key = plainWords(clean).join(" ");
    if (!key || (seen.has(key) && seen.get(key)!.rank <= rank)) return;
    seen.set(key, { text: clean, kind, rank });
  };
  for (const i of items) {
    add(i.collectionName, "Collection", 0);
    for (const s of i.subcategories ?? []) add(titleCase(slugWords(s)), i.collectionName ? `In ${i.collectionName}` : "Style", 1);
    add(i.fabric, "Fabric", 2);
    add(i.colourName, "Colour", 2);
    for (const t of i.tags ?? []) add(t, "Style", 3);
    if (i.colourName && i.collectionName) add(`${i.colourName} ${i.collectionName}`, "Colour", 4);
    if (i.fabric && i.collectionName) add(`${i.fabric} ${i.collectionName}`, "Fabric", 4);
    add(i.title, "Dress", 5);
  }
  const found: (Suggestion & { rank: number; starts: boolean })[] = [];
  for (const { text, kind, rank } of seen.values()) {
    const words = plainWords(text);
    if (!typed.every((t) => words.some((w) => w.startsWith(t)))) continue;
    const count = items.filter((i) => matchesSearch(i, text)).length;
    // Two-word mixes (a colour or fabric with a collection) only when they find a few, so single pieces do not crowd the list.
    if (!count || (rank === 4 && count < 2)) continue;
    found.push({ text, kind, count, rank, starts: words[0]!.startsWith(typed[0]!) });
  }
  return found
    .sort((a, b) => a.rank - b.rank || Number(b.starts) - Number(a.starts) || b.count - a.count || a.text.localeCompare(b.text))
    .slice(0, max)
    .map(({ text, kind, count }) => ({ text, kind, count }));
}

/** The parts of `text` that the typed words start, for bold type: [plain, bold, plain, …] pieces. */
export function markMatch(text: string, query: string): { text: string; hit: boolean }[] {
  const typed = plainWords(query);
  if (!typed.length) return [{ text, hit: false }];
  const out: { text: string; hit: boolean }[] = [];
  for (const part of text.split(/(\s+)/)) {
    const w = plainWord(part);
    const t = w ? typed.find((x) => w.startsWith(x)) : undefined;
    if (!t) { out.push({ text: part, hit: false }); continue; }
    // Bold as many letters as were typed (by plain spelling), never past the word.
    let n = 0, plainLen = 0;
    while (n < part.length && plainLen < t.length) { n++; plainLen = plainWord(part.slice(0, n)).length; }
    out.push({ text: part.slice(0, n), hit: true }, { text: part.slice(n), hit: false });
  }
  return out.filter((p) => p.text);
}
