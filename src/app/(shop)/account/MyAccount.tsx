"use client";

import { useEffect, useState } from "react";
import { useBag } from "@/components/bag-store";
import { BagIcon, HeartIcon } from "@/components/icons";
import { readMyOrders, type MyOrder } from "@/components/my-orders";
import { useOpenPanel } from "@/components/ShopFrame";

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** What this browser holds: the orders placed from it, the likes and the bag. */
export function MyAccount() {
  const openPanel = useOpenPanel();
  const { likes, bag } = useBag();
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
    </div>
  );
}
