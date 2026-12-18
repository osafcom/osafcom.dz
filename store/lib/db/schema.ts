import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// All money is stored in centimes (integers), the same convention as SYS Capital.
const money = (name: string) => bigint(name, { mode: "number" });
const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const TAX_TYPES = ["TVA_19", "TVA_9", "EXEMPT"] as const;
export const CONDITIONS = ["new", "refurbished", "used"] as const;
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
    name: text("name").notNull(),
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
    source: text("source", { enum: ["web", "admin"] }).notNull().default("web"),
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
