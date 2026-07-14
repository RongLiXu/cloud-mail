import orm from '../entity/orm';
import email from '../entity/email';
import { trackOpen } from '../entity/track-open';
import { trackClick } from '../entity/track-click';
import { eq, desc, inArray, count } from 'drizzle-orm';
import { parseHTML } from 'linkedom';
import { v4 as uuidv4 } from 'uuid';

// 1x1 透明 GIF 的原始字节
const TRACKING_PIXEL_BASE64 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

function base64ToBytes(base64) {
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes.buffer;
}

const TRACKING_PIXEL_BUFFER = base64ToBytes(TRACKING_PIXEL_BASE64);

const trackService = {

	/**
	 * 生成追踪像素的 HTML 标签
	 */
	generatePixelTag(baseUrl, emailId) {
		return `<img src="${baseUrl}/t/${emailId}.gif" width="1" height="1" alt="" style="display:none" aria-hidden="true" />`;
	},

	/**
	 * 在 HTML 中注入追踪像素
	 */
	injectPixel(html, baseUrl, emailId) {
		if (!html) return html;
		const pixelTag = this.generatePixelTag(baseUrl, emailId);
		if (html.includes('</body>')) {
			return html.replace('</body>', `${pixelTag}</body>`);
		}
		return html + pixelTag;
	},

	/**
	 * 为链接生成点击追踪 token 并存入 KV
	 */
	async generateClickUrl(env, originalUrl, emailId, userId, baseUrl) {
		const token = uuidv4();
		const clickData = JSON.stringify({ emailId, userId, originalUrl });
		await env.kv.put(`click:${token}`, clickData, { expirationTtl: 90 * 24 * 60 * 60 });
		return `${baseUrl}/c/${token}`;
	},

	/**
	 * 重写 HTML 中的所有链接用于点击追踪
	 */
	async rewriteLinks(html, env, emailId, userId, baseUrl) {
		if (!html) return html;

		try {
			const wrappedHtml = html.includes('<body')
				? html
				: `<!DOCTYPE html><html><body>${html}</body></html>`;
			const { document } = parseHTML(wrappedHtml);
			const links = document.querySelectorAll('a[href]');
			const rewritePromises = [];

			for (const link of links) {
				const href = link.getAttribute('href');
				if (!href || href.startsWith('#') || href.startsWith('mailto:')
					|| href.startsWith('/t/') || href.startsWith('/c/')) {
					continue;
				}

				rewritePromises.push(
					this.generateClickUrl(env, href, emailId, userId, baseUrl).then(trackUrl => {
						link.setAttribute('href', trackUrl);
					})
				);
			}

			await Promise.all(rewritePromises);

			const bodyHtml = document.body.innerHTML;
			return bodyHtml;
		} catch (e) {
			console.error('rewriteLinks error:', e);
			return html;
		}
	},

	/**
	 * 完整的追踪处理：注入像素 + 重写链接
	 */
	async applyTracking(html, env, emailId, userId, baseUrl) {
		html = await this.rewriteLinks(html, env, emailId, userId, baseUrl);
		html = this.injectPixel(html, baseUrl, emailId);
		return html;
	},

	/**
	 * 处理追踪像素请求：记录打开并返回 1x1 GIF
	 * 由 index.js fetch() 直接调用，不在 Hono 上下文中
	 */
	async servePixel(env, ctx, emailId, ip, userAgent) {
		ctx.waitUntil(
			this.recordOpen(env, emailId, ip, userAgent)
		);

		return new Response(TRACKING_PIXEL_BUFFER, {
			headers: {
				'Content-Type': 'image/gif',
				'Cache-Control': 'no-cache, no-store, must-revalidate',
				'Pragma': 'no-cache',
				'Expires': '0',
				'Access-Control-Allow-Origin': '*'
			}
		});
	},

	/**
	 * 记录邮件打开事件
	 */
	async recordOpen(env, emailId, ip, userAgent) {
		try {
			const db = orm({ env });
			const emailRow = db.select({ userId: email.userId })
				.from(email)
				.where(eq(email.emailId, emailId))
				.get();

			if (!emailRow) return;

			await db.insert(trackOpen).values({
				emailId,
				userId: emailRow.userId,
				ip: (ip || '').substring(0, 45),
				userAgent: (userAgent || '').substring(0, 500)
			}).run();
		} catch (e) {
			console.error('recordOpen error:', e);
		}
	},

	/**
	 * 处理点击追踪请求：记录点击并 302 重定向
	 * 由 index.js fetch() 直接调用
	 */
	async serveClick(env, ctx, token, ip, userAgent) {
		try {
			const clickDataStr = await env.kv.get(`click:${token}`, { type: 'text' });
			if (!clickDataStr) {
				return new Response('Not Found', { status: 404 });
			}

			const clickData = JSON.parse(clickDataStr);
			const { emailId, userId, originalUrl } = clickData;

			ctx.waitUntil(
				this.recordClick(env, emailId, userId, originalUrl, ip, userAgent)
			);

			return Response.redirect(originalUrl, 302);
		} catch (e) {
			console.error('serveClick error:', e);
			return new Response('Error', { status: 500 });
		}
	},

	/**
	 * 记录点击事件
	 */
	async recordClick(env, emailId, userId, originalUrl, ip, userAgent) {
		try {
			const db = orm({ env });
			await db.insert(trackClick).values({
				emailId,
				userId,
				originalUrl: (originalUrl || '').substring(0, 2000),
				ip: (ip || '').substring(0, 45),
				userAgent: (userAgent || '').substring(0, 500)
			}).run();
		} catch (e) {
			console.error('recordClick error:', e);
		}
	},

	// ========== 以下为 Hono API 使用的查询方法 ==========

	/**
	 * 查询邮件的打开记录
	 */
	async listOpens(c, emailId) {
		return await orm(c).select().from(trackOpen)
			.where(eq(trackOpen.emailId, emailId))
			.orderBy(desc(trackOpen.createTime))
			.all();
	},

	/**
	 * 查询邮件的点击记录
	 */
	async listClicks(c, emailId) {
		return await orm(c).select().from(trackClick)
			.where(eq(trackClick.emailId, emailId))
			.orderBy(desc(trackClick.createTime))
			.all();
	},

	/**
	 * 批量查询多封邮件的打开/点击统计
	 */
	async batchStats(c, emailIds) {
		if (!emailIds || emailIds.length === 0) return {};

		const db = orm(c);

		const [openRows, clickRows] = await Promise.all([
			db.select({
				emailId: trackOpen.emailId,
				cnt: count()
			}).from(trackOpen)
				.where(inArray(trackOpen.emailId, emailIds))
				.groupBy(trackOpen.emailId)
				.all(),
			db.select({
				emailId: trackClick.emailId,
				cnt: count()
			}).from(trackClick)
				.where(inArray(trackClick.emailId, emailIds))
				.groupBy(trackClick.emailId)
				.all()
		]);

		const result = {};
		for (const id of emailIds) {
			result[id] = { openCount: 0, clickCount: 0 };
		}
		for (const row of openRows) {
			result[row.emailId] = { ...result[row.emailId], openCount: row.cnt };
		}
		for (const row of clickRows) {
			result[row.emailId] = { ...result[row.emailId], clickCount: row.cnt };
		}

		return result;
	}
};

export default trackService;
