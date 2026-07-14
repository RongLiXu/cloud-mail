import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const trackOpen = sqliteTable('track_open', {
	openId: integer('open_id').primaryKey({ autoIncrement: true }),
	emailId: integer('email_id').notNull(),
	userId: integer('user_id').notNull(),
	ip: text('ip').default(''),
	userAgent: text('user_agent').default(''),
	createTime: text('create_time').default(sql`CURRENT_TIMESTAMP`).notNull()
});

export default trackOpen;
