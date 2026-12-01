CREATE TABLE "academy_config" (
	"id" integer PRIMARY KEY,
	"revision" integer DEFAULT 0 NOT NULL,
	"settings" jsonb NOT NULL,
	"media" jsonb NOT NULL,
	"audit" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "academy_allocations" (
	"id" text PRIMARY KEY,
	"booking_id" text NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "academy_bookings" (
	"id" text PRIMARY KEY,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "academy_allocations" ADD CONSTRAINT "academy_allocations_booking_id_academy_bookings_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "academy_bookings"("id");