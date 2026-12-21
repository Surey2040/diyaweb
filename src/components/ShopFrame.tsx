"use client";

import Link from "next/link";
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { refreshCards, useBag } from "./bag-store";
import { BagPanel } from "./BagPanel";
import { HeartIcon, MenuIcon } from "./icons";
import { LikesPanel } from "./LikesPanel";
import { Panel } from "./Panel";

type PanelName = "menu" | "likes" | "bag" | null;
const OpenPanel = createContext<(name: PanelName) => void>(() => {});
export const useOpenPanel = () => use(OpenPanel);

export type NavLink = { href: string; label: string };

export function ShopFrame({ links, chatUrl, children }: { links: NavLink[]; chatUrl: string | null; children: ReactNode }) {
  const [panel, setPanel] = useState<PanelName>(null);
  const [navHidden, setNavHidden] = useState(false);
  const { likes, bag } = useBag();
  const pieces = bag.reduce((sum, l) => sum + l.qty, 0);
  const close = () => setPanel(null);

  useEffect(() => {
    if (panel !== "menu") void refreshCards();
  }, [panel]);

  useEffect(() => {
    let last = window.scrollY;
    const followScroll = () => {
      const next = window.scrollY;
      if (next < 16) setNavHidden(false);
      else if (next > last + 6) setNavHidden(true);
      else if (next < last - 6) setNavHidden(false);
      last = next;
    };
    window.addEventListener("scroll", followScroll, { passive: true });
    return () => window.removeEventListener("scroll", followScroll);
  }, []);

  return (
    <OpenPanel value={setPanel}>
      <nav className={navHidden ? "nav nav-hidden" : "nav"} aria-label="Main" onFocus={() => setNavHidden(false)}>
        <div className="nav-left">
          <button type="button" className="icon-btn nav-menu" aria-label="Open menu" onClick={() => setPanel("menu")}><MenuIcon /></button>
        </div>
        <Link className="nav-logo" href="/" aria-label="Diya Closet home">
          <span className="logo-spark" aria-hidden="true" />
          <img className="logo-img" src="/logo-lilac.png" alt="Diya Closet" width={104} height={46} />
          <span className="logo-spark" aria-hidden="true" />
        </Link>
        <div className="nav-links">
          {links.slice(0, 4).map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
          <Link href="/#contact">Contact</Link>
        </div>
        <div className="nav-right">
          <button type="button" className="icon-btn" aria-label={`Open likes, ${likes.length} saved`} onClick={() => setPanel("likes")}>
            <HeartIcon />{likes.length > 0 && <span className="count">{likes.length}</span>}
          </button>
          <button type="button" className="icon-btn bag-btn" aria-label={`Open bag, ${pieces} items`} onClick={() => setPanel("bag")}>
            <img className="bag-img" src="/bag-icon.webp" alt="" width={24} height={30} />{pieces > 0 && <span className="count">{pieces}</span>}
          </button>
        </div>
      </nav>

      {children}

      <Panel title="Menu" left open={panel === "menu"} onClose={close}>
        <div className="menu-links">
          {links.map((l) => <Link key={l.href} href={l.href} onClick={close}>{l.label}</Link>)}
        </div>
        {chatUrl && <a className="btn full" href={chatUrl} target="_blank" rel="noopener">Chat on WhatsApp</a>}
      </Panel>
      <Panel title="Your likes" open={panel === "likes"} onClose={close}><LikesPanel /></Panel>
      <Panel title="Your bag" open={panel === "bag"} onClose={close}><BagPanel onClose={close} /></Panel>
    </OpenPanel>
  );
}
