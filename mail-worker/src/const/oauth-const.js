// OAuth 平台标识
export const oauthPlatform = {
	LINUXDO: 0,
	GOOGLE: 1,
	QQ: 2,
	WECHAT: 3,
	SINA: 4,
	APPLE: 5,
	GITHUB: 6,
	GITEE: 7,
	SSO: 8
};

// 各平台的 oauthUserId 前缀，保证跨平台唯一
// 注：LinuxDo 为兼容历史已有的未加前缀绑定，linuxdoLogin 实际用裸 id，不使用此处的 'linuxdo:' 前缀
export const platformPrefix = {
	[oauthPlatform.LINUXDO]: 'linuxdo:',
	[oauthPlatform.GOOGLE]: 'google:',
	[oauthPlatform.QQ]: 'qq:',
	[oauthPlatform.WECHAT]: 'wechat:',
	[oauthPlatform.SINA]: 'sina:',
	[oauthPlatform.APPLE]: 'apple:',
	[oauthPlatform.GITHUB]: 'github:',
	[oauthPlatform.GITEE]: 'gitee:',
	[oauthPlatform.SSO]: 'sso:'
};