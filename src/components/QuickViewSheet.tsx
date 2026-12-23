"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { rupees, whatsappUrl } from "@/lib/format";
import { freeDeliveryText, shortDate } from "@/lib/pricing";
import { cardFromSlide, careTiles, coverOf, DEFAULT_SIZES, discountPercent, fabricCareDetails, fewLeftFor, isFreeSize, relatedItems, sizeChartFor } from "@/lib/quick-view";
import type { ArrivalSlide } from "./ArrivalsCarousel";
import { addToBag, startBuyNow, toggleLike, useBag } from "./bag-store";
import { flyToBag } from "./QuickPick";
import {
  CrossIcon,
  HeartIcon,
  MessageIcon,
  PinIcon,
  PlusIcon,
  RefreshIcon,
  ShieldIcon,
  SizeIcon,
  TruckIcon,
  VideoIcon,
} from "./icons";
import { useDeliveryRules, useOpenPanel, useShopCatalog, useShopWhatsapp, type ShopReviewItem } from "./ShopFrame";

/** The outfit guide's tabs, in order. */
const INFO_TABS = [
  { id: "details", mark: "✦", label: "Details" },
  { id: "fabric", mark: "🌿", label: "Fabric" },
  { id: "care", mark: "🫧", label: "Care" },
] as const;
type InfoTab = (typeof INFO_TABS)[number]["id"];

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
  const sizeBlockRef = useRef<HTMLDivElement>(null);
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
  const [infoTab, setInfoTab] = useState<InfoTab>("details");
  const tabIds = useId();
  // Arrow keys, Home and End move between the guide's tabs (and open the one reached), as tabs should.
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = INFO_TABS.findIndex((t) => t.id === infoTab);
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? INFO_TABS.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = INFO_TABS[(to + INFO_TABS.length) % INFO_TABS.length]!;
    setInfoTab(next.id);
    document.getElementById(`${tabIds}-${next.id}`)?.focus();
  };

  // Reset only when another dress opens: the full details arriving for the same dress keep the view as it is.
  const openDress = slide ? (slide.productId ?? slide.key) : null;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openDress !== null) {
      setViewAt(0);
      setChartOpen(false);
      setSizePrompt(false);
      setAddedToast(null);
      setInfoTab("details");
      if (trackRef.current) trackRef.current.scrollLeft = 0;
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [openDress]);

  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);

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
  const soldOutDress = Boolean(slide?.soldOut);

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

  // Buy now: this one dress goes through the order form (saved, pieces kept, then WhatsApp); the bag is left alone.
  const onBuyNow = () => {
    if (!card || !slide || soldOutDress) return;
    if (needsSize) {
      guideToSize();
      return;
    }
    startBuyNow(card, selectedSize);
    onClose();
    openPanel("bag");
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
                <span />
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
                    <div key={`${i}-${v.label}`} className={`qv-pane${v.full ? " is-full" : ""}`}>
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
              <div className="qv-head">
                <div className="qv-title-wrap">
                  <span className="qv-fabric">
                    {slide.accent && <i className="qv-swatch" aria-hidden="true" />}
                    {slide.fabric ?? "Boutique Edit"}
                  </span>
                  <Title className="qv-title">{slide.title}</Title>
                </div>
                <button
                  type="button"
                  className={`qv-heart${liked ? " on" : ""}`}
                  aria-pressed={liked}
                  aria-label={liked ? `Remove ${slide.title} from likes` : `Save ${slide.title} to likes`}
                  onClick={() => toggleLike(card)}
                >
                  <HeartIcon />
                </button>
              </div>

              {price > 0 && (
                <div className="qv-prices">
                  <strong>{rupees(price)}</strong>
                  {mrp > price && <s>{rupees(mrp)}</s>}
                  {saved > 0 && <small className="qv-save">Save {rupees(saved)}</small>}
                  {slide.offerEnds && <small className="qv-offer-end">Offer till {shortDate(slide.offerEnds)}</small>}
                </div>
              )}

              {(slide.details || slide.description) && <p className="qv-desc">{slide.details || slide.description}</p>}

              {/* Size selector */}
              {sizes.length > 0 && (
                <div ref={sizeBlockRef} className={`qv-size-block${sizePrompt ? " is-gentle" : ""}`}>
                  <div className="qv-size-head">
                    <span>
                      {sizePrompt ? (
                        <b className="qv-gentle">Choose your size below ✨</b>
                      ) : selectedSize ? (
                        <>Size <b>{selectedSize}</b>{bustFit && <em className="qv-fit-note"> · {bustFit} bust</em>}</>
                      ) : (
                        chart ? "Choose your size (Bust)" : "Choose your size"
                      )}
                    </span>
                    {chart ? (
                      <button type="button" className="qv-guide-btn" aria-expanded={chartOpen} onClick={() => setChartOpen((o) => !o)}>
                        <SizeIcon />
                        <span>{chartOpen ? "Hide guide" : "Size guide"}</span>
                      </button>
                    ) : sizeHelpUrl && (
                      <a className="qv-guide-btn" href={sizeHelpUrl} target="_blank" rel="noopener">
                        <SizeIcon />
                        <span>Ask us your size</span>
                      </a>
                    )}
                  </div>

                  <div className="qv-seg" role="group" aria-label="Choose a size" style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(sizes.length, 3), 6)}, minmax(0, 1fr))` }}>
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
                </div>
              )}
              {/* One size for everybody (a saree): nothing to pick. */}
              {freeSize && (
                <p className="qv-free-size"><b>Free size</b> · one size fits all, nothing to pick</p>
              )}

              {/* Direct WhatsApp Dress & Fit Enquiry Card — only when the shop has a WhatsApp number */}
              {dressInquiryUrl && (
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
              )}

              {/* The shop's promises: set in admin (Shop details), never written into the code. */}
              <div className="qv-trust" aria-label="Our promises" data-count={promises.length}>
                {promises.map((p) => (
                  <div className="qv-trust-item" key={p.text}>
                    {p.icon}
                    <span>{p.text}</span>
                  </div>
                ))}
              </div>
              <a className="qv-help-link" href="/help">Delivery, payment and ordering help</a>

              {/* Boutique Atelier Dossier Switcher: Story, Fabric, Wash Care */}
              <div className="qv-dossier">
                {/* Real tabs: each controls the panel below; only the open one is in the Tab order, arrows move between them. */}
                <div className="qv-dossier-tabs" role="tablist" aria-label="Outfit guide" onKeyDown={onTabKey}>
                  {INFO_TABS.map((t) => (
                    <button
                      key={t.id}
                      id={`${tabIds}-${t.id}`}
                      type="button"
                      role="tab"
                      className={`qv-dtab${infoTab === t.id ? " on" : ""}`}
                      aria-selected={infoTab === t.id}
                      aria-controls={`${tabIds}-panel`}
                      tabIndex={infoTab === t.id ? 0 : -1}
                      onClick={() => setInfoTab(t.id)}
                    >
                      <span aria-hidden="true">{t.mark}</span> {t.label}
                    </button>
                  ))}
                </div>

                <div className="qv-dossier-body" role="tabpanel" id={`${tabIds}-panel`} aria-labelledby={`${tabIds}-${infoTab}`} tabIndex={0}>
                  {infoTab === "details" && (
                    <div className="qv-dossier-pane">
                      {(slide.details || slide.description) && <p className="qv-dquote">“{slide.details || slide.description}”</p>}
                      <div className="qv-spec-grid">
                        {/* Only the dress's own facts (no "small-batch" claim made for every dress). */}
                        {slide.fabric && <div><small>Fabric</small><b>{slide.fabric}</b></div>}
                        <div><small>Silhouette</small><b>{slide.tags?.[0] ?? "Boutique fit"}</b></div>
                        {slide.tags?.[1] && <div><small>Detail</small><b>{slide.tags[1]}</b></div>}
                      </div>
                    </div>
                  )}

                  {infoTab === "fabric" && (
                    <div className="qv-dossier-pane">
                      <span className="qv-dhead">{fabricInfo.headline}</span>
                      <p>{fabricInfo.fabricCopy}</p>
                      <div className="qv-mood-row">
                        {fabricInfo.fabricMoods.map((m) => (
                          <span key={m.label} className="qv-mood-chip">
                            <i aria-hidden="true">{m.emoji}</i>
                            {m.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {infoTab === "care" && (
                    <div className="qv-dossier-pane">
                      <div className="qv-care-grid">
                        {careItems.map((c) => (
                          <div key={c.label} className="qv-care-tile">
                            <span aria-hidden="true">{c.emoji}</span>
                            <b>{c.label}</b>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Real Community Reviews from Diya Closet DB */}
              {reviews.length > 0 && (
                <section className="qv-reviews" aria-label="Customer loves">
                  <div className="qv-sec-head">
                    {/* Shop-wide notes from customers, not reviews of this one piece. */}
                    <h3>From our shoppers</h3>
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
                    <h3>{more.heading}</h3>
                  </div>
                  <div className="qv-more-grid">
                    {more.items.map((item) => {
                      const cover = coverOf(item);
                      const mCard = cardFromSlide(item);
                      const mLiked = likes.includes(mCard.id);
                      const mOff = discountPercent(item.price, item.mrp);
                      const switchToItem = () => onSelectSlide?.(item);
                      return (
                        <article className="qv-more-card" key={item.key}>
                          <div
                            className={`qv-more-stage${item.fit === "cover" ? " is-full" : ""}`}
                            onClick={switchToItem}
                          >
                            {cover && <img src={cover} alt={item.title} loading="lazy" decoding="async" />}
                            {mOff > 0 && <span className="col-badge">−{mOff}%</span>}
                            <button
                              type="button"
                              className={`card-heart qv-more-heart${mLiked ? " on" : ""}`}
                              aria-pressed={mLiked}
                              aria-label={mLiked ? `Remove ${item.title} from likes` : `Save ${item.title} to likes`}
                              onClick={(e) => { e.stopPropagation(); toggleLike(mCard); }}
                            >
                              <HeartIcon />
                            </button>
                            <button
                              type="button"
                              className="qv-more-plus"
                              aria-label={`View ${item.title}`}
                              onClick={(e) => { e.stopPropagation(); switchToItem(); }}
                            >
                              <PlusIcon />
                            </button>
                          </div>
                          <button type="button" className="qv-more-foot" onClick={switchToItem}>
                            <strong>{item.title}</strong>
                            <span>
                              {item.price ? <b>{rupees(item.price)}</b> : <b>Ask price</b>}
                              {item.mrp && item.price && item.mrp > item.price ? <s>{rupees(item.mrp)}</s> : null}
                            </span>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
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

          <div className="qv-actions">
            {/* Ask on WhatsApp, always one tap away beside the buy buttons. */}
            {dressInquiryUrl && (
              <a className="qv-heart qv-act-wa" href={dressInquiryUrl} target="_blank" rel="noopener" aria-label={`Ask about ${slide.title} on WhatsApp`}>
                <MessageIcon />
              </a>
            )}
            {soldOutDress ? (
              <button type="button" className="qv-primary qv-sold" disabled>Sold out</button>
            ) : keepUrl ? (
              <a className="qv-primary" href={keepUrl} target="_blank" rel="noopener">
                Only {few} left · Ask on WhatsApp <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <>
              <button
                type="button"
                className="qv-outline"
                onClick={(e) => onAddToBag(e.currentTarget)}
              >
                {addedToast ? "Add +1 more" : "Add to bag"}
              </button>

              <button type="button" className="qv-primary" onClick={onBuyNow}>
                {price > 0 ? `Buy now · ${rupees(price)}` : "Buy now"}
              </button>
              </>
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
