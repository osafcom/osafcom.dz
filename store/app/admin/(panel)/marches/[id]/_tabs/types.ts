import type { markets } from "@/lib/db/schema";
import { dinarsInput } from "@/lib/money";

export type Market = typeof markets.$inferSelect;
export const amountValue = (cents: number) => (cents ? dinarsInput(cents) : "");
