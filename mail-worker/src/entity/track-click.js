import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const trackClick = sqliteTable('track_click', {
	clickId: integer('click_id').primaryKey({ autoIncrement: true }),
	emailId: integer('email_id').notNull(),
	userId: integer('user_id').notNull(),
	originalUrl: text('original_url').notNull(),
	ip: text('ip').default(''),
	userAgent: text('user_agent').default(''),
	createTime: text('create_time').default(sql`CURRENT_TIMESTAMP`).notNull()
});

export default trackClick;
