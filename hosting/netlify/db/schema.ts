import {pgTable,text,integer,jsonb} from 'drizzle-orm/pg-core';
export const academyConfig=pgTable('academy_config',{
 id:integer().primaryKey(),revision:integer().notNull().default(0),settings:jsonb().notNull(),media:jsonb().notNull(),audit:jsonb().notNull()
});
export const bookings=pgTable('academy_bookings',{id:text().primaryKey(),data:jsonb().notNull()});
export const allocations=pgTable('academy_allocations',{id:text().primaryKey(),bookingId:text('booking_id').notNull().references(()=>bookings.id),data:jsonb().notNull()});
