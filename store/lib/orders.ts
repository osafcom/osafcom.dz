import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { findOrCreateClient } from "./clients";
import { db } from "./db";
import { DELIVERY_MODES, PAYMENT_METHODS, orderEvents, orderItems, orders, products, transactions } from "./db/schema";
import { statusFollowUp } from "./documents/flow";
import { locales } from "./i18n/config";
import { NEXT_STATUSES, RESTOCKING, type OrderStatus } from "./order-status";
import { deliveryFee, getSettings } from "./settings";
import { normalizePhone, reference } from "./text";
import { formatDZD } from "./money";

export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;

export const orderInput = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30),
  email: z.union([z.literal(""), z.email()]).default(""),
  company: z.string().trim().max(160).default(""),
  taxId: z.string().trim().max(60).default(""),
  wilaya: z.coerce.number().int().min(1).max(69),
  commune: z.string().trim().max(120).default(""),
  address: z.string().trim().max(300).default(""),
  deliveryMode: z.enum(DELIVERY_MODES),
  paymentMethod: z.enum(PAYMENT_METHODS),
  notes: z.string().trim().max(1000).default(""),
  locale: z.enum(locales).default("fr"),
  idempotencyKey: z.string().min(8).max(80),
  lines: z
    .array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(999) }))
    .min(1)
    .max(50),
});

export type OrderInput = z.input<typeof orderInput>;
export type OrderErrorCode = "name" | "phone" | "wilaya" | "address" | "empty" | "stock" | "gone" | "generic";
export type PlaceResult =
  | { ok: true; id: string; reference: string; viewToken: string; duplicate: boolean }
  | { ok: false; error: OrderErrorCode; name?: string };

class OrderError extends Error {
  constructor(
    public code: OrderErrorCode,
    public itemName?: string,
  ) {
    super(code);
  }
}

const isUniqueViolation = (error: unknown) => {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
};

async function findByKey(key: string): Promise<PlaceResult | null> {
  const [row] = await db
    .select({ id: orders.id, reference: orders.reference, viewToken: orders.viewToken })
    .from(orders)
    .where(eq(orders.idempotencyKey, key));
  return row ? { ok: true, ...row, duplicate: true } : null;
}

export async function placeOrder(raw: unknown, options: { source?: "web" | "admin" } = {}): Promise<PlaceResult> {
  const parsed = orderInput.safeParse(raw);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    const error: OrderErrorCode =
      field === "name" ? "name" : field === "phone" ? "phone" : field === "wilaya" ? "wilaya" : field === "lines" ? "empty" : "generic";
    return { ok: false, error };
  }
  const input = parsed.data;
  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false, error: "phone" };
  if (input.deliveryMode !== "pickup" && !input.commune) return { ok: false, error: "address" };

  const previous = await findByKey(input.idempotencyKey);
  if (previous) return previous;

  const quantities = new Map<string, number>();
  for (const line of input.lines) quantities.set(line.productId, (quantities.get(line.productId) ?? 0) + line.quantity);
  const ids = [...quantities.keys()];

  const store = await getSettings();
  if (input.deliveryMode === "pickup" && !store.pickupEnabled) return { ok: false, error: "generic" };
  const deliveryCents = deliveryFee(store, input.wilaya, input.deliveryMode);

  for (let attempt = 0; ; attempt++) {
    try {
      return await db.transaction(async (tx) => {
        const rows = await tx
          .select()
          .from(products)
          .where(and(inArray(products.id, ids), eq(products.active, true), eq(products.kind, "product")))
          .orderBy(asc(products.id))
          .for("update");
        if (rows.length !== ids.length) throw new OrderError("gone");

        const lines = rows.map((p) => {
          const quantity = quantities.get(p.id)!;
          if (p.stock !== null && p.stock < quantity) throw new OrderError("stock", p.name);
          return {
            productId: p.id,
            name: p.name,
            sku: p.sku ?? "",
            unitCents: p.priceCents,
            taxType: p.taxType,
            quantity,
            totalCents: p.priceCents * quantity,
          };
        });
        const subtotalCents = lines.reduce((sum, l) => sum + l.totalCents, 0);
        const client = await findOrCreateClient(tx, {
          name: input.name,
          company: input.company,
          phone,
          email: input.email,
          address: input.address,
          commune: input.commune,
          wilaya: input.wilaya,
          nif: input.taxId,
        });

        const [order] = await tx
          .insert(orders)
          .values({
            reference: reference("OSF"),
            viewToken: randomBytes(18).toString("base64url"),
            customerName: input.name,
            phone,
            email: input.email,
            company: input.company,
            taxId: input.taxId,
            wilaya: input.wilaya,
            commune: input.commune,
            address: input.address,
            deliveryMode: input.deliveryMode,
            paymentMethod: input.paymentMethod,
            notes: input.notes,
            subtotalCents,
            deliveryCents,
            totalCents: subtotalCents + (deliveryCents ?? 0),
            locale: input.locale,
            source: options.source ?? "web",
            idempotencyKey: input.idempotencyKey,
            clientId: client?.id,
          })
          .returning({ id: orders.id, reference: orders.reference, viewToken: orders.viewToken });

        await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order.id })));
        for (const line of lines) {
          await tx
            .update(products)
            .set({ stock: sql`${products.stock} - ${line.quantity}` })
            .where(and(eq(products.id, line.productId), isNotNull(products.stock)));
        }
        await tx.insert(orderEvents).values({
          orderId: order.id,
          message: options.source === "admin" ? "Commande saisie par l’équipe" : "Commande reçue sur la boutique",
        });
        return { ok: true as const, ...order, duplicate: false };
      });
    } catch (error) {
      if (error instanceof OrderError) return { ok: false, error: error.code, name: error.itemName };
      if (isUniqueViolation(error)) {
        const again = await findByKey(input.idempotencyKey);
        if (again) return again;
        if (attempt < 2) continue; // reference collision: draw another one
      }
      throw error;
    }
  }
}

export async function transitionOrder(orderId: string, to: OrderStatus, userId: string | null): Promise<boolean> {
  const followUp = await statusFollowUp(orderId, to);
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order || !NEXT_STATUSES[order.status].includes(to)) return false;
    await tx.update(orders).set({ status: to, updatedAt: new Date() }).where(eq(orders.id, orderId));
    if (RESTOCKING.includes(to)) {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      for (const item of items) {
        if (!item.productId) continue;
        await tx
          .update(products)
          .set({ stock: sql`${products.stock} + ${item.quantity}` })
          .where(and(eq(products.id, item.productId), isNotNull(products.stock)));
      }
    }
    await tx.insert(orderEvents).values({ orderId, userId, message: `Statut : ${order.status} → ${to}` });
    await followUp(tx, userId);
    return true;
  });
}

export async function addOrderEvent(orderId: string, userId: string | null, message: string): Promise<void> {
  await db.insert(orderEvents).values({ orderId, userId, message });
}

export async function setDeliveryFee(orderId: string, cents: number | null, userId: string): Promise<void> {
  await db
    .update(orders)
    .set({ deliveryCents: cents, totalCents: sql`${orders.subtotalCents} + ${cents ?? 0}`, updatedAt: new Date() })
    .where(eq(orders.id, orderId));
  await addOrderEvent(orderId, userId, cents === null ? "Frais de livraison à confirmer" : `Frais de livraison : ${formatDZD(cents)}`);
}

/** What the customer has paid so far: confirmed payments minus confirmed refunds. */
export async function paidCents(orderId: string): Promise<number> {
  const [row] = await db
    .select({
      paid: sql<string>`coalesce(sum(case when ${transactions.direction} = 'in' then ${transactions.amountCents} else -${transactions.amountCents} end), 0)`,
    })
    .from(transactions)
    .where(and(eq(transactions.orderId, orderId), eq(transactions.status, "confirmed")));
  return Number(row?.paid ?? 0);
}

export async function getOrder(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.name));
  return { order, items };
}

/** Public lookup: the customer needs both the reference and the phone used. */
export async function findOrderForCustomer(ref: string, phoneInput: string) {
  const phone = normalizePhone(phoneInput);
  if (!phone) return null;
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.reference, ref.trim().toUpperCase()), eq(orders.phone, phone)));
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  return { order, items };
}

export async function getOrderByToken(ref: string, viewToken: string) {
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.reference, ref), eq(orders.viewToken, viewToken)));
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  return { order, items };
}
