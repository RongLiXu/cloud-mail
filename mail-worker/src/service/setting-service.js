import KvConst from '../const/kv-const';
import setting from '../entity/setting';
import orm from '../entity/orm';
import {verifyRecordType} from '../const/entity-const';
import fileUtils from '../utils/file-utils';
import r2Service from './r2-service';
import constant from '../const/constant';
import BizError from '../error/biz-error';
import {t} from '../i18n/i18n'
import verifyRecordService from './verify-record-service';
import userContext from '../security/user-context';

function safeJsonParse(str, fallback) {
	if (!str) return fallback;
	try {
		const parsed = JSON.parse(str);
		return Array.isArray(parsed) ? parsed : fallback;
	} catch {
		return fallback;
	}
}

const settingService = {

	async refresh(c) {
		const settingRow = await orm(c).select().from(setting).get();
		settingRow.resendTokens = JSON.parse(settingRow.resendTokens);
		settingRow.spamKeywords = safeJsonParse(settingRow.spamKeywords, []);
		settingRow.spamDomains = safeJsonParse(settingRow.spamDomains, []);
		settingRow.adPatterns = safeJsonParse(settingRow.adPatterns, []);
		settingRow.noRecipientBlockPatterns = safeJsonParse(settingRow.noRecipientBlockPatterns, []);
		c.set('setting', settingRow);
		await c.env.kv.put(KvConst.SETTING, JSON.stringify(settingRow));
	},

	async query(c) {

		if (c.get?.('setting')) {
			return c.get('setting')
		}

		const setting = await c.env.kv.get(KvConst.SETTING, { type: 'json' });

		if (!setting) {
			throw new BizError('数据库未初始化 Database not initialized.');
		}

		let domainList = c.env.domain;

		if (typeof domainList === 'string') {
			try {
				domainList = JSON.parse(domainList)
			} catch (error) {
				throw new BizError(t('notJsonDomain'));
			}
		}

		if (!c.env.domain) {
			throw new BizError(t('noDomainVariable'));
		}

		domainList = domainList.map(item => '@' + item);
		setting.domainList = domainList;


		let linuxdoSwitch = c.env.linuxdo_switch;
		let projectLink = c.env.project_link;

		if (typeof linuxdoSwitch === 'string' && linuxdoSwitch === 'true') {
			linuxdoSwitch = true
		} else if (linuxdoSwitch === true) {
			linuxdoSwitch = true
		} else {
			linuxdoSwitch = false
		}

		if (typeof projectLink === 'string' && projectLink === 'false') {
			projectLink = false
		} else if (projectLink === false) {
			projectLink = false
		} else {
			projectLink = true
		}

		setting.projectLink = projectLink;

		// LinuxDo 配置以 setting 表为主，未配置时回退环境变量（兼容旧部署）
		if (!setting.linuxdoClientId && c.env.linuxdo_client_id) {
			setting.linuxdoClientId = c.env.linuxdo_client_id;
		}
		if (!setting.linuxdoCallbackUrl && c.env.linuxdo_callback_url) {
			setting.linuxdoCallbackUrl = c.env.linuxdo_callback_url;
		}
		// setting 表中开关为真且环境变量未配置时，仍以 setting 表为准；旧部署环境变量有值才覆盖
		if (c.env.linuxdo_switch) {
			setting.linuxdoSwitch = linuxdoSwitch;
		}

		setting.emailPrefixFilter = setting.emailPrefixFilter.split(",").filter(Boolean);
		setting.noRecipientAllowFilter = setting.noRecipientAllowFilter.split(",").filter(Boolean);
		setting.noRecipientDenyFilter = setting.noRecipientDenyFilter.split(",").filter(Boolean);

		c.set?.('setting', setting);
		return setting;
	},

	async get(c, showSiteKey = false) {

		const [settingRow, recordList] = await Promise.all([
			await this.query(c),
			verifyRecordService.selectListByIP(c)
		]);


		if (!showSiteKey) {
			settingRow.siteKey = settingRow.siteKey ? `${settingRow.siteKey.slice(0, 6)}******` : null;
		}

		settingRow.secretKey = settingRow.secretKey ? `${settingRow.secretKey.slice(0, 6)}******` : null;

		Object.keys(settingRow.resendTokens).forEach(key => {
			settingRow.resendTokens[key] = `${settingRow.resendTokens[key].slice(0, 12)}******`;
		});

		settingRow.s3AccessKey = settingRow.s3AccessKey ? `${settingRow.s3AccessKey.slice(0, 12)}******` : null;
		settingRow.s3SecretKey = settingRow.s3SecretKey ? `${settingRow.s3SecretKey.slice(0, 12)}******` : null;
		settingRow.tgBotToken = settingRow.tgBotToken ? `${settingRow.tgBotToken.slice(0, 20)}******` : null;
		settingRow.backupDbPassword = settingRow.backupDbPassword ? `${settingRow.backupDbPassword.slice(0, 2)}****${settingRow.backupDbPassword.slice(-2)}` : null;
		settingRow.googleClientSecret = settingRow.googleClientSecret ? `${settingRow.googleClientSecret.slice(0, 6)}******` : null;
		settingRow.qqClientSecret = settingRow.qqClientSecret ? `${settingRow.qqClientSecret.slice(0, 6)}******` : null;
		settingRow.wechatClientSecret = settingRow.wechatClientSecret ? `${settingRow.wechatClientSecret.slice(0, 6)}******` : null;
		settingRow.linuxdoClientSecret = settingRow.linuxdoClientSecret ? `${settingRow.linuxdoClientSecret.slice(0, 6)}******` : null;
		settingRow.sinaClientSecret = settingRow.sinaClientSecret ? `${settingRow.sinaClientSecret.slice(0, 6)}******` : null;
		settingRow.applePrivateKey = settingRow.applePrivateKey ? `${settingRow.applePrivateKey.slice(0, 6)}******` : null;
		settingRow.appleTeamId = settingRow.appleTeamId ? `${settingRow.appleTeamId.slice(0, -4)}****` : null;
		settingRow.appleKeyId = settingRow.appleKeyId ? `${settingRow.appleKeyId.slice(0, -2)}**` : null;
		settingRow.githubClientSecret = settingRow.githubClientSecret ? `${settingRow.githubClientSecret.slice(0, 6)}******` : null;
		settingRow.giteeClientSecret = settingRow.giteeClientSecret ? `${settingRow.giteeClientSecret.slice(0, 6)}******` : null;
		settingRow.ssoClientSecret = settingRow.ssoClientSecret ? `${settingRow.ssoClientSecret.slice(0, 6)}******` : null;
		settingRow.hasR2 = !!c.env.r2
		settingRow.hasCfEmail = !!c.env.email

		let regVerifyOpen = false
		let addVerifyOpen = false

		recordList.forEach(row => {
			if (row.type === verifyRecordType.REG) {
				regVerifyOpen = row.count >= settingRow.regVerifyCount
			}
			if (row.type === verifyRecordType.ADD) {
				addVerifyOpen = row.count >= settingRow.addVerifyCount
			}
		})

		settingRow.regVerifyOpen = regVerifyOpen
		settingRow.addVerifyOpen = addVerifyOpen

		settingRow.storageType = await r2Service.storageType(c);

		return settingRow;
	},

	async set(c, params) {
		const settingData = await this.query(c);
		let resendTokens = { ...settingData.resendTokens, ...params.resendTokens };
		Object.keys(resendTokens).forEach(domain => {
			if (!resendTokens[domain]) delete resendTokens[domain];
		});

		if (Array.isArray(params.emailPrefixFilter)) {
			params.emailPrefixFilter = params.emailPrefixFilter + '';
		}

		if (Array.isArray(params.noRecipientAllowFilter)) {
			params.noRecipientAllowFilter = params.noRecipientAllowFilter + '';
		}

		if (Array.isArray(params.noRecipientDenyFilter)) {
			params.noRecipientDenyFilter = params.noRecipientDenyFilter + '';
		}

		if (Array.isArray(params.aiCodeFilter)) {
			params.aiCodeFilter = params.aiCodeFilter + '';
		}

		if (Array.isArray(params.noRecipientBlockPatterns)) {
			params.noRecipientBlockPatterns = JSON.stringify(params.noRecipientBlockPatterns);
		}

		params.resendTokens = JSON.stringify(resendTokens);
		await orm(c).update(setting).set({ ...params }).returning().get();
		await this.refresh(c);
	},

	async deleteBackground(c) {

		const { background } = await this.query(c);
		if (!background) return

		if (background.startsWith('http')) {
			await orm(c).update(setting).set({ background: '' }).run();
			await this.refresh(c)
			return;
		}

		if (background) {
			await r2Service.delete(c,background)
			await orm(c).update(setting).set({ background: '' }).run();
			await this.refresh(c)
		}
	},

	async setBackground(c, params) {

		let { background } = params

		await this.deleteBackground(c);

		if (background && !background.startsWith('http')) {

			const file = fileUtils.base64ToFile(background)

			const arrayBuffer = await file.arrayBuffer();
			background = constant.BACKGROUND_PREFIX + await fileUtils.getBuffHash(arrayBuffer) + fileUtils.getExtFileName(file.name);


			await r2Service.putObj(c, background, arrayBuffer, {
				contentType: file.type,
				cacheControl: `public, max-age=31536000, immutable`,
				contentDisposition: `inline; filename="${file.name}"`
			});

		}

		await orm(c).update(setting).set({ background }).run();
		await this.refresh(c);
		return background;
	},


	async setBlacklist(c, params) {
		const { blackSubject, blackContent, blackFrom  } = params
		await orm(c).update(setting).set({ blackSubject, blackContent, blackFrom }).run();
		await this.refresh(c);
		return this.get(c);
	},

	async websiteConfig(c) {

		const settingRow = await this.get(c, true);
		const token = await userContext.getToken(c);

		return {
			register: settingRow.register,
			title: settingRow.title,
			manyEmail: settingRow.manyEmail,
			addEmail: settingRow.addEmail,
			autoRefresh: settingRow.autoRefresh,
			addEmailVerify: settingRow.addEmailVerify,
			registerVerify: settingRow.registerVerify,
			send: settingRow.send,
			r2Domain: settingRow.r2Domain,
			siteKey: settingRow.siteKey,
			background: settingRow.background,
			loginOpacity: settingRow.loginOpacity,
			domainList: settingRow.loginDomain === 1 && !token ? [] : settingRow.domainList,
			regKey: settingRow.regKey,
			regVerifyOpen: settingRow.regVerifyOpen,
			addVerifyOpen: settingRow.addVerifyOpen,
			noticeTitle: settingRow.noticeTitle,
			noticeContent: settingRow.noticeContent,
			noticeType: settingRow.noticeType,
			noticeDuration: settingRow.noticeDuration,
			noticePosition: settingRow.noticePosition,
			noticeWidth: settingRow.noticeWidth,
			noticeOffset: settingRow.noticeOffset,
			notice: settingRow.notice,
			loginDomain: settingRow.loginDomain,
			linuxdoClientId: settingRow.linuxdoClientId,
			linuxdoCallbackUrl: settingRow.linuxdoCallbackUrl,
			linuxdoSwitch: settingRow.linuxdoSwitch,
			googleSwitch: settingRow.googleSwitch,
			googleClientId: settingRow.googleClientId,
			googleCallbackUrl: settingRow.googleCallbackUrl,
			qqSwitch: settingRow.qqSwitch,
			qqClientId: settingRow.qqClientId,
			qqCallbackUrl: settingRow.qqCallbackUrl,
			wechatSwitch: settingRow.wechatSwitch,
			wechatClientId: settingRow.wechatClientId,
			wechatCallbackUrl: settingRow.wechatCallbackUrl,
			sinaSwitch: settingRow.sinaSwitch,
			sinaClientId: settingRow.sinaClientId,
			sinaCallbackUrl: settingRow.sinaCallbackUrl,
			appleSwitch: settingRow.appleSwitch,
			appleClientId: settingRow.appleClientId,
			appleCallbackUrl: settingRow.appleCallbackUrl,
			githubSwitch: settingRow.githubSwitch,
			githubClientId: settingRow.githubClientId,
			githubCallbackUrl: settingRow.githubCallbackUrl,
			giteeSwitch: settingRow.giteeSwitch,
			giteeClientId: settingRow.giteeClientId,
			giteeCallbackUrl: settingRow.giteeCallbackUrl,
			ssoSwitch: settingRow.ssoSwitch,
			ssoClientId: settingRow.ssoClientId,
			ssoCallbackUrl: settingRow.ssoCallbackUrl,
			ssoAuthorizeUrl: settingRow.ssoAuthorizeUrl,
			ssoScope: settingRow.ssoScope,
			minEmailPrefix: settingRow.minEmailPrefix,
			projectLink: settingRow.projectLink
		};
	},

	async setSpamConfig(c, params) {
		const { spamKeywords, spamDomains, adPatterns } = params;
		const updateData = {};
		if (spamKeywords !== undefined) updateData.spamKeywords = JSON.stringify(spamKeywords);
		if (spamDomains !== undefined) updateData.spamDomains = JSON.stringify(spamDomains);
		if (adPatterns !== undefined) updateData.adPatterns = JSON.stringify(adPatterns);
		await orm(c).update(setting).set(updateData).run();
		await this.refresh(c);
		return this.get(c);
	},

};

export default settingService;
