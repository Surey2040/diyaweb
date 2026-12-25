"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { rupees, whatsappUrl } from "@/lib/format";
import { freeDeliveryText, shortDate } from "@/lib/pricing";
import { cardFromSlide, careTiles, coverOf, DEFAULT_SIZES, discountPercent, fabricCareDetails, fewLeftFor, isFreeSize, relatedItems, sizeChartFor } from "@/lib/quick-view";
import type { ArrivalSlide } from "./ArrivalsCarousel";
import { ColCard } from "./CollectionBrowser";
import { rememberViewed } from "./device-store";
import { PhotoZoom } from "./PhotoZoom";
import { PincodeCheck } from "./PincodeCheck";
import { RecentlyViewed } from "./RecentlyViewed";
import { StockAlert } from "./StockAlert";
import { addToBag, toggleLike, useBag } from "./bag-store";
import { flyToBag } from "./QuickPick";
import {
  BagIcon,
  CrossIcon,
  HeartIcon,
  PinIcon,
  RefreshIcon,
  ShareIcon,
  ShieldIcon,
  TruckIcon,
  VideoIcon,
} from "./icons";
import { useDeliveryRules, useOpenPanel, useShopCatalog, useShopWhatsapp, type ShopReviewItem } from "./ShopFrame";

export function QuickViewSheet({
  slide,
  selectedSize,
  onPickSize,
  onSelectSlide,
  reviews = [],
  onClose,
  asPage = false,
  pageLink,
}: {
  slide: ArrivalSlide | null;
  selectedSize: string;
  onPickSize: (size: string) => void;
  onSelectSlide?: (slide: ArrivalSlide) => void;
  reviews?: ShopReviewItem[];
  onClose: () => void;
  /** The dress page (/dress/{id}): the same sections laid out in the page, not a popup, with a sticky buy bar. */
  asPage?: boolean;
  /** The dress page's full address, for the WhatsApp messages (the page passes it). */
  pageLink?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const sizeBlockRef = useRef<HTMLElement>(null);
  const scrollFrame = useRef(0);
  const programmatic = useRef(false);
  const openPanel = useOpenPanel();
  const whatsapp = useShopWhatsapp();
  const catalog = useShopCatalog();
  const rules = useDeliveryRules();
  const freeText = freeDeliveryText(rules);
  // Only what the owner wrote in admin, plus what the order steps themselves guarantee (stock is confirmed before paying).
  const promises: { icon: ReactNode; text: string }[] = [
    { icon: <TruckIcon />, text: freeText ?? "" },
    { icon: <RefreshIcon />, text: rules.sizeSwap },
    { icon: <VideoIcon />, text: rules.packingPhoto },
    { icon: <PinIcon />, text: rules.dispatchTime },
    { icon: <ShieldIcon />, text: "Stock checked before you pay" },
  ].filter((p) => p.text);
  const { likes } = useBag();

  const [viewAt, setViewAt] = useState(0);
  const [chartOpen, setChartOpen] = useState(false);
  const [sizePrompt, setSizePrompt] = useState(false);
  const [addedToast, setAddedToast] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [zoomAt, setZoomAt] = useState<number | null>(null);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const notifyRef = useRef<HTMLElement>(null);

  // Every dress opened (popup or page) joins this phone's Recently viewed.
  const viewedId = slide?.productId;
  useEffect(() => { if (viewedId) rememberViewed(viewedId); }, [viewedId]);

  // Reset only when another dress opens: the full details arriving for the same dress keep the view as it is.
  const openDress = slide ? (slide.productId ?? slide.key) : null;
  useEffect(() => {
    setZoomAt(null);
    setNotifyOpen(false);
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openDress !== null) {
      setViewAt(0);
      setChartOpen(false);
      setSizePrompt(false);
      setAddedToast(null);
      setShareNote(null);
      if (trackRef.current) trackRef.current.scrollLeft = 0;
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [openDress]);

  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);

  useEffect(() => {
    if (!shareNote) return;
    const t = setTimeout(() => setShareNote(null), 2500);
    return () => clearTimeout(t);
  }, [shareNote]);

  useEffect(() => {
    if (!addedToast) return;
    const t = setTimeout(() => setAddedToast(null), 4000);
    return () => clearTimeout(t);
  }, [addedToast]);

  const views = slide
    ? slide.views?.length
      ? slide.views
      : slide.image
        ? [{ label: "View", src: slide.image, full: slide.fit === "cover" }]
        : []
    : [];

  const goView = (idx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(views.length - 1, idx));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    programmatic.current = true;
    setViewAt(clamped);
    track.scrollTo({ left: clamped * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setTimeout(() => { programmatic.current = false; }, 380);
  };

  const onGalleryScroll = () => {
    if (programmatic.current) return;
    cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      const track = trackRef.current;
      if (!track || !track.clientWidth) return;
      const next = Math.round(track.scrollLeft / track.clientWidth);
      setViewAt(Math.max(0, Math.min(views.length - 1, next)));
    });
  };

  const card = slide ? cardFromSlide(slide) : null;
  const liked = card ? likes.includes(card.id) : false;
  const price = slide?.price ?? 0;
  const mrp = slide?.mrp ?? 0;
  const saved = mrp > price && price > 0 ? mrp - price : 0;
  const off = discountPercent(price, mrp);
  const soldOut = new Set(slide?.soldOutSizes ?? []);
  // The same default sizes as the card that goes in the bag (cardFromSlide), so every size shown can be added.
  const sizes = slide?.sizes ?? DEFAULT_SIZES;
  const freeSize = isFreeSize(slide?.sizes);
  const needsSize = Boolean(card && card.sizes.length > 0 && !card.sizes.includes(selectedSize));
  // Only a kurti gets the kurti chart; other dresses show no chart and no bust sizes (they can ask on WhatsApp).
  const chart = slide ? sizeChartFor(slide) : null;
  const bustBySize: Record<string, string> = chart ? Object.fromEntries(chart.map(([s, bust]) => [s, bust])) : {};
  const bustFit = selectedSize ? bustBySize[selectedSize] : undefined;
  const fabricInfo = fabricCareDetails(slide?.fabric);
  const careItems = slide?.care?.length ? careTiles(slide.care) : fabricInfo.careItems;
  const more = slide ? relatedItems(slide, catalog, 4) : { heading: "", items: [] };
  // Every colour of this dress (admin: Colour group), this one included, in the order they were added.
  const colours = slide?.colourGroup
    ? [...catalog.filter((i) => i.colourGroup === slide.colourGroup && i.productId !== slide.productId), slide]
        .sort((a, b) => (a.productId ?? 0) - (b.productId ?? 0))
    : [];
  // The dress's own facts for Product Details: only what admin holds for it.
  const facts = slide
    ? [
        { label: "Fabric", value: slide.fabric ?? "" },
        { label: "Wash care", value: careItems.map((c) => c.label).join(", ") },
        { label: "Collection", value: slide.collectionName ?? "" },
        { label: "Colour", value: slide.colourName ?? "" },
        { label: "Style", value: slide.tags?.[0] ?? "" },
        { label: "Detail", value: slide.tags?.slice(1).join(", ") ?? "" },
        { label: "Sizes", value: freeSize ? "Free size" : sizes.join(", ") },
      ].filter((f) => f.value)
    : [];
  const soldOutDress = Boolean(slide?.soldOut);
  // The sold-out sizes a shopper can ask to hear about, in the dress's own size order.
  const soldOutChoices = sizes.filter((s) => soldOut.has(s));
  const openNotify = () => {
    setNotifyOpen(true);
    requestAnimationFrame(() => {
      // Focus first: focusing during a smooth scroll stops the scroll halfway.
      notifyRef.current?.querySelector("input")?.focus({ preventScroll: true });
      notifyRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const guideToSize = () => {
    setSizePrompt(true);
    sizeBlockRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const onAddToBag = (button: HTMLElement) => {
    if (!card || !slide || soldOutDress) return;
    if (needsSize) {
      guideToSize();
      return;
    }
    // A full bag says so itself (the bag-full message); nothing flies in.
    if (!addToBag(card, selectedSize)) return;
    // The photo on show flies from the gallery into the bag.
    const photo = views[viewAt]?.src ?? slide.image;
    const stage = trackRef.current?.getBoundingClientRect();
    if (photo && stage) flyToBag(photo, stage, button);
    setAddedToast(selectedSize ? `Added Size ${selectedSize} to bag` : "Added to your bag");
  };

  // The dress's own page, so the shop sees exactly which piece (WhatsApp also shows its photo preview).
  const dressPath = slide?.href.startsWith("/dress/") ? slide.href
    : slide?.productId ? `/dress/${slide.productId}` : slide?.href.startsWith("/") ? slide.href : "";
  // The page gets its full address from the server (the same on the server and in the browser, so nothing jumps).
  const dressLink = pageLink ?? (dressPath && typeof window !== "undefined" ? `${window.location.origin}${dressPath}` : "");
  const priceLine = price > 0 ? `Price: ${rupees(price)}${mrp > price ? ` (MRP ${rupees(mrp)})` : ""}` : "";
  const dressDetails = slide
    ? [
        `Dress: ${slide.title}`,
        ...(slide.collectionName ? [`Collection: ${slide.collectionName}`] : []),
        ...(priceLine ? [priceLine] : []),
        ...(slide.fabric ? [`Fabric: ${slide.fabric}`] : []),
        ...(selectedSize ? [`Size: ${selectedSize}`] : []),
        ...(dressLink ? [`Link: ${dressLink}`] : []),
      ]
    : [];

  const dressInquiryMsg = slide
    ? [`Hi Diya Closet! I have a question about this dress:`, "", ...dressDetails, "", `Please share fit, stock & care details.`].join("\n")
    : "";
  const dressInquiryUrl = whatsapp && slide ? whatsappUrl(whatsapp, dressInquiryMsg) : null;
  // No chart for this dress: the size question goes to the shop instead.
  const sizeHelpUrl = whatsapp && slide && !chart && sizes.length > 0
    ? whatsappUrl(whatsapp, [`Hi Diya Closet! Which size should I take in this dress?`, "", ...dressDetails, "", `My usual size / measurements: `].join("\n"))
    : null;

  // The last few pieces of a size are asked for on WhatsApp instead of bagged, so the shop decides who gets them.
  const few = whatsapp && card && slide && !needsSize && !soldOutDress ? fewLeftFor(card, selectedSize) : 0;
  const keepUrl = few > 0 && whatsapp && slide
    ? whatsappUrl(whatsapp, [`Hi Diya Closet! I'd like this dress (only ${few} left on the site):`, "", ...dressDetails, "", `Could you keep it for me?`].join("\n"))
    : null;

  // Share: the phone's share sheet where there is one, else the link is copied.
  const onShare = async () => {
    if (!dressLink || !slide) return;
    if (navigator.share) {
      try { await navigator.share({ title: slide.title, url: dressLink }); } catch { /* closed by the shopper */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(dressLink);
      setShareNote("Link copied");
    } catch {
      setShareNote("Could not copy the link");
    }
  };

  const Title = asPage ? "h1" : "h2";
  const content = slide && card && (
        <div
          className="qv-shell"
          style={slide.accent ? ({ "--qv-accent": slide.accent } as CSSProperties) : undefined}
        >
          <div className="qv-handle" aria-hidden="true"><span /></div>

          <div className="qv-scroll" ref={scrollRef}>
            <div className="qv-stage">
              <div className="qv-stage-bar">
                {views.length > 0 ? (
                  <button type="button" className="qv-zoom-btn" aria-label="See photos full screen" onClick={() => setZoomAt(viewAt)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5M10.5 8v5M8 10.5h5" /></svg>
                  </button>
                ) : <span />}
                <div className="qv-stage-right">
                  {views.length > 1 && (
                    <span className="qv-view-count" aria-hidden="true">{viewAt + 1}/{views.length}</span>
                  )}
                  {!asPage && (
                    <button type="button" className="qv-close" aria-label="Close" onClick={onClose}>
                      <CrossIcon />
                    </button>
                  )}
                </div>
              </div>

              <div className="qv-track" ref={trackRef} onScroll={onGalleryScroll}>
                {views.length > 0 ? (
                  views.map((v, i) => (
                    // Keyed by slot, not by photo: the same photo may be in two slots (front and side).
                    // A tap on the photo opens it full screen (the photo itself takes no taps, so swiping stays smooth).
                    <div key={`${i}-${v.label}`} className={`qv-pane${v.full ? " is-full" : ""}`} onClick={() => setZoomAt(i)}>
                      <img
                        src={v.src}
                        alt={`${slide.title} - ${v.label}`}
                        draggable={false}
                        loading={i === 0 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    </div>
                  ))
                ) : (
                  <div className="qv-pane"><span className="photo-blank" /></div>
                )}
              </div>

              {(views.length > 1 || off > 0) && (
                <div className="qv-stage-foot">
                  {views.length > 1 ? (
                    <div className="qv-filmstrip" role="group" aria-label="Choose photo view">
                      {views.map((v, i) => (
                        <button
                          key={`${i}-${v.label}`}
                          type="button"
                          className={`qv-chip-img${i === viewAt ? " on" : ""}${v.full ? " is-full" : ""}`}
                          aria-current={i === viewAt ? "true" : undefined}
                          aria-label={`Show ${v.label} view`}
                          onClick={() => goView(i)}
                        >
                          <img src={v.thumb ?? v.src} alt="" decoding="async" />
                        </button>
                      ))}
                    </div>
                  ) : <span />}
                  {off > 0 && <span className="qv-off">−{off}%</span>}
                </div>
              )}
            </div>

            <div className="qv-body">
              {/* Name and price, the way big shops set them: the collection on top, the dress below, then the saving. */}
              <section className="qv-sec qv-head">
                <div className="qv-title-wrap">
                  {slide.collectionName && <span className="qv-brand">{slide.collectionName}</span>}
                  <Title className="qv-title">{slide.title}</Title>
                </div>
                <div className="qv-prices">
                  <strong>{price > 0 ? rupees(price) : "Ask price"}</strong>
                  {mrp > price && price > 0 && <span className="qv-mrp">MRP <s>{rupees(mrp)}</s></span>}
                  {off > 0 && <span className="qv-off-text">{off}% off</span>}
                </div>
                {slide.offerEnds && <small className="qv-offer-end">Offer till {shortDate(slide.offerEnds)}</small>}
              </section>

              {/* The same dress in its other colours (admin: Colour group), each opening its own page. */}
              {colours.length > 1 && (
                <section className="qv-sec qv-colours" aria-label="Colour">
                  <h3 className="qv-sec-title">Colour</h3>
                  <div className="qv-colour-row">
                    {colours.map((c) => {
                      const on = c.productId === slide.productId;
                      const cover = coverOf(c);
                      const tile = (
                        <>
                          <span className={`qv-colour-img${c.fit === "cover" ? " is-full" : ""}`}>{cover && <img src={cover} alt="" loading="lazy" decoding="async" />}</span>
                          <span className="qv-colour-name">{c.colourName || c.title}</span>
                        </>
                      );
                      if (on) return <span key={c.key} className="qv-colour on" aria-current="true">{tile}</span>;
                      return asPage
                        ? <Link key={c.key} href={c.href} className="qv-colour">{tile}</Link>
                        : <button key={c.key} type="button" className="qv-colour" onClick={() => onSelectSlide?.(c)}>{tile}</button>;
                    })}
                  </div>
                </section>
              )}

              {/* Size selector */}
              {sizes.length > 0 && (
                <section ref={sizeBlockRef} className={`qv-sec qv-size-block${sizePrompt ? " is-gentle" : ""}`}>
                  <div className="qv-size-head">
                    <h3 className="qv-sec-title">{sizePrompt ? <b className="qv-gentle">Pick a size first</b> : "Select Size"}</h3>
                    {chart ? (
                      <button type="button" className="qv-chart-link" aria-expanded={chartOpen} onClick={() => setChartOpen((o) => !o)}>
                        {chartOpen ? "Hide chart" : "Size chart"}
                      </button>
                    ) : sizeHelpUrl && (
                      <a className="qv-chart-link" href={sizeHelpUrl} target="_blank" rel="noopener">Ask your size</a>
                    )}
                  </div>

                  <div className="qv-seg" role="group" aria-label="Choose a size">
                    {sizes.map((sz) => {
                      const out = soldOut.has(sz);
                      const picked = selectedSize === sz;
                      const bust = bustBySize[sz];
                      return (
                        <button
                          key={sz}
                          type="button"
                          disabled={out}
                          className={`qv-seg-btn${picked ? " on" : ""}${out ? " out" : ""}`}
                          aria-pressed={picked}
                          aria-label={out ? `Size ${sz} sold out` : `Size ${sz}${bust ? `, ${bust} bust` : ""}`}
                          onClick={() => {
                            setSizePrompt(false);
                            onPickSize(sz);
                          }}
                        >
                          <span className="qv-sz-code">{sz}</span>
                          {bust && <small className="qv-sz-bust">{out ? "Sold" : bust}</small>}
                        </button>
                      );
                    })}
                  </div>
                  {selectedSize && bustFit && <p className="qv-fit-line">Size {selectedSize} fits a {bustFit} bust</p>}

                  {chart && chartOpen && (
                    <div className="qv-chart">
                      <div className="qv-chart-row qv-chart-head">
                        <span>Size</span><span>Bust</span><span>Length</span>
                      </div>
                      {chart.map(([sz, bust, len]) => (
                        <div key={sz} className={`qv-chart-row${selectedSize === sz ? " on" : ""}`}>
                          <span>{sz}</span><span>{bust}</span><span>{len}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
              {/* One size for everybody (a saree): nothing to pick. */}
              {freeSize && (
                <p className="qv-sec qv-free-size"><b>Free size</b> · one size fits all, nothing to pick</p>
              )}

              {/* Sold out (a size, or the whole dress): leave a number to hear when it is back. */}
              {slide.productId && (soldOutDress || soldOutChoices.length > 0) && (
                <StockAlert
                  key={slide.productId}
                  productId={slide.productId}
                  sizes={soldOutDress ? [] : soldOutChoices}
                  wholeDress={soldOutDress}
                  open={notifyOpen}
                  onOpen={() => setNotifyOpen(true)}
                  sectionRef={notifyRef}
                />
              )}

              {/* Direct WhatsApp Dress & Fit Enquiry Card — only when the shop has a WhatsApp number */}
              {dressInquiryUrl && (
                <div className="qv-sec qv-wa-sec">
                  <a className="qv-wa-card" href={dressInquiryUrl} target="_blank" rel="noopener" aria-label={`Chat on WhatsApp about ${slide.title}`}>
                    <div className="qv-wa-copy">
                      <strong>Unsure about the <em>fit?</em></strong>
                      <span>Chat with <b>Diya</b> about this</span>
                    </div>
                    <span className="qv-wa-btn" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <path className="qv-wa-bubble" d="M12 3.4a8.6 8.6 0 0 0-7.4 13L3.4 20.6l4.3-1.1A8.6 8.6 0 1 0 12 3.4z" />
                        <path className="qv-wa-phone" d="M9.1 8.2c.2-.4.5-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.1.3 0 .5c.5.9 1.3 1.7 2.3 2.2c.2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.6.8c.2.1.3.3.3.5c0 .5-.2 1.2-.7 1.5c-.6.4-1.4.5-2.3.2c-1.3-.4-2.6-1.3-3.6-2.4c-.9-1-1.6-2.2-1.8-3.3c-.1-.8.1-1.5.7-1.9z" />
                      </svg>
                    </span>
                  </a>
                </div>
              )}

              {/* The shop's promises: set in admin (Shop details), never written into the code. */}
              <section className="qv-sec qv-delivery" aria-label="Delivery details">
                <h3 className="qv-sec-title">Delivery Details</h3>
                <PincodeCheck
                  areas={rules.deliveryAreas}
                  askUrl={whatsapp && slide ? whatsappUrl(whatsapp, [`Hi Diya Closet! Do you deliver to my pincode?`, "", ...dressDetails, "", `My pincode: `].join("\n")) : null}
                />
                {promises.length > 0 && (
                  <ul className="qv-promise-list">
                    {promises.map((p) => (
                      <li key={p.text}><span className="qv-promise-icon">{p.icon}</span><span>{p.text}</span></li>
                    ))}
                  </ul>
                )}
                <a className="qv-help-link" href="/help">Delivery, payment and ordering help</a>
              </section>

              {/* Only this dress's own facts, two to a row. */}
              <section className="qv-sec qv-product-details" aria-label="Product details">
                <h3 className="qv-sec-title">Product Details</h3>
                {(slide.details || slide.description) && <p className="qv-desc">{slide.details || slide.description}</p>}
                {facts.length > 0 && (
                  <dl className="qv-facts">
                    {facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
                  </dl>
                )}
              </section>

              {/* Real Community Reviews from Diya Closet DB */}
              {reviews.length > 0 && (
                <section className="qv-reviews" aria-label="Customer loves">
                  <div className="qv-sec-head">
                    {/* Shop-wide notes from customers, not reviews of this one piece. */}
                    <h3 className="qv-sec-title">From our shoppers</h3>
                  </div>
                  <div className="qv-rev-row">
                    {reviews.map((r) => (
                      <article className="qv-rev-card" key={r.id}>
                        <p>{r.text}</p>
                        <span className="qv-rev-author">— {r.name}</span>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* More from this collection */}
              {more.items.length > 0 && (
                <section className="qv-more" aria-label={more.heading}>
                  <div className="qv-sec-head">
                    <h3 className="qv-sec-title">{more.heading}</h3>
                  </div>
                  <div className="qv-more-grid grid wide">
                    {more.items.map((item) => <ColCard key={item.key} item={item} />)}
                  </div>
                </section>
              )}

              {/* What this phone looked at lately (this dress and the ones just above left out). */}
              <RecentlyViewed exclude={[...(slide.productId ? [slide.productId] : []), ...more.items.flatMap((i) => (i.productId ? [i.productId] : []))]} className="qv-recent" />
            </div>
          </div>

          {addedToast && (
            <div className="qv-added-bar" role="status">
              <span>✓ {addedToast}</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openPanel("bag");
                }}
              >
                View Bag →
              </button>
            </div>
          )}

          {shareNote && <div className="qv-share-note" role="status">{shareNote}</div>}

          {zoomAt !== null && views.length > 0 && (
            <PhotoZoom views={views} start={zoomAt} title={slide.title} onClose={() => setZoomAt(null)} />
          )}

          {/* Share, like, add: small square boxes and one wide button, as big shops set them. */}
          <div className="qv-actions">
            <button type="button" className="qv-box-btn" aria-label={`Share ${slide.title}`} onClick={onShare}>
              <ShareIcon />
            </button>
            <button
              type="button"
              className={`qv-box-btn qv-box-heart${liked ? " on" : ""}`}
              aria-pressed={liked}
              aria-label={liked ? `Remove ${slide.title} from likes` : `Save ${slide.title} to likes`}
              onClick={() => toggleLike(card)}
            >
              <HeartIcon />
            </button>
            {soldOutDress ? (
              slide.productId ? (
                <button type="button" className="qv-primary qv-sold-notify" onClick={openNotify}>Sold out · Notify me</button>
              ) : (
                <button type="button" className="qv-primary qv-sold" disabled>Sold out</button>
              )
            ) : keepUrl ? (
              <a className="qv-primary" href={keepUrl} target="_blank" rel="noopener">
                Only {few} left · Ask on WhatsApp <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <button type="button" className="qv-primary" onClick={(e) => onAddToBag(e.currentTarget)}>
                <BagIcon />
                {addedToast ? "Add 1 more" : "Add to Bag"}
              </button>
            )}
          </div>
        </div>
  );

  if (asPage) return <div className="qv-page">{content}</div>;
  return (
    <dialog
      ref={dialogRef}
      className="qv-dialog"
      aria-label={slide ? `${slide.title} details` : "Quick view"}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {content}
    </dialog>
  );
}
