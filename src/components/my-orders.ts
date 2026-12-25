/**
 * The orders placed from this browser, kept here only (no sign-in): each one's code and its private status link,
 * for My Account. The newest first; the last 30 are kept.
 */
export type MyOrder = { code: string; statusPath: string; at: string };

const KEY = "diya-orders";
const KEEP = 30;

export function readMyOrders(): MyOrder[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(list)) return [];
    return list.filter((o): o is MyOrder =>
      !!o && typeof o === "object"
      && typeof (o as MyOrder).code === "string"
      && typeof (o as MyOrder).statusPath === "string" && (o as MyOrder).statusPath.startsWith("/order/")
      && typeof (o as MyOrder).at === "string");
  } catch {
    return [];
  }
}

export function rememberMyOrder(order: { code: string; statusPath: string }) {
  try {
    const rest = readMyOrders().filter((o) => o.code !== order.code);
    localStorage.setItem(KEY, JSON.stringify([{ code: order.code, statusPath: order.statusPath, at: new Date().toISOString() }, ...rest].slice(0, KEEP)));
  } catch { /* storage unavailable: the order page link is still in the WhatsApp message */ }
}
