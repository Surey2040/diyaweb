"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type MouseEvent } from "react";
import { useBag } from "./bag-store";
import { ArrowLeftIcon, BagIcon, HeartIcon, SearchIcon } from "./icons";
import { useOpenPanel } from "./ShopFrame";

/** Set once the visitor has moved between pages of this site in this tab (a link opened fresh has no page to go back to). */
let movedInSite = false;
let firstPath: string | null = null;

/** Notes in-site page changes, so a page bar's back knows there is a page of ours behind it. In the shop layout. */
export function NavMemory() {
  const path = usePathname();
  useEffect(() => {
    if (firstPath === null) firstPath = path;
    else if (path !== firstPath) movedInSite = true;
  }, [path]);
  return null;
}

/**
 * A list page's own bar on phones, in place of the shop's nav: back on the left, the page's name and how many
 * pieces it shows, then search, likes and bag. Wider screens keep the shop's nav (CSS hides this there).
 */
export function PageBar({ title, count, back, unit = "product" }: { title: string; count: number; back: string; unit?: string }) {
  const router = useRouter();
  const openPanel = useOpenPanel();
  const { likes, bag } = useBag();
  const pieces = bag.reduce((sum, l) => sum + l.qty, 0);

  // Back goes where the visitor came from on this site; a page opened straight from a link goes to `back`.
  const goBack = (e: MouseEvent) => {
    const fromHere = movedInSite || document.referrer.startsWith(window.location.origin);
    if (!fromHere || window.history.length < 2) return;
    e.preventDefault();
    router.back();
  };

  return (
    <header className="page-bar">
      <Link className="page-bar-back" href={back} aria-label="Back" onClick={goBack}><ArrowLeftIcon /></Link>
      <div className="page-bar-title">
        <strong>{title}</strong>
        <span>{count} {count === 1 ? unit : `${unit}s`}</span>
      </div>
      <button type="button" className="page-bar-btn" aria-label="Search dresses" onClick={() => openPanel("search")}><SearchIcon /></button>
      <button type="button" className="page-bar-btn" aria-label={`Open likes, ${likes.length} saved`} onClick={() => openPanel("likes")}>
        <HeartIcon />{likes.length > 0 && <span className="page-bar-count">{likes.length}</span>}
      </button>
      <button type="button" className="page-bar-btn" aria-label={`Open bag, ${pieces} items`} onClick={() => openPanel("bag")}>
        <BagIcon />{pieces > 0 && <span className="page-bar-count">{pieces}</span>}
      </button>
    </header>
  );
}
