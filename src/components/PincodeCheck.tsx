"use client";

import { useState } from "react";
import { deliveryToPincode, parseDeliveryAreas, type PincodeAnswer } from "@/lib/delivery-areas";
import { savePincode, useSavedPincode } from "./device-store";
import { PinIcon } from "./icons";

/**
 * "Check delivery": a pincode in, the owner's own words out (admin, Shop details, Delivery areas). Shown only when
 * the owner has filled those in. The last pincode is remembered on this phone.
 */
export function PincodeCheck({ areas, askUrl }: { areas: string; askUrl: string | null }) {
  const parsed = parseDeliveryAreas(areas);
  const savedPin = useSavedPincode();
  const [typed, setTyped] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{ pin: string; result: PincodeAnswer } | null>(null);
  if (!parsed.ok || !parsed.rules.length) return null;
  const value = typed ?? savedPin;
  // A remembered pincode answers straight away.
  const shown = answer ?? (typed === null && savedPin ? { pin: savedPin, result: deliveryToPincode(parsed.rules, savedPin) } : null);

  const check = () => {
    const result = deliveryToPincode(parsed.rules, value);
    setAnswer({ pin: value.replace(/\s+/g, ""), result });
    if (result.kind !== "bad") savePincode(value.replace(/\s+/g, ""));
  };

  return (
    <div className="pin-check">
      <form className="pin-row" onSubmit={(e) => { e.preventDefault(); check(); }}>
        <span className="pin-icon" aria-hidden="true"><PinIcon /></span>
        <input
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={7}
          placeholder="Enter pincode"
          aria-label="Delivery pincode"
          value={value}
          onChange={(e) => { setTyped(e.target.value.replace(/[^\d ]/g, "")); setAnswer(null); }}
        />
        <button className="pin-go">Check</button>
      </form>
      {shown && (
        <p className={`pin-answer is-${shown.result.kind}`} role="status">
          {shown.result.kind === "bad" && "Enter a 6 digit pincode."}
          {shown.result.kind === "yes" && <>Delivers to <b>{shown.pin}</b> in {shown.result.text}</>}
          {shown.result.kind === "no" && (
            <>We do not deliver to <b>{shown.pin}</b> yet.{askUrl && <> <a href={askUrl} target="_blank" rel="noopener">Ask us on WhatsApp</a></>}</>
          )}
        </p>
      )}
    </div>
  );
}
