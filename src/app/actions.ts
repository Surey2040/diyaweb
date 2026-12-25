"use server";

import { headers } from "next/headers";
import { getDb } from "@/db/client";
import { clientIp } from "@/lib/client-ip";
import { placeOrder, type OrderResult } from "@/lib/orders";
import { requestStockAlert, type AlertResult } from "@/lib/stock-alerts";

export async function submitOrder(input: unknown): Promise<OrderResult> {
  try {
    return await placeOrder(await getDb(), input, clientIp(await headers()));
  } catch (error) {
    console.error("Order failed", error);
    return { ok: false, error: "Something went wrong on our side. Try again, or message us on WhatsApp." };
  }
}

/** "Tell me when it is back" for a sold-out dress or size (src/lib/stock-alerts.ts). */
export async function askStockAlert(input: unknown): Promise<AlertResult> {
  try {
    return await requestStockAlert(await getDb(), input, clientIp(await headers()));
  } catch (error) {
    console.error("Stock alert failed", error);
    return { ok: false, error: "Something went wrong on our side. Try again, or message us on WhatsApp." };
  }
}
