import app from './hono/webs';
import { email } from './email/email';
import userService from './service/user-service';
import verifyRecordService from './service/verify-record-service';
import emailService from './service/email-service';
import kvObjService from './service/kv-obj-service';
import oauthService from "./service/oauth-service";
import analysisService from './service/analysis-service';
import backupService from './service/backup-service';
import trackService from './service/track-service';
export default {
	 async fetch(req, env, ctx) {

		const url = new URL(req.url)

		if (url.pathname.startsWith('/api/')) {
			url.pathname = url.pathname.replace('/api', '')
			req = new Request(url.toString(), req)
			return app.fetch(req, env, ctx);
		}

		 if (['/static/','/attachments/'].some(p => url.pathname.startsWith(p))) {
			 return await kvObjService.toObjResp( { env }, url.pathname.substring(1));
		 }

		 // 邮件追踪像素：GET /t/<emailId>.gif
		 const trackPixelMatch = url.pathname.match(/^\/t\/(\d+)\.gif$/);
		 if (trackPixelMatch) {
		 	const emailId = Number(trackPixelMatch[1]);
		 	const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '';
		 	const userAgent = req.headers.get('user-agent') || '';
		 	return await trackService.servePixel(env, ctx, emailId, ip, userAgent);
		 }

		 // 邮件点击追踪：GET /c/<token>
		 const trackClickMatch = url.pathname.match(/^\/c\/([a-zA-Z0-9\-]+)$/);
		 if (trackClickMatch) {
		 	const token = trackClickMatch[1];
		 	const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '';
		 	const userAgent = req.headers.get('user-agent') || '';
		 	return await trackService.serveClick(env, ctx, token, ip, userAgent);
		 }

		return env.assets.fetch(req);
	},
	email: email,
	async scheduled(c, env, ctx) {
		await verifyRecordService.clearRecord({ env })
		await userService.resetDaySendCount({ env })
		await emailService.completeReceiveAll({ env })
		await oauthService.clearNoBindOathUser({ env })
		await analysisService.refreshEchartsCache({ env })
		await backupService.runBackupScheduled(env)
	},
};
