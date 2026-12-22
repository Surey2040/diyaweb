"use client";

import Link from "next/link";
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { rupees } from "@/lib/format";
import type { DeliveryRules } from "@/lib/pricing";
import type { ArrivalSlide } from "./ArrivalsCarousel";
import { refreshCards, useBag } from "./bag-store";
import { BagPanel } from "./BagPanel";
import { BagIcon, GridIcon, HeartIcon, HomeIcon, MenuIcon, UserIcon } from "./icons";
import { LikesPanel } from "./LikesPanel";
import { Panel } from "./Panel";
import { QuickViewSheet } from "./QuickViewSheet";

type PanelName = "menu" | "likes" | "bag" | null;
const OpenPanel = createContext<(name: PanelName) => void>(() => {});
const ShopWhatsapp = createContext<string>("");
const OpenQuickView = createContext<(slide: ArrivalSlide) => void>(() => {});
const ShopCatalog = createContext<ArrivalSlide[]>([]);
const ShopDelivery = createContext<DeliveryRules>({ deliveryFee: 0, freeDeliveryFrom: 0 });

export const useOpenPanel = () => use(OpenPanel);
export const useShopWhatsapp = () => use(ShopWhatsapp);
export const useQuickView = () => use(OpenQuickView);
/** Every dress the shop shows, with today's prices. */
export const useShopCatalog = () => use(ShopCatalog);
export const useDeliveryRules = () => use(ShopDelivery);

/** "Free delivery above ₹999", or null when delivery is never free. */
export function freeDeliveryText({ deliveryFee, freeDeliveryFrom }: DeliveryRules): string | null {
  if (deliveryFee <= 0) return "Free delivery";
  return freeDeliveryFrom > 0 ? `Free delivery above ${rupees(freeDeliveryFrom)}` : null;
}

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
  delivery: DeliveryRules;
  children: ReactNode;
}) {
  const [panel, setPanel] = useState<PanelName>(null);
  const [quickSlide, setQuickSlide] = useState<ArrivalSlide | null>(null);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const { likes, bag } = useBag();
  const pieces = bag.reduce((sum, l) => sum + l.qty, 0);
  const close = () => setPanel(null);

  const byId = useMemo(() => new Map(catalog.map((s) => [s.productId, s])), [catalog]);
  const freeText = freeDeliveryText(delivery);

  // Cards from the bag or likes carry little: show the dress's full details when the shop has them.
  const openQuickView = (slide: ArrivalSlide) => {
    setPanel(null);
    setQuickSlide(byId.get(slide.productId) ?? slide);
  };

  useEffect(() => {
    if (panel !== "menu") void refreshCards();
  }, [panel]);

  return (
    <ShopCatalog value={catalog}><ShopDelivery value={delivery}><ShopWhatsapp value={whatsapp}>
      <OpenPanel value={setPanel}>
        <OpenQuickView value={openQuickView}>
          <nav className="nav" aria-label="Main">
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
              <button type="button" className="icon-btn nav-like" aria-label={`Open likes, ${likes.length} saved`} onClick={() => setPanel("likes")}>
                <HeartIcon />{likes.length > 0 && <span className="count">{likes.length}</span>}
              </button>
              {/* The shop owner's way in: the admin asks for the password first. */}
              <Link className="icon-btn nav-login" href="/admin" aria-label="Shop owner login" prefetch={false}><UserIcon /></Link>
              <button type="button" className="icon-btn bag-btn" aria-label={`Open bag, ${pieces} items`} onClick={() => setPanel("bag")}>
                <img className="bag-img" src="/bag-icon.webp" alt="" width={24} height={30} />{pieces > 0 && <span className="count">{pieces}</span>}
              </button>
            </div>
          </nav>

          <div className="ticker" aria-label="Store highlights">
            <div className="ticker-track">
              {[0, 1].map((copy) => (
                <div className="ticker-group" key={copy} aria-hidden={copy === 1 || undefined}>
                  <span>New Season Drop</span>
                  <i aria-hidden="true" />
                  {freeText && <><span>{freeText}</span><i aria-hidden="true" /></>}
                  <span>Handpicked Small Batches</span>
                  <i aria-hidden="true" />
                  <span>Easy 5-Day Size Swap</span>
                  <i aria-hidden="true" />
                  <span>Order on WhatsApp</span>
                  <i aria-hidden="true" />
                </div>
              ))}
            </div>
          </div>

          {children}

          <nav className="m-dock" aria-label="Quick navigation">
            <Link className="m-dock-item" href="/">
              <HomeIcon />
              <span>Home</span>
            </Link>
            <Link className="m-dock-item" href="/#collections">
              <GridIcon />
              <span>Shop</span>
            </Link>
            <button type="button" className="m-dock-item" onClick={() => setPanel("likes")} aria-label={`Open likes, ${likes.length} saved`}>
              <span className="m-dock-ico">
                <HeartIcon />
                {likes.length > 0 && <b className="m-dock-badge">{likes.length}</b>}
              </span>
              <span>Likes</span>
            </button>
            <button type="button" className="m-dock-item" onClick={() => setPanel("bag")} aria-label={`Open bag, ${pieces} items`}>
              <span className="m-dock-ico">
                <BagIcon />
                {pieces > 0 && <b className="m-dock-badge">{pieces}</b>}
              </span>
              <span>Bag</span>
            </button>
          </nav>

          <Panel title="Menu" left open={panel === "menu"} onClose={close}>
            <div className="menu-links">
              {links.map((l) => <Link key={l.href} href={l.href} onClick={close}>{l.label}</Link>)}
            </div>
            {chatUrl && <a className="btn full" href={chatUrl} target="_blank" rel="noopener">Chat on WhatsApp</a>}
          </Panel>
          <Panel title="Your likes" open={panel === "likes"} onClose={close}><LikesPanel /></Panel>
          <Panel title="Your bag" edgeBag open={panel === "bag"} onClose={close}><BagPanel onClose={close} /></Panel>

          <QuickViewSheet
            slide={quickSlide}
            selectedSize={quickSlide ? (selectedSizes[quickSlide.key] ?? "") : ""}
            onPickSize={(sz) => {
              if (!quickSlide) return;
              setSelectedSizes((old) => ({ ...old, [quickSlide.key]: sz }));
            }}
            onSelectSlide={(nextSlide) => setQuickSlide(nextSlide)}
            reviews={reviews}
            onClose={() => setQuickSlide(null)}
          />
        </OpenQuickView>
      </OpenPanel>
    </ShopWhatsapp></ShopDelivery></ShopCatalog>
  );
}
