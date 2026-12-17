import PostalMime from 'postal-mime';
import emailService from '../service/email-service';
import accountService from '../service/account-service';
import settingService from '../service/setting-service';
import attService from '../service/att-service';
import constant from '../const/constant';
import fileUtils from '../utils/file-utils';
import { emailConst, isDel, settingConst } from '../const/entity-const';
import emailUtils from '../utils/email-utils';
import roleService from '../service/role-service';
import userService from '../service/user-service';
import telegramService from '../service/telegram-service';
import aiService from '../service/ai-service';
import spamDetector from '../utils/spam-detector';
import webhookService from '../service/webhook-service';
import { notifyMailWs } from '../websocket/notify';

export async function email(message, env, ctx) {

	try {

		const {
			receive,
			tgChatId,
			tgBotStatus,
			forwardStatus,
			forwardEmail,
			webhookStatus,
			webhookUrl,
			webhookRetry,
			webhookSecret,
			ruleEmail,
			ruleType,
			r2Domain,
			noRecipient,
			noRecipientAllowFilter,
			noRecipientDenyFilter,
			noRecipientBlockPatterns,
			blackSubject,
			blackContent,
			blackFrom,
			aiCode,
			aiCodeFilter,
			spamKeywords,
			spamDomains,
			adPatterns
		} = await settingService.query({ env });

		if (receive === settingConst.receive.CLOSE) {
			message.setReject('Service suspended');
			return;
		}

		const reader = message.raw.getReader();
		let content = '';

		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			content += new TextDecoder().decode(value);
		}

		const email = await PostalMime.parse(content);


		const blockFlag = checkBlock(blackSubject, blackContent, blackFrom, email);

		if (blockFlag) {
			message.setReject('Message rejected');
			return;
		}

		//发件人和收件人相同：通过WebUI发送的站内邮件不经过此入口，因此这里的自发自收一定是伪造/垃圾邮件
		if (email.from.address && email.from.address.toLowerCase() === message.to.toLowerCase()) {
			message.setReject('Self-sending is not allowed');
			return;
		}

		//垃圾邮件检测：检测到的邮件标记为SPAM，存入垃圾箱，不转发到TG/其他邮箱
		const spamResult = spamDetector.detectSpam(email, {
			keywords: spamKeywords,
			domains: spamDomains,
			patterns: adPatterns
		});
		const isSpam = spamResult.isSpam;

		let account = await accountService.selectByEmailIncludeDel({ env: env }, message.to);

		if (!account) {
			const baseEmail = emailUtils.getBaseEmail(message.to);
			if (baseEmail && baseEmail !== message.to) {
				account = await accountService.selectByEmailIncludeDel({ env: env }, baseEmail);
			}
		}

		if (!account) {
			if (noRecipient === settingConst.noRecipient.CLOSE) {
				message.setReject('Recipient not found');
				return;
			}
			// 无人收件开启，检查收件地址白名单/黑名单
			const toLocal = emailUtils.getName(message.to).toLowerCase();
			if (noRecipientAllowFilter && noRecipientAllowFilter.length > 0) {
				// 白名单不为空：仅允许匹配的地址前缀
				const matched = noRecipientAllowFilter.some(prefix =>
					toLocal.startsWith(prefix.toLowerCase()) || toLocal === prefix.toLowerCase()
				);
				if (!matched) {
					message.setReject('Recipient not in allowlist');
					return;
				}
			} else if (noRecipientDenyFilter && noRecipientDenyFilter.length > 0) {
				// 白名单为空，黑名单不为空：拒绝匹配的地址前缀
				const blocked = noRecipientDenyFilter.some(prefix =>
					toLocal.startsWith(prefix.toLowerCase()) || toLocal === prefix.toLowerCase()
				);
				if (blocked) {
					message.setReject('Recipient in denylist');
					return;
				}
			}
			// 检查收件地址格式拦截规则（防止利用别名/点号/加号等生成无限变体地址）
			if (noRecipientBlockPatterns && noRecipientBlockPatterns.length > 0) {
				if (noRecipientBlockPatterns.includes('contains_dot') && toLocal.includes('.')) {
					message.setReject('Recipient with dot pattern blocked');
					return;
				}
				if (noRecipientBlockPatterns.includes('contains_plus') && toLocal.includes('+')) {
					message.setReject('Recipient with plus pattern blocked');
					return;
				}
				if (noRecipientBlockPatterns.includes('contains_hyphen') && toLocal.includes('-')) {
					message.setReject('Recipient with hyphen pattern blocked');
					return;
				}
			}
		}

		let userRow = {}

		if (account) {
			 userRow = await userService.selectByIdIncludeDel({ env: env }, account.userId);
		}

		if (account && userRow.email !== env.admin) {

			let { banEmail, availDomain } = await roleService.selectByUserId({ env: env }, account.userId);

			if (!roleService.hasAvailDomainPerm(availDomain, message.to)) {
				message.setReject('The recipient is not authorized to use this domain.');
				return;
			}

			if(roleService.isBanEmail(banEmail, email.from.address)) {
				message.setReject('The recipient is disabled from receiving emails.');
				return;
			}

		}


		if (!email.to) {
			email.to = [{ address: message.to, name: emailUtils.getName(message.to)}]
		}

		const toName = email.to.find(item => item.address === message.to)?.name || '';
		const code = await aiService.extractCode({ env }, email, { aiCode, aiCodeFilter });
		const fromAddress = email.from?.address || '';

		const params = {
			toEmail: message.to,
			toName: toName,
			sendEmail: fromAddress,
			name: email.from?.name || emailUtils.getName(fromAddress),
			senderEmail: message.from || '',
			subject: email.subject,
			code,
			content: email.html,
			text: email.text,
			cc: email.cc ? JSON.stringify(email.cc) : '[]',
			bcc: email.bcc ? JSON.stringify(email.bcc) : '[]',
			recipient: JSON.stringify(email.to),
			inReplyTo: email.inReplyTo,
			relation: email.references,
			messageId: email.messageId,
			userId: account ? account.userId : 0,
			accountId: account ? account.accountId : 0,
			isDel: isSpam ? isDel.SPAM : isDel.NORMAL,
			status: emailConst.status.SAVING
		};

		const attachments = [];
		const cidAttachments = [];

		for (let item of email.attachments) {
			let attachment = { ...item };
			attachment.key = constant.ATTACHMENT_PREFIX + await fileUtils.getBuffHash(attachment.content) + fileUtils.getExtFileName(item.filename);
			attachment.size = item.content.length ?? item.content.byteLength;
			attachments.push(attachment);
			if (attachment.contentId) {
				cidAttachments.push(attachment);
			}
		}

		let emailRow = await emailService.receive({ env }, params, cidAttachments, r2Domain);

		attachments.forEach(attachment => {
			attachment.emailId = emailRow.emailId;
			attachment.userId = emailRow.userId;
			attachment.accountId = emailRow.accountId;
		});

		try {
			if (attachments.length > 0) {
				await attService.addAtt({ env }, attachments);
			}
		} catch (e) {
			console.error(e);
		}

		emailRow = await emailService.completeReceive(
			{ env },
			account ? emailConst.status.RECEIVE : emailConst.status.NOONE,
			emailRow.emailId,
			isSpam ? isDel.SPAM : isDel.NORMAL
		);

		//垃圾邮件不推送也不转发到TG和其他邮箱
		if (isSpam) {
			return;
		}

		// 有账号才推个人收件箱；无人收件（无 account / userId=0）只推全部邮件。
		notifyMailWs(env, ctx, emailRow);

		if (ruleType === settingConst.ruleType.RULE) {
			if (!emailService.matchForwardRule({
				ruleEmail,
				userEmail: userRow?.email
			})) {
				return;
			}
		}

		//转发到TG
		if (tgBotStatus === settingConst.tgBotStatus.OPEN && tgChatId) {
			await telegramService.sendEmailToBot({ env }, emailRow)
		}

		//转发到其他邮箱
		if (forwardStatus === settingConst.forwardStatus.OPEN && forwardEmail) {

			const emails = forwardEmail.split(',');

			await Promise.all(emails.map(async email => {

				try {
					await message.forward(email);
				} catch (e) {
					console.error(`转发邮箱 ${email} 失败：`, e);
				}

			}));

		}

		//转发到 Webhook
		if (webhookStatus === settingConst.webhookStatus.OPEN && webhookUrl) {
			await webhookService.sendEmail({ env }, emailRow, webhookUrl, webhookRetry, webhookSecret);
		}

	} catch (e) {
		console.error('邮件接收异常: ', e);
		throw e
	}
}

function checkBlock(blackSubjectStr, blackContentStr, blackFromStr, email) {

	const blackFromList = blackFromStr ? blackFromStr.split(',') : []
	const blackContentList = blackContentStr ? blackContentStr.split(',') : []
	const blackSubjectList = blackSubjectStr ? blackSubjectStr.split(',') : []

	for (const blackSubject of blackSubjectList) {
		if (email.subject?.includes(blackSubject)) {
			return true
		}
	}

	for (const blackContent of blackContentList) {
		if (email.html?.includes(blackContent) || email.text?.includes(blackContent)) {
			return true
		}
	}

	for (const blackFrom of blackFromList) {
		if (email.from.address === blackFrom || emailUtils.getDomain(email.from.address) === blackFrom) {
			return true
		}
	}

	return false

}
