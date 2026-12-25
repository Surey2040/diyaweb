/**
 * Where the shop delivers, as the owner writes it in admin (Shop details), one rule per line:
 *
 *   600, 601 = 2 to 3 days        pincodes starting 600 or 601 (Chennai)
 *   6 = 3 to 5 days                any other pincode starting 6 (Tamil Nadu, Kerala…)
 *   * = 5 to 8 days                everywhere else
 *
 * The longest matching beginning wins, so the order of the lines does not matter. With no "*" line, a pincode that
 * matches nothing is one the shop does not deliver to. Empty: the dress page shows no pincode check at all.
 */
export type AreaRule = { starts: string; text: string };
export type AreaParse = { ok: true; rules: AreaRule[] } | { ok: false; error: string };

export const MAX_AREA_LINES = 40;
const MAX_TEXT = 60;

export function parseDeliveryAreas(raw: string): AreaParse {
  const rules: AreaRule[] = [];
  const lines = raw.split(/\r?\n/);
  let count = 0;
  for (const [i, original] of lines.entries()) {
    const line = original.trim();
    if (!line) continue;
    const where = `Delivery areas, line ${i + 1}`;
    if (++count > MAX_AREA_LINES) return { ok: false, error: `Delivery areas: keep it to ${MAX_AREA_LINES} lines.` };
    const eq = line.indexOf("=");
    if (eq < 0) return { ok: false, error: `${where}: write the pincode start, then = and the days, like 600 = 2 to 3 days.` };
    const text = line.slice(eq + 1).trim().replace(/\s+/g, " ");
    if (!text) return { ok: false, error: `${where}: write the days after the =, like 2 to 3 days.` };
    if (text.length > MAX_TEXT) return { ok: false, error: `${where}: keep the words after = to ${MAX_TEXT} letters.` };
    const starts = line.slice(0, eq).split(/[,\s]+/).filter(Boolean);
    if (!starts.length) return { ok: false, error: `${where}: write the pincode start before the =, or * for everywhere else.` };
    for (const s of starts) {
      if (s !== "*" && !/^[1-9]\d{0,5}$/.test(s)) {
        return { ok: false, error: `${where}: "${s}" is not a pincode start. Use 1 to 6 digits (not starting with 0), or *.` };
      }
      if (rules.some((r) => r.starts === s)) return { ok: false, error: `${where}: ${s} is already on another line.` };
      rules.push({ starts: s, text });
    }
  }
  return { ok: true, rules };
}

/** An Indian pincode: six digits, never starting with 0. Spaces are allowed while typing ("600 001"). */
export const cleanPincode = (raw: string): string | null => {
  const pin = raw.replace(/\s+/g, "");
  return /^[1-9]\d{5}$/.test(pin) ? pin : null;
};

export type PincodeAnswer = { kind: "bad" } | { kind: "no" } | { kind: "yes"; text: string };

/** What the dress page says for a typed pincode. */
export function deliveryToPincode(rules: AreaRule[], raw: string): PincodeAnswer {
  const pin = cleanPincode(raw);
  if (!pin) return { kind: "bad" };
  let best: AreaRule | undefined;
  for (const r of rules) {
    if (r.starts === "*") { best ??= r; continue; }
    if (pin.startsWith(r.starts) && (!best || best.starts === "*" || r.starts.length > best.starts.length)) best = r;
  }
  return best ? { kind: "yes", text: best.text } : { kind: "no" };
}
