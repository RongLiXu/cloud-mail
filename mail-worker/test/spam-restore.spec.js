import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach, beforeAll, afterEach, vi } from 'vitest';
import emailService from '../src/service/email-service';
import constant from '../src/const/constant';
import { settingConst } from '../src/const/entity-const';

const createEmailTableSql = `
CREATE TABLE IF NOT EXISTS email (
	email_id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
	send_email TEXT,
	name TEXT,
	account_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	subject TEXT,
	create_time DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
	is_del INTEGER DEFAULT 0 NOT NULL,
	type INTEGER NOT NULL DEFAULT 0,
	status INTEGER NOT NULL DEFAULT 0,
	resend_email_id TEXT,
	message TEXT,
	recipient TEXT NOT NULL DEFAULT '[]',
	cc TEXT NOT NULL DEFAULT '[]',
	bcc TEXT NOT NULL DEFAULT '[]',
	message_id TEXT NOT NULL DEFAULT '',
	in_reply_to TEXT NOT NULL DEFAULT '',
	relation TEXT NOT NULL DEFAULT '',
	to_email TEXT NOT NULL DEFAULT '',
	to_name TEXT NOT NULL DEFAULT '',
	content TEXT,
	text TEXT,
	sender_email TEXT NOT NULL DEFAULT '',
	code TEXT NOT NULL DEFAULT '',
	unread INTEGER NOT NULL DEFAULT 0
)
`;

function createContext(settingOverrides = {}, envOverrides = {}) {
	const setting = {
		version: constant.SETTING_VERSION,
		tgBotStatus: settingConst.tgBotStatus.CLOSE,
		tgChatId: '',
		tgBotToken: '',
		customDomain: '',
		tgMsgTo: 'hide',
		tgMsgFrom: 'hide',
		tgMsgText: 'show',
		...settingOverrides
	};
	const store = new Map([['setting', setting]]);
	return {
		env: { db: env.db, jwt_secret: 'test-secret', ...envOverrides },
		get: key => store.get(key),
		set: (key, value) => store.set(key, value),
		executionCtx: { waitUntil: () => {} }
	};
}

async function insertEmail({ userId = 1, isDel = 2, status = 0, code = '', subject = 'test' } = {}) {
	const result = await env.db.prepare(
		`INSERT INTO email (user_id, account_id, is_del, status, code, subject, to_email, send_email, name, text, content)
		 VALUES (?, ?, ?, ?, ?, ?, '', '', '', '', '')`
	).bind(userId, 1, isDel, status, code, subject).run();
	return result.meta.last_row_id;
}

async function getEmailRow(emailId) {
	return env.db.prepare('SELECT email_id, user_id, is_del, status FROM email WHERE email_id = ?').bind(emailId).first();
}

describe('email-service spamRestore', () => {
	beforeAll(async () => {
		await env.db.prepare(createEmailTableSql).run();
	});

	beforeEach(async () => {
		await env.db.prepare('DELETE FROM email').run();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('只恢复当前用户的 SPAM 邮件，去重并统计跳过数', async () => {
		const ownSpam = await insertEmail({ userId: 1, isDel: 2 });
		const savingSpam = await insertEmail({ userId: 1, isDel: 2, status: 6 });
		const ownDeleted = await insertEmail({ userId: 1, isDel: 1 });
		const otherSpam = await insertEmail({ userId: 2, isDel: 2 });
		const c = createContext();

		const result = await emailService.spamRestore(
			c,
			{ emailIds: `${ownSpam},${savingSpam},${ownDeleted},${otherSpam},abc,${ownSpam}` },
			1
		);

		expect(result).toEqual({
			restoredCount: 1,
			skippedCount: 3,
			tgEnabled: false,
			tgPushed: 0,
			tgPushFailed: 0
		});
		expect((await getEmailRow(ownSpam)).is_del).toBe(0);
		expect((await getEmailRow(savingSpam)).is_del).toBe(2);
		expect((await getEmailRow(ownDeleted)).is_del).toBe(1);
		expect((await getEmailRow(otherSpam)).is_del).toBe(2);

		const repeatResult = await emailService.spamRestore(c, { emailIds: [ownSpam] }, 1);
		expect(repeatResult.restoredCount).toBe(0);
		expect(repeatResult.skippedCount).toBe(1);
		expect(repeatResult.tgPushed).toBe(0);
	});

	it('支持数字数组，恢复后按已存 email.code 补发一次 TG', async () => {
		const emailId = await insertEmail({ userId: 1, isDel: 2, code: '200580', subject: 'Verification code' });
		const c = createContext({
			tgBotStatus: settingConst.tgBotStatus.OPEN,
			tgChatId: '111,222',
			tgBotToken: 'test-token',
			customDomain: 'example.com'
		});
		const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			new Response(JSON.stringify({ ok: true }), { status: 200 })
		);

		const result = await emailService.spamRestore(c, { emailIds: [emailId] }, 1);

		expect(result).toEqual({
			restoredCount: 1,
			skippedCount: 0,
			tgEnabled: true,
			tgPushed: 1,
			tgPushFailed: 0
		});
		expect((await getEmailRow(emailId)).is_del).toBe(0);
		expect(fetchSpy).toHaveBeenCalledTimes(2);
		const sentBody = JSON.parse(fetchSpy.mock.calls[0][1].body);
		expect(sentBody.reply_markup.inline_keyboard.flat().some(button => button.text === '200580')).toBe(true);
	});

	it('TG 推送失败不阻断恢复并计入 tgPushFailed', async () => {
		const emailId = await insertEmail({ userId: 1, isDel: 2 });
		const c = createContext({
			tgBotStatus: settingConst.tgBotStatus.OPEN,
			tgChatId: '111',
			tgBotToken: 'test-token'
		});
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network error'));

		const result = await emailService.spamRestore(c, { emailIds: String(emailId) }, 1);

		expect(result).toEqual({
			restoredCount: 1,
			skippedCount: 0,
			tgEnabled: true,
			tgPushed: 0,
			tgPushFailed: 1
		});
		expect((await getEmailRow(emailId)).is_del).toBe(0);
	});

	it('单次超过 50 封时拒绝请求', async () => {
		const c = createContext();
		const emailIds = Array.from({ length: 51 }, (_, index) => index + 1);
		await expect(emailService.spamRestore(c, { emailIds }, 1)).rejects.toThrow(/50/);
	});

	it('并发恢复同一封邮件只补发一次 TG', async () => {
		const emailId = await insertEmail({ userId: 1, isDel: 2, code: '200580' });
		const c = createContext({
			tgBotStatus: settingConst.tgBotStatus.OPEN,
			tgChatId: '111',
			tgBotToken: 'test-token'
		});
		const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
			new Response(JSON.stringify({ ok: true }), { status: 200 })
		);

		const [first, second] = await Promise.all([
			emailService.spamRestore(c, { emailIds: String(emailId) }, 1),
			emailService.spamRestore(c, { emailIds: [emailId] }, 1)
		]);

		expect(first.restoredCount + second.restoredCount).toBe(1);
		expect(first.tgPushed + second.tgPushed).toBe(1);
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		expect((await getEmailRow(emailId)).is_del).toBe(0);
	});
});
