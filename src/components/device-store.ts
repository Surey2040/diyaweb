"use client";

import { useSyncExternalStore } from "react";
import { addViewed, cleanDetails, cleanViewed, NO_DETAILS, type SavedDetails } from "@/lib/device-memory";

/**
 * One value kept in this browser's storage, shared by every component that shows it and kept in step across tabs.
 * Storage blocked (private mode): it still works until the page closes.
 */
function storedValue<T>(key: string, clean: (raw: unknown) => T, empty: T) {
  let value: T | undefined;
  const listeners = new Set<() => void>();
  const read = (): T => {
    try { return clean(JSON.parse(localStorage.getItem(key) ?? "null")); } catch { return empty; }
  };
  const get = () => (value ??= read());
  const set = (next: T | null) => {
    value = next ?? empty;
    try {
      if (next === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
    } catch { /* kept in memory only */ }
    listeners.forEach((l) => l());
  };
  const subscribe = (listener: () => void) => {
    const onStorage = (e: StorageEvent) => { if (e.key === key) { value = undefined; listener(); } };
    listeners.add(listener);
    window.addEventListener("storage", onStorage);
    return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
  };
  // The server has no storage: it (and the first paint) sees the empty value, then the saved one.
  const use = () => useSyncExternalStore(subscribe, get, () => empty);
  return { get, set, use };
}

const NONE: number[] = [];
const viewed = storedValue("diya-viewed", cleanViewed, NONE);
export const useViewed = viewed.use;
export const rememberViewed = (id: number) => {
  const now = viewed.get();
  if (now[0] !== id) viewed.set(addViewed(now, id));
};
export const forgetViewed = () => viewed.set(null);

const details = storedValue("diya-details", cleanDetails, NO_DETAILS);
export const useSavedDetails = details.use;
export const saveDetails = (d: SavedDetails) => details.set(cleanDetails(d));
export const forgetDetails = () => details.set(null);

/** The last few searches, newest first. */
const cleanSearches = (raw: unknown): string[] =>
  Array.isArray(raw) ? [...new Set(raw.filter((s): s is string => typeof s === "string").map((s) => s.trim().slice(0, 60)).filter(Boolean))].slice(0, 6) : [];
const NO_SEARCHES: string[] = [];
const searches = storedValue("diya-searches", cleanSearches, NO_SEARCHES);
export const useRecentSearches = searches.use;
export const rememberSearch = (text: string) => searches.set(cleanSearches([text, ...searches.get().filter((s) => s.toLowerCase() !== text.trim().toLowerCase())]));
export const forgetSearches = () => searches.set(null);

const pincode = storedValue("diya-pincode", (raw) => (typeof raw === "string" && /^\d{6}$/.test(raw) ? raw : ""), "");
export const useSavedPincode = pincode.use;
export const savePincode = (pin: string) => pincode.set(pin);
