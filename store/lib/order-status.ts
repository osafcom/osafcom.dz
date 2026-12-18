// Pure order rules shared by server and client code.
import type { ORDER_STATUSES } from "./db/schema";

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["preparing", "shipped", "delivered", "cancelled"],
  preparing: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

/** Cancelled and returned orders put their items back into stock. */
export const RESTOCKING: OrderStatus[] = ["cancelled", "returned"];

export type PaymentState = "unpaid" | "partial" | "paid";

export function paymentState(totalCents: number, paidCents: number): PaymentState {
  if (paidCents <= 0) return "unpaid";
  return paidCents >= totalCents ? "paid" : "partial";
}
