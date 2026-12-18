/*
 * Order, stock and ERP behaviour against a real Postgres.
 * Runs only when TEST_DATABASE_URL points to a disposable database: it is wiped.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { after, before, beforeEach, describe, test } from "node:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.TEST_DATABASE_URL;

describe("orders and ERP", { skip: !url && "TEST_DATABASE_URL is not set" }, () => {
  let client: postgres.Sql;
  let lib: {
    db: typeof import("../lib/db").db;
    schema: typeof import("../lib/db/schema");
    orders: typeof import("../lib/orders");
    erp: typeof import("../lib/erp");
  };

  before(async () => {
    process.env.DATABASE_URL = url;
    client = postgres(url!, { max: 1, onnotice: () => {} });
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    lib = {
      db: (await import("../lib/db")).db,
      schema: await import("../lib/db/schema"),
      orders: await import("../lib/orders"),
      erp: await import("../lib/erp"),
    };
  });

  beforeEach(async () => {
    await client`truncate orders, order_items, order_events, products, categories, transactions, settings, rate_limits cascade`;
  });

  after(async () => {
    await client.end();
    const real = (globalThis as unknown as { osafcomDb?: { $client: postgres.Sql } }).osafcomDb;
    await real?.$client.end();
  });

  async function product(values: Partial<typeof lib.schema.products.$inferInsert> = {}) {
    const [row] = await lib.db
      .insert(lib.schema.products)
      .values({ slug: randomUUID(), name: "Article", priceCents: 1_190_000, stock: 5, ...values })
      .returning();
    return row;
  }

  const input = (productId: string, quantity = 1, extra: Record<string, unknown> = {}) => ({
    name: "Amine Test",
    phone: "0550 00 00 00",
    wilaya: 26,
    commune: "Médéa",
    deliveryMode: "home",
    paymentMethod: "cod",
    idempotencyKey: randomUUID(),
    lines: [{ productId, quantity }],
    ...extra,
  });

  const stockOf = async (id: string) =>
    (await lib.db.select().from(lib.schema.products).where(eq(lib.schema.products.id, id)))[0].stock;

  const place = async (...args: Parameters<typeof input>) => {
    const result = await lib.orders.placeOrder(input(...args));
    assert.ok(result.ok, `order refused: ${!result.ok && result.error}`);
    return result;
  };

  interface Call { method: string; path: string; body: Record<string, unknown> | null; tenant?: string }

  /** A stand-in for SYS Capital: enough of its API for the connector. */
  async function withFakeErp(run: (erp: { calls: Call[]; status: () => string; setStockReadable: (on: boolean) => void }) => Promise<void>) {
    const calls: Call[] = [];
    let erpStatus = "PENDING";
    let refuseStock = true;
    let stockReadable = false;
    const server = createServer((req, res) => {
      let data = "";
      req.on("data", (chunk) => (data += chunk));
      req.on("end", () => {
        const body = data ? JSON.parse(data) : null;
        const path = req.url!.split("?")[0];
        calls.push({ method: req.method!, path, body, tenant: req.headers["x-tenant-id"] as string });
        const reply = (status: number, value: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
        if (path === "/auth/login") return reply(200, { accessToken: "test-token" });
        if (path === "/clients" && req.method === "GET") return reply(200, { data: [] });
        if (path === "/clients") return reply(201, { id: "client-1" });
        if (path === "/stock") {
          if (!stockReadable) return reply(403, { message: "forbidden" });
          return reply(200, { data: [{ productId: "erp-2", quantity: 3 }, { productId: "erp-2", quantity: 2 }], totalPages: 1 });
        }
        if (path === "/products") {
          return reply(200, {
            data: [
              { id: "erp-2", designation: "Onduleur", reference: "UPS", unitPriceHT: "1000000", taxType: "TVA_19", stock: { quantity: 99 } },
              { id: "erp-3", designation: "Prestation", reference: "SERV", unitPriceHT: 500000, taxType: "TVA_19" },
              { id: "erp-4", designation: "Partagé", unitPriceHT: 100, isGlobal: true, businessId: "other" },
            ],
            totalPages: 1,
          });
        }
        if (path === "/orders" && req.method === "GET") return reply(200, { data: [] });
        if (path === "/orders") {
          if (refuseStock && (body.items as { productId?: string }[]).some((i) => i.productId)) {
            refuseStock = false;
            return reply(400, { message: "Insufficient stock for product erp-1" });
          }
          return reply(201, { id: "erp-order-1", orderNumber: "ORD-0001" });
        }
        if (path === "/orders/erp-order-1") return reply(200, { id: "erp-order-1", status: erpStatus });
        if (path === "/orders/erp-order-1/status") {
          erpStatus = body.status;
          return reply(200, { status: erpStatus });
        }
        reply(404, { message: "not found" });
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as { port: number };
    Object.assign(process.env, { ERP_API_URL: `http://127.0.0.1:${port}`, ERP_USER: "bot", ERP_PASSWORD: "test", ERP_BUSINESS_ID: "biz-1" });

    try {
      await run({ calls, status: () => erpStatus, setStockReadable: (on) => (stockReadable = on) });
    } finally {
      server.close();
      server.closeAllConnections();
      for (const key of ["ERP_API_URL", "ERP_USER", "ERP_PASSWORD", "ERP_BUSINESS_ID"]) delete process.env[key];
    }
  }

  test("an order takes stock and charges the current price and delivery fee", async () => {
    await lib.db.insert(lib.schema.settings).values({ key: "store", value: { defaultFee: { home: 80_000, desk: null } } });
    const p = await product();
    const result = await place(p.id, 2);
    const { order, items } = (await lib.orders.getOrder(result.id))!;
    assert.equal(order.subtotalCents, 2_380_000);
    assert.equal(order.deliveryCents, 80_000);
    assert.equal(order.totalCents, 2_460_000);
    assert.equal(order.phone, "+213550000000");
    assert.equal(items[0].quantity, 2);
    assert.equal(await stockOf(p.id), 3);
  });

  test("the same submission sent twice creates one order", async () => {
    const p = await product();
    const same = input(p.id, 1);
    const [a, b] = await Promise.all([lib.orders.placeOrder(same), lib.orders.placeOrder(same)]);
    assert.ok(a.ok && b.ok);
    assert.equal(a.reference, b.reference);
    assert.equal(await stockOf(p.id), 4);
  });

  test("two customers cannot both buy the last item", async () => {
    const p = await product({ stock: 1 });
    const results = await Promise.all([lib.orders.placeOrder(input(p.id)), lib.orders.placeOrder(input(p.id))]);
    assert.deepEqual(results.map((r) => r.ok).sort(), [false, true]);
    assert.equal(results.find((r) => !r.ok && r.error === "stock")?.ok, false);
    assert.equal(await stockOf(p.id), 0);
  });

  test("bad input and hidden products are refused without side effects", async () => {
    const p = await product();
    const hidden = await product({ active: false });
    const cases: [Record<string, unknown>, string][] = [
      [{ name: "" }, "name"],
      [{ phone: "123" }, "phone"],
      [{ wilaya: 99 }, "wilaya"],
      [{ commune: "" }, "address"],
      [{ lines: [] }, "empty"],
      [{ lines: [{ productId: hidden.id, quantity: 1 }] }, "gone"],
      [{ lines: [{ productId: p.id, quantity: 6 }] }, "stock"],
    ];
    for (const [change, error] of cases) {
      const result = await lib.orders.placeOrder({ ...input(p.id), ...change });
      assert.equal(!result.ok && result.error, error, JSON.stringify(change));
    }
    assert.equal(await stockOf(p.id), 5);
  });

  test("cancelling puts stock back, once, and finished orders stay finished", async () => {
    const tracked = await product();
    const onOrder = await product({ stock: null });
    const { id } = await place(tracked.id, 2, { lines: [{ productId: tracked.id, quantity: 2 }, { productId: onOrder.id, quantity: 1 }] });
    assert.equal(await lib.orders.transitionOrder(id, "delivered", null), false);
    assert.equal(await lib.orders.transitionOrder(id, "cancelled", null), true);
    assert.equal(await lib.orders.transitionOrder(id, "cancelled", null), false);
    assert.equal(await lib.orders.transitionOrder(id, "confirmed", null), false);
    assert.equal(await stockOf(tracked.id), 5);
    assert.equal(await stockOf(onOrder.id), null);
  });

  test("payments minus refunds give what was paid", async () => {
    const p = await product();
    const { id } = await place(p.id);
    const tx = { method: "cash" as const, occurredOn: "2026-01-01", orderId: id };
    await lib.db.insert(lib.schema.transactions).values([
      { ...tx, direction: "in", category: "sale", amountCents: 1_000 },
      { ...tx, direction: "out", category: "refund", amountCents: 300 },
      { ...tx, direction: "in", category: "sale", amountCents: 999, status: "cancelled" },
    ]);
    assert.equal(await lib.orders.paidCents(id), 700);
  });

  test("an order is visible only with the phone that placed it", async () => {
    const p = await product();
    const { reference } = await place(p.id);
    assert.ok(await lib.orders.findOrderForCustomer(reference.toLowerCase(), "0550000000"));
    assert.equal(await lib.orders.findOrderForCustomer(reference, "0660000000"), null);
  });

  test("importing from the ERP adds tax, sums stock records and keeps new items hidden", async () => {
    await withFakeErp(async ({ setStockReadable }) => {
      setStockReadable(true);
      const known = await product({ sku: "SERV", stock: 4, priceCents: 1 });
      assert.equal(await lib.erp.importErpProducts(), 2);
      const rows = await lib.db.select().from(lib.schema.products);
      const ups = rows.find((r) => r.erpId === "erp-2")!;
      assert.deepEqual([ups.priceCents, ups.stock, ups.active], [1_190_000, 5, false]);
      const service = rows.find((r) => r.id === known.id)!;
      assert.deepEqual([service.erpId, service.priceCents, service.stock], ["erp-3", 595_000, 4], "stock the ERP does not track is left alone");
      assert.equal(rows.length, 2);
    });
  });

  test("a spreadsheet creates products, then updates only the columns it fills", async () => {
    const { importProductRows } = await import("../lib/product-admin");
    const { parseCsv } = await import("../lib/csv");
    const first = 'Désignation;Prix;Référence;Catégorie;Quantité;État\nÉcran 24";28 500;E-24;Écrans;4;Occasion\nSans prix;;X-1;;;\n';
    assert.equal(await importProductRows(parseCsv(first)), 1);
    assert.equal(await importProductRows(parseCsv("sku;price;stock\nE-24;26 900,50;\n")), 1);
    const rows = await lib.db.select().from(lib.schema.products);
    assert.equal(rows.length, 1);
    const [screen] = rows;
    assert.deepEqual([screen.name, screen.priceCents, screen.stock, screen.condition, screen.active], ['Écran 24"', 2_690_050, 4, "used", true]);
    const [category] = await lib.db.select().from(lib.schema.categories);
    assert.deepEqual([category.nameFr, category.id], ["Écrans", screen.categoryId]);
  });

  test("a confirmed order reaches the ERP once, with prices before tax, and follows its status", async () => {
    await withFakeErp(async ({ calls, status, setStockReadable }) => {
      setStockReadable(false);
      const p = await product({ erpId: "erp-1" });
      const { id } = await place(p.id, 1, { email: "amine@example.com" });
      await lib.orders.transitionOrder(id, "confirmed", null);
      assert.equal(await lib.erp.pushOrder(id), true);
      assert.equal(await lib.erp.pushOrder(id), false, "a second push must not send it again");
      await lib.erp.syncErpStatus(id, null);

      const posted = calls.filter((c) => c.method === "POST" && c.path === "/orders");
      assert.equal(posted.length, 2, "retried without the product link after the stock refusal");
      const items = posted[1].body!.items as { productId?: string; unitPriceHT: number }[];
      assert.equal(items[0].productId, undefined);
      assert.equal(items[0].unitPriceHT, 1_000_000);
      assert.equal(posted[1].tenant, "biz-1");
      const created = calls.find((c) => c.method === "POST" && c.path === "/clients")!.body as Record<string, unknown>;
      assert.deepEqual(created.naturalPerson, { firstName: "Amine", lastName: "Test" });
      assert.equal(status(), "CONFIRMED");

      await lib.orders.transitionOrder(id, "delivered", null);
      await lib.erp.syncErpStatus(id, null);
      assert.equal(status(), "DELIVERED");
      const [order] = await lib.db.select().from(lib.schema.orders).where(sql`id = ${id}`);
      assert.deepEqual([order.erpState, order.erpOrderNumber, order.erpError], ["synced", "ORD-0001", ""]);

      // With readable stock records, only lines the ERP can deduct are linked, in one request.
      setStockReadable(true);
      const enough = await product({ name: "B enough", erpId: "erp-2" });
      const none = await product({ name: "C none", erpId: "erp-9" });
      const second = await place(enough.id, 2, { lines: [{ productId: enough.id, quantity: 2 }, { productId: none.id, quantity: 1 }] });
      const before = calls.filter((c) => c.method === "POST" && c.path === "/orders").length;
      await lib.orders.transitionOrder(second.id, "confirmed", null);
      assert.equal(await lib.erp.pushOrder(second.id), true);
      const sent = calls.filter((c) => c.method === "POST" && c.path === "/orders").slice(before);
      assert.equal(sent.length, 1);
      assert.deepEqual((sent[0].body!.items as { productId?: string }[]).map((i) => i.productId), ["erp-2", undefined]);
      const events = (await lib.db.select().from(lib.schema.orderEvents).where(eq(lib.schema.orderEvents.orderId, second.id))).map((e) => e.message);
      assert.ok(events.some((m) => m.includes("stock non déduit") && m.includes("C none") && !m.includes("B enough")), events.join(" | "));
    });
  });
});
