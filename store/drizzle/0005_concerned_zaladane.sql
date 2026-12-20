ALTER TABLE "documents" ADD COLUMN "booked_on" date;--> statement-breakpoint
ALTER TABLE "purchases" ADD COLUMN "proof" text DEFAULT 'invoice' NOT NULL;