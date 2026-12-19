CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text DEFAULT 'individual' NOT NULL,
	"name" text NOT NULL,
	"contact_name" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"wilaya" integer,
	"commune" text DEFAULT '' NOT NULL,
	"legal_form" text DEFAULT '' NOT NULL,
	"rc" text DEFAULT '' NOT NULL,
	"nif" text DEFAULT '' NOT NULL,
	"nis" text DEFAULT '' NOT NULL,
	"ai" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_counters" (
	"kind" text NOT NULL,
	"year" integer NOT NULL,
	"value" integer NOT NULL,
	CONSTRAINT "document_counters_kind_year_pk" PRIMARY KEY("kind","year")
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"year" integer NOT NULL,
	"seq" integer NOT NULL,
	"number" text NOT NULL,
	"status" text NOT NULL,
	"token" text NOT NULL,
	"client_id" uuid,
	"lead_id" uuid,
	"order_id" uuid,
	"parent_id" uuid,
	"data" jsonb NOT NULL,
	"total_cents" bigint DEFAULT 0 NOT NULL,
	"signature" text DEFAULT '' NOT NULL,
	"valid_until" date,
	"responded_at" timestamp with time zone,
	"response" jsonb,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_number_unique" UNIQUE("number"),
	CONSTRAINT "documents_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "warranties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid,
	"order_id" uuid,
	"document_id" uuid,
	"product_id" uuid,
	"name" text NOT NULL,
	"serial" text DEFAULT '' NOT NULL,
	"months" integer NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "warranty_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"warranty_id" uuid NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"description" text NOT NULL,
	"resolution" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "client_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "attachment" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "attachment_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "client_id" uuid;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "kind" text DEFAULT 'product' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "name_ar" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "name_en" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "unit" text DEFAULT 'unité' NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warranties" ADD CONSTRAINT "warranties_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warranty_claims" ADD CONSTRAINT "warranty_claims_warranty_id_warranties_id_fk" FOREIGN KEY ("warranty_id") REFERENCES "public"."warranties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clients_phone_idx" ON "clients" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "clients_email_idx" ON "clients" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_number_idx" ON "documents" USING btree ("kind","year","seq");--> statement-breakpoint
CREATE INDEX "documents_kind_status_idx" ON "documents" USING btree ("kind","status");--> statement-breakpoint
CREATE INDEX "documents_client_idx" ON "documents" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "documents_order_idx" ON "documents" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "warranties_ends_idx" ON "warranties" USING btree ("ends_on");--> statement-breakpoint
CREATE INDEX "warranties_serial_idx" ON "warranties" USING btree ("serial");--> statement-breakpoint
CREATE INDEX "warranties_client_idx" ON "warranties" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "warranty_claims_status_idx" ON "warranty_claims" USING btree ("status");--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
-- The services offered on the website, so the quote page lists them from the start (editable in the Hub).
INSERT INTO "products" ("slug", "kind", "name", "name_ar", "name_en", "unit", "summary_fr", "summary_ar", "summary_en", "price_cents", "warranty_months", "active")
VALUES
  ('developpement-web', 'service', 'Développement web', 'تطوير الويب', 'Web development', 'forfait', 'Sites vitrines, applications web et plateformes sur mesure, construits pour durer et évoluer avec votre activité.', 'مواقع تعريفية وتطبيقات ويب ومنصات مخصصة، مبنية لتدوم وتنمو مع نشاطك.', 'Marketing sites, web apps and custom platforms, built to last and to grow with your business.', 0, 0, true),
  ('developpement-mobile', 'service', 'Développement mobile', 'تطوير تطبيقات الهاتف', 'Mobile development', 'forfait', 'Applications iOS et Android pensées pour une expérience fluide sur le terrain comme au bureau.', 'تطبيقات iOS وأندرويد مصممة لتجربة سلسة في الميدان وفي المكتب.', 'iOS and Android apps designed for a smooth experience in the field and at the office.', 0, 0, true),
  ('cloud-et-integrations', 'service', 'Cloud et intégrations', 'السحابة والربط', 'Cloud and integrations', 'forfait', 'Infrastructure cloud sécurisée et intégrations d’API tierces : paiement, logistique, outils existants.', 'بنية سحابية آمنة وربط مع واجهات برمجية خارجية: الدفع واللوجستيك والأدوات القائمة.', 'Secure cloud infrastructure and third-party API integrations: payments, logistics, existing tools.', 0, 0, true),
  ('conseil-et-formation', 'service', 'Conseil et formation', 'الاستشارة والتكوين', 'Consulting and training', 'jour', 'Audit technique, accompagnement stratégique et formation de vos équipes sur les outils déployés.', 'تدقيق تقني ومرافقة استراتيجية وتكوين فرقك على الأدوات المنشورة.', 'Technical audits, strategic guidance and training for your teams on the tools we deploy.', 0, 0, true),
  ('installation-reseau', 'service', 'Installation réseau et matériel', 'تركيب الشبكات والعتاد', 'Network and hardware installation', 'forfait', 'Câblage, configuration et mise en service sur site : réseau, caisses, imprimantes et postes de travail.', 'الأسلاك والإعداد والتشغيل في الموقع: الشبكة ونقاط البيع والطابعات والحواسيب.', 'Cabling, setup and commissioning on site: network, tills, printers and workstations.', 0, 0, true),
  ('maintenance-informatique', 'service', 'Maintenance informatique', 'صيانة الإعلام الآلي', 'IT maintenance', 'mois', 'Contrat de maintenance de votre parc et de vos logiciels, avec intervention rapide.', 'عقد صيانة لعتادكم وبرمجياتكم مع تدخل سريع.', 'A maintenance contract for your equipment and software, with fast on-site help.', 0, 0, true)
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
-- A client file for everyone who already ordered or asked for a quote, matched by phone number.
INSERT INTO "clients" ("type", "name", "contact_name", "phone", "email", "address", "commune", "wilaya")
SELECT DISTINCT ON ("phone") CASE WHEN "company" <> '' THEN 'company' ELSE 'individual' END,
  CASE WHEN "company" <> '' THEN "company" ELSE "customer_name" END,
  CASE WHEN "company" <> '' THEN "customer_name" ELSE '' END,
  "phone", lower("email"), "address", "commune", "wilaya"
FROM "orders" WHERE "phone" <> '' ORDER BY "phone", "created_at" DESC;
--> statement-breakpoint
INSERT INTO "clients" ("type", "name", "contact_name", "phone", "email")
SELECT DISTINCT ON (l."phone") CASE WHEN l."company" <> '' THEN 'company' ELSE 'individual' END,
  CASE WHEN l."company" <> '' THEN l."company" ELSE l."name" END,
  CASE WHEN l."company" <> '' THEN l."name" ELSE '' END,
  l."phone", lower(l."email")
FROM "leads" l WHERE l."phone" <> '' AND l."type" <> 'contact' AND NOT EXISTS (SELECT 1 FROM "clients" c WHERE c."phone" = l."phone")
ORDER BY l."phone", l."created_at" DESC;
--> statement-breakpoint
UPDATE "orders" SET "client_id" = c."id" FROM "clients" c WHERE c."phone" = "orders"."phone" AND "orders"."client_id" IS NULL;
--> statement-breakpoint
UPDATE "leads" SET "client_id" = c."id" FROM "clients" c WHERE c."phone" = "leads"."phone" AND "leads"."client_id" IS NULL;
