"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowLeftIcon, CrossIcon } from "./icons";

export type ZoomView = { src: string; label: string };

const MAX = 4;
const TAP_ZOOM = 2.5;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * A dress's photos over the whole screen. Phone: pinch or double-tap to zoom, drag to look around, swipe for the
 * next photo. Laptop: click to zoom in and out, the wheel zooms, arrow keys change the photo, Esc closes.
 */
export function PhotoZoom({ views, start, title, onClose }: { views: ZoomView[]; start: number; title: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(clamp(start, 0, views.length - 1));
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const [swipe, setSwipe] = useState(0);
  const [moving, setMoving] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    kind: "pan" | "pinch" | "swipe" | "tap"; x0: number; y0: number; t0: number; base: { s: number; x: number; y: number }; dist?: number; mid?: { x: number; y: number };
  } | null>(null);
  const lastTap = useRef(0);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  /** Keeps a zoomed photo from being dragged off the screen. */
  const fit = (s: number, x: number, y: number) => {
    const box = stageRef.current?.getBoundingClientRect();
    if (!box || s <= 1.01) return { s: 1, x: 0, y: 0 };
    const mx = ((s - 1) * box.width) / 2;
    const my = ((s - 1) * box.height) / 2;
    return { s, x: clamp(x, -mx, mx), y: clamp(y, -my, my) };
  };
  /** Zooms to `s` keeping the point (cx, cy) on the screen where it is. */
  const zoomAt = (s: number, cx: number, cy: number, from = viewRef.current) => {
    const box = stageRef.current?.getBoundingClientRect();
    if (!box) return;
    const px = cx - (box.left + box.width / 2);
    const py = cy - (box.top + box.height / 2);
    const k = s / from.s;
    setView(fit(s, px - (px - from.x) * k, py - (py - from.y) * k));
  };

  const go = (next: number) => {
    const n = clamp(next, 0, views.length - 1);
    if (n === at) return;
    setAt(n);
    setView({ s: 1, x: 0, y: 0 });
  };

  // The wheel zooms (a listener of our own: React's wheel listener cannot stop the page behind from scrolling).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = viewRef.current;
      zoomAt(clamp(v.s * Math.exp(-e.deltaY * 0.002), 1, MAX), e.clientX, e.clientY, v);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  });

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(at + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(at - 1); }
  };

  const down = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const base = viewRef.current;
    if (pts.length === 2) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      gesture.current = { kind: "pinch", x0: 0, y0: 0, t0: Date.now(), base, dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    } else if (pts.length === 1) {
      gesture.current = { kind: "tap", x0: e.clientX, y0: e.clientY, t0: Date.now(), base };
    }
    setMoving(true);
  };

  const move = (e: ReactPointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    const pts = [...pointers.current.values()];
    if (g.kind === "pinch" && pts.length >= 2 && g.dist && g.mid) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const s = clamp((g.base.s * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist, 1, MAX);
      const box = stageRef.current!.getBoundingClientRect();
      const px = g.mid.x - (box.left + box.width / 2);
      const py = g.mid.y - (box.top + box.height / 2);
      const k = s / g.base.s;
      setView(fit(s, px - (px - g.base.x) * k + (mid.x - g.mid.x), py - (py - g.base.y) * k + (mid.y - g.mid.y)));
      return;
    }
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    if (g.kind === "tap" && Math.hypot(dx, dy) > 8) g.kind = g.base.s > 1 ? "pan" : "swipe";
    if (g.kind === "pan") setView(fit(g.base.s, g.base.x + dx, g.base.y + dy));
    if (g.kind === "swipe") setSwipe(dx);
  };

  const up = (e: ReactPointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (pointers.current.size > 0) {
      // One finger of a pinch lifted: the other one goes on as a drag from where it is.
      const [p] = [...pointers.current.values()];
      if (p) gesture.current = { kind: "pan", x0: p.x, y0: p.y, t0: Date.now(), base: viewRef.current };
      return;
    }
    gesture.current = null;
    setMoving(false);
    if (!g) return;
    if (g.kind === "swipe") {
      const width = stageRef.current?.clientWidth ?? 1;
      if (swipe < -Math.min(80, width / 5)) go(at + 1);
      else if (swipe > Math.min(80, width / 5)) go(at - 1);
      setSwipe(0);
      return;
    }
    if (g.kind !== "tap" || e.type === "pointercancel") return;
    // A mouse click zooms in or out; on a touch screen it takes two quick taps (one tap is too easy by accident).
    const now = Date.now();
    const double = now - lastTap.current < 320;
    lastTap.current = double ? 0 : now;
    if (e.pointerType === "mouse" || double) {
      if (viewRef.current.s > 1) setView({ s: 1, x: 0, y: 0 });
      else zoomAt(TAP_ZOOM, e.clientX, e.clientY);
    }
  };

  const zoomed = view.s > 1;
  return (
    <dialog
      ref={dialogRef}
      className="zoom"
      aria-label={`${title} photos`}
      // React passes a dialog's close and cancel on to the dialog around it (the quick view): stop them here.
      onClose={(e) => { e.stopPropagation(); onClose(); }}
      onCancel={(e) => e.stopPropagation()}
      onKeyDown={(e) => { e.stopPropagation(); onKey(e); }}
    >
      <div className="zoom-bar">
        <button type="button" className="zoom-btn" aria-label="Close photos" onClick={() => dialogRef.current?.close()}><CrossIcon /></button>
        {views.length > 1 && <span className="zoom-count" aria-live="polite">{at + 1} / {views.length}</span>}
      </div>
      <div
        ref={stageRef}
        className={`zoom-stage${zoomed ? " is-zoomed" : ""}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <div className="zoom-strip" style={{ transform: `translateX(calc(${-at * 100}% + ${swipe}px))`, transition: moving ? "none" : undefined }}>
          {views.map((v, i) => (
            <div className="zoom-slide" key={`${i}-${v.label}`}>
              <img
                src={v.src}
                alt={`${title} - ${v.label}`}
                draggable={false}
                style={i === at ? { transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transition: moving ? "none" : undefined } : undefined}
              />
            </div>
          ))}
        </div>
      </div>
      {views.length > 1 && (
        <>
          <button type="button" className="zoom-btn zoom-prev" aria-label="Previous photo" disabled={at === 0} onClick={() => go(at - 1)}><ArrowLeftIcon /></button>
          <button type="button" className="zoom-btn zoom-next" aria-label="Next photo" disabled={at === views.length - 1} onClick={() => go(at + 1)}><ArrowLeftIcon /></button>
          <div className="zoom-dots" aria-hidden="true">{views.map((v, i) => <span key={`${i}-${v.label}`} className={i === at ? "on" : undefined} />)}</div>
        </>
      )}
      <p className="zoom-hint" aria-hidden="true">
        {zoomed ? "Drag to look around" : <><span className="zoom-hint-touch">Double-tap or pinch to zoom</span><span className="zoom-hint-mouse">Click or scroll to zoom</span></>}
      </p>
    </dialog>
  );
}
