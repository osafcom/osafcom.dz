import "server-only";
import { and, asc, eq, isNull, lt, ne, or } from "drizzle-orm";
import { db } from "./db";
import { orderEvents, orderItems, orders, products } from "./db/schema";
import { htFromTtc, ttcFromHt, type TaxType, formatDZD } from "./money";
import { categoryIdFor, uniqueSlug } from "./product-admin";
import { normalizePhone } from "./text";
import { wilayas } from "./wilayas";

/*
 * Link to SYS Capital (the ERP), through its ordinary REST API with a dedicated
 * user account. Set ERP_API_URL, ERP_USER, ERP_PASSWORD and ERP_BUSINESS_ID to
 * turn it on; without them the store runs on its own.
 */

type Config = { url: string; user: string; password: string; businessId: string };

export function erpConfig(): Config | null {
  const { ERP_API_URL, ERP_USER, ERP_PASSWORD, ERP_BUSINESS_ID } = process.env;
  if (!ERP_API_URL || !ERP_USER || !ERP_PASSWORD || !ERP_BUSINESS_ID) return null;
  return { url: ERP_API_URL.replace(/\/$/, ""), user: ERP_USER, password: ERP_PASSWORD, businessId: ERP_BUSINESS_ID };
}

export class ErpError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

let session: { key: string; token: string; until: number } | null = null;

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  } catch (error) {
    throw new ErpError(`ERP injoignable (${error instanceof Error ? error.name : "réseau"})`);
  }
}

async function readError(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  try {
    const { message } = JSON.parse(text) as { message?: string | string[] };
    return `${response.status} ${[message].flat().join(", ")}`.slice(0, 300);
  } catch {
    return `${response.status} ${text}`.slice(0, 300);
  }
}

async function accessToken(config: Config, fresh: boolean): Promise<string> {
  const key = `${config.url}|${config.user}`;
  if (!fresh && session?.key === key && session.until > Date.now()) return session.token;
  const response = await send(`${config.url}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user: config.user, password: config.password }),
  });
  if (!response.ok) throw new ErpError(`Connexion ERP refusée : ${await readError(response)}`, response.status);
  const data = (await response.json()) as { accessToken?: string };
  if (!data.accessToken) throw new ErpError("Réponse de connexion ERP inattendue");
  session = { key, token: data.accessToken, until: Date.now() + 10 * 60_000 };
  return data.accessToken;
}

async function call<T>(config: Config, path: string, options: { method?: string; body?: unknown } = {}, retried = false): Promise<T> {
  const response = await send(`${config.url}${path}`, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Bearer ${await accessToken(config, retried)}`,
      "x-tenant-id": config.businessId,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (response.status === 401 && !retried) return call<T>(config, path, options, true);
  if (!response.ok) throw new ErpError(await readError(response), response.status);
  return (await response.json()) as T;
}

/** Signs in and reads one page of products and clients, so a missing permission shows now. */
export async function testErp(): Promise<void> {
  const config = erpConfig();
  if (!config) throw new ErpError("Connexion ERP non configurée");
  session = null;
  await call(config, "/products?limit=1");
  await call(config, "/clients?limit=1");
}

type OrderRow = typeof orders.$inferSelect;
type ErpClient = { id: string; email?: string | null; phone?: string | null };
type ErpOrder = { id: string; orderNumber?: string; subject?: string | null; status?: string };

/**
 * Quantities from the ERP's stock records, which are what it checks and deducts
 * (the quantity on the product sheet is informational). Null if they can't be read.
 */
async function erpStock(config: Config): Promise<Map<string, number> | null> {
  const quantities = new Map<string, number>();
  try {
    for (let page = 1; page <= 100; page++) {
      const result = await call<{ data: { productId?: string; quantity?: number | string }[]; totalPages?: number }>(config, `/stock?page=${page}&limit=100`);
      for (const row of result.data) {
        if (row.productId) quantities.set(row.productId, (quantities.get(row.productId) ?? 0) + (Number(row.quantity) || 0));
      }
      if (page >= (result.totalPages ?? 1)) break;
    }
  } catch {
    return null;
  }
  return quantities;
}

async function findOrCreateClient(config: Config, order: OrderRow): Promise<string> {
  const [firstName, ...rest] = order.customerName.trim().split(/\s+/);
  const lastName = rest.join(" ") || firstName;

  // The ERP searches names and e-mails, not phone numbers: search, then compare.
  const query = new URLSearchParams({ search: order.email || lastName, limit: "50" });
  const found = await call<{ data: ErpClient[] }>(config, `/clients?${query}`);
  const match = found.data.find(
    (c) =>
      (c.phone && normalizePhone(c.phone) === order.phone) ||
      (order.email && c.email?.toLowerCase() === order.email.toLowerCase()),
  );
  if (match) return match.id;

  const wilaya = wilayas.find((w) => w.code === order.wilaya)?.fr ?? String(order.wilaya);
  const created = await call<ErpClient>(config, "/clients", {
    method: "POST",
    body: {
      type: "NATURAL",
      phone: `0${order.phone.slice(4)}`,
      ...(order.email && { email: order.email }),
      notes: [order.company && `Société : ${order.company}`, order.taxId && `NIF / RC : ${order.taxId}`, "Créé par la boutique en ligne"]
        .filter(Boolean)
        .join("\n"),
      naturalPerson: { firstName, lastName },
      ...(order.commune && { address: { street: order.address || order.commune, city: order.commune, wilaya } }),
    },
  });
  return created.id;
}

/** Creates the sale order in the ERP. Safe to run again: an order already there is linked, not duplicated. */
export async function pushOrder(orderId: string, userId: string | null = null): Promise<boolean> {
  const config = erpConfig();
  if (!config) return false;

  // Claim the order so two clicks cannot send it twice.
  const [order] = await db
    .update(orders)
    .set({ erpState: "pending", updatedAt: new Date() })
    .where(
      and(
        eq(orders.id, orderId),
        isNull(orders.erpOrderId),
        or(ne(orders.erpState, "pending"), lt(orders.updatedAt, new Date(Date.now() - 5 * 60_000))),
      ),
    )
    .returning();
  if (!order) return false;

  try {
    const clientId = await findOrCreateClient(config, order);
    const subject = `Boutique en ligne ${order.reference}`;
    const existing = await call<{ data: ErpOrder[] }>(config, `/orders?clientId=${encodeURIComponent(clientId)}&limit=50`);
    let created = existing.data.find((o) => o.subject === subject);

    if (!created) {
      const rows = await db
        .select({ item: orderItems, erpId: products.erpId })
        .from(orderItems)
        .leftJoin(products, eq(products.id, orderItems.productId))
        .where(eq(orderItems.orderId, orderId))
        .orderBy(asc(orderItems.name));
      const line = (description: string, quantity: number, ttc: number, taxType: TaxType, productId?: string | null) => ({
        ...(productId && { productId }),
        description,
        quantity,
        unitPriceHT: htFromTtc(ttc, taxType),
        taxType,
      });
      const stock = await erpStock(config);
      const unlinked: string[] = [];
      const items = rows.map(({ item, erpId }) => {
        const deductible = !!erpId && (!stock || (stock.get(erpId) ?? 0) >= item.quantity);
        if (erpId && !deductible) unlinked.push(item.name);
        return line(item.name, item.quantity, item.unitCents, item.taxType, deductible ? erpId : null);
      });
      if (order.deliveryCents) items.push(line("Frais de livraison", 1, order.deliveryCents, "TVA_19"));

      const body = {
        type: "SALE",
        clientId,
        subject,
        notes: `Commande web ${order.reference}. Total TTC facturé : ${formatDZD(order.totalCents)}.${order.notes ? `\n${order.notes}` : ""}`,
        shippingAddress: [order.address, order.commune, wilayas.find((w) => w.code === order.wilaya)?.fr].filter(Boolean).join(", "),
        items,
      };
      try {
        created = await call<ErpOrder>(config, "/orders", { method: "POST", body });
      } catch (error) {
        // The ERP refuses a line whose product is out of stock: send it as free text instead.
        if (!(error instanceof ErpError && /insufficient stock/i.test(error.message))) throw error;
        unlinked.splice(0, unlinked.length, ...rows.filter((r) => r.erpId).map((r) => r.item.name));
        created = await call<ErpOrder>(config, "/orders", {
          method: "POST",
          body: { ...body, items: items.map((item) => ({ ...item, productId: undefined })) },
        });
      }
      if (unlinked.length) {
        await db.insert(orderEvents).values({ orderId, userId, message: `ERP : stock non déduit (stock insuffisant ou absent) pour ${unlinked.join(", ")}` });
      }
    }

    await db
      .update(orders)
      .set({ erpState: "synced", erpOrderId: created.id, erpOrderNumber: created.orderNumber ?? "", erpError: "", updatedAt: new Date() })
      .where(eq(orders.id, orderId));
    await db.insert(orderEvents).values({ orderId, userId, message: `Envoyée à l’ERP ${created.orderNumber ?? ""}`.trim() });
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    await db.update(orders).set({ erpState: "failed", erpError: message.slice(0, 300), updatedAt: new Date() }).where(eq(orders.id, orderId));
    return false;
  }
}

// The ERP only accepts one step at a time along this path (it deducts stock at CONFIRMED).
const ERP_PATH = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];
const ERP_STATUS = {
  new: "PENDING",
  confirmed: "CONFIRMED",
  preparing: "PROCESSING",
  shipped: "SHIPPED",
  delivered: "DELIVERED",
  cancelled: "CANCELLED",
  returned: "RETURNED",
} as const;

/** The ERP statuses still to apply to bring an ERP order to the store's status. */
export function erpSteps(current: string, target: string): string[] {
  if (current === target || current === "CANCELLED" || current === "RETURNED") return [];
  if (target === "CANCELLED") return ["CANCELLED"];
  const from = ERP_PATH.indexOf(current);
  if (target === "RETURNED") {
    const shipped = ERP_PATH.indexOf("SHIPPED");
    return [...ERP_PATH.slice(from + 1, shipped + 1), "RETURNED"];
  }
  return ERP_PATH.slice(from + 1, ERP_PATH.indexOf(target) + 1);
}

/** Brings the ERP order to the same status as the store order. */
export async function syncErpStatus(orderId: string, userId: string | null): Promise<void> {
  const config = erpConfig();
  if (!config) return;
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order?.erpOrderId) return;
  try {
    const remote = await call<ErpOrder>(config, `/orders/${order.erpOrderId}`);
    const steps = erpSteps(remote.status ?? "PENDING", ERP_STATUS[order.status]);
    for (const status of steps) await call(config, `/orders/${order.erpOrderId}/status`, { method: "PATCH", body: { status } });
    if (steps.length) {
      await db.insert(orderEvents).values({ orderId, userId, message: `ERP : ${steps.at(-1)}` });
    }
    await db.update(orders).set({ erpError: "" }).where(eq(orders.id, orderId));
  } catch (error) {
    const message = `Statut non mis à jour dans l’ERP : ${error instanceof Error ? error.message : "erreur"}`;
    await db.update(orders).set({ erpError: message.slice(0, 300) }).where(eq(orders.id, orderId));
  }
}

type ErpProduct = {
  id: string;
  designation?: string;
  description?: string | null;
  reference?: string | null;
  brand?: string | null;
  famille?: string | null;
  unitPriceHT?: number | string | null;
  taxType?: string | null;
  imageUrl?: string | null;
  stock?: { quantity?: number | string | null } | null;
  isGlobal?: boolean;
  businessId?: string | null;
};

/**
 * Brings the ERP catalogue into the store. New products arrive hidden, to be
 * checked before they are published; known ones get the ERP price and stock.
 */
export async function importErpProducts(): Promise<number> {
  const config = erpConfig();
  if (!config) throw new ErpError("Connexion ERP non configurée");
  let imported = 0;
  const tracked = await erpStock(config);
  for (let page = 1; page <= 50; page++) {
    const result = await call<{ data: ErpProduct[]; totalPages?: number }>(config, `/products?page=${page}&limit=100`);
    for (const p of result.data) {
      if (p.isGlobal && p.businessId !== config.businessId) continue; // shared platform catalogue
      const taxType: TaxType = p.taxType === "TVA_9" || p.taxType === "EXEMPT" ? p.taxType : "TVA_19";
      const priceCents = ttcFromHt(Math.round(Number(p.unitPriceHT ?? 0)), taxType);
      if (!p.designation || !(priceCents > 0)) continue;
      // Stock records win; the product sheet only seeds new products that have none.
      const recorded = tracked?.get(p.id);
      const quantity = Number(recorded ?? p.stock?.quantity);
      const stock = (recorded ?? p.stock?.quantity) == null || !Number.isFinite(quantity) ? null : Math.max(0, Math.floor(quantity));
      const sku = p.reference?.trim().slice(0, 80) || null;

      const [linked] = await db.select().from(products).where(eq(products.erpId, p.id));
      const [sameSku] = !linked && sku ? await db.select().from(products).where(eq(products.sku, sku)) : [];
      const existing = linked ?? (sameSku && !sameSku.erpId ? sameSku : undefined);

      if (existing) {
        await db
          .update(products)
          .set({ erpId: p.id, priceCents, taxType, ...(recorded !== undefined && { stock }), updatedAt: new Date() })
          .where(eq(products.id, existing.id));
      } else {
        const name = p.designation.slice(0, 200);
        await db.insert(products).values({
          erpId: p.id,
          name,
          slug: await uniqueSlug(products, name),
          sku: sameSku ? null : sku,
          brand: p.brand?.slice(0, 80) ?? "",
          categoryId: await categoryIdFor(p.famille ?? ""),
          descriptionFr: p.description?.slice(0, 8000) ?? "",
          priceCents,
          taxType,
          stock,
          images: p.imageUrl?.startsWith("https://") ? [p.imageUrl] : [],
          active: false,
        });
      }
      imported++;
    }
    if (page >= (result.totalPages ?? 1)) break;
  }
  return imported;
}
