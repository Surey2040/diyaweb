"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { createContext, startTransition, use, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { DeliveryRules } from "@/lib/pricing";
import { hasFullDetails } from "@/lib/quick-view";
import type { ArrivalSlide } from "./ArrivalsCarousel";
import { endBuyNow, refreshCards, useBag, useBuyNow } from "./bag-store";
import { BagNotice } from "./BagNotice";
import {
  BagIcon, GridIcon, HeartIcon, HomeIcon, MenuIcon, MessageIcon, SearchIcon,
} from "./icons";
import { Panel } from "./Panel";

// The panels and the quick view are not on screen when a page opens, so their code is left out of the
// first download and fetched when first opened (or, for the quick view, once the page is idle).
// Opening happens in a transition, so the page stays as it is until the code is there.
const loadBag = () => import("./BagPanel");
const loadLikes = () => import("./LikesPanel");
const loadSearch = () => import("./SearchPanel");
const loadQuickView = () => import("./QuickViewSheet");
const BagPanel = dynamic(() => loadBag().then((m) => m.BagPanel));
const LikesPanel = dynamic(() => loadLikes().then((m) => m.LikesPanel));
const SearchPanel = dynamic(() => loadSearch().then((m) => m.SearchPanel));
const QuickViewSheet = dynamic(() => loadQuickView().then((m) => m.QuickViewSheet));
/** Start fetching a panel's code when the shopper points at or touches its button. */
const warm = (load: () => Promise<unknown>) => ({ onPointerEnter: () => void load(), onTouchStart: () => void load(), onFocus: () => void load() });

type PanelName = "menu" | "likes" | "bag" | "search" | null;
/** The menu's feature card: the season's look, opening the new arrivals. */
const MENU_FEATURE = { photo: "/hero/slides/anarkali-phone.webp", eyebrow: "New arrivals", title: "Anarkali", line: "The festive collection", href: "/#arrivals" };
/** A thin arrow, drawn by the menu's rows on hover. */
const MenuArrow = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
const OpenPanel = createContext<(name: PanelName) => void>(() => {});
const ShopWhatsapp = createContext<string>("");
const OpenQuickView = createContext<(slide: ArrivalSlide) => void>(() => {});
const ShopCatalog = createContext<ArrivalSlide[]>([]);
/** The owner's promises from admin (Shop details); an empty one is never shown. */
export type ShopPromises = { paymentMethods: string; sizeSwap: string; dispatchTime: string; packingPhoto: string };
export type ShopRules = DeliveryRules & ShopPromises;
const ShopDelivery = createContext<ShopRules>({ deliveryFee: 0, freeDeliveryFrom: 0, paymentMethods: "", sizeSwap: "", dispatchTime: "", packingPhoto: "" });

export const useOpenPanel = () => use(OpenPanel);
export const useShopWhatsapp = () => use(ShopWhatsapp);
export const useQuickView = () => use(OpenQuickView);
/** Every dress the shop shows, with today's prices. */
export const useShopCatalog = () => use(ShopCatalog);
export const useDeliveryRules = () => use(ShopDelivery);

export type NavLink = { href: string; label: string };
export type ShopReviewItem = { id: number; text: string; name: string };

export function ShopFrame({
  links,
  chatUrl,
  whatsapp = "",
  reviews = [],
  catalog,
  delivery,
  children,
}: {
  links: NavLink[];
  chatUrl: string | null;
  whatsapp?: string;
  reviews?: ShopReviewItem[];
  catalog: ArrivalSlide[];
  delivery: ShopRules;
  children: ReactNode;
}) {
  const [panel, setPanelNow] = useState<PanelName>(null);
  const [quickSlide, setQuickSlide] = useState<ArrivalSlide | null>(null);
  const [quickOpened, setQuickOpened] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const { likes, bag } = useBag();
  const buyNow = useBuyNow();
  const pieces = bag.reduce((sum, l) => sum + l.qty, 0);
  // The nav bar's short list, in the order a shopper looks: what's new, everything, by collection, then help.
  const mainLinks = [
    ...(links.some((l) => l.href === "/#arrivals") ? [{ href: "/#arrivals", label: "New" }] : []),
    { href: "/shop", label: "Shop" },
    { href: "/collections", label: "Collections" },
    { href: "/help", label: "Help" },
  ];
  const setPanel = (name: PanelName) => {
    // A Buy now checkout lasts while the bag panel is open.
    if (name !== "bag") endBuyNow();
    startTransition(() => setPanelNow(name));
  };
  const close = () => setPanel(null);

  // Most visitors open a dress, so the quick view's code is fetched once the page has settled.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 1500));
    idle(() => void loadQuickView());
  }, []);

  // Lists, the bag and likes carry a short slide per dress: show it at once (its small photo), then swap
  // in the full dress (description, care, every photo, today's stock) when it arrives.
  const asked = useRef(0);
  const showQuickView = (slide: ArrivalSlide) => {
    startTransition(() => {
      setQuickOpened(true);
      setQuickSlide(slide);
    });
    const id = slide.productId;
    if (hasFullDetails(slide) || !id) return;
    const ask = ++asked.current;
    fetch(`/api/dress/${id}`)
      .then((r) => (r.ok ? (r.json() as Promise<ArrivalSlide>) : null))
      .then((full) => {
        if (!full || ask !== asked.current) return;
        // Keep the opened slide's key, so a size picked meanwhile stays picked. Also a transition, so it
        // lands after the opening one even when it arrives before the quick view's code.
        startTransition(() => setQuickSlide((now) => (now && now.productId === id ? { ...full, key: now.key } : now)));
      })
      .catch(() => {});
  };
  const openQuickView = (slide: ArrivalSlide) => {
    setPanel(null);
    showQuickView(slide);
  };

  useEffect(() => {
    if (panel !== "menu" && panel !== "search") void refreshCards();
  }, [panel]);

  // Over the home hero the nav starts see-through and turns plum once the page moves.
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const check = () => setSolid(window.scrollY > 8);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);

  return (
    <ShopCatalog value={catalog}><ShopDelivery value={delivery}><ShopWhatsapp value={whatsapp}>
      <OpenPanel value={setPanel}>
        <OpenQuickView value={openQuickView}>
          <nav className={`nav${solid ? " is-solid" : ""}`} aria-label="Main">
            <div className="nav-left">
              {/* The menu holds every link (reviews, Instagram…); wide screens also show the main ones beside it. */}
              <button type="button" className="icon-btn nav-menu" aria-label="Open menu" onClick={() => setPanel("menu")}><MenuIcon /></button>
              <button type="button" className="icon-btn nav-search m-only" aria-label="Search dresses" onClick={() => setPanel("search")} {...warm(loadSearch)}><SearchIcon /></button>
              <div className="nav-links">
                {mainLinks.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
              </div>
            </div>
            <Link className="nav-logo" href="/" aria-label="Diya Closet home">
              <span className="logo-spark" aria-hidden="true" />
              <img className="logo-img" src="/logo-lilac-sm.webp" alt="Diya Closet" width={108} height={48} />
              <span className="logo-spark" aria-hidden="true" />
            </Link>
            <div className="nav-right">
              <button type="button" className="icon-btn nav-search d-only" aria-label="Search dresses" onClick={() => setPanel("search")} {...warm(loadSearch)}><SearchIcon /></button>
              {chatUrl && (
                <a className="icon-btn nav-wa" href={chatUrl} target="_blank" rel="noopener" aria-label="Chat on WhatsApp">
                  <MessageIcon /><span className="nav-wa-label" aria-hidden="true">WhatsApp</span>
                </a>
              )}
              <button type="button" className="icon-btn nav-like" aria-label={`Open likes, ${likes.length} saved`} onClick={() => setPanel("likes")} {...warm(loadLikes)}>
                <HeartIcon /><span className="count">{likes.length}</span>
              </button>
              <button type="button" className="icon-btn bag-btn" aria-label={`Open bag, ${pieces} items`} onClick={() => setPanel("bag")} {...warm(loadBag)}>
                <BagIcon /><span className="count">{pieces}</span>
              </button>
            </div>
          </nav>

          {children}

          <nav className="m-dock" aria-label="Quick navigation">
            <Link className="m-dock-item" href="/">
              <HomeIcon />
              <span>Home</span>
            </Link>
            <Link className="m-dock-item" href="/shop">
              <GridIcon />
              <span>Shop</span>
            </Link>
            <button type="button" className="m-dock-item" onClick={() => setPanel("search")} {...warm(loadSearch)}>
              <SearchIcon />
              <span>Search</span>
            </button>
            <button type="button" className="m-dock-item" onClick={() => setPanel("likes")} aria-label={`Open likes, ${likes.length} saved`} {...warm(loadLikes)}>
              <span className="m-dock-ico">
                <HeartIcon />
                {likes.length > 0 && <b className="m-dock-badge">{likes.length}</b>}
              </span>
              <span>Likes</span>
            </button>
            <button type="button" className="m-dock-item" onClick={() => setPanel("bag")} aria-label={`Open bag, ${pieces} items`} {...warm(loadBag)}>
              <span className="m-dock-ico">
                <BagIcon />
                {pieces > 0 && <b className="m-dock-badge">{pieces}</b>}
              </span>
              <span>Bag</span>
            </button>
          </nav>

          <Panel title="Menu" left tone="dark" open={panel === "menu"} onClose={close}>
            {/* Each part rises a beat after the one above (--i), every time the menu opens. */}
            <Link className="menu-feature" href={MENU_FEATURE.href} onClick={close} style={{ "--i": 0 } as CSSProperties}>
              <img src={MENU_FEATURE.photo} alt="" width={756} height={1344} loading="lazy" decoding="async" />
              <span className="menu-feature-text">
                <span className="menu-feature-eyebrow">{MENU_FEATURE.eyebrow}</span>
                <span className="menu-feature-title">{MENU_FEATURE.title}</span>
                <span className="menu-feature-line">{MENU_FEATURE.line} <MenuArrow /></span>
              </span>
            </Link>
            <nav className="menu-links" aria-label="Shop">
              {links.map((l, i) => (
                <Link key={l.href} href={l.href} onClick={close} style={{ "--i": i + 1 } as CSSProperties}>
                  <span className="menu-num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  <span className="menu-label">{l.label}</span>
                  <span className="menu-go"><MenuArrow /></span>
                </Link>
              ))}
            </nav>
            {chatUrl && (
              <a className="menu-chat" href={chatUrl} target="_blank" rel="noopener" style={{ "--i": links.length + 1 } as CSSProperties}>
                <MessageIcon /> Chat with us on WhatsApp
              </a>
            )}
            <p className="menu-note" style={{ "--i": links.length + 2 } as CSSProperties}>
              Order in a few taps · You pay only after we confirm
            </p>
          </Panel>
          <Panel title="Search" open={panel === "search"} onClose={close}>{panel === "search" && <SearchPanel />}</Panel>
          <Panel title="Your likes" open={panel === "likes"} onClose={close}><LikesPanel /></Panel>
          <Panel title={buyNow ? "Buy now" : "Your bag"} edgeBag open={panel === "bag"} onClose={close}><BagPanel onClose={close} /></Panel>

          {quickOpened && (
            <QuickViewSheet
              slide={quickSlide}
              selectedSize={quickSlide ? (selectedSizes[quickSlide.key] ?? "") : ""}
              onPickSize={(sz) => {
                if (!quickSlide) return;
                setSelectedSizes((old) => ({ ...old, [quickSlide.key]: sz }));
              }}
              onSelectSlide={showQuickView}
              reviews={reviews}
              onClose={() => { asked.current++; setQuickSlide(null); }}
            />
          )}
          <BagNotice />
        </OpenQuickView>
      </OpenPanel>
    </ShopWhatsapp></ShopDelivery></ShopCatalog>
  );
}
