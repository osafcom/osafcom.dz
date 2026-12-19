// Every figure in the Hub's statistics, computed from plain rows: no database here, so it can be
// tested. Amounts are centimes; days are Algiers calendar days (YYYY-MM-DD).
import type * as schema from "../db/schema";

type Row<K extends keyof typeof schema> = (typeof schema)[K] extends { $inferSelect: infer R } ? R : never;
export type Doc = Pick<Row<"documents">, "id" | "kind" | "status" | "number" | "clientId" | "orderId" | "parentId" | "totalCents" | "createdAt" | "updatedAt" | "respondedAt" | "validUntil" | "createdBy" | "data">;
export type Tx = Row<"transactions">;
export type Order = Row<"orders">;
export type Item = Row<"orderItems">;
export type Client = Row<"clients">;
export type Lead = Row<"leads">;
export type Product = Row<"products">;
export type Category = Row<"categories">;
export type Warranty = Row<"warranties">;
export type Claim = Row<"warrantyClaims">;
export type Project = Row<"projects">;
export type Task = Row<"tasks">;
export type Content = Row<"content">;
export type PaymentRequest = Row<"paymentRequests">;
export type Attempt = Row<"paymentAttempts">;
export type Member = Pick<Row<"users">, "id" | "name" | "active" | "role" | "lastLoginAt">;

// ------------------------------------------------------------------ days and periods

const algiers = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Algiers" });
export const dayOf = (value: Date | string | null | undefined): string =>
  !value ? "" : typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : algiers.format(new Date(value));
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
export const shiftDay = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export const PERIODS = [
  ["mois", "Ce mois"],
  ["trimestre", "3 mois"],
  ["annee", "Cette année"],
  ["12m", "12 mois"],
  ["tout", "Depuis le début"],
] as const;
export type Period = (typeof PERIODS)[number][0];
export const periodFrom = (value: unknown): Period => PERIODS.find(([key]) => key === value)?.[0] ?? "12m";

export function monthsBefore(month: string, count: number): string {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) - count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}
/** The first day of the period that ends today; "" means no limit. */
export function periodStart(period: Period, today: string): string {
  if (period === "tout") return "";
  if (period === "annee") return `${today.slice(0, 4)}-01-01`;
  return `${monthsBefore(today.slice(0, 7), period === "mois" ? 0 : period === "trimestre" ? 2 : 11)}-01`;
}
export const within = (day: string, start: string) => !!day && (!start || day >= start);
export const lastMonths = (today: string, count = 12) => Array.from({ length: count }, (_, i) => monthsBefore(today.slice(0, 7), count - 1 - i));
export const monthName = (month: string, long = false) =>
  new Intl.DateTimeFormat("fr-FR", { month: long ? "long" : "short", ...(long ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${month}-15T00:00:00Z`));

// ------------------------------------------------------------------ sums

export const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((total, row) => total + value(row), 0);
export const average = (values: number[]) => (values.length ? Math.round(sum(values, (v) => v) / values.length) : 0);
/** A percentage, or null when there is nothing to compare with. */
export const share = (part: number, whole: number) => (whole ? Math.round((part * 100) / whole) : null);

export type Slice = { label: string; value: number };
/** Totals per label, biggest first. Rows without a label are left out. */
export function tally<T>(rows: T[], label: (row: T) => string | null | undefined, value: (row: T) => number = () => 1): Slice[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const key = label(row);
    if (key) totals.set(key, (totals.get(key) ?? 0) + value(row));
  }
  return [...totals].map(([key, total]) => ({ label: key, value: total })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}
export const monthly = <T>(months: string[], rows: T[], day: (row: T) => string, value: (row: T) => number = () => 1) =>
  months.map((month) => sum(rows.filter((row) => day(row).startsWith(month)), value));

// ------------------------------------------------------------------ money

export const issuedInvoices = (docs: Doc[]) => docs.filter((d) => d.kind === "invoice" && d.status === "issued");
export const issueDay = (d: Doc) => dayOf(d.data.issuedAt);

/** Money received per order, refunds taken off. */
export function paidByOrder(txs: Tx[]): Map<string, number> {
  const paid = new Map<string, number>();
  for (const t of txs) {
    if (t.status !== "confirmed" || !t.orderId) continue;
    paid.set(t.orderId, (paid.get(t.orderId) ?? 0) + (t.direction === "in" ? t.amountCents : -t.amountCents));
  }
  return paid;
}

export type Receivable = { id: string; number: string; clientId: string | null; orderId: string | null; client: string; due: number; age: number };

/** Issued invoices still owed, oldest first. */
export function receivables(docs: Doc[], txs: Tx[], today: string): Receivable[] {
  const paid = paidByOrder(txs);
  return issuedInvoices(docs)
    .map((d) => ({
      id: d.id,
      number: d.number,
      clientId: d.clientId,
      orderId: d.orderId,
      client: d.data.buyer.name,
      due: Math.max(0, d.totalCents - (d.orderId ? (paid.get(d.orderId) ?? 0) : 0)),
      age: daysBetween(issueDay(d), today),
    }))
    .filter((r) => r.due > 0)
    .sort((a, b) => b.age - a.age);
}

const AGES = [
  ["0 à 30 jours", 30],
  ["31 à 60 jours", 60],
  ["61 à 90 jours", 90],
  ["Plus de 90 jours", Infinity],
] as const;
export const aging = (rows: Receivable[]): Slice[] =>
  AGES.map(([label, max], i) => ({ label, value: sum(rows.filter((r) => r.age <= max && (i === 0 || r.age > AGES[i - 1][1])), (r) => r.due) }));

export function moneyStats(docs: Doc[], txs: Tx[], today: string, start: string) {
  const invoices = issuedInvoices(docs);
  const billed = invoices.filter((d) => within(issueDay(d), start));
  const confirmed = txs.filter((t) => t.status === "confirmed");
  const received = confirmed.filter((t) => t.direction === "in");
  const paidOut = confirmed.filter((t) => t.direction === "out");
  const inPeriod = received.filter((t) => within(t.occurredOn, start));
  const outPeriod = paidOut.filter((t) => within(t.occurredOn, start));
  const open = receivables(docs, txs, today);
  const months = lastMonths(today);
  return {
    billed: sum(billed, (d) => d.totalCents),
    invoices: billed.length,
    averageInvoice: average(billed.map((d) => d.totalCents)),
    collected: sum(inPeriod, (t) => t.amountCents),
    spent: sum(outPeriod, (t) => t.amountCents),
    due: sum(open, (r) => r.due),
    unpaid: open.length,
    oldest: open[0]?.age ?? 0,
    open,
    aging: aging(open),
    byMethod: tally(inPeriod, (t) => t.method, (t) => t.amountCents),
    incomeBy: tally(inPeriod, (t) => t.category, (t) => t.amountCents),
    spentBy: tally(outPeriod, (t) => t.category, (t) => t.amountCents),
    months,
    billedByMonth: monthly(months, invoices, issueDay, (d) => d.totalCents),
    collectedByMonth: monthly(months, received, (t) => t.occurredOn, (t) => t.amountCents),
    spentByMonth: monthly(months, paidOut, (t) => t.occurredOn, (t) => t.amountCents),
  };
}

// ------------------------------------------------------------------ quotes and orders

/** A sent quote past its validity counts as expired. */
export const quoteState = (d: Doc, today: string) => (d.status === "sent" && d.validUntil && d.validUntil < today ? "expired" : d.status);

export function quoteStats(docs: Doc[], today: string, start: string) {
  const quotes = docs.filter((d) => d.kind === "quote");
  const issued = quotes.filter((d) => ["sent", "accepted", "declined"].includes(d.status) && within(issueDay(d), start));
  const of = (state: string) => issued.filter((d) => quoteState(d, today) === state);
  const [accepted, declined, expired, pending] = [of("accepted"), of("declined"), of("expired"), of("sent")];
  const requests = docs.filter((d) => d.kind === "request");
  const months = lastMonths(today);
  return {
    issued: issued.length,
    value: sum(issued, (d) => d.totalCents),
    average: average(issued.map((d) => d.totalCents)),
    accepted: accepted.length,
    acceptedValue: sum(accepted, (d) => d.totalCents),
    declined: declined.length,
    expired: expired.length,
    pending: pending.length,
    pendingValue: sum(pending, (d) => d.totalCents),
    drafts: quotes.filter((d) => d.status === "draft").length,
    acceptance: share(accepted.length, accepted.length + declined.length + expired.length),
    daysToAnswer: average(issued.filter((d) => d.respondedAt).map((d) => Math.max(0, daysBetween(issueDay(d), dayOf(d.respondedAt))))),
    requests: requests.filter((d) => within(dayOf(d.createdAt), start)).length,
    requestsWaiting: requests.filter((d) => d.status === "received").length,
    months,
    issuedByMonth: monthly(months, quotes.filter((d) => d.status !== "draft" && d.status !== "cancelled"), issueDay),
    acceptedByMonth: monthly(months, quotes.filter((d) => d.status === "accepted"), issueDay),
  };
}

const dropped = (o: Order) => o.status === "cancelled" || o.status === "returned";

export function orderStats(orders: Order[], today: string, start: string) {
  const placed = orders.filter((o) => within(dayOf(o.createdAt), start));
  const kept = placed.filter((o) => !dropped(o));
  const months = lastMonths(today);
  const live = orders.filter((o) => !dropped(o));
  return {
    count: placed.length,
    value: sum(kept, (o) => o.totalCents),
    average: average(kept.map((o) => o.totalCents)),
    lost: share(placed.length - kept.length, placed.length),
    toConfirm: orders.filter((o) => o.status === "new").length,
    inProgress: orders.filter((o) => ["confirmed", "preparing", "shipped"].includes(o.status)).length,
    byStatus: tally(placed, (o) => o.status),
    bySource: tally(placed, (o) => o.source),
    byWilaya: tally(kept, (o) => String(o.wilaya)),
    byDelivery: tally(kept, (o) => o.deliveryMode),
    byPayment: tally(kept, (o) => o.paymentMethod),
    months,
    countByMonth: monthly(months, live, (o) => dayOf(o.createdAt)),
    valueByMonth: monthly(months, live, (o) => dayOf(o.createdAt), (o) => o.totalCents),
  };
}

/** What sells: lines of the orders placed in the period and not cancelled. */
export function salesStats(items: Item[], orders: Order[], products: Product[], categories: Category[], start: string) {
  const live = new Set(orders.filter((o) => !dropped(o) && within(dayOf(o.createdAt), start)).map((o) => o.id));
  const sold = items.filter((i) => live.has(i.orderId));
  const product = new Map(products.map((p) => [p.id, p]));
  const category = new Map(categories.map((c) => [c.id, c.nameFr]));
  const info = (i: Item) => (i.productId ? product.get(i.productId) : undefined);
  return {
    units: sum(sold, (i) => i.quantity),
    amount: sum(sold, (i) => i.totalCents),
    byAmount: tally(sold, (i) => i.name, (i) => i.totalCents).slice(0, 8),
    byQuantity: tally(sold, (i) => i.name, (i) => i.quantity).slice(0, 8),
    byCategory: tally(sold, (i) => category.get(info(i)?.categoryId ?? "") ?? "Sans catégorie", (i) => i.totalCents),
    byKind: tally(sold, (i) => (info(i)?.kind === "service" ? "Services" : info(i) ? "Produits" : "Lignes libres"), (i) => i.totalCents),
  };
}

// ------------------------------------------------------------------ clients

export function clientStats(clients: Client[], docs: Doc[], orders: Order[], txs: Tx[], today: string, start: string) {
  const orderCount = new Map<string, number>();
  for (const o of orders) if (o.clientId && !dropped(o)) orderCount.set(o.clientId, (orderCount.get(o.clientId) ?? 0) + 1);
  const name = new Map(clients.map((c) => [c.id, c.name]));
  const invoices = issuedInvoices(docs).filter((d) => within(issueDay(d), start));
  const open = receivables(docs, txs, today);
  const months = lastMonths(today);
  return {
    total: clients.length,
    new: clients.filter((c) => within(dayOf(c.createdAt), start)).length,
    buying: orderCount.size,
    repeat: [...orderCount.values()].filter((n) => n > 1).length,
    repeatShare: share([...orderCount.values()].filter((n) => n > 1).length, orderCount.size),
    byType: tally(clients, (c) => c.type),
    byWilaya: tally(clients, (c) => (c.wilaya ? String(c.wilaya) : "0")),
    topBilled: tally(invoices, (d) => (d.clientId ? (name.get(d.clientId) ?? d.data.buyer.name) : d.data.buyer.name), (d) => d.totalCents).slice(0, 8),
    topDue: tally(open, (r) => r.client, (r) => r.due).slice(0, 8),
    months,
    newByMonth: monthly(months, clients, (c) => dayOf(c.createdAt)),
  };
}

/** One client, over all time. */
export function oneClient(clientId: string, docs: Doc[], orders: Order[], txs: Tx[], warranties: Warranty[], today: string) {
  const mine = docs.filter((d) => d.clientId === clientId);
  const invoices = issuedInvoices(mine);
  const theirs = orders.filter((o) => o.clientId === clientId && !dropped(o));
  const quotes = quoteStats(mine, today, "");
  const due = sum(receivables(mine, txs, today), (r) => r.due);
  const billed = sum(invoices, (d) => d.totalCents);
  const days = [...theirs.map((o) => dayOf(o.createdAt)), ...invoices.map(issueDay)].sort();
  const months = lastMonths(today);
  return {
    billed,
    paid: billed - due,
    due,
    orders: theirs.length,
    averageOrder: average(theirs.map((o) => o.totalCents)),
    first: days[0] ?? "",
    last: days.at(-1) ?? "",
    quotes: quotes.issued,
    acceptance: quotes.acceptance,
    warranties: warranties.filter((w) => w.clientId === clientId && w.endsOn >= today).length,
    months,
    billedByMonth: monthly(months, invoices, issueDay, (d) => d.totalCents),
  };
}

// ------------------------------------------------------------------ catalogue

export function catalogStats(products: Product[], categories: Category[]) {
  const goods = products.filter((p) => p.kind === "product");
  const active = goods.filter((p) => p.active);
  const tracked = active.filter((p) => p.stock !== null);
  const category = new Map(categories.map((c) => [c.id, c.nameFr]));
  return {
    products: goods.length,
    active: active.length,
    hidden: products.filter((p) => !p.active).length,
    services: products.filter((p) => p.kind === "service" && p.active).length,
    out: tracked.filter((p) => p.stock === 0).length,
    low: tracked.filter((p) => p.stock! > 0 && p.stock! <= 3).length,
    onOrder: active.length - tracked.length,
    units: sum(tracked, (p) => Math.max(0, p.stock!)),
    stockValue: sum(tracked, (p) => p.priceCents * Math.max(0, p.stock!)),
    unpriced: products.filter((p) => p.active && !p.priceCents).length,
    featured: goods.filter((p) => p.featured).length,
    categories: categories.length,
    byCategory: tally(active, (p) => category.get(p.categoryId ?? "") ?? "Sans catégorie"),
    byBrand: tally(active, (p) => p.brand || "Sans marque").slice(0, 8),
    byCondition: tally(active, (p) => p.condition),
  };
}

/** One product or service: what it sold and where it appears. */
export function oneProduct(productId: string, items: Item[], orders: Order[], docs: Doc[], warranties: Warranty[], today: string) {
  const live = new Map(orders.filter((o) => !dropped(o)).map((o) => [o.id, o]));
  const sold = items.filter((i) => i.productId === productId && live.has(i.orderId));
  const quoted = docs.filter((d) => d.kind === "quote" && d.status !== "draft" && d.status !== "cancelled" && d.data.lines.some((l) => l.productId === productId));
  const months = lastMonths(today);
  return {
    units: sum(sold, (i) => i.quantity),
    amount: sum(sold, (i) => i.totalCents),
    orders: new Set(sold.map((i) => i.orderId)).size,
    quotes: quoted.length,
    acceptance: share(quoted.filter((d) => d.status === "accepted").length, quoted.length),
    warranties: warranties.filter((w) => w.productId === productId && w.endsOn >= today).length,
    last: sold.map((i) => dayOf(live.get(i.orderId)!.createdAt)).sort().at(-1) ?? "",
    months,
    unitsByMonth: months.map((m) => sum(sold.filter((i) => dayOf(live.get(i.orderId)!.createdAt).startsWith(m)), (i) => i.quantity)),
  };
}

// ------------------------------------------------------------------ deliveries, warranties, claims

const OPEN_CLAIM = ["open", "diagnosing", "repairing"];

export function careStats(warranties: Warranty[], claims: Claim[], docs: Doc[], orders: Order[], today: string, start: string) {
  const notes = docs.filter((d) => d.kind === "delivery_note" && d.status !== "cancelled");
  const delivered = notes.filter((d) => d.status === "delivered" && within(issueDay(d), start));
  const placed = new Map(orders.map((o) => [o.id, dayOf(o.createdAt)]));
  const closed = claims.filter((c) => !OPEN_CLAIM.includes(c.status));
  const months = lastMonths(today);
  return {
    toDeliver: notes.filter((d) => d.status === "prepared").length,
    delivered: delivered.length,
    deliveredUnits: sum(delivered, (d) => sum(d.data.lines, (l) => l.quantity)),
    leadDays: average(delivered.flatMap((d) => (d.orderId && placed.has(d.orderId) ? [Math.max(0, daysBetween(placed.get(d.orderId)!, issueDay(d)))] : []))),
    active: warranties.filter((w) => w.endsOn >= today).length,
    ending30: warranties.filter((w) => w.endsOn >= today && w.endsOn <= shiftDay(today, 30)).length,
    ending90: warranties.filter((w) => w.endsOn >= today && w.endsOn <= shiftDay(today, 90)).length,
    expired: warranties.filter((w) => w.endsOn < today).length,
    claims: claims.filter((c) => within(dayOf(c.openedAt), start)).length,
    openClaims: claims.length - closed.length,
    claimRate: share(claims.length, warranties.length),
    fixDays: average(closed.map((c) => Math.max(0, daysBetween(dayOf(c.openedAt), dayOf(c.updatedAt))))),
    claimsByStatus: tally(claims, (c) => c.status),
    months,
    deliveredByMonth: monthly(months, notes.filter((d) => d.status === "delivered"), issueDay),
  };
}

// ------------------------------------------------------------------ prospects

const OPEN_LEAD = ["new", "contacted", "qualified", "proposal"];

export function leadStats(leads: Lead[], today: string, start: string) {
  const arrived = leads.filter((l) => within(dayOf(l.createdAt), start));
  const open = leads.filter((l) => OPEN_LEAD.includes(l.status));
  const won = arrived.filter((l) => l.status === "won");
  const lost = arrived.filter((l) => l.status === "lost");
  const months = lastMonths(today);
  return {
    arrived: arrived.length,
    open: open.length,
    pipeline: sum(open, (l) => l.valueCents ?? 0),
    won: won.length,
    wonValue: sum(won, (l) => l.valueCents ?? 0),
    lost: lost.length,
    conversion: share(won.length, won.length + lost.length),
    unanswered: open.filter((l) => l.status === "new").length,
    overdue: open.filter((l) => l.followUpOn && l.followUpOn < today).length,
    age: average(open.map((l) => Math.max(0, daysBetween(dayOf(l.createdAt), today)))),
    byStatus: tally(arrived, (l) => l.status),
    bySource: tally(arrived, (l) => l.source),
    byType: tally(arrived, (l) => l.type),
    byNeed: tally(arrived.flatMap((l) => l.needs), (need) => need).slice(0, 8),
    lostReasons: tally(lost, (l) => l.lostReason).slice(0, 6),
    months,
    arrivedByMonth: monthly(months, leads, (l) => dayOf(l.createdAt)),
    wonByMonth: monthly(months, leads.filter((l) => l.status === "won"), (l) => dayOf(l.createdAt)),
  };
}

// ------------------------------------------------------------------ projects, tasks, marketing

export function workStats(projects: Project[], tasks: Task[], content: Content[], txs: Tx[], today: string, start: string) {
  const openTasks = tasks.filter((t) => t.status !== "done");
  const confirmed = txs.filter((t) => t.status === "confirmed" && t.projectId && within(t.occurredOn, start));
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const published = content.filter((c) => c.status === "published" && within(dayOf(c.publishOn ?? c.createdAt), start));
  const months = lastMonths(today);
  return {
    projects: projects.length,
    focus: projects.filter((p) => p.priority === 1 && p.stage !== "paused").length,
    atRisk: projects.filter((p) => p.health !== "on_track" && p.stage !== "paused").length,
    noNext: projects.filter((p) => !p.nextAction && p.stage !== "paused").length,
    byStage: tally(projects, (p) => p.stage),
    byHealth: tally(projects, (p) => p.health),
    byKind: tally(projects, (p) => p.kind),
    openTasks: openTasks.length,
    lateTasks: openTasks.filter((t) => t.dueOn && t.dueOn < today).length,
    doneTasks: tasks.filter((t) => t.status === "done" && within(dayOf(t.doneAt), start)).length,
    tasksByArea: tally(openTasks, (t) => t.area),
    tasksByStatus: tally(tasks, (t) => t.status),
    projectIncome: tally(confirmed.filter((t) => t.direction === "in"), (t) => names.get(t.projectId!), (t) => t.amountCents).slice(0, 8),
    projectSpend: tally(confirmed.filter((t) => t.direction === "out"), (t) => names.get(t.projectId!), (t) => t.amountCents).slice(0, 8),
    published: published.length,
    scheduled: content.filter((c) => c.status === "scheduled").length,
    ideas: content.filter((c) => c.status === "idea" || c.status === "draft").length,
    budget: sum(content.filter((c) => within(c.publishOn ?? "", start)), (c) => c.budgetCents),
    byChannel: tally(content, (c) => c.channel),
    byContentStatus: tally(content, (c) => c.status),
    months,
    publishedByMonth: monthly(months, content.filter((c) => c.status === "published"), (c) => dayOf(c.publishOn ?? c.createdAt)),
    budgetByMonth: monthly(months, content, (c) => c.publishOn ?? "", (c) => c.budgetCents),
  };
}

// ------------------------------------------------------------------ online payment, team, documents

export function paymentStats(requests: PaymentRequest[], attempts: Attempt[], start: string) {
  const asked = requests.filter((r) => within(dayOf(r.createdAt), start));
  const tries = attempts.filter((a) => within(dayOf(a.createdAt), start));
  const paid = tries.filter((a) => a.status === "paid");
  const finished = tries.filter((a) => a.status !== "pending");
  return {
    links: asked.length,
    openLinks: requests.filter((r) => r.status === "open").length,
    tries: tries.length,
    paid: paid.length,
    amount: sum(paid, (a) => a.amountCents),
    success: share(paid.length, finished.length),
    pending: tries.length - finished.length,
    byStatus: tally(tries, (a) => a.status),
  };
}

export function teamStats(members: Member[], events: { userId: string | null; createdAt: Date }[], leads: Lead[], tasks: Task[], docs: Doc[], today: string, start: string) {
  return members.map((m) => ({
    id: m.id,
    name: m.name,
    role: m.role,
    active: m.active,
    lastLogin: m.lastLoginAt,
    documents: docs.filter((d) => d.createdBy === m.id && within(dayOf(d.createdAt), start)).length,
    actions: events.filter((e) => e.userId === m.id && within(dayOf(e.createdAt), start)).length,
    leads: leads.filter((l) => l.assigneeId === m.id && OPEN_LEAD.includes(l.status)).length,
    openTasks: tasks.filter((t) => t.assigneeId === m.id && t.status !== "done").length,
    doneTasks: tasks.filter((t) => t.assigneeId === m.id && t.status === "done" && within(dayOf(t.doneAt), start)).length,
  }));
}

export function documentStats(docs: Doc[], today: string) {
  const year = today.slice(0, 4);
  const issued = docs.filter((d) => d.status !== "draft" && dayOf(d.data.issuedAt).startsWith(year));
  return { issued: issued.length, byKind: tally(issued, (d) => d.kind) };
}
