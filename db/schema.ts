import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core';
export const academyState=sqliteTable('academy_state',{
 key:text('key').primaryKey(),
 data:text('data').notNull(),
 revision:integer('revision').notNull().default(0),
});
