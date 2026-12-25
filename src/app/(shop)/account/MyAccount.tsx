"use client";

import { useEffect, useState } from "react";
import { useBag } from "@/components/bag-store";
import { forgetDetails, forgetViewed, useSavedDetails, useViewed } from "@/components/device-store";
import { BagIcon, HeartIcon } from "@/components/icons";
import { readMyOrders, type MyOrder } from "@/components/my-orders";
import { RecentlyViewed } from "@/components/RecentlyViewed";
import { useOpenPanel } from "@/components/ShopFrame";
import { hasDetails } from "@/lib/device-memory";

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** What this browser holds: the orders placed from it, the likes and the bag, the saved details and what was looked at. */
export function MyAccount() {
  const openPanel = useOpenPanel();
  const { likes, bag } = useBag();
  const details = useSavedDetails();
  const viewed = useViewed();
  const pieces = bag.reduce((sum, l) => sum + l.qty, 0);
  // Read after the page shows (the server has no browser storage).
  const [orders, setOrders] = useState<MyOrder[] | null>(null);
  useEffect(() => setOrders(readMyOrders()), []);

  return (
    <div className="account">
      <section className="policy-section" aria-labelledby="h-orders">
        <h2 id="h-orders">Your orders</h2>
        {orders === null ? null : orders.length ? (
          <ul className="account-orders">
            {orders.map((o) => (
              <li key={o.code}>
                <div><b>{o.code}</b><span>{day.format(new Date(o.at))}</span></div>
                <a href={o.statusPath}>See status →</a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="policy-body">No orders from this phone or browser yet.</p>
        )}
      </section>
      <div className="account-tiles">
        <button type="button" className="account-tile" onClick={() => openPanel("likes")}>
          <HeartIcon /><b>Your likes</b><span>{likes.length} saved</span>
        </button>
        <button type="button" className="account-tile" onClick={() => openPanel("bag")}>
          <BagIcon /><b>Your bag</b><span>{pieces} {pieces === 1 ? "piece" : "pieces"}</span>
        </button>
      </div>

      <section className="policy-section" aria-labelledby="h-details">
        <h2 id="h-details">Your saved details</h2>
        {hasDetails(details) ? (
          <div className="account-details">
            <p>
              {details.name && <b>{details.name}</b>}
              {details.phone && <span>{details.phone}</span>}
              {details.address && <span>{details.address}</span>}
            </p>
            <button type="button" className="account-forget" onClick={forgetDetails}>Forget my details</button>
          </div>
        ) : (
          <p className="policy-body">Nothing saved. When you order, tick &ldquo;Remember my name, phone and address&rdquo; and the next order fills itself in.</p>
        )}
      </section>

      {viewed.length > 0 && (
        <div className="account-recent">
          <RecentlyViewed max={8} />
          <button type="button" className="account-forget" onClick={forgetViewed}>Clear this list</button>
        </div>
      )}
    </div>
  );
}
