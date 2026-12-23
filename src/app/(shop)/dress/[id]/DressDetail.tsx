"use client";

import { useState } from "react";
import type { ArrivalSlide } from "@/components/ArrivalsCarousel";
import { QuickViewSheet } from "@/components/QuickViewSheet";
import { useQuickView, type ShopReviewItem } from "@/components/ShopFrame";

/**
 * The dress page: the very same sections as the quick view (photos, size guide, promises, fabric and care,
 * reviews, more like it), laid out in the page with a buy bar that stays at the bottom of the screen.
 */
export function DressDetail({ slide, reviews, pageLink }: { slide: ArrivalSlide; reviews: ShopReviewItem[]; pageLink: string }) {
  const [size, setSize] = useState("");
  const openQuickView = useQuickView();
  return (
    <QuickViewSheet
      asPage
      slide={slide}
      selectedSize={size}
      onPickSize={setSize}
      onSelectSlide={openQuickView}
      reviews={reviews}
      pageLink={pageLink}
      onClose={() => {}}
    />
  );
}
