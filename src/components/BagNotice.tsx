"use client";

import { useEffect, useRef } from "react";
import { useBagNotice } from "./bag-store";

/**
 * A short message from the bag and likes (like "likes are full"). A manual popover sits in the top layer,
 * so it shows above an open quick view or panel too. It goes away by itself.
 */
export function BagNotice() {
  const { text, at } = useBagNotice();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !text || typeof el.showPopover !== "function") return;
    // Shown again on top of whatever opened since the last message.
    if (el.matches(":popover-open")) el.hidePopover();
    el.showPopover();
    const timer = setTimeout(() => { if (el.matches(":popover-open")) el.hidePopover(); }, 3500);
    return () => clearTimeout(timer);
  }, [text, at]);

  return <div ref={ref} popover="manual" className="bag-notice" role="status">{text}</div>;
}
