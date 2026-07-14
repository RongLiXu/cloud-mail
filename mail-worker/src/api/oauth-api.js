import app from '../hono/hono';
import result from "../model/result";
import oauthService from "../service/oauth-service";
import { oauthRateLimit } from "../security/oauth-rate-limit";

// OAuth 端点全局速率限制
app.use('/oauth/*', oauthRateLimit());

app.post('/oauth/state', async (c) => {
	const { provider } = await c.req.json();
	const state = await oauthService.generateState(c, provider);
	return c.json(result.ok({ state }))
});

app.post('/oauth/linuxDo/login', async (c) => {
	const loginInfo = await oauthService.linuxDoLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.post('/oauth/google/login', async (c) => {
	const loginInfo = await oauthService.googleLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.post('/oauth/qq/login', async (c) => {
	const loginInfo = await oauthService.qqLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.post('/oauth/wechat/login', async (c) => {
	const loginInfo = await oauthService.wechatLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.post('/oauth/sina/login', async (c) => {
	const loginInfo = await oauthService.sinaLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.post('/oauth/apple/login', async (c) => {
	const loginInfo = await oauthService.appleLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.post('/oauth/github/login', async (c) => {
	const loginInfo = await oauthService.githubLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.post('/oauth/gitee/login', async (c) => {
	const loginInfo = await oauthService.giteeLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.post('/oauth/sso/login', async (c) => {
	const loginInfo = await oauthService.ssoLogin(c, await c.req.json());
	return c.json(result.ok(loginInfo))
});

app.put('/oauth/bindUser', async (c) => {
	const loginInfo = await oauthService.bindUser(c, await c.req.json());
	return c.json(result.ok(loginInfo))
})
