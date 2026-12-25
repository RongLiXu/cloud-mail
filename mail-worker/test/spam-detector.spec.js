import { describe, it, expect } from 'vitest';
import spamDetector from '../src/utils/spam-detector';

const linkHtml = '<a href="https://example.com">x</a>'.repeat(30);
const base64Html = 'QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVpBQkNERUZHSElKS0xNTk9QUVJTVFVWV1hZWg=='.repeat(10);

// 三封有效邮件样本：必须进入收件箱
const validEmails = {
	'Google Safe & Secure': {
		from: { address: 'support@accounts.google.com' },
		subject: 'Google Safe & Secure',
		text: `We've noticed suspicious activity on your Google Account. Please go to your account and take the requested actions within 3 days to avoid any service disruptions or suspension of your Google payments profile. You'll need to upload: An image or scan of the payment method or a statement to confirm ownership. A scan of a government-issued photo ID that matches the billing name. For more information, visit the Google payments verification help page. Go to account. Thank you, Google Support Team. Google Wallet You have received this mandatory email service announcement to update you about important changes to your Google Payments account. Learn More | Payments Center | Help Center | Privacy Notice | How to recognize suspicious emails. Google Payment Corp., P.O. Box 1568, Mountain View, CA 94042`,
		html: ''
	},
	'AWS Builder ID 验证码 200580': {
		from: { address: 'no-reply@verify.aws.amazon.com' },
		subject: 'Verify your AWS Builder ID email address',
		text: `Hi there, Thank you for getting started with AWS Builder ID! AWS Builder ID is a new personal profile for builders. We want to make sure it's really you. Please enter the following verification code. If you didn't want to create an AWS Builder ID, ignore this email. Verification code:\n200580\nThis code will expire 30 minutes after it was sent. AWS will never email you and ask you to disclose or verify your password, credit card or banking account number.`,
		html: ''
	},
	'AWS Projects Suspended': {
		from: { address: 'no-reply@aws.amazon.com' },
		subject: 'Project Verification Required - AWS Projects Suspended: Response Required',
		text: `Dear AWS Customer, We previously contacted you regarding verification requirements for your Amazon Web Services (AWS) account. As per our records, we have not received the requested documentation, and as a result, all projects in your account have been suspended and will not be accessible. All resources in these projects are subject to termination and may not be recoverable. If we do not receive the requested documentation by 12/25/2026, your projects will be closed and all data will be permanently deleted. To upload, use the following secure link: https://upload.aws.amazon.com?accountId=113056209962&token=REDACTED. This link will remain valid until 12/25/2026 if unused. Please note: A government-issued ID of the AWS account holder. A copy of a recent statement for a payment method in your name, clearly displaying the last two or four digits of the card or account number, the account holder's name, and the billing address. If the payment method holder and AWS account holder are different individuals, please also provide a government-issued identity document for the payment method holder. Event type Project Verification Required. Category AWS Billing and Cost Management. Subcategory Fraud Prevention. This notification was sent to charlie@grabmail.top. Amazon Web Services, Inc., 410 Terry Ave. North, Seattle, WA 98109.`,
		html: ''
	},
	'AWS Builder ID 验证码（login.awsapps.com）': {
		from: { address: 'no-reply@login.awsapps.com' },
		subject: 'Your verification code',
		text: 'Verification code:\n200580\nEnter the code to verify your email',
		html: ''
	}
};

// 六类钓鱼/广告反例：必须拦截
const spamEmails = {
	'临时邮箱域名钓鱼': {
		email: { from: { address: 'winner@mailinator.com' }, subject: 'You won a prize', text: 'Claim your prize, click here, limited offer', html: '' },
		reason: 'spam_domain'
	},
	'中文刷单诈骗': {
		email: { from: { address: 'job@scam-example.cn' }, subject: '兼职刷单日赚', text: '刷单 日赚 躺赚 月入过万 加微信 稳赚不赔 无风险', html: '' },
		reason: /^spam_keywords_/
	},
	'英文广告（退订链接 + 浏览器查看）': {
		email: { from: { address: 'promo@example-shop.com' }, subject: 'Big Sale', text: 'Unsubscribe link. View in browser. Special offer discount coupon.', html: '' },
		reason: 'ad_patterns'
	},
	'英文广告（营销邮件组合）': {
		email: { from: { address: 'promo@example-shop.com' }, subject: 'Big Sale', text: 'You received this email because you subscribed. This is a marketing email with a special offer discount coupon.', html: '' },
		reason: 'ad_patterns'
	},
	'链接轰炸': {
		email: { from: { address: 'bulk@example.com' }, subject: 'Great deals', text: 'congratulations winner', html: linkHtml },
		reason: 'excessive_links'
	},
	'Base64 混淆': {
		email: { from: { address: 'bulk@example.com' }, subject: 'Special', text: 'congratulations winner', html: base64Html },
		reason: 'obfuscated_content'
	},
	'仿冒 AWS 验证码钓鱼': {
		email: { from: { address: 'support@aws-security-verify.xyz' }, subject: 'Verify your AWS account', text: 'Verification code:\n123456\nPlease enter the code to verify your account.', html: '' },
		reason: 'phishing_credential_request'
	},
	'仿冒验证码钓鱼（非品牌域名）': {
		email: { from: { address: 'support@verify-account.xyz' }, subject: 'Verify your account', text: 'Verification code:\n123456\nPlease enter the code to verify your account.', html: '' },
		reason: 'phishing_credential_request'
	},
	'索要密码钓鱼': {
		email: { from: { address: 'security@aws-verify.xyz' }, subject: 'Verify your account', text: 'Please enter your password and verification code at http://aws-verify.xyz/login', html: '' },
		reason: /^phishing_/
	},
	'仿冒 AWS Builder ID 发件域名': {
		email: { from: { address: 'no-reply@login-awsapps.com' }, subject: 'Verification code', text: 'Verification code:\n123456' },
		reason: 'phishing_brand_impersonation'
	}
};

describe('spam-detector 正向样本', () => {
	for (const [name, email] of Object.entries(validEmails)) {
		it(`${name} 不应被判为垃圾邮件`, () => {
			const result = spamDetector.detectSpam(email);
			expect(result.isSpam).toBe(false);
			expect(result.reason).toBe('');
		});
	}

	it('官方安全通知含页脚条款更新仍不应误判', () => {
		const result = spamDetector.detectSpam({
			from: { address: 'support@accounts.google.com' },
			subject: 'Security notice',
			text: 'We noticed suspicious activity. Verify your account. Unauthorized access. Security alert. Terms of service updated. Privacy policy updated.',
			html: ''
		});
		expect(result.isSpam).toBe(false);
	});

	it('可信官方发件域名的说明性凭证语句不应误判', () => {
		const result = spamDetector.detectSpam({
			from: { address: 'no-reply@accounts.google.com' },
			subject: 'Security notice',
			text: 'For your security, you may be asked to enter your password when you sign in.',
			html: ''
		});
		expect(result.isSpam).toBe(false);
	});
});

describe('spam-detector 反向样本', () => {
	for (const [name, { email, reason }] of Object.entries(spamEmails)) {
		it(`${name} 应被判为垃圾邮件`, () => {
			const result = spamDetector.detectSpam(email);
			expect(result.isSpam).toBe(true);
			if (reason instanceof RegExp) {
				expect(result.reason).toMatch(reason);
			} else {
				expect(result.reason).toBe(reason);
			}
		});
	}
});
