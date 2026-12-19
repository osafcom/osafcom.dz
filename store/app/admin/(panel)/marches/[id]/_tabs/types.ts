import type { markets } from "@/lib/db/schema";

export type Market = typeof markets.$inferSelect;
export const amountValue = (cents: number) => (cents ? String(cents / 100) : "");
