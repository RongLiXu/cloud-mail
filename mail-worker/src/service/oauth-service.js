import BizError from "../error/biz-error";
import orm from "../entity/orm";
import {oauth} from "../entity/oauth";
import { eq, and, lt, inArray } from 'drizzle-orm';
import userService from "./user-service";
import loginService from "./login-service";
import cryptoUtils from "../utils/crypto-utils";
import settingService from "./setting-service";
import jwtUtils from "../utils/jwt-utils";
import { oauthPlatform, platformPrefix } from "../const/oauth-const";
import { isDel } from "../const/entity-const";

const oauthService = {

	async bindUser(c, params) {

		const { email, oauthUserId, bindToken, code } = params;

		const oauthRow = await this.getById(c, oauthUserId);

		if (!oauthRow) {
			throw new BizError('绑定已过期，请重新使用第三方登录')
		}

		// 校验一次性 bindToken，防止攻击者用可预测的 oauthUserId 劫持他人未绑定的 OAuth 身份
		if (!oauthRow.bindToken || oauthRow.bindToken !== bindToken) {
			throw new BizError('绑定凭证无效，请重新使用第三方登录')
		}

		if (oauthRow.userId !== 0) {
			throw new BizError('该第三方身份已绑定有邮箱')
		}

		// 如果 OAuth 提供商返回了已验证邮箱，强制绑定邮箱必须与其一致
		if (oauthRow.email && oauthRow.email.toLowerCase() !== email.toLowerCase()) {
			throw new BizError('绑定邮箱与第三方账号邮箱不一致')
		}

		await loginService.register(c, { email, password: cryptoUtils.genRandomPwd(), code }, true);

		const userRow = await userService.selectByEmail(c, email);

		// 绑定成功后清空 bindToken 并写入 userId，使其不可复用
		await orm(c).update(oauth).set({ userId: userRow.userId, bindToken: '' }).where(eq(oauth.oauthUserId, oauthUserId)).run();
		oauthRow.userId = userRow.userId;
		oauthRow.bindToken = '';
		const jwtToken = await loginService.login(c, { email, password: null }, true);

		return { userInfo: oauthRow, token: jwtToken}
	},

	// 生成服务端签名的 OAuth state JWT（防 CSRF），有效期 5 分钟
	async generateState(c, provider) {
		return await jwtUtils.generateToken(c, { provider }, 300);
	},

	// 校验 OAuth state JWT，返回其中的 provider（失败返回 null）
	async validateState(c, state) {
		if (!state) return null;
		const payload = await jwtUtils.verifyToken(c, state);
		return payload?.provider || null;
	},

	async linuxDoLogin(c, params) {

		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'linuxdo') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'LINUXDO');

		let userInfo = {}

		const reqParams = new URLSearchParams()
		reqParams.append('client_id', cfg.clientId)
		reqParams.append('client_secret', cfg.clientSecret)
		reqParams.append('code', code)
		reqParams.append('redirect_uri', cfg.callbackUrl)
		reqParams.append('grant_type', 'authorization_code')

		const tokenRes = await fetch("https://connect.linux.do/oauth2/token", {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: reqParams.toString()
		})

		if (!tokenRes.ok) {
			throw new BizError(tokenRes.statusText)
		}

		const token = await tokenRes.json()

		const userRes = await fetch('https://connect.linux.do/api/user', {
			headers: {
				Authorization: 'Bearer ' + token.access_token
			}
		});

		if (!userRes.ok) {
			throw new BizError(userRes.statusText)
		}

		userInfo = await userRes.json();

		userInfo.oauthUserId = platformPrefix[oauthPlatform.LINUXDO] + String(userInfo.id);
		userInfo.platform = oauthPlatform.LINUXDO;
		userInfo.email = userInfo.email || '';
		// 先保存原始值再转换，避免 active 变异后污染 silenced 的计算
		const origActive = userInfo.active;
		const origSilenced = userInfo.silenced;
		userInfo.active = origActive ? 0 : 1;
		userInfo.silenced = origSilenced ? 0 : 1;
		userInfo.trustLevel = userInfo.trust_level;
		userInfo.avatar = userInfo.avatar_url;

		return await this.loginByOauth(c, userInfo);
	},

	// 通用：根据 provider 获取 setting 配置（switch/clientId/secret/callback）
	async getProviderConfig(c, provider) {
		const setting = await settingService.query(c);
		const cfg = {
			LINUXDO: { switch: setting.linuxdoSwitch, clientId: setting.linuxdoClientId, clientSecret: setting.linuxdoClientSecret, callbackUrl: setting.linuxdoCallbackUrl },
			GOOGLE: { switch: setting.googleSwitch, clientId: setting.googleClientId, clientSecret: setting.googleClientSecret, callbackUrl: setting.googleCallbackUrl },
			QQ: { switch: setting.qqSwitch, clientId: setting.qqClientId, clientSecret: setting.qqClientSecret, callbackUrl: setting.qqCallbackUrl },
			WECHAT: { switch: setting.wechatSwitch, clientId: setting.wechatClientId, clientSecret: setting.wechatClientSecret, callbackUrl: setting.wechatCallbackUrl },
			SINA: { switch: setting.sinaSwitch, clientId: setting.sinaClientId, clientSecret: setting.sinaClientSecret, callbackUrl: setting.sinaCallbackUrl },
			APPLE: {
				switch: setting.appleSwitch, clientId: setting.appleClientId, clientSecret: null,
				teamId: setting.appleTeamId, keyId: setting.appleKeyId, privateKey: setting.applePrivateKey, callbackUrl: setting.appleCallbackUrl
			},
			GITHUB: { switch: setting.githubSwitch, clientId: setting.githubClientId, clientSecret: setting.githubClientSecret, callbackUrl: setting.githubCallbackUrl },
			GITEE: { switch: setting.giteeSwitch, clientId: setting.giteeClientId, clientSecret: setting.giteeClientSecret, callbackUrl: setting.giteeCallbackUrl },
			SSO: {
				switch: setting.ssoSwitch, clientId: setting.ssoClientId, clientSecret: setting.ssoClientSecret, callbackUrl: setting.ssoCallbackUrl,
				authorizeUrl: setting.ssoAuthorizeUrl, tokenUrl: setting.ssoTokenUrl, userinfoUrl: setting.ssoUserinfoUrl, scope: setting.ssoScope
			}
		};
		const item = cfg[provider.toUpperCase()];
		if (!item) {
			throw new BizError('不支持的 OAuth 平台');
		}
		if (!item.switch) {
			throw new BizError('该登录方式未开启');
		}
		return item;
	},

	async googleLogin(c, params) {
		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'google') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'GOOGLE');

		const tokenParams = new URLSearchParams();
		tokenParams.append('client_id', cfg.clientId);
		tokenParams.append('client_secret', cfg.clientSecret);
		tokenParams.append('code', code);
		tokenParams.append('redirect_uri', cfg.callbackUrl);
		tokenParams.append('grant_type', 'authorization_code');

		const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: tokenParams.toString()
		});
		if (!tokenRes.ok) {
			const errBody = await tokenRes.text().catch(() => '');
			console.error('Google token exchange failed:', errBody);
			throw new BizError('Google token 交换失败');
		}
		const tokenJson = await tokenRes.json();

		const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
			headers: { Authorization: 'Bearer ' + tokenJson.access_token }
		});
		if (!userRes.ok) {
			throw new BizError('Google 用户信息获取失败');
		}
		const userJson = await userRes.json();

		const userInfo = {
			oauthUserId: platformPrefix[oauthPlatform.GOOGLE] + String(userJson.sub),
			username: userJson.email || '',
			name: userJson.name || '',
			avatar: userJson.picture || '',
			email: userJson.email || '',
			platform: oauthPlatform.GOOGLE
		};

		return await this.loginByOauth(c, userInfo);
	},

	async qqLogin(c, params) {
		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'qq') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'QQ');

		const tokenParams = new URLSearchParams();
		tokenParams.append('client_id', cfg.clientId);
		tokenParams.append('client_secret', cfg.clientSecret);
		tokenParams.append('code', code);
		tokenParams.append('redirect_uri', cfg.callbackUrl);
		tokenParams.append('grant_type', 'authorization_code');

		const tokenRes = await fetch('https://graph.qq.com/oauth2.0/token?' + tokenParams.toString(), {
			method: 'GET'
		});
		if (!tokenRes.ok) {
			throw new BizError('QQ token 交换失败');
		}
		const tokenText = await tokenRes.text();
		const tokenJson = Object.fromEntries(new URLSearchParams(tokenText));
		if (!tokenJson.access_token) {
			throw new BizError('QQ token 交换失败');
		}

		// 获取 openid
		const meParams = new URLSearchParams();
		meParams.append('access_token', tokenJson.access_token);
		const meRes = await fetch('https://graph.qq.com/oauth2.0/me?' + meParams.toString(), { method: 'GET' });
		if (!meRes.ok) {
			throw new BizError('QQ openid 获取失败');
		}
		const meText = await meRes.text();
		const meJson = this.parseQQCallback(meText);
		if (!meJson || !meJson.openid) {
			throw new BizError('QQ openid 解析失败');
		}

		// 获取用户信息
		const userParams = new URLSearchParams();
		userParams.append('access_token', tokenJson.access_token);
		userParams.append('oauth_consumer_key', cfg.clientId);
		userParams.append('openid', meJson.openid);
		const userRes = await fetch('https://graph.qq.com/user/get_user_info?' + userParams.toString(), { method: 'GET' });
		if (!userRes.ok) {
			throw new BizError('QQ 用户信息获取失败');
		}
		const userJson = await userRes.json();

		const userInfo = {
			oauthUserId: platformPrefix[oauthPlatform.QQ] + String(meJson.openid),
			username: meJson.openid,
			name: userJson.nickname || '',
			avatar: userJson.figureurl_qq_2 || userJson.figureurl_qq_1 || userJson.figureurl || '',
			email: '',
			platform: oauthPlatform.QQ
		};

		return await this.loginByOauth(c, userInfo);
	},

	async wechatLogin(c, params) {
		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'wechat') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'WECHAT');

		const tokenParams = new URLSearchParams();
		tokenParams.append('appid', cfg.clientId);
		tokenParams.append('secret', cfg.clientSecret);
		tokenParams.append('code', code);
		tokenParams.append('grant_type', 'authorization_code');

		const tokenRes = await fetch('https://api.weixin.qq.com/sns/oauth2/access_token?' + tokenParams.toString(), { method: 'GET' });
		if (!tokenRes.ok) {
			throw new BizError('WeChat token 交换失败');
		}
		const tokenJson = await tokenRes.json();
		if (tokenJson.errcode) {
			console.error('WeChat token exchange failed:', tokenJson.errcode, tokenJson.errmsg);
			throw new BizError('WeChat token 交换失败');
		}

		const userParams = new URLSearchParams();
		userParams.append('access_token', tokenJson.access_token);
		userParams.append('openid', tokenJson.openid);
		const userRes = await fetch('https://api.weixin.qq.com/sns/userinfo?' + userParams.toString(), { method: 'GET' });
		if (!userRes.ok) {
			throw new BizError('WeChat 用户信息获取失败');
		}
		const userJson = await userRes.json();
		if (userJson.errcode) {
			throw new BizError('WeChat 用户信息获取失败: ' + userJson.errmsg);
		}

		const userInfo = {
			oauthUserId: platformPrefix[oauthPlatform.WECHAT] + String(userJson.unionid || userJson.openid),
			username: userJson.unionid || userJson.openid,
			name: userJson.nickname || '',
			avatar: userJson.headimgurl || '',
			email: '',
			platform: oauthPlatform.WECHAT
		};

		return await this.loginByOauth(c, userInfo);
	},

	async sinaLogin(c, params) {
		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'sina') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'SINA');

		const tokenParams = new URLSearchParams();
		tokenParams.append('client_id', cfg.clientId);
		tokenParams.append('client_secret', cfg.clientSecret);
		tokenParams.append('grant_type', 'authorization_code');
		tokenParams.append('code', code);
		tokenParams.append('redirect_uri', cfg.callbackUrl);

		const tokenRes = await fetch('https://api.weibo.com/oauth2/access_token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: tokenParams.toString()
		});
		if (!tokenRes.ok) {
			throw new BizError('Sina token 交换失败');
		}
		const tokenJson = await tokenRes.json();
		if (!tokenJson.access_token) {
			console.error('Sina token exchange failed:', tokenJson.error);
			throw new BizError('Sina token 交换失败');
		}

		// 获取用户信息
		const userParams = new URLSearchParams();
		userParams.append('access_token', tokenJson.access_token);
		userParams.append('uid', tokenJson.uid || '');
		const userRes = await fetch('https://api.weibo.com/2/users/show.json?' + userParams.toString(), { method: 'GET' });
		if (!userRes.ok) {
			throw new BizError('Sina 用户信息获取失败');
		}
		const userJson = await userRes.json();

		const userInfo = {
			oauthUserId: platformPrefix[oauthPlatform.SINA] + String(tokenJson.uid || userJson.id),
			username: userJson.screen_name || userJson.name || '',
			name: userJson.name || userJson.screen_name || '',
			avatar: userJson.avatar_hd || userJson.profile_image_url || '',
			email: '',
			platform: oauthPlatform.SINA
		};

		return await this.loginByOauth(c, userInfo);
	},

	async appleLogin(c, params) {
		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'apple') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'APPLE');

		if (!cfg.teamId || !cfg.keyId || !cfg.privateKey) {
			throw new BizError('Apple 签名配置不完整');
		}

		// 用 ES256 私钥签发 Apple client_secret (JWT)
		const clientSecret = await this.generateAppleClientSecret(cfg.clientId, cfg.teamId, cfg.keyId, cfg.privateKey);

		const tokenParams = new URLSearchParams();
		tokenParams.append('client_id', cfg.clientId);
		tokenParams.append('client_secret', clientSecret);
		tokenParams.append('code', code);
		tokenParams.append('grant_type', 'authorization_code');
		tokenParams.append('redirect_uri', cfg.callbackUrl);

		const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: tokenParams.toString()
		});
		if (!tokenRes.ok) {
			const errText = await tokenRes.text();
			console.error('Apple token exchange failed:', errText);
			throw new BizError('Apple token 交换失败');
		}
		const tokenJson = await tokenRes.json();
		if (!tokenJson.id_token) {
			throw new BizError('Apple 未返回 id_token');
		}

		// id_token 是 JWT（base64url编码），payload 含 sub / email / name (仅首次授权)
		const idTokenPayload = JSON.parse(this.decodeBase64Url(tokenJson.id_token.split('.')[1]));
		const userInfo = {
			oauthUserId: platformPrefix[oauthPlatform.APPLE] + String(idTokenPayload.sub),
			username: idTokenPayload.email || '',
			name: idTokenPayload.email ? idTokenPayload.email.split('@')[0] : 'Apple User',
			avatar: '',
			email: idTokenPayload.email || '',
			platform: oauthPlatform.APPLE
		};

		return await this.loginByOauth(c, userInfo);
	},

	async githubLogin(c, params) {
		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'github') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'GITHUB');

		const tokenParams = new URLSearchParams();
		tokenParams.append('client_id', cfg.clientId);
		tokenParams.append('client_secret', cfg.clientSecret);
		tokenParams.append('code', code);
		tokenParams.append('redirect_uri', cfg.callbackUrl);

		const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
			body: tokenParams.toString()
		});
		if (!tokenRes.ok) {
			throw new BizError('GitHub token 交换失败');
		}
		const tokenJson = await tokenRes.json();
		if (!tokenJson.access_token) {
			console.error('GitHub token exchange failed:', tokenJson.error);
			throw new BizError('GitHub token 交换失败');
		}

		const userRes = await fetch('https://api.github.com/user', {
			headers: { Authorization: 'Bearer ' + tokenJson.access_token, Accept: 'application/vnd.github+json' }
		});
		if (!userRes.ok) {
			throw new BizError('GitHub 用户信息获取失败');
		}
		const userJson = await userRes.json();

		const userInfo = {
			oauthUserId: platformPrefix[oauthPlatform.GITHUB] + String(userJson.id),
			username: userJson.login || '',
			name: userJson.name || userJson.login || '',
			avatar: userJson.avatar_url || '',
			email: userJson.email || '',
			platform: oauthPlatform.GITHUB
		};

		return await this.loginByOauth(c, userInfo);
	},

	async giteeLogin(c, params) {
		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'gitee') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'GITEE');

		const tokenParams = new URLSearchParams();
		tokenParams.append('client_id', cfg.clientId);
		tokenParams.append('client_secret', cfg.clientSecret);
		tokenParams.append('code', code);
		tokenParams.append('redirect_uri', cfg.callbackUrl);
		tokenParams.append('grant_type', 'authorization_code');

		const tokenRes = await fetch('https://gitee.com/oauth/token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: tokenParams.toString()
		});
		if (!tokenRes.ok) {
			throw new BizError('Gitee token 交换失败');
		}
		const tokenJson = await tokenRes.json();
		if (!tokenJson.access_token) {
			console.error('Gitee token exchange failed:', tokenJson.error);
			throw new BizError('Gitee token 交换失败');
		}

		const userRes = await fetch('https://gitee.com/api/v5/user?access_token=' + encodeURIComponent(tokenJson.access_token), { method: 'GET' });
		if (!userRes.ok) {
			throw new BizError('Gitee 用户信息获取失败');
		}
		const userJson = await userRes.json();

		const userInfo = {
			oauthUserId: platformPrefix[oauthPlatform.GITEE] + String(userJson.id),
			username: userJson.login || '',
			name: userJson.name || userJson.login || '',
			avatar: userJson.avatar_url || '',
			email: userJson.email || '',
			platform: oauthPlatform.GITEE
		};

		return await this.loginByOauth(c, userInfo);
	},

	// 通用 OIDC / SSO 登录：authorize/token/userinfo 端点均由管理员在系统设置配置
	async ssoLogin(c, params) {
		const { code, state } = params;

		// 服务端 state 校验（防 CSRF），必须有效且 provider=sso
		const stateProvider = await this.validateState(c, state);
		if (!stateProvider || stateProvider !== 'sso') {
			throw new BizError('登录状态已过期，请重新登录')
		}

		const cfg = await this.getProviderConfig(c, 'SSO');

		if (!cfg.authorizeUrl || !cfg.tokenUrl || !cfg.userinfoUrl) {
			throw new BizError('SSO 端点配置不完整');
		}

		// 1. 用 code 换 token
		const tokenParams = new URLSearchParams();
		tokenParams.append('client_id', cfg.clientId);
		tokenParams.append('client_secret', cfg.clientSecret);
		tokenParams.append('code', code);
		tokenParams.append('redirect_uri', cfg.callbackUrl);
		tokenParams.append('grant_type', 'authorization_code');

		const tokenRes = await fetch(cfg.tokenUrl, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
			body: tokenParams.toString()
		});
		if (!tokenRes.ok) {
			const errBody = await tokenRes.text().catch(() => '');
			console.error('SSO token exchange failed:', errBody);
			throw new BizError('SSO token 交换失败');
		}
		const tokenJson = await tokenRes.json();
		// 兼容 token 响应可能返回 access_token 或 id_token 的情况，优先用 access_token 调 userinfo
		const accessToken = tokenJson.access_token || tokenJson.id_token;
		if (!accessToken) {
			throw new BizError('SSO token 交换失败');
		}

		// 2. 调用 userinfo 端点取用户信息（OIDC 标准：sub/email/name/picture）
		const userRes = await fetch(cfg.userinfoUrl, {
			method: 'GET',
			headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' }
		});
		if (!userRes.ok) {
			const errBody = await userRes.text().catch(() => '');
			console.error('SSO userinfo failed:', errBody);
			throw new BizError('SSO 用户信息获取失败');
		}
		const userJson = await userRes.json();

		// OIDC 标准字段 sub 作为唯一身份；兼容部分 IdP 返回 openid/uid
		const sub = userJson.sub || userJson.openid || userJson.id || accessToken;
		if (sub == null || sub === '') {
			throw new BizError('SSO 未返回用户标识 sub');
		}

		const userInfo = {
			oauthUserId: platformPrefix[oauthPlatform.SSO] + String(sub),
			username: userJson.preferred_username || userJson.email || userJson.login || '',
			name: userJson.name || userJson.nickname || userJson.login || '',
			avatar: userJson.picture || userJson.avatar_url || userJson.avatar || '',
			email: userJson.email || '',
			platform: oauthPlatform.SSO
		};

		return await this.loginByOauth(c, userInfo);
	},

	// 用 ES256 私钥签发 Apple client_secret JWT
	async generateAppleClientSecret(clientId, teamId, keyId, privateKeyPem) {
		const enc = new TextEncoder();
		const header = { alg: 'ES256', kid: keyId };
		const now = Math.floor(Date.now() / 1000);
		const payload = {
			iss: teamId,
			iat: now,
			exp: now + 3600,          // 1 小时（每次登录实时签发）
			aud: 'https://appleid.apple.com',
			sub: clientId
		};
		const base64url = (obj) => btoa(JSON.stringify(obj)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
		const signingInput = base64url(header) + '.' + base64url(payload);
		const key = await crypto.subtle.importKey(
			'pkcs8',
			this.pemToDer(privateKeyPem),
			{ name: 'ECDSA', namedCurve: 'P-256' },
			false,
			['sign']
		);
		const signature = await crypto.subtle.sign(
			{ name: 'ECDSA', hash: 'SHA-256' },
			key,
			enc.encode(signingInput)
		);
		const sigB64 = btoa(String.fromCharCode(...new Uint8Array(signature)))
			.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
		return signingInput + '.' + sigB64;
	},

	// 将 PEM 私钥转为 DER (ASN.1) ArrayBuffer
	pemToDer(pem) {
		const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
		const binary = atob(b64);
		const bytes = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
		return bytes.buffer;
	},

	// 解码 base64url 字符串（JWT payload 用），自动补齐 padding 并转标准 base64
	decodeBase64Url(str) {
		const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
		const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
		return atob(padded);
	},

	// 通用：保存 oauth 行并根据绑定情况登录或返回 null token
	async loginByOauth(c, userInfo) {
		const oauthRow = await this.saveUser(c, userInfo);
		const userRow = await userService.selectByIdIncludeDel(c, oauthRow.userId);
		if (!userRow || userRow.isDel === isDel.DELETE) {
			// 未绑定或用户已删除：签发一次性 bindToken 写回 oauth 行，用于后续 bindUser 校验归属
			const bindToken = crypto.randomUUID();
			await orm(c).update(oauth).set({ bindToken }).where(eq(oauth.oauthUserId, userInfo.oauthUserId)).run();
			oauthRow.bindToken = bindToken;
			return { userInfo: oauthRow, token: null };
		}
		const JwtToken = await loginService.login(c, { email: userRow.email, password: null }, true);
		return { userInfo: oauthRow, token: JwtToken };
	},

	// 解析 QQ 的 callback( {...}) 格式返回
	parseQQCallback(text) {
		const match = text && text.match(/callback\(\s*(\{.*\})\s*\)/);
		if (!match) return null;
		try {
			return JSON.parse(match[1]);
		} catch {
			return null;
		}
	},

	async saveUser(c, userInfo) {

		const userInfoRow = await this.getById(c, userInfo.oauthUserId);

		if (!userInfoRow) {
			return await orm(c).insert(oauth).values(userInfo).returning().get();
		} else {
			return await orm(c).update(oauth).set(userInfo).where(eq(oauth.oauthUserId, userInfo.oauthUserId)).returning().get();
		}

	},

	async getById(c, oauthUserId) {
		return await orm(c).select().from(oauth).where(eq(oauth.oauthUserId, oauthUserId)).get();
	},

	async deleteByUserId(c, userId) {
		await this.deleteByUserIds(c, [userId]);
	},

	async deleteByUserIds(c, userIds) {
		await orm(c).delete(oauth).where(inArray(oauth.userId, userIds)).run();
	},

	//定时任务凌晨清除未绑定邮箱的oauth用户（保留 1 小时内创建的行，避免清除正在进行中的绑定流程）
	async clearNoBindOathUser(c) {
		const cutoff = new Date(Date.now() - 3600000).toISOString().replace('T', ' ').slice(0, 19);
		await orm(c).delete(oauth).where(
			and(
				eq(oauth.userId, 0),
				lt(oauth.createTime, cutoff)
			)
		).run();
	},

}

export default  oauthService
