"use server";

import { getDb } from "@/db/client";
import { placeOrder, type OrderResult } from "@/lib/orders";

export async function submitOrder(input: unknown): Promise<OrderResult> {
  try {
    return await placeOrder(await getDb(), input);
  } catch (error) {
    console.error("Order failed", error);
    return { ok: false, error: "Something went wrong on our side. Try again, or message us on WhatsApp." };
  }
}
