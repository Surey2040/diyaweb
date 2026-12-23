import { describe, expect, it } from "vitest";
import { isPlainClick } from "@/lib/quick-view";

const click = (over: Partial<Parameters<typeof isPlainClick>[0]> = {}) =>
  ({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...over });

describe("dress card links", () => {
  it("take over only a plain left click or tap; every other click stays a normal link", () => {
    expect(isPlainClick(click())).toBe(true);
    for (const other of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { button: 2 }]) {
      expect(isPlainClick(click(other))).toBe(false);
    }
  });
});
