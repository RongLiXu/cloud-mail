// OAuth 端点 IP 速率限制中间件（基于 KV，分钟级桶）
// KV 最终一致性下提供近似防护，足够抵御批量滥用

const RATE_LIMIT_WINDOW = 60;          // 窗口秒数
const RATE_LIMIT_MAX = 10;             // 每窗口最大请求数
const KV_PREFIX = 'ratelimit:oauth:';

/**
 * 为 OAuth 端点提供基于 IP 的速率限制
 * 使用 KV 存储分钟级计数器，键格式: ratelimit:oauth:<ip>:<bucket>
 */
export function oauthRateLimit() {
	return async (c, next) => {
		const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';
		const now = Math.floor(Date.now() / 1000);
		const bucket = Math.floor(now / RATE_LIMIT_WINDOW);
		const key = KV_PREFIX + ip + ':' + bucket;

		// 读取当前计数
		let count = 0;
		try {
			const val = await c.env.kv.get(key);
			count = val ? parseInt(val, 10) : 0;
		} catch {
			// KV 不可用时放行（降级策略）
			return await next();
		}

		if (count >= RATE_LIMIT_MAX) {
			return c.json({ code: 429, message: '请求过于频繁，请稍后再试' }, 429);
		}

		// 递增计数，TTL 设为 2 倍窗口防止残留
		try {
			await c.env.kv.put(key, String(count + 1), { expirationTtl: RATE_LIMIT_WINDOW * 2 });
		} catch {
			// KV 写入失败时放行
		}

		return await next();
	};
}
