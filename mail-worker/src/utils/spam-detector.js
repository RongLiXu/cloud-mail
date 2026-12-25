/**
 * 垃圾邮件检测器
 * 使用规则匹配检测垃圾、广告、诱骗、电诈等邮件
 * 检测到的邮件将被标记为 SPAM 并存入垃圾箱
 *
 * 关键词可通过系统设置接口 PUT /setting/setSpamConfig 动态配置
 * 仅当配置为 undefined/null 时才回退到内置缺省关键词（显式传空数组表示关闭检测）
 */

// ============ 内置缺省关键词 ============
// 分类组织便于维护，检测时统一匹配
// 注意：只保留高置信度垃圾特征，通用词（important/privacy/credit/unsubscribe 等）不放入词表，
// 避免正常通知、验证码、账单邮件的页脚文案触发误判。

// ── 中文诈骗/欺诈类 ──
const spamZhScam = [
	'中奖', '免费领取', '恭喜您',
	'刷单', '日赚', '躺赚', '月入过万',
	'无抵押', '信用贷', '秒到账', '放款快',
	'代开发票', '增值税发票', '发票代开', '正规发票',
	'点击领取', '限时优惠', '最后一天', '仅限今日',
	'加微信', '加QQ', '低价代购', '海关扣押', '海关罚没', '走私',
	'签证代办', '出国劳务', '高薪诚聘', '海外招聘',
	'投资理财', '股票推荐', '稳赚不赔', '保本收益',
	'一元夺宝', '幸运大转盘', '免费抽奖', '抽奖活动',
	'古董拍卖', '艺术品投资', '虚拟货币', '区块链', '数字货币', '比特币', '以太坊', '挖矿',
	'理财导师', '带单', '荐股', '内幕消息', '涨停', '翻倍',
	'日化收益', '年化收益', '资金盘', '互助盘', '拆分盘', '传销',
	'无风险', '零风险', '稳赚', '包赚', '高额回报',
	'赌博', '赌场', '赌球', '赌马',
	'六合彩', '时时彩', '大乐透', '双色球',
	'足球博彩', '体育博彩', '电子游艺',
	'老虎机', '百家乐', '轮盘', '骰宝',
	'德州扑克', '斗地主', '麻将', '棋牌', '捕鱼',
	'电竞博彩', '博彩网站',
	'裸聊', '一夜情', '色情直播', '成人视频',
	'约炮', '约啪', '同城约', '同城交友',
	'学生妹', '少妇', '熟女', '萝莉', '御姐', '制服', '丝袜',
	'调教', '秀场', '视频聊天', '性感', '挑逗', '勾引',
	'洗钱', '涉案', '立案', '拘捕', '通缉令', '资产冻结', '安全账户', '解冻费',
	'入金', '出金', '刷信誉', '点赞返利', '关注返利', '免费送手机',
];

// ── 中文广告/营销类 ──
const spamZhAd = [
	'限时抢购', '秒杀', '优惠券', '代金券',
	'满减', '买一送一', '特惠', '免费送', '免费领', '免费试用', '赠品',
	'大促', '狂欢', '双十一', '双十二', '618', '年终大促',
	'新品首发', '爆款', '销量第一', '好评如潮', '明星同款', '网红推荐',
	'必买清单', '会员专享', '尊享',
	'拉新', '裂变', '红包', '返现', '佣金',
	'招商', '诚招', '招募', '合伙人',
	'副业', '第二收入', '睡后收入', '被动收入', '财务自由', '财富自由',
	'清仓', '甩卖', '跳楼价', '白菜价',
	'注册送', '充值送', '积分兑换',
	'立即购买', '马上抢购', '抢购', '售罄', '库存紧张', '限量', '限购',
	'免费体验', '体验课', '免费试听',
	'点击购买', '立即下单', '在线下单', '底价', '出厂价',
];

// ── 中文钓鱼/社工类 ──
const spamZhPhishing = [
	'账号异常', '登录异常', '异地登录',
	'账号冻结', '账号封停', '限制登录',
	'紧急通知', '重要通知',
	'立即验证', '立即更新', '立即修改',
	'点击验证', '点击确认', '点击查阅',
	'信息过期', '信息不完整', '信息错误',
	'验证失效', '链接失效',
	'24小时内', '48小时内', '72小时内',
	'逾期未处理', '超时未处理',
	'冻结通知', '解冻通知', '恢复通知',
	'停用通知', '终止通知', '关闭通知', '删除通知',
	'终止服务', '停止服务', '暂停服务',
	'钓鱼警告', '诈骗警告',
	'不是垃圾邮件', '请勿标记为垃圾',
	'即将停用', '即将关闭',
	'欠费', '滞纳金', '违约金',
];

// ── 英文诈骗/欺诈类 ──
const spamEnScam = [
	'congratulations', 'you won', 'winner', 'prize',
	'lottery', 'jackpot', 'millions', 'billion',
	'inheritance', 'nigerian prince', 'fund transfer',
	'wire transfer', 'western union', 'money gram',
	'cash prize', 'free money', 'make money fast',
	'earn money', 'work from home', 'work at home',
	'online job', 'data entry', 'online income',
	'passive income', 'financial freedom',
	'millionaire', 'billionaire',
	'debt relief', 'mortgage',
	'refinance', 'credit score', 'credit repair',
	'bankruptcy', 'foreclosure',
	'investment opportunity', 'crypto', 'bitcoin',
	'ethereum', 'cryptocurrency', 'forex',
	'penny stocks', 'day trading', 'high yield',
	'guaranteed return', 'no risk', 'risk free',
	'double your money', 'triple your',
	'instant approval', 'pre-approved', 'pre-qualified',
	'you are selected', 'you have been selected',
	'claim your prize', 'claim your reward',
	'limited offer', 'exclusive offer', 'special promotion',
	'act now', "don't miss", 'hurry up',
	'last chance',
	'payday loan', 'cash advance', 'fast cash',
	'bad credit', 'no credit check',
	'consolidate debt', 'stop foreclosure',
	'government grant', 'stimulus',
	'tax refund', 'tax relief', 'irs',
	'offshore account', 'swiss bank', 'untraceable',
	'get rich', 'become a millionaire', 'retire early',
	'retirement fund', 'make money', 'earn extra', 'extra income',
	'work online', 'online business', 'financial opportunity',
	'wealth opportunity', 'be your own boss', 'start your own',
	'no experience', 'no skills required',
];

// ── 英文广告/营销类 ──
const spamEnAd = [
	'free shipping', 'free trial', 'free sample', 'free gift',
	'buy one get one', 'bogo',
	'limited time', 'while supplies last',
	'best price', 'lowest price', 'price drop',
	'markdown', 'percent off', 'save up to',
	'special offer', 'exclusive offer',
	'members only', 'vip access', 'early access',
	'pre-sale', 'flash sale',
	'daily deal', 'weekly deal', 'deal of the day',
	'hot deal', 'hot offer',
	'don\'t miss out',
	'act fast', 'limited quantity', 'limited supply',
	'going fast', 'selling out',
	'loyalty program', 'rewards program',
];

// ── 英文赌博/色情类 ──
const spamEnGambling = [
	'casino', 'gambling',
	'sportsbook', 'poker', 'blackjack', 'roulette',
	'slots', 'slot machine', 'bingo', 'keno',
	'baccarat', 'craps',
	'esports betting', 'fantasy sports',
	'online casino', 'live casino',
	'no deposit', 'free spins', 'welcome bonus',
	'betting odds', 'place your bet',
	'porn', 'xxx', 'nudes', 'naked', 'nude',
	'erotic', '18+', 'adult content',
	'onlyfans', 'camgirl', 'live sex', 'sex chat', 'adult dating',
	'hookup', 'swingers',
	'milf', 'barely legal',
	'bondage', 'fetish', 'kinky', 'domination',
];

// ── 英文药品/保健品类 ──
const spamEnPharma = [
	'viagra', 'cialis', 'levitra', 'kamagra',
	'online pharmacy', 'canadian pharmacy',
	'no prescription', 'without prescription',
	'lose weight', 'fat loss',
	'belly fat', 'body fat',
	'diet pill', 'slimming', 'slim fast',
	'hgh', 'human growth hormone',
	'anti aging', 'antiaging',
	'botox', 'fillers',
	'muscle building', 'steroids', 'anabolic',
	'testosterone', 'bodybuilding',
	'miracle cure', 'cure for',
	'painkiller', 'nootropic',
	'smart drug', 'brain booster',
	'colon cleanse',
];

// ── 英文其他垃圾/SEO类 ──
const spamEnOther = [
	'bulk email', 'mass email', 'email list',
	'mailing list', 'opt-in list', 'solo ad',
	'seo services', 'backlinks', 'link building', 'guest post',
	'social media followers', 'instagram followers',
	'twitter followers', 'facebook likes',
	'youtube views', 'youtube subscribers',
	'tiktok followers',
	'digital marketing', 'internet marketing',
	'affiliate program', 'affiliate marketing',
	'mlm', 'network marketing', 'pyramid scheme',
	'paid survey', 'online survey', 'market research',
	'mystery shopping', 'get paid to',
	'proofreading', 'transcription',
	'virtual assistant', 'telemarketing', 'cold calling',
	'bitcoin investment', 'cryptocurrency investment',
	'forex trading', 'stock trading',
	'options trading', 'binary options',
	'nft', 'metaverse', 'web3',
	'疏通下水道', '高价回收', '办证', '刻章',
	'代孕', '供卵', '捐精',
	'信用卡套现', 'POS机',
	'考试答案', '代考', '代写论文',
	'监听软件', '定位软件', '黑客',
	'破解', '注册机', '序列号', '激活码',
];

// ── 常见临时邮箱域名（已去重、修复空格） ──
const defaultSpamDomainList = [
	'tempmail.com', 'throwaway.email', 'guerrillamail.com',
	'mailinator.com', 'yopmail.com', 'temp-mail.org',
	'fakeinbox.com', 'sharklasers.com', 'guerrillamailblock.com',
	'grr.la', 'dispostable.com', 'maildrop.cc',
	'10minutemail.com', '10minemail.com',
	'burnermail.io', 'spamgourmet.com',
	'mailnator.com', 'getairmail.com',
	'tempemail.net', 'tempr.email',
	'emailondeck.com', 'mailmetrash.com',
	'trashmail.com',
	'mohmal.com', 'emailsilo.net',
	'mailexpire.com', 'mailcatch.com',
	'guerrillamail.org', 'guerrillamail.net',
	'guerrillamail.biz', 'guerrillamail.de',
	'mintemail.com', 'spambox.us',
	'tempinbox.com', 'throwaway.de',
	'trash2009.com', 'spamhere.com',
	'spamherelots.com', 'spamhereplease.com',
	'sendspamhere.com', 'mailsac.com',
	'inboxkitten.com', 'anonaddy.com',
	'simplelogin.com', 'relay.firefox.com',
	'33mail.com', 'spam.la',
	'mail.td',
];

// 预构建垃圾域名 Set（含子域名变体），用于 O(1) 匹配
// 每个域名同时加入原始值（精确匹配）和带点的前缀（子域名匹配）
const defaultSpamDomains = new Set(
	defaultSpamDomainList.flatMap(d => [d, '.' + d])
);

// ── 广告营销正则模式 ──
// 保留明确的营销特征；"unsubscribe link" 与 "view in browser" 单独出现可能是正常页脚，
// 但两者同时出现（达到 adPatternThreshold）按广告邮件处理
const defaultAdPatterns = [
	/you\s*received\s*this\s*email\s*because/i,
	/marketing\s*email/i,
	/promotional\s*email/i,
	/you\s*are\s*receiving\s*this\s*email\s*because/i,
	/privacy\s*policy.*updated/i,
	/terms\s*of\s*service.*updated/i,
	/unsubscribe\s*link/i,
	/view\s*(?:this\s+email|it)?\s*in\s*(?:your\s+)?browser/i,
];

// 合并所有关键词作为内置缺省
const keywordGroups = [
	{ name: 'zh_scam', words: spamZhScam },
	{ name: 'zh_ad', words: spamZhAd },
	{ name: 'zh_phishing', words: spamZhPhishing },
	{ name: 'en_scam', words: spamEnScam },
	{ name: 'en_ad', words: spamEnAd },
	{ name: 'en_gambling', words: spamEnGambling },
	{ name: 'en_pharma', words: spamEnPharma },
	{ name: 'en_other', words: spamEnOther },
];

const defaultKeywords = keywordGroups.flatMap(group => group.words.map(word => ({ word, category: group.name })));

// 高置信度垃圾类别：即使邮件带有验证码/安全通知特征，命中多个此类关键词仍按垃圾邮件处理
const highConfidenceCategories = new Set(['zh_scam', 'zh_phishing', 'en_scam', 'en_gambling', 'en_pharma']);

// 关键词阈值：单独类别需命中 4 个，或多类别共命中 3 个（多信号）
const keywordThreshold = 4;
const keywordMultiSignalThreshold = 3;
const adPatternThreshold = 2;
const linkThreshold = 25;
const base64Threshold = 8;

// ============ 关键词缓存构建工具 ============

function escapeRegex(str) {
	return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isAscii(str) {
	return /^[\x00-\x7f]+$/.test(str);
}

/**
 * 构建关键词缓存：
 * - 英文关键词统一使用 \b 词边界匹配，避免 "credit" 命中 "accredited" 之类误匹配
 * - 中文关键词使用 includes 匹配（\b 对中文无效）
 * - 长英文词先用 includes 预过滤，再校验词边界，减少正则开销
 */
function buildKeywordCache(keywords) {
	const seen = new Set();
	const longKeywords = [];
	const shortKeywordsRegexes = [];
	const cjkKeywords = [];
	for (const item of keywords) {
		const word = typeof item === 'string' ? item : item.word;
		const category = typeof item === 'string' ? 'custom' : item.category;
		if (!word) continue;
		const lower = word.toLowerCase();
		if (seen.has(lower)) continue;
		seen.add(lower);
		if (isAscii(lower)) {
			const regex = new RegExp(`\\b${escapeRegex(lower)}\\b`, 'i');
			if (lower.length < 5) {
				shortKeywordsRegexes.push({ word: lower, category, regex });
			} else {
				longKeywords.push({ word: lower, category, regex });
			}
		} else {
			cjkKeywords.push({ word: lower, category });
		}
	}
	return { longKeywords, shortKeywordsRegexes, cjkKeywords };
}

// 预构建内置缺省关键词缓存（模块加载时执行一次）
const defaultKeywordCache = buildKeywordCache(defaultKeywords);

function findKeywordHits(searchText, cache) {
	const hits = [];
	for (const item of cache.longKeywords) {
		if (searchText.includes(item.word) && item.regex.test(searchText)) {
			hits.push(item);
		}
	}
	for (const item of cache.shortKeywordsRegexes) {
		if (item.regex.test(searchText)) {
			hits.push(item);
		}
	}
	for (const item of cache.cjkKeywords) {
		if (searchText.includes(item.word)) {
			hits.push(item);
		}
	}
	return hits;
}

// ============ 文本预处理 ============

function stripHtml(html) {
	if (!html) return '';
	return html
		.replace(/<style[\s\S]*?<\/style>/gi, ' ')
		.replace(/<script[\s\S]*?<\/script>/gi, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&nbsp;/gi, ' ')
		.replace(/&amp;/gi, '&')
		.replace(/&lt;/gi, '<')
		.replace(/&gt;/gi, '>')
		.replace(/&quot;/gi, '"')
		.replace(/&#39;|&apos;/gi, "'");
}

function buildPlainText(email) {
	const subject = email.subject?.toLowerCase() || '';
	const text = email.text?.toLowerCase() || '';
	const html = stripHtml(email.html || '').toLowerCase();
	return [subject, text, html].filter(Boolean).join('\n');
}

// ============ 验证码/安全通知特征 ============

const verificationLabelRe = /(?:verification\s*code|verify\s*code|confirmation\s*code|security\s*code|one[\s-]*time\s*(?:code|password|pin)|login\s*code|otp|passcode|验证码|校验码|动态码|确认码|安全码)/i;
const codeNumberRe = /(?<!\d)\d{4,8}(?!\d)/;

/**
 * 验证码强特征：语义标签与 4-8 位数字代码位于同一行或相邻行
 * 例如 "Verification code:\n200580"、"验证码：123456"、"123456 is your verification code"
 */
function hasVerificationCodeSignal(plainText) {
	const lines = plainText.split(/\r?\n/);
	for (let i = 0; i < lines.length; i++) {
		if (!verificationLabelRe.test(lines[i])) continue;
		const nearby = [lines[i - 1], lines[i], lines[i + 1]].filter(Boolean).join('\n');
		if (codeNumberRe.test(nearby)) {
			return true;
		}
	}
	return false;
}

const securityNoticeRe = /(?:suspicious\s+activity|unusual\s+(?:activity|sign-?in)|account\s+(?:suspended|restricted|blocked|limited)|verification\s+required|verify\s+your\s+(?:account|identity|information)|security\s+(?:alert|notice|notification)|unauthorized\s+(?:access|login)|账户异常|账号异常|安全提醒|身份验证|验证码|二次验证|异常登录)/i;

// ============ 强钓鱼特征 ============

const urlShorteners = [
	'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd',
	'buff.ly', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 'rb.gy',
];

const trustedBrandDomains = {
	google: ['google.com', 'googlemail.com', 'gmail.com', 'googleusercontent.com', 'googleapis.com', 'gstatic.com', 'google-analytics.com', 'googletagmanager.com', 'youtube.com', 'youtu.be'],
	amazon: ['amazon.com', 'amazonaws.com', 'aws.amazon.com', 'aws.com', 'signin.aws', 'awsstatic.com', 'media-amazon.com', 'ssl-images-amazon.com'],
	aws: ['aws.amazon.com', 'aws.com', 'signin.aws', 'awsstatic.com', 'amazonaws.com', 'aws.dev'],
	awsapps: ['awsapps.com'],
	microsoft: ['microsoft.com', 'live.com', 'outlook.com', 'office.com', 'microsoftonline.com', 'office365.com', 'sharepoint.com', 'azure.com', 'msn.com', 'bing.com'],
	apple: ['apple.com', 'icloud.com', 'mzstatic.com', 'cdn-apple.com'],
	paypal: ['paypal.com', 'paypalobjects.com'],
	github: ['github.com', 'githubusercontent.com', 'githubassets.com', 'github.io'],
	facebook: ['facebook.com', 'fb.com'],
	netflix: ['netflix.com'],
};

const brandTokens = Object.keys(trustedBrandDomains);

function hostMatchesDomain(host, domain) {
	return host === domain || host.endsWith('.' + domain);
}

function isTrustedBrandHost(host) {
	for (const domains of Object.values(trustedBrandDomains)) {
		for (const domain of domains) {
			if (hostMatchesDomain(host, domain)) return true;
		}
	}
	return false;
}

function isBrandImpersonationHost(host) {
	if (isTrustedBrandHost(host)) return false;
	const segments = host.toLowerCase().split(/[.\-_]/).filter(Boolean);
	return brandTokens.some(token => segments.includes(token));
}

function isSuspiciousUrl(rawUrl) {
	let url;
	try {
		url = new URL(rawUrl.replace(/[.,;:!?)\]}]+$/, ''));
	} catch {
		return false;
	}
	const host = url.hostname.toLowerCase();
	if (!host) return false;
	// IP 直连地址
	if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) return true;
	// punycode 域名
	if (host.startsWith('xn--') || host.includes('.xn--')) return true;
	// 短链接
	if (urlShorteners.some(domain => hostMatchesDomain(host, domain))) return true;
	// URL 中包含用户名/密码（如 http://google.com@evil.com）
	if (url.username || url.password) return true;
	// 品牌仿冒域名（如 aws-account-verify.xyz）
	if (isBrandImpersonationHost(host)) return true;
	return false;
}

function hasAnchorMismatch(html) {
	const anchorRe = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
	let match;
	while ((match = anchorRe.exec(html))) {
		const href = match[1];
		const text = match[2].replace(/<[^>]+>/g, ' ').trim();
		const textUrlMatch = text.match(/(?:https?:\/\/)?([a-z0-9.-]+\.[a-z]{2,})/i);
		if (!textUrlMatch) continue;
		const textHost = textUrlMatch[1].toLowerCase();
		try {
			const hrefHost = new URL(href).hostname.toLowerCase();
			if (!hostMatchesDomain(hrefHost, textHost) && !hostMatchesDomain(textHost, hrefHost)) {
				return true;
			}
		} catch {
			// 忽略无法解析的相对链接
		}
	}
	return false;
}

const negationRe = /(?:never|will not|won't|do not|don't|does not|doesn't|no one|not ask|不会|绝不|不要|请勿|切勿)/i;

function hasNonNegatedMatch(text, pattern) {
	const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
	let match;
	while ((match = regex.exec(text))) {
		const start = match.index;
		const sentenceStart = Math.max(
			text.lastIndexOf('.', start - 1),
			text.lastIndexOf('\n', start - 1),
			text.lastIndexOf('!', start - 1),
			text.lastIndexOf('?', start - 1),
			text.lastIndexOf('。', start - 1)
		);
		const before = text.slice(sentenceStart + 1, start);
		if (!negationRe.test(before)) {
			return true;
		}
	}
	return false;
}

// 索要密码/支付信息/验证码等强钓鱼模式
const credentialRequestPatterns = [
	/(?:please\s+)?(?:enter(?:ing)?|provid(?:e|ing)|send(?:ing)?|reply\s+with|submit(?:ting)?|shar(?:e|ing)|input(?:ting)?|type|confirm(?:ing)?)\b[^.\n]{0,40}\b(?:password|passcode|pin|credit\s+card\s+number|card\s+number|full\s+card|cvv|security\s+code|ssn|social\s+security\s+number|bank\s+account\s+number|seed\s+phrase|recovery\s+phrase|private\s+key)\b/gi,
	/(?:send(?:ing)?|forward(?:ing)?|shar(?:e|ing)|reply\s+with|tell(?:ing)?|provid(?:e|ing))\b[^.\n]{0,30}\b(?:verification\s+code|otp|one[\s-]*time\s+code|login\s+code)\b/gi,
	/(?:update|confirm|verify|enter(?:ing)?|provid(?:e|ing)|send(?:ing)?|submit(?:ting)?)\b[^.\n]{0,30}\b(?:payment\s+(?:information|details|method)|billing\s+information|credit\s+card\s+information)\b/gi,
	/(?:请|麻烦)?(?:输入|提供|发送|回复|告知|提交|填写)[^。\n]{0,20}(?:密码|银行卡号|信用卡号|安全码|身份证号|短信验证码|动态码|助记词|私钥)/g,
	/(?:发送|转发|提供|告诉|回复)[^。\n]{0,20}(?:验证码|动态码|登录码)/g,
	/(?:更新|确认|提供|提交|发送)[^。\n]{0,20}(?:支付信息|付款信息|银行卡信息|账单信息)/g,
];

// 非可信发件域名要求用户输入验证码并完成验证（仿冒验证码钓鱼）
const verificationEntryRequestPattern = /(?:enter(?:ing)?|input(?:ting)?|type|provid(?:e|ing)|submit(?:ting)?|confirm(?:ing)?)\b[^.\n]{0,30}\b(?:the\s+|this\s+|following\s+)?(?:verification\s+code|verification\s+number|security\s+code|code)\b[^.\n]{0,30}\b(?:to\s+)?(?:verify|confirm|validate|activate)\b/gi;

/**
 * 强钓鱼特征检测：伪造登录、索要密码/付款信息、可疑链接/域名、密码表单、锚文本域名不一致
 * 返回命中原因，未命中返回空字符串
 */
function detectStrongPhishing(email, plainText) {
	const html = email.html || '';
	const fromDomain = email.from?.address?.toLowerCase().split('@')[1] || '';
	const isTrustedSender = isTrustedBrandHost(fromDomain);
	// 1. HTML 密码输入表单
	if (/<input[^>]+type\s*=\s*["']?password/i.test(html)) {
		return 'phishing_credential_form';
	}
	// 2. 锚文本显示域名与实际 href 域名不一致
	if (hasAnchorMismatch(html)) {
		return 'phishing_suspicious_link';
	}
	// 3. 可疑 URL（IP、短链、punycode、品牌仿冒、带凭据）
	const urlSource = `${email.text || ''} ${html}`.toLowerCase();
	const urlMatches = urlSource.match(/https?:\/\/[^\s<>"'`]+/gi) || [];
	for (const rawUrl of urlMatches) {
		if (isSuspiciousUrl(rawUrl)) {
			return 'phishing_suspicious_link';
		}
	}
	// 4. 纯文本索要模式仅对非可信发件域名生效，避免官方安全通知中的说明性/否定句被误判；
	// 密码输入表单、锚文本不符、可疑 URL 与品牌仿冒域名已在上面无条件拦截
	if (!isTrustedSender) {
		// 4.1 索要密码/支付信息/验证码（排除 "we will never ask..." 这类免责声明）
		for (const pattern of credentialRequestPatterns) {
			if (hasNonNegatedMatch(plainText, pattern)) {
				return 'phishing_credential_request';
			}
		}
		// 4.2 非可信发件域名要求用户输入验证码完成验证（仿冒验证码钓鱼）
		if (hasNonNegatedMatch(plainText, verificationEntryRequestPattern)) {
			return 'phishing_credential_request';
		}
	}
	return '';
}

/**
 * 检测邮件是否为垃圾邮件
 * @param {Object} email - PostalMime 解析后的邮件对象
 * @param {Object} [config] - 可选配置，来自系统设置
 * @param {string[]} [config.keywords] - 自定义关键词列表（undefined/null=用缺省，[]=空=不检测）
 * @param {string[]} [config.domains] - 自定义垃圾域名列表
 * @param {string[]} [config.patterns] - 自定义广告正则列表
 * @returns {{ isSpam: boolean, reason: string }}
 */
function detectSpam(email, config = {}) {
	const fromAddress = email.from?.address?.toLowerCase() || '';
	const text = email.text?.toLowerCase() || '';
	const html = email.html?.toLowerCase() || '';
	const content = text + ' ' + html;
	const plainText = buildPlainText(email);

	// 仅当自定义配置为非空数组时合并内置缺省；否则（null/undefined/空数组）完全使用内置缺省
	const hasCustomKeywords = config.keywords != null && config.keywords.length > 0;
	const hasCustomDomains = config.domains != null && config.domains.length > 0;
	const hasCustomPatterns = config.patterns != null && config.patterns.length > 0;

	const spamKeywords = hasCustomKeywords
		? [...defaultKeywords, ...config.keywords.map(word => ({ word, category: 'custom' }))]
		: defaultKeywords;
	let spamDomains = hasCustomDomains
		? new Set([...defaultSpamDomains, ...config.domains.flatMap(d => [d, '.' + d])])
		: defaultSpamDomains;
	const adPatterns = hasCustomPatterns
		? [...defaultAdPatterns, ...config.patterns.flatMap(p => {
			if (typeof p !== 'string') return [p];
			try {
				return [new RegExp(p, 'i')];
			} catch {
				return [];
			}
		})]
		: defaultAdPatterns;

	// 确保 spamDomains 是 Set（若是数组则转换，含子域名变体）
	if (Array.isArray(spamDomains)) {
		spamDomains = new Set(spamDomains.flatMap(d => [d, '.' + d]));
	}

	// 1. 检查发件人域名（精确匹配 O(1) + 子域名后缀匹配）
	const fromDomain = fromAddress.split('@')[1] || '';
	if (spamDomains.has(fromDomain)) {
		return { isSpam: true, reason: 'spam_domain' };
	}
	// Set 中以 '.' 开头的条目即为子域名后缀（如 '.tempmail.com'），用于匹配所有子域名
	for (const d of spamDomains) {
		if (d.startsWith('.') && fromDomain.endsWith(d)) {
			return { isSpam: true, reason: 'spam_domain' };
		}
	}

	// 2. 强钓鱼特征（不受验证码/安全通知豁免影响）
	const phishingReason = detectStrongPhishing(email, plainText);
	if (phishingReason) {
		return { isSpam: true, reason: phishingReason };
	}

	// 2.1 发件域名仿冒知名品牌（如 aws-security-verify.xyz）
	if (fromDomain && isBrandImpersonationHost(fromDomain)) {
		return { isSpam: true, reason: 'phishing_brand_impersonation' };
	}

	// 3. 关键词匹配（英文按词边界，中文按包含）
	const cache = spamKeywords === defaultKeywords ? defaultKeywordCache : buildKeywordCache(spamKeywords);
	const hits = findKeywordHits(plainText, cache);
	const highConfidenceHits = hits.filter(item => highConfidenceCategories.has(item.category)).length;
	const distinctCategories = new Set(hits.map(item => item.category)).size;

	// 4. 验证码/账户安全通知豁免
	// 验证码豁免仅限可信官方发件域名，避免非可信域名的仿冒验证码邮件绕过规则
	const isVerificationCode = hasVerificationCodeSignal(plainText);
	const isSecurityNotice = securityNoticeRe.test(plainText);
	if (isVerificationCode && isTrustedBrandHost(fromDomain) && highConfidenceHits < 2) {
		return { isSpam: false, reason: '' };
	}

	// 命中 4 个及以上关键词，或跨类别命中 3 个及以上（多信号），判定为垃圾邮件
	if (hits.length >= keywordThreshold || (hits.length >= keywordMultiSignalThreshold && distinctCategories >= 2)) {
		// 账户安全通知在未命中多个高置信度垃圾词且关键词总数不高时豁免
		if (!(isSecurityNotice && highConfidenceHits < 2 && hits.length < keywordThreshold + 1)) {
			return { isSpam: true, reason: `spam_keywords_${hits.length}` };
		}
	}

	// 5. 检查广告特征模式（匹配 subject + 正文纯文本）
	let adHits = 0;
	for (const pattern of adPatterns) {
		pattern.lastIndex = 0;
		if (pattern.test(plainText)) {
			adHits++;
		}
	}
	if (adHits >= adPatternThreshold) {
		if (!(isSecurityNotice && highConfidenceHits < 2 && adHits < adPatternThreshold + 1)) {
			return { isSpam: true, reason: 'ad_patterns' };
		}
	}

	// 6. 检查是否包含大量链接（垃圾邮件特征），需同时命中关键词
	const linkCount = (content.match(/<a\s/gi) || []).length;
	if (linkCount > linkThreshold && hits.length >= 2) {
		return { isSpam: true, reason: 'excessive_links' };
	}

	// 7. 检查 Base64 编码内容比例（垃圾邮件常用来隐藏内容），需同时命中关键词
	const base64Pattern = /[A-Za-z0-9+\/]{50,}={0,2}/g;
	const base64Matches = content.match(base64Pattern) || [];
	if (base64Matches.length > base64Threshold && hits.length >= 2) {
		return { isSpam: true, reason: 'obfuscated_content' };
	}

	return { isSpam: false, reason: '' };
}

export default { detectSpam };
