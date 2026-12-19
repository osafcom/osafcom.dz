import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// All money is stored in centimes (integers), the same convention as SYS Capital.
const money = (name: string) => bigint(name, { mode: "number" });
const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const TAX_TYPES = ["TVA_19", "TVA_9", "EXEMPT"] as const;
export const CONDITIONS = ["new", "refurbished", "used"] as const;
export const PRODUCT_KINDS = ["product", "service"] as const;
export const CLIENT_TYPES = ["individual", "company", "public"] as const;
export const DOCUMENT_KINDS = ["request", "quote", "purchase_order", "delivery_note", "invoice", "credit_note"] as const;
export const DOCUMENT_STATUSES = ["received", "quoted", "draft", "sent", "accepted", "declined", "issued", "prepared", "delivered", "cancelled"] as const;
export const CLAIM_STATUSES = ["open", "diagnosing", "repairing", "replaced", "rejected", "closed"] as const;
export const PAYMENT_REQUEST_STATUSES = ["open", "paid", "cancelled"] as const;
export const PAYMENT_ATTEMPT_STATUSES = ["pending", "paid", "failed", "cancelled"] as const;
export const ORDER_STATUSES = ["new", "confirmed", "preparing", "shipped", "delivered", "cancelled", "returned"] as const;
export const DELIVERY_MODES = ["home", "desk", "pickup"] as const;
export const PAYMENT_METHODS = ["cod", "transfer"] as const;
export const ERP_STATES = ["off", "pending", "synced", "failed"] as const;
export const TX_DIRECTIONS = ["in", "out"] as const;
export const TX_CATEGORIES = ["sale", "refund", "service", "purchase", "delivery", "marketing", "salary", "hosting", "other"] as const;
export const TX_METHODS = ["cash", "ccp", "baridimob", "bank", "cheque", "cib", "edahabia", "other"] as const;
export const TX_STATUSES = ["pending", "confirmed", "cancelled"] as const;
export const LEAD_TYPES = ["contact", "quote", "manual"] as const;
export const LEAD_STATUSES = ["new", "contacted", "qualified", "proposal", "won", "lost"] as const;
export const PROJECT_KINDS = ["product", "client", "internal"] as const;
export const PROJECT_STAGES = ["idea", "building", "launching", "selling", "maintenance", "paused"] as const;
export const PROJECT_HEALTH = ["on_track", "at_risk", "blocked"] as const;
export const TASK_AREAS = ["development", "marketing", "sales", "launch", "support", "admin"] as const;
export const TASK_STATUSES = ["todo", "doing", "done"] as const;
export const CONTENT_CHANNELS = ["facebook", "instagram", "linkedin", "tiktok", "youtube", "email", "event", "ads", "seo", "other"] as const;
export const CONTENT_STATUSES = ["idea", "draft", "scheduled", "published"] as const;

export type Spec = { label: string; value: string };
export type LeadItem = { productId?: string; name: string; quantity: number };

export const clients = pgTable(
  "clients",
  {
    id: id(),
    type: text("type", { enum: CLIENT_TYPES }).notNull().default("individual"),
    name: text("name").notNull(), // the person, or the company's legal name
    contactName: text("contact_name").notNull().default(""),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    address: text("address").notNull().default(""),
    wilaya: integer("wilaya"),
    commune: text("commune").notNull().default(""),
    legalForm: text("legal_form").notNull().default(""),
    activity: text("activity").notNull().default(""), // on a professional's invoice
    rc: text("rc").notNull().default(""),
    nif: text("nif").notNull().default(""),
    nis: text("nis").notNull().default(""),
    ai: text("ai").notNull().default(""),
    notes: text("notes").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("clients_phone_idx").on(t.phone), index("clients_email_idx").on(t.email)],
);

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["owner", "staff"] }).notNull().default("staff"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // SHA-256 of the cookie token
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
  count: integer("count").notNull().default(1),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

export const categories = pgTable("categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  nameFr: text("name_fr").notNull(),
  nameAr: text("name_ar").notNull().default(""),
  nameEn: text("name_en").notNull().default(""),
  icon: text("icon").notNull().default("box"),
  position: integer("position").notNull().default(0),
  createdAt: createdAt(),
});

export const products = pgTable(
  "products",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    sku: text("sku").unique(),
    kind: text("kind", { enum: PRODUCT_KINDS }).notNull().default("product"),
    name: text("name").notNull(),
    nameAr: text("name_ar").notNull().default(""),
    nameEn: text("name_en").notNull().default(""),
    unit: text("unit").notNull().default("unité"),
    brand: text("brand").notNull().default(""),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    summaryFr: text("summary_fr").notNull().default(""),
    summaryAr: text("summary_ar").notNull().default(""),
    summaryEn: text("summary_en").notNull().default(""),
    descriptionFr: text("description_fr").notNull().default(""),
    descriptionAr: text("description_ar").notNull().default(""),
    descriptionEn: text("description_en").notNull().default(""),
    specs: jsonb("specs").$type<Spec[]>().notNull().default([]),
    priceCents: money("price_cents").notNull(), // price the customer pays, tax included
    compareAtCents: money("compare_at_cents"),
    taxType: text("tax_type", { enum: TAX_TYPES }).notNull().default("TVA_19"),
    condition: text("condition", { enum: CONDITIONS }).notNull().default("new"),
    warrantyMonths: integer("warranty_months").notNull().default(12),
    stock: integer("stock"), // null = not tracked (available on order)
    images: jsonb("images").$type<string[]>().notNull().default([]),
    featured: boolean("featured").notNull().default(false),
    active: boolean("active").notNull().default(true),
    erpId: text("erp_id").unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_listing_idx").on(t.active, t.categoryId), index("products_brand_idx").on(t.brand)],
);

export const orders = pgTable(
  "orders",
  {
    id: id(),
    reference: text("reference").notNull().unique(),
    viewToken: text("view_token").notNull(),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("new"),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull().default(""),
    company: text("company").notNull().default(""),
    taxId: text("tax_id").notNull().default(""),
    wilaya: integer("wilaya").notNull(),
    commune: text("commune").notNull().default(""),
    address: text("address").notNull().default(""),
    deliveryMode: text("delivery_mode", { enum: DELIVERY_MODES }).notNull().default("home"),
    paymentMethod: text("payment_method", { enum: PAYMENT_METHODS }).notNull().default("cod"),
    notes: text("notes").notNull().default(""),
    internalNotes: text("internal_notes").notNull().default(""),
    subtotalCents: money("subtotal_cents").notNull(),
    deliveryCents: money("delivery_cents"), // null = confirmed by phone
    totalCents: money("total_cents").notNull(),
    locale: text("locale").notNull().default("fr"),
    source: text("source", { enum: ["web", "admin", "quote"] }).notNull().default("web"),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    idempotencyKey: text("idempotency_key").unique(),
    erpState: text("erp_state", { enum: ERP_STATES }).notNull().default("off"),
    erpOrderId: text("erp_order_id"),
    erpOrderNumber: text("erp_order_number").notNull().default(""),
    erpError: text("erp_error").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("orders_status_idx").on(t.status, t.createdAt), index("orders_phone_idx").on(t.phone)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: id(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    sku: text("sku").notNull().default(""),
    unitCents: money("unit_cents").notNull(),
    taxType: text("tax_type", { enum: TAX_TYPES }).notNull().default("TVA_19"),
    quantity: integer("quantity").notNull(),
    totalCents: money("total_cents").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: id(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    message: text("message").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

export const projects = pgTable("projects", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  summary: text("summary").notNull().default(""),
  sector: text("sector").notNull().default(""),
  kind: text("kind", { enum: PROJECT_KINDS }).notNull().default("product"),
  stage: text("stage", { enum: PROJECT_STAGES }).notNull().default("building"),
  priority: integer("priority").notNull().default(2), // 1 = focus now, 3 = later
  health: text("health", { enum: PROJECT_HEALTH }).notNull().default("on_track"),
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  url: text("url").notNull().default(""),
  repoUrl: text("repo_url").notNull().default(""),
  image: text("image").notNull().default(""),
  stack: jsonb("stack").$type<string[]>().notNull().default([]),
  nextAction: text("next_action").notNull().default(""),
  nextActionDue: date("next_action_due"),
  notes: text("notes").notNull().default(""),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const tasks = pgTable(
  "tasks",
  {
    id: id(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    area: text("area", { enum: TASK_AREAS }).notNull().default("development"),
    status: text("status", { enum: TASK_STATUSES }).notNull().default("todo"),
    assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
    dueOn: date("due_on"),
    createdAt: createdAt(),
    doneAt: timestamp("done_at", { withTimezone: true }),
  },
  (t) => [index("tasks_project_idx").on(t.projectId), index("tasks_status_idx").on(t.status, t.dueOn)],
);

export const content = pgTable("content", {
  id: id(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  channel: text("channel", { enum: CONTENT_CHANNELS }).notNull().default("facebook"),
  status: text("status", { enum: CONTENT_STATUSES }).notNull().default("idea"),
  publishOn: date("publish_on"),
  url: text("url").notNull().default(""),
  budgetCents: money("budget_cents").notNull().default(0),
  notes: text("notes").notNull().default(""),
  createdAt: createdAt(),
});

export const leads = pgTable(
  "leads",
  {
    id: id(),
    reference: text("reference").notNull().unique(),
    type: text("type", { enum: LEAD_TYPES }).notNull().default("contact"),
    status: text("status", { enum: LEAD_STATUSES }).notNull().default("new"),
    name: text("name").notNull(),
    company: text("company").notNull().default(""),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    needs: jsonb("needs").$type<string[]>().notNull().default([]),
    message: text("message").notNull().default(""),
    items: jsonb("items").$type<LeadItem[]>().notNull().default([]),
    valueCents: money("value_cents"),
    source: text("source").notNull().default("website"),
    locale: text("locale").notNull().default("fr"),
    assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    followUpOn: date("follow_up_on"),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    attachment: text("attachment").notNull().default(""), // stored file name of a call for tenders (PDF)
    attachmentName: text("attachment_name").notNull().default(""),
    lostReason: text("lost_reason").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("leads_status_idx").on(t.status, t.createdAt)],
);

export const leadActivities = pgTable(
  "lead_activities",
  {
    id: id(),
    leadId: uuid("lead_id").notNull().references(() => leads.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("lead_activities_lead_idx").on(t.leadId)],
);

export const transactions = pgTable(
  "transactions",
  {
    id: id(),
    direction: text("direction", { enum: TX_DIRECTIONS }).notNull(),
    category: text("category", { enum: TX_CATEGORIES }).notNull(),
    method: text("method", { enum: TX_METHODS }).notNull().default("cash"),
    status: text("status", { enum: TX_STATUSES }).notNull().default("confirmed"),
    amountCents: money("amount_cents").notNull(),
    reference: text("reference").notNull().default(""),
    note: text("note").notNull().default(""),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    occurredOn: date("occurred_on").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("transactions_order_idx").on(t.orderId), index("transactions_date_idx").on(t.occurredOn)],
);

// Commercial documents (quote requests, quotes, purchase orders, delivery notes, invoices).
// Each keeps a signed snapshot of what was issued; the QR code on it leads back here.
export const documents = pgTable(
  "documents",
  {
    id: id(),
    kind: text("kind", { enum: DOCUMENT_KINDS }).notNull(),
    year: integer("year").notNull(),
    seq: integer("seq").notNull(),
    number: text("number").notNull().unique(),
    status: text("status", { enum: DOCUMENT_STATUSES }).notNull(),
    token: text("token").notNull().unique(), // secret part of the public link
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    parentId: uuid("parent_id"), // request → quote → purchase order; invoice → credit note
    data: jsonb("data").$type<import("../documents/types").DocumentData>().notNull(),
    totalCents: money("total_cents").notNull().default(0),
    signature: text("signature").notNull().default(""),
    validUntil: date("valid_until"),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    response: jsonb("response").$type<{ name: string; phone: string; ip: string; note: string }>(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("documents_number_idx").on(t.kind, t.year, t.seq),
    index("documents_kind_status_idx").on(t.kind, t.status),
    index("documents_client_idx").on(t.clientId),
    index("documents_order_idx").on(t.orderId),
  ],
);

export const documentCounters = pgTable(
  "document_counters",
  { kind: text("kind").notNull(), year: integer("year").notNull(), value: integer("value").notNull() },
  (t) => [primaryKey({ columns: [t.kind, t.year] })],
);

export const warranties = pgTable(
  "warranties",
  {
    id: id(),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    documentId: uuid("document_id").references(() => documents.id, { onDelete: "set null" }), // the delivery note
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    serial: text("serial").notNull().default(""),
    months: integer("months").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("warranties_ends_idx").on(t.endsOn), index("warranties_serial_idx").on(t.serial), index("warranties_client_idx").on(t.clientId)],
);

export const warrantyClaims = pgTable(
  "warranty_claims",
  {
    id: id(),
    warrantyId: uuid("warranty_id").notNull().references(() => warranties.id, { onDelete: "cascade" }),
    status: text("status", { enum: CLAIM_STATUSES }).notNull().default("open"),
    description: text("description").notNull(),
    resolution: text("resolution").notNull().default(""),
    openedAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("warranty_claims_status_idx").on(t.status)],
);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent").notNull().default(""),
  createdAt: createdAt(),
});

// Online payment by CIB or Edahabia card, through SATIM.

/** An amount the team, or an invoice's QR code, asks a client to pay online. */
export const paymentRequests = pgTable(
  "payment_requests",
  {
    id: id(),
    token: text("token").notNull().unique(), // in the link sent to the client
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    documentId: uuid("document_id").references(() => documents.id, { onDelete: "set null" }), // the invoice being paid
    amountCents: money("amount_cents").notNull(),
    status: text("status", { enum: PAYMENT_REQUEST_STATUSES }).notNull().default("open"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("payment_requests_order_idx").on(t.orderId)],
);

/** One trip to SATIM's payment page. The bank's answer is kept as it came. */
export const paymentAttempts = pgTable(
  "payment_attempts",
  {
    id: id(),
    requestId: uuid("request_id").notNull().references(() => paymentRequests.id, { onDelete: "cascade" }),
    orderNumber: text("order_number").notNull().unique(), // ours, at most 10 characters
    gatewayOrderId: text("gateway_order_id"), // SATIM's orderId
    amountCents: money("amount_cents").notNull(),
    status: text("status", { enum: PAYMENT_ATTEMPT_STATUSES }).notNull().default("pending"),
    locale: text("locale").notNull().default("fr"),
    email: text("email").notNull().default(""), // where the receipt goes
    respCode: text("resp_code"),
    message: text("message"),
    approvalCode: text("approval_code"),
    pan: text("pan"), // masked by SATIM
    answer: jsonb("answer"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("payment_attempts_request_idx").on(t.requestId), index("payment_attempts_gateway_idx").on(t.gatewayOrderId)],
);
