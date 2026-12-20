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
    await client`truncate orders, order_items, order_events, products, categories, transactions, settings, rate_limits, clients, documents, document_counters, warranties, warranty_claims, push_subscriptions, leads, suppliers, filings, journal_entries, markets, users cascade`;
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

  test("a request becomes a quote, then an order, a delivery with warranties, and an invoice", async () => {
    const flow = await import("../lib/documents/flow");
    const { verifyDocument } = await import("../lib/documents/sign");
    const { getDocument } = await import("../lib/documents/store");
    const { renderPdf } = await import("../lib/documents/pdf");
    const { documents, users, warranties, clients, leads } = lib.schema;
    const [user] = await lib.db.insert(users).values({ email: "t@osafcom.test", name: "T", passwordHash: "x" }).returning();
    const item = await product({ name: "Caisse tactile", warrantyMonths: 12, stock: 5 });

    const request = await flow.createQuoteRequest({ name: "Sara Test", company: "SARL Essai", phone: "0551 22 33 44", wilaya: 26, items: [{ productId: item.id, quantity: 2 }], message: "Deux caisses" });
    assert.ok(request);
    assert.match(request.document.number, /^DEM-\d{4}-0001$/);
    assert.equal(request.client.type, "company");

    const lines = [
      { productId: item.id, name: item.name, quantity: 2, unit: "unité", unitHtCents: 1_000_000, taxRate: 0.19, warrantyMonths: 12 },
      { name: "Installation", quantity: 1, unit: "forfait", unitHtCents: 500_000, taxRate: 0.19 },
    ];
    const draft = await flow.saveQuote(user.id, { clientId: request.client.id, requestId: request.document.id, lines, validityDays: 15 });
    assert.ok(draft);
    assert.equal(draft.status, "draft");
    assert.equal(await flow.respondToQuote(draft.id, { accept: true, name: "Sara", phone: "+213551223344" }).then((r) => !r.ok && r.reason), "closed");

    const sent = await flow.issueQuote(user.id, draft.id);
    assert.equal(sent?.status, "sent");
    assert.equal(sent.totalCents, 2_975_000);
    assert.equal((await getDocument(request.document.id))?.status, "quoted");
    const stored = (await getDocument(sent.id))!;
    assert.ok(await verifyDocument(stored), "signature of the stored quote");
    assert.ok(!(await verifyDocument({ ...stored, data: { ...stored.data, lines: [{ ...stored.data.lines[0], unitHtCents: 1 }] } })), "a changed copy must fail");

    const answer = await flow.respondToQuote(sent.id, { accept: true, name: "Sara Test", phone: "+213551223344" });
    assert.ok(answer.ok && answer.orderId);
    assert.match(answer.purchaseOrder!.number, /^BC-\d{4}-0001$/);
    const [order] = await lib.db.select().from(lib.schema.orders).where(eq(lib.schema.orders.id, answer.orderId));
    assert.deepEqual([order.totalCents, order.source, order.clientId, await stockOf(item.id)], [2_975_000, "quote", request.client.id, 3]);
    assert.equal((await lib.db.select().from(leads))[0].status, "won");
    assert.equal(await flow.respondToQuote(sent.id, { accept: false, name: "Sara", phone: "+213551223344" }).then((r) => !r.ok && r.reason), "closed");

    const note = await flow.createDeliveryNote(user.id, order.id, { lines: [{ index: 0, quantity: 5, serials: ["SN-1", "SN-2"] }, { index: 1, quantity: 1 }], driverName: "Ali" });
    assert.ok(note);
    assert.deepEqual(note.data.lines.map((l) => l.quantity), [2, 1], "never more than ordered");
    assert.equal(await flow.createDeliveryNote(user.id, order.id, { lines: [{ index: 0, quantity: 1 }] }), null, "nothing left to deliver");
    const delivery = await flow.markDelivered(user.id, note.id);
    assert.equal(delivery?.orderDelivered, true);
    const covers = await lib.db.select().from(warranties);
    assert.deepEqual(covers.map((w) => w.serial).sort(), ["SN-1", "SN-2"]);
    assert.equal(covers[0].endsOn.slice(0, 4), String(Number(covers[0].startsOn.slice(0, 4)) + 1));

    const invoice = (await flow.createInvoice(user.id, order.id, "cash"))!;
    assert.match(invoice.number, /^FAC-\d{4}-0001$/);
    assert.deepEqual([invoice.data.totals.ttcCents, invoice.data.totals.stampCents], [2_975_000, 29_800]);
    assert.equal((await flow.createInvoice(user.id, order.id, "transfer"))!.id, invoice.id, "one invoice per order");
    const credit = (await flow.cancelInvoice(user.id, invoice.id))!;
    assert.match(credit.number, /^AV-\d{4}-0001$/);
    assert.match((await flow.createInvoice(user.id, order.id, "transfer"))!.number, /^FAC-\d{4}-0002$/);

    assert.equal(await lib.db.select().from(clients).then((r) => r.length), 1);
    const all = await lib.db.select().from(documents);
    for (const doc of all) assert.equal((await renderPdf(doc)).subarray(0, 5).toString(), "%PDF-", doc.number);
  });

  test("a signed tender's quote becomes its order, and its invoice and receipts follow", async () => {
    const flow = await import("../lib/documents/flow");
    const { marketSales } = await import("../lib/market-sales");
    const { clients, markets, transactions, users } = lib.schema;
    const [user] = await lib.db.insert(users).values({ email: "m@osafcom.test", name: "M", passwordHash: "x" }).returning();
    const [authority] = await lib.db.insert(clients).values({ name: "Université d’essai", type: "public" }).returning();
    const [market] = await lib.db.insert(markets).values({ title: "Matériel", authority: authority.name, clientId: authority.id, contractNumber: "BC N° 7", contractOn: "2026-01-05" }).returning();

    const draft = (await flow.saveQuote(user.id, { clientId: authority.id, marketId: market.id, lines: [{ name: "Poste", description: "Une ligne de cahier des charges.\n".repeat(200), quantity: 2, unit: "U", unitHtCents: 1_000_000, taxRate: 0.19 }] }))!;
    assert.equal(draft.marketId, market.id);
    assert.equal(await flow.acceptQuoteForContract(user.id, draft.id), null, "a draft is not accepted");
    await flow.issueQuote(user.id, draft.id);
    const made = (await flow.acceptQuoteForContract(user.id, draft.id))!;
    const invoice = (await flow.createInvoice(user.id, made.orderId, "transfer"))!;
    await lib.db.insert(transactions).values({ direction: "in", category: "sale", method: "bank", amountCents: 1_000_000, orderId: made.orderId, occurredOn: "2026-01-10" });

    const sales = (await marketSales(market.id))(market.id);
    assert.deepEqual([sales.live, sales.orderedCents, sales.invoicedCents, sales.collectedCents], [1, 2_380_000, 2_380_000, 1_000_000]);
    assert.deepEqual(sales.quotes.map((q) => q.id), [draft.id]);
    assert.ok(sales.orders[0].docs.some((d) => d.id === invoice.id));

    // The client's order number is on the invoice, no payment date is claimed, and the long
    // specification prints over several pages, with the acceptance record.
    assert.deepEqual(invoice.data.references?.[0], { label: "Bon de commande", number: "N° 7 du 05/01/2026" });
    assert.equal(invoice.data.paymentDate, undefined);
    const { renderPdf } = await import("../lib/documents/pdf");
    const { renderReception } = await import("../lib/documents/reception");
    const printed = await renderPdf(invoice);
    assert.ok((printed.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length > 1);
    assert.equal((await renderReception(market.id))!.subarray(0, 5).toString(), "%PDF-");
    assert.equal((await marketSales())(market.id).orders.length, 1, "the list sees it too");
  });

  test("a public request never shows or changes the record behind someone else's number", async () => {
    const flow = await import("../lib/documents/flow");
    const first = (await flow.createQuoteRequest({ name: "Nadia", company: "SARL Atlas", type: "company", phone: "0661001122", address: "12 rue des Frères", nif: "000126000000000", message: "Deux caisses" }))!;
    const stranger = (await flow.createQuoteRequest({ name: "Intrus", phone: "0661001122", rc: "faux", message: "Un devis svp" }))!;
    assert.equal(stranger.client.id, first.client.id);
    assert.deepEqual([stranger.document.data.buyer.name, stranger.document.data.buyer.nif, stranger.document.data.buyer.address], ["Intrus", undefined, undefined]);
    const [record] = await lib.db.select().from(lib.schema.clients);
    assert.deepEqual([record.name, record.rc], ["SARL Atlas", ""]);
  });

  test("an expired quote is refused to the client but the team can still record it", async () => {
    const flow = await import("../lib/documents/flow");
    const [user] = await lib.db.insert(lib.schema.users).values({ email: "u@osafcom.test", name: "U", passwordHash: "x" }).returning();
    const first = await place((await product()).id);
    const second = await place((await product()).id);
    const clientRows = await lib.db.select().from(lib.schema.clients);
    assert.equal(clientRows.length, 1, "same phone, one client");
    assert.ok(first && second);
    const draft = (await flow.saveQuote(user.id, { clientId: clientRows[0].id, lines: [{ name: "محمد — service", quantity: 1, unit: "forfait", unitHtCents: 100_000, taxRate: 0 }] }))!;
    await flow.issueQuote(user.id, draft.id);
    await lib.db.update(lib.schema.documents).set({ validUntil: "2000-01-01" }).where(eq(lib.schema.documents.id, draft.id));
    assert.equal(await flow.respondToQuote(draft.id, { accept: true, name: "Amine", phone: "+213550000000" }).then((r) => !r.ok && r.reason), "expired");
    assert.ok((await flow.respondToQuote(draft.id, { accept: true, name: "Amine", phone: "+213550000000" }, user.id)).ok);
  });

  test("marking an order delivered writes its delivery note and warranties, a return ends them", async () => {
    const [user] = await lib.db.insert(lib.schema.users).values({ email: "u@osafcom.test", name: "U", passwordHash: "x" }).returning();
    const item = await product({ warrantyMonths: 12 });
    const { reference } = await place(item.id, 2);
    const [order] = await lib.db.select().from(lib.schema.orders).where(eq(lib.schema.orders.reference, reference));
    const docs = async () => (await lib.db.select().from(lib.schema.documents)).map((d) => `${d.kind}:${d.status}`).sort();
    const covers = async () => (await lib.db.select().from(lib.schema.warranties)).length;

    assert.ok(await lib.orders.transitionOrder(order.id, "confirmed", user.id));
    assert.ok(await lib.orders.transitionOrder(order.id, "delivered", user.id));
    assert.deepEqual(await docs(), ["delivery_note:delivered"]);
    assert.equal(await covers(), 1);
    assert.ok(await lib.orders.transitionOrder(order.id, "returned", user.id));
    assert.equal(await covers(), 0);
    assert.equal(await stockOf(item.id), 5);
  });

  test("cancelling an order voids its purchase order and the delivery on its way", async () => {
    const flow = await import("../lib/documents/flow");
    const [user] = await lib.db.insert(lib.schema.users).values({ email: "u@osafcom.test", name: "U", passwordHash: "x" }).returning();
    const { reference } = await place((await product()).id);
    const [order] = await lib.db.select().from(lib.schema.orders).where(eq(lib.schema.orders.reference, reference));
    assert.ok(await flow.createPurchaseOrder(user.id, order.id));
    assert.ok(await flow.createDeliveryNote(user.id, order.id, { lines: [{ index: 0, quantity: 1 }] }));
    assert.ok(await lib.orders.transitionOrder(order.id, "cancelled", user.id));
    const rows = await lib.db.select().from(lib.schema.documents);
    assert.deepEqual(rows.map((d) => d.status), ["cancelled", "cancelled"]);
  });

  test("a payment link is paid once through SATIM, and only for what is due", async () => {
    const payments = await import("../lib/payments/service");
    const { checkCaptcha, newCaptcha } = await import("../lib/payments/captcha");
    let answer: Record<string, unknown> = {};
    const registered: URLSearchParams[] = [];
    const bank = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        const params = new URLSearchParams(body);
        res.setHeader("content-type", "application/json");
        if (req.url === "/register.do") {
          registered.push(params);
          res.end(JSON.stringify({ errorCode: "0", orderId: `gw-${registered.length}`, formUrl: "http://127.0.0.1/pay" }));
        } else res.end(JSON.stringify(answer));
      });
    });
    await new Promise<void>((resolve) => bank.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${(bank.address() as { port: number }).port}`;
    Object.assign(process.env, { SATIM_API: `${url}/register.do`, SATIM_CONFIRM: `${url}/confirm.do`, SATIM_USER: "test", SATIM_PASS: "test", SATIM_IDTERM: "E000000000" });
    try {
      const { reference } = await place((await product()).id);
      const [order] = await lib.db.select().from(lib.schema.orders).where(eq(lib.schema.orders.reference, reference));
      const request = await payments.openRequest({ orderId: order.id, amountCents: order.totalCents });
      assert.equal((await payments.openRequest({ orderId: order.id, amountCents: order.totalCents })).id, request.id, "one open link per amount");

      // Declined first: nothing is recorded and the link stays usable.
      assert.ok((await payments.startPayment(request.token, { lang: "fr", email: "" })).ok);
      let found = (await payments.getPayment(request.token))!;
      answer = { ErrorCode: "0", OrderStatus: 6, params: { respCode: "51", respCode_desc: "Solde insuffisant" } };
      assert.equal((await payments.settlePayment(request.token, found.attempts[0].orderNumber))!.attempt.status, "failed");

      assert.ok((await payments.startPayment(request.token, { lang: "fr", email: "" })).ok);
      found = (await payments.getPayment(request.token))!;
      const attempt = found.attempts.find((a) => a.status === "pending")!;
      const sent = registered.at(-1)!;
      assert.deepEqual([sent.get("amount"), sent.get("currency"), sent.get("orderNumber")!.length], [String(order.totalCents), "012", 10]);
      assert.match(sent.get("returnUrl")!, new RegExp(`/fr/payer/${request.token}/retour/${attempt.orderNumber}$`));
      assert.equal(JSON.parse(sent.get("jsonParams")!).force_terminal_id, "E000000000");

      answer = { ErrorCode: "0", OrderStatus: 2, OrderNumber: attempt.orderNumber, Amount: order.totalCents, approvalCode: "123456", Pan: "628058**1234", params: { respCode: "00", respCode_desc: "Accepté" } };
      assert.equal((await payments.settlePayment(request.token, attempt.orderNumber))!.paidNow, true);
      assert.equal((await payments.settlePayment(request.token, attempt.orderNumber))!.paidNow, false, "recorded once");
      const money = await lib.db.select().from(lib.schema.transactions).where(eq(lib.schema.transactions.orderId, order.id));
      assert.deepEqual(money.map((t) => [t.method, t.amountCents, t.reference]), [["edahabia", order.totalCents, "123456"]]);
      assert.equal(await payments.amountDue(order.id, null), 0);
      assert.deepEqual(await payments.startPayment(request.token, { lang: "fr", email: "" }), { ok: false, error: "paid" });

      const challenge = await newCaptcha(request.token, "40213");
      assert.ok(await checkCaptcha(request.token, challenge.token, "40213"));
      assert.ok(!(await checkCaptcha(request.token, challenge.token, "40214")));
      assert.ok(!(await checkCaptcha("another-link", challenge.token, "40213")));
    } finally {
      for (const key of ["SATIM_API", "SATIM_CONFIRM", "SATIM_USER", "SATIM_PASS", "SATIM_IDTERM"]) delete process.env[key];
      bank.close();
    }
  });

  test("a long invoice runs over several pages and is e-mailed with its PDF", async () => {
    const flow = await import("../lib/documents/flow");
    const { renderPdf } = await import("../lib/documents/pdf");
    const { emailDocument } = await import("../lib/documents/email");
    const [user] = await lib.db.insert(lib.schema.users).values({ email: "u@osafcom.test", name: "U", passwordHash: "x" }).returning();
    const { reference } = await place((await product()).id);
    const [order] = await lib.db.select().from(lib.schema.orders).where(eq(lib.schema.orders.reference, reference));
    const invoice = (await flow.createInvoice(user.id, order.id, "transfer", "2027-01-15"))!;
    assert.equal(invoice.data.paymentDate, "2027-01-15");
    const lines = Array.from({ length: 60 }, (_, i) => ({ name: `Article ${i + 1}`, quantity: 1, unit: "unité", unitHtCents: 100_000, taxRate: 0.19 }));
    const pages = async (doc: typeof invoice) => (await renderPdf(doc)).toString("latin1").match(/\/Type \/Page\b(?!s)/g)!.length;
    assert.equal(await pages(invoice), 1);
    assert.ok((await pages({ ...invoice, data: { ...invoice.data, lines } })) >= 2);

    const sent: { to: string[]; attachments: { filename: string; content: string }[] }[] = [];
    const mail = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        sent.push(JSON.parse(body));
        res.end("{}");
      });
    });
    await new Promise<void>((resolve) => mail.listen(0, "127.0.0.1", resolve));
    Object.assign(process.env, { RESEND_API_KEY: "test", RESEND_URL: `http://127.0.0.1:${(mail.address() as { port: number }).port}` });
    try {
      assert.equal(await emailDocument(invoice, "client@example.test"), null);
      assert.deepEqual([sent[0].to, sent[0].attachments[0].filename], [["client@example.test"], `${invoice.number}.pdf`]);
      assert.equal(Buffer.from(sent[0].attachments[0].content, "base64").subarray(0, 5).toString(), "%PDF-");
    } finally {
      delete process.env.RESEND_API_KEY;
      delete process.env.RESEND_URL;
      mail.close();
    }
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
