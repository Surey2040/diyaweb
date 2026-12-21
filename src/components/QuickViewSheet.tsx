"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rupees, whatsappUrl } from "@/lib/format";
import type { ArrivalSlide } from "./ArrivalsCarousel";
import { CrossIcon, SizeIcon, StarIcon } from "./icons";

const SIZE_CHART: [size: string, bust: string, length: string][] = [
  ["S", '36"', '29"'],
  ["M", '38"', '29.5"'],
  ["L", '40"', '30"'],
  ["XL", '42"', '30.5"'],
  ["XXL", '44"', '31"'],
];

export function QuickViewSheet({
  slide,
  whatsapp,
  selectedSize,
  onPickSize,
  onClose,
}: {
  slide: ArrivalSlide | null;
  whatsapp?: string;
  selectedSize: string;
  onPickSize: (size: string) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollFrame = useRef(0);
  const programmatic = useRef(false);

  const [viewAt, setViewAt] = useState(0);
  const [chartOpen, setChartOpen] = useState(false);
  const [sizeWarn, setSizeWarn] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (slide) {
      setViewAt(0);
      setChartOpen(false);
      setSizeWarn(false);
      if (trackRef.current) trackRef.current.scrollLeft = 0;
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [slide]);

  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);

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

  const price = slide?.price ?? 0;
  const mrp = slide?.mrp ?? 0;
  const off = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const soldOut = new Set(slide?.soldOutSizes ?? []);
  const rating = slide?.rating ?? 4.8;
  const reviews = slide?.reviews ?? 120;
  const sizes = slide?.sizes?.length ? slide.sizes : ["S", "M", "L", "XL"];

  const orderHref = slide
    ? whatsapp
      ? whatsappUrl(
          whatsapp,
          `Hi Diya Closet! I'd love to order ${slide.title}${selectedSize ? ` (Size ${selectedSize})` : ""}${price ? ` — ${rupees(price)}` : ""}.`,
        )
      : slide.href
    : "#";

  const onCtaClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (sizes.length && !selectedSize) {
      e.preventDefault();
      setSizeWarn(true);
      setTimeout(() => setSizeWarn(false), 900);
    }
  };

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
      {slide && (
        <div className="qv-shell">
          <div className="qv-scroll">
            {/* Airy full-bleed studio gallery */}
            <div className="qv-stage">
              <div className="qv-stage-bar">
                <div className="qv-rating" aria-label={`${rating} out of 5 stars, ${reviews} reviews`}>
                  <StarIcon />
                  <strong>{rating.toFixed(1)}</strong>
                  <span>{reviews}</span>
                </div>
                <button type="button" className="qv-close" aria-label="Close" onClick={onClose}>
                  <CrossIcon />
                </button>
              </div>

              <div className="qv-track" ref={trackRef} onScroll={onGalleryScroll}>
                {views.map((v, i) => (
                  <div key={v.src} className={`qv-pane${v.full ? " is-full" : ""}`}>
                    <img
                      src={v.src}
                      alt={`${slide.title} - ${v.label}`}
                      draggable={false}
                      loading={i <= 1 ? "eager" : "lazy"}
                    />
                  </div>
                ))}
              </div>

              {/* Bottom floating glass filmstrip + discount pill */}
              <div className="qv-stage-foot">
                {views.length > 1 && (
                  <div className="qv-filmstrip" role="tablist" aria-label="Choose photo view">
                    {views.map((v, i) => (
                      <button
                        key={v.src}
                        type="button"
                        role="tab"
                        className={`qv-chip-img${i === viewAt ? " on" : ""}${v.full ? " is-full" : ""}`}
                        aria-selected={i === viewAt}
                        aria-label={`Show ${v.label} view`}
                        onClick={() => goView(i)}
                      >
                        <img src={v.src} alt="" />
                      </button>
                    ))}
                  </div>
                )}
                {off > 0 && <span className="qv-off">−{off}%</span>}
              </div>
            </div>

            {/* Editorial minimalist info panel */}
            <div className="qv-body">
              <div className="qv-head">
                <div>
                  <span className="qv-fabric">{slide.fabric ?? "Boutique Edit"}</span>
                  <h2 className="qv-title">{slide.title}</h2>
                </div>
                {price > 0 && (
                  <div className="qv-prices">
                    <strong>{rupees(price)}</strong>
                    {mrp > price && <span>{rupees(mrp)}</span>}
                  </div>
                )}
              </div>

              <p className="qv-desc">{slide.details ?? slide.description}</p>

              {slide.tags && slide.tags.length > 0 && (
                <div className="qv-tags">
                  {slide.tags.map((t) => <span key={t}>{t}</span>)}
                  <span>Easy swap</span>
                </div>
              )}

              {/* Sleek iOS-style segmented size bar */}
              <div className={`qv-size-block${sizeWarn ? " is-warn" : ""}`}>
                <div className="qv-size-head">
                  <span>{sizeWarn ? <b className="qv-warn">Pick a size first</b> : selectedSize ? <>Size <b>{selectedSize}</b></> : "Select size"}</span>
                  <button type="button" className="qv-guide-btn" aria-expanded={chartOpen} onClick={() => setChartOpen((o) => !o)}>
                    <SizeIcon />
                    <span>{chartOpen ? "Hide guide" : "Size guide"}</span>
                  </button>
                </div>

                <div className="qv-seg" role="group" aria-label="Choose a size">
                  {sizes.map((sz) => {
                    const out = soldOut.has(sz);
                    const picked = selectedSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={out}
                        className={`qv-seg-btn${picked ? " on" : ""}${out ? " out" : ""}`}
                        aria-pressed={picked}
                        aria-label={out ? `Size ${sz} sold out` : `Size ${sz}`}
                        onClick={() => {
                          setSizeWarn(false);
                          onPickSize(sz);
                        }}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>

                {chartOpen && (
                  <div className="qv-chart">
                    <div className="qv-chart-row qv-chart-head">
                      <span>Size</span><span>Bust</span><span>Length</span>
                    </div>
                    {SIZE_CHART.map(([sz, bust, len]) => (
                      <div key={sz} className={`qv-chart-row${selectedSize === sz ? " on" : ""}`}>
                        <span>{sz}</span><span>{bust}</span><span>{len}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Crisp modern split action bar */}
          <div className="qv-actions">
            <Link className="qv-secondary" href={slide.href} onClick={onClose}>
              View all
            </Link>
            <a
              className={`qv-primary${sizes.length && !selectedSize ? " idle" : ""}`}
              href={orderHref}
              target={whatsapp ? "_blank" : undefined}
              rel={whatsapp ? "noopener" : undefined}
              onClick={onCtaClick}
            >
              {whatsapp
                ? selectedSize
                  ? `Order ${selectedSize} · ${rupees(price)}`
                  : `Order on WhatsApp · ${rupees(price)}`
                : selectedSize
                  ? `Shop Size ${selectedSize}`
                  : "Shop now"}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      )}
    </dialog>
  );
}
