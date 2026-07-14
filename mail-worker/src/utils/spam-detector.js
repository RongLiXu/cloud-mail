/**
 * 垃圾邮件检测器
 * 使用规则匹配检测垃圾、广告、诱骗、电诈等邮件
 * 检测到的邮件将被标记为 SPAM 并存入垃圾箱
 *
 * 关键词可通过系统设置接口 PUT /setting/setSpamConfig 动态配置
 * 仅当配置为 undefined/null 时才回退到内置缺省关键词（显式传空数组表示关闭检测）
 */

// ============ 内置缺省关键词（788个）============
// 分类组织便于维护，检测时统一匹配

// ── 中文诈骗/欺诈类 ──
const spamZhScam = [
	'中奖', '免费领取', '恭喜您', '尊敬的用户',
	'贷款', '刷单', '兼职', '日赚', '躺赚', '月入过万',
	'无抵押', '信用贷', '秒到账', '利息低', '额度高', '放款快',
	'代开发票', '增值税发票', '发票代开', '正规发票',
	'点击领取', '限时优惠', '最后一天', '仅限今日',
	'加微信', '加QQ', '扫一扫', '二维码',
	'低价代购', '海关扣押', '海关罚没', '走私', '免税', '退税',
	'签证代办', '出国劳务', '高薪诚聘', '海外招聘',
	'投资理财', '股票推荐', '稳赚不赔', '保本收益',
	'一元夺宝', '幸运大转盘', '免费抽奖', '抽奖活动',
	'古董拍卖', '艺术品投资', '收藏品',
	'虚拟货币', '区块链', '数字货币', '比特币', '以太坊', '挖矿',
	'理财导师', '带单', '荐股', '内幕消息', '涨停', '翻倍',
	'收益', '回报率', '日化收益', '年化收益',
	'资金盘', '互助盘', '拆分盘', '传销',
	'无风险', '零风险', '稳赚', '包赚',
	'赌博', '赌场', '赌球', '赌马', '彩票',
	'六合彩', '时时彩', '大乐透', '双色球',
	'足球博彩', '体育博彩', '电子游艺',
	'老虎机', '百家乐', '轮盘', '骰宝', '21点',
	'德州扑克', '斗地主', '麻将', '棋牌', '捕鱼',
	'电竞博彩', '博彩网站',
	'裸聊', '一夜情', '色情直播', '成人视频', 'av',
	'约炮', '约啪', '同城约', '同城交友',
	'美女', '模特', '空姐', '学生妹', '少妇', '熟女',
	'萝莉', '御姐', '制服', '丝袜',
	'SM', '调教', '秀场', '视频聊天', '一对一',
	'性感', '诱惑', '挑逗', '勾引',
	'注销账户', '账户异常', '安全验证', '风险控制',
	'系统升级', '点击链接', '立即处理',
	'逾期', '冻结', '封号', '限制登录',
	'财务', '转账', '汇款', '支付', '银行卡',
	'税务', '社保', '医保', '公积金',
	'民警', '公安', '检察院', '法院', '传票',
	'通缉令', '洗钱', '涉案', '立案', '拘捕',
	'资产冻结', '安全账户', '保证金',
	'解冻费', '手续费', '提现', '充值', '入金', '出金',
];

// ── 中文广告/营销类 ──
const spamZhAd = [
	'限时抢购', '秒杀', '折扣', '打折', '优惠券', '代金券',
	'满减', '买一送一', '特惠', '特价', '超值', '划算', '省钱',
	'免费送', '免费领', '免费试用', '赠品',
	'大促', '狂欢', '双十一', '双十二', '618', '年终大促',
	'新品首发', '爆款', '热销', '畅销', '销量第一',
	'好评如潮', '人气推荐', '明星同款', '网红推荐',
	'必买清单', '会员专享', 'VIP', '尊享',
	'订阅', '关注', '点赞', '转发', '分享',
	'邀请', '拉新', '裂变', '推广',
	'广告', '营销', '促销', '活动', '福利',
	'红包', '现金', '返现', '佣金', '提成',
	'代理', '加盟', '招商', '合作',
	'诚招', '招募', '合伙人',
	'创业', '副业', '第二收入', '睡后收入',
	'被动收入', '财务自由', '财富自由',
	'清仓', '甩卖', '跳楼价', '白菜价',
	'注册送', '充值送', '积分兑换',
	'立即购买', '马上抢购', '抢购',
	'售罄', '库存紧张', '限量', '限购',
	'免费体验', '体验课', '试听', '免费试听',
	'点击购买', '立即下单', '在线下单',
	'询价', '报价', '底价', '出厂价',
];

// ── 中文钓鱼/社工类 ──
const spamZhPhishing = [
	'账号异常', '登录异常', '异地登录',
	'账号冻结', '账号封停', '限制登录',
	'安全提醒', '安全警告', '安全通知',
	'系统检测', '系统通知',
	'官方通知', '官方提醒',
	'紧急通知', '重要通知',
	'立即验证', '立即更新', '立即修改',
	'点击验证', '点击确认', '点击查阅',
	'查阅详情', '查看详情', '了解详情',
	'信息过期', '信息不完整', '信息错误',
	'补充信息', '完善信息',
	'身份验证', '二次验证', '邮箱验证', '手机验证',
	'验证失效', '链接失效',
	'即将过期', '即将停用', '即将关闭',
	'24小时内', '48小时内', '72小时内',
	'逾期未处理', '超时未处理',
	'未读消息', '未处理', '待处理',
	'紧急', '警告', '违规', '异常', '可疑',
	'风险', '不安全', '受限', '限制',
	'冻结通知', '解冻通知', '恢复通知',
	'升级通知', '变更通知', '迁移通知',
	'停用通知', '终止通知', '关闭通知', '删除通知',
	'账单', '欠费', '逾期费', '滞纳金', '违约金',
	'终止服务', '停止服务', '暂停服务',
	'钓鱼警告', '诈骗警告',
	'您的账户', '您的账号',
	'不是垃圾邮件', '请勿标记为垃圾',
	'误判', '误标记', '误报',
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
	'rich', 'wealth', 'millionaire', 'billionaire',
	'debt relief', 'loan', 'credit', 'mortgage',
	'refinance', 'credit score', 'credit repair',
	'bankruptcy', 'foreclosure',
	'investment opportunity', 'crypto', 'bitcoin',
	'ethereum', 'cryptocurrency', 'forex', 'trading',
	'signals', 'options', 'stock', 'penny stocks',
	'day trading', 'roi', 'high yield',
	'guaranteed return', 'no risk', 'risk free',
	'double your money', 'triple your',
	'instant approval', 'pre-approved', 'pre-qualified',
	'you are selected', 'you have been selected',
	'claim your prize', 'claim your reward',
	'limited offer', 'exclusive offer', 'special promotion',
	'act now', "don't miss", 'hurry up',
	'last chance', 'expiring', 'expires',
	'deadline', 'urgent', 'important',
	'immediate action', 'confirm your account',
	'verify your account', 'update your information',
	'suspicious activity', 'unauthorized access',
	'account suspended', 'account blocked',
	'account limited', 'account restricted',
	'security alert', 'security notification',
	'unusual activity', 'unusual sign-in',
	'new device', 'sign-in attempt', 'failed login',
	'password expired', 'password reset',
	'reset password', 'change password',
	'update password', 'update account',
	'verify identity', 'confirm identity',
	'confirm your email', 'email verification',
	'two-factor', '2fa', 'authentication',
	'security check', 'review your account',
	'review activity', 'recent activity',
	'login attempt', 'access attempt',
	'unauthorized', 'compromised',
	'data breach', 'security breach',
	'personal information', 'sensitive information',
	'confidential', 'privacy',
	'terms of service', 'terms update',
	'policy update', 'privacy policy',
	'end of service', 'account closure',
	'make money', 'earn extra', 'extra income',
	'work online', 'online business',
	'financial opportunity', 'wealth opportunity',
	'be your own boss', 'start your own',
	'no experience', 'no skills required',
	'get rich', 'become a millionaire',
	'retire early', 'retirement fund',
	'payday loan', 'cash advance', 'fast cash',
	'bad credit', 'no credit check',
	'consolidate debt', 'stop foreclosure',
	'government grant', 'stimulus',
	'tax refund', 'tax relief', 'irs',
	'offshore account',
	'swiss bank', 'untraceable',
];

// ── 英文广告/营销类 ──
const spamEnAd = [
	'unsubscribe', 'click here',
	'view in browser', 'view this email',
	'email is being sent to', 'because you subscribed',
	'newsletter', 'marketing email', 'promotional email',
	'commercial message', 'advertising', 'sponsored',
	'partner', 'offer', 'deal', 'discount', 'coupon',
	'promo', 'promotion', 'sale', 'clearance',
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
	'trending', 'popular', 'bestseller', 'top rated',
	'award winning', '#1', 'number one', 'most popular',
	'shop now', 'buy now', 'order now',
	'get yours', 'get it now', 'get started',
	'sign up now', 'register now', 'join now',
	'subscribe now', 'subscribe today',
	'don\'t miss out', 'miss out',
	'act fast', 'limited quantity', 'limited supply',
	'going fast', 'selling out',
	'new arrival', 'new collection', 'new season',
	'just launched', 'just released',
	'back in stock', 'restocked',
	'recommended for you', 'you might like',
	'customer favorite', 'fan favorite',
	'editor\'s pick', 'staff pick',
	'as seen on', 'featured in',
	'follow us', 'like us', 'share this',
	'tell a friend', 'refer a friend',
	'loyalty program', 'rewards program',
	'points', 'cashback', 'cash back',
	'rebate', 'incentive',
];

// ── 英文赌博/色情类 ──
const spamEnGambling = [
	'casino', 'gambling', 'bet', 'betting',
	'sportsbook', 'poker', 'blackjack', 'roulette',
	'slots', 'slot machine', 'bingo', 'keno',
	'baccarat', 'craps', 'dice',
	'horse racing', 'dog racing',
	'esports betting', 'fantasy sports',
	'online casino', 'live casino',
	'no deposit', 'free spins', 'welcome bonus',
	'betting odds', 'place your bet',
	'adult', 'porn', 'xxx', 'sex',
	'explicit', 'mature', 'nudes', 'naked', 'nude',
	'erotic', '18+', 'adult content',
	'onlyfans', 'camgirl', 'webcam',
	'live sex', 'sex chat', 'adult dating',
	'hookup', 'swingers',
	'milf', 'teen', 'barely legal',
	'anal', 'oral', 'bondage',
	'fetish', 'kinky', 'domination',
	'escort', 'massage',
];

// ── 英文药品/保健品类 ──
const spamEnPharma = [
	'viagra', 'cialis', 'levitra', 'kamagra',
	'pharmacy', 'online pharmacy', 'canadian pharmacy',
	'prescription', 'medication', 'drugs',
	'no prescription', 'without prescription',
	'over the counter', 'otc',
	'weight loss', 'lose weight', 'fat loss',
	'belly fat', 'body fat',
	'diet pill', 'slimming', 'slim fast',
	'hgh', 'human growth hormone',
	'anti aging', 'antiaging', 'younger',
	'botox', 'fillers', 'cosmetic',
	'muscle building', 'steroids', 'anabolic',
	'testosterone', 'bodybuilding',
	'herbal', 'natural remedy', 'alternative medicine',
	'miracle cure', 'cure for',
	'pain relief', 'painkiller',
	'anxiety relief', 'depression treatment',
	'sleep aid', 'melatonin',
	'cognitive enhancement', 'nootropic',
	'smart drug', 'brain booster',
	'detox', 'cleansing', 'colon cleanse',
	'immune booster', 'immunity',
];

// ── 英文其他垃圾/SEO类 ──
const spamEnOther = [
	'bulk email', 'mass email', 'email list',
	'mailing list', 'opt-in list', 'solo ad',
	'traffic', 'visitors', 'web traffic',
	'seo services', 'search engine', 'page rank',
	'backlinks', 'link building', 'guest post',
	'content writing', 'article writing',
	'social media followers', 'instagram followers',
	'twitter followers', 'facebook likes',
	'youtube views', 'youtube subscribers',
	'tiktok followers',
	'dmca', 'copyright', 'trademark',
	'digital marketing', 'internet marketing',
	'affiliate program', 'affiliate marketing',
	'mlm', 'network marketing', 'pyramid',
	'paid survey', 'online survey', 'market research',
	'mystery shopping', 'get paid to',
	'proofreading', 'transcription',
	'virtual assistant', 'customer service',
	'telemarketing', 'cold calling',
	'domain name', 'web hosting', 'website design',
	'app development', 'software development',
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
const defaultAdPatterns = [
	/unsubscribe\s*link/i,
	/view\s*in\s*browser/i,
	/you\s*received\s*this\s*email\s*because/i,
	/marketing\s*email/i,
	/promotional\s*email/i,
	/this\s*email\s*was\s*sent\s*to/i,
	/if\s*you\s*no\s*longer\s*wish\s*to/i,
	/to\s*ensure\s*delivery/i,
	/add\s*us\s*to\s*your\s*address\s*book/i,
	/please\s*do\s*not\s*reply\s*to\s*this\s*email/i,
	/emails\s*are\s*sent\s*to/i,
	/you\s*are\s*receiving\s*this\s*email\s*because/i,
	/privacy\s*policy.*updated/i,
	/terms\s*of\s*service.*updated/i,
];

// 合并所有关键词作为内置缺省
const defaultKeywords = [
	...spamZhScam, ...spamZhAd, ...spamZhPhishing,
	...spamEnScam, ...spamEnAd, ...spamEnGambling,
	...spamEnPharma, ...spamEnOther,
];

// ============ 关键词缓存构建工具 ============

function escapeRegex(str) {
	return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 将关键词列表按长度分为两组：
 * - longKeywords: Set<string>（已 toLowerCase），长度 >= 5，用 Set.has() O(1) 匹配
 * - shortKeywordsRegexes: RegExp[]，长度 < 5，用 \b 词边界匹配，防止误匹配
 */
function buildKeywordCache(keywords) {
	const long = [];
	const shortRegexes = [];
	for (const kw of keywords) {
		const lower = kw.toLowerCase();
		if (lower.length < 5) {
			shortRegexes.push(new RegExp(`\\b${escapeRegex(lower)}\\b`));
		} else {
			long.push(lower);
		}
	}
	return { longKeywords: new Set(long), shortKeywordsRegexes: shortRegexes };
}

// 预构建内置缺省关键词缓存（模块加载时执行一次）
const { longKeywords: defaultLongKeywords, shortKeywordsRegexes: defaultShortRegexes } = buildKeywordCache(defaultKeywords);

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
	const subject = email.subject?.toLowerCase() || '';
	const text = email.text?.toLowerCase() || '';
	const html = email.html?.toLowerCase() || '';
	const content = text + ' ' + html;

	// 仅当自定义配置为非空数组时合并内置缺省；否则（null/undefined/空数组）完全使用内置缺省
	const hasCustomKeywords = config.keywords != null && config.keywords.length > 0;
	const hasCustomDomains = config.domains != null && config.domains.length > 0;
	const hasCustomPatterns = config.patterns != null && config.patterns.length > 0;

	const spamKeywords = hasCustomKeywords
		? [...new Set([...defaultKeywords, ...config.keywords])]
		: defaultKeywords;
	let spamDomains = hasCustomDomains
		? new Set([...defaultSpamDomains, ...config.domains.flatMap(d => [d, '.' + d])])
		: defaultSpamDomains;
	const adPatterns = hasCustomPatterns
		? [...defaultAdPatterns, ...config.patterns.map(p => typeof p === 'string' ? new RegExp(p, 'i') : p)]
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

	// 2. 检查主题和内容中的垃圾邮件关键词
	//    长关键词用 Set.has() O(1)，短关键词用预编译正则词边界匹配
	let useLongSet;
	let useShortRegexes;
	if (Array.isArray(spamKeywords) && spamKeywords !== defaultKeywords) {
		const cache = buildKeywordCache(spamKeywords);
		useLongSet = cache.longKeywords;
		useShortRegexes = cache.shortKeywordsRegexes;
	} else {
		useLongSet = defaultLongKeywords;
		useShortRegexes = defaultShortRegexes;
	}

	const allText = subject + ' ' + content;
	let keywordHits = 0;

	for (const word of useLongSet) {
		if (allText.includes(word)) {
			keywordHits++;
		}
	}
	for (const re of useShortRegexes) {
		if (re.test(allText)) {
			keywordHits++;
		}
	}

	// 命中 3 个及以上关键词，判定为垃圾邮件
	if (keywordHits >= 3) {
		return { isSpam: true, reason: `spam_keywords_${keywordHits}` };
	}

	// 3. 检查广告特征模式（匹配 subject + content，与关键词一致）
	let adHits = 0;
	const testText = subject + ' ' + content;
	for (const pattern of adPatterns) {
		if (pattern.test(testText)) {
			adHits++;
		}
	}
	if (adHits >= 2) {
		return { isSpam: true, reason: 'ad_patterns' };
	}

	// 4. 检查是否包含大量链接（垃圾邮件特征）
	const linkCount = (content.match(/<a\s/gi) || []).length;
	if (linkCount > 20 && keywordHits >= 1) {
		return { isSpam: true, reason: 'excessive_links' };
	}

	// 5. 检查 Base64 编码内容比例（垃圾邮件常用来隐藏内容）
	const base64Pattern = /[A-Za-z0-9+\/]{50,}={0,2}/g;
	const base64Matches = content.match(base64Pattern) || [];
	if (base64Matches.length > 5 && keywordHits >= 1) {
		return { isSpam: true, reason: 'obfuscated_content' };
	}

	return { isSpam: false, reason: '' };
}

export default { detectSpam };
