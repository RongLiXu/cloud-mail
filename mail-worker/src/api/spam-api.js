import app from '../hono/hono';
import emailService from '../service/email-service';
import result from '../model/result';
import userContext from '../security/user-context';

//垃圾箱列表（复用 allEmail/list 接口，传 type=spam）
//已有的 allEmail/list 已支持 type=spam 过滤

//恢复垃圾箱邮件
app.put('/spam/restore', async (c) => {
	const restoreResult = await emailService.spamRestore(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok(restoreResult));
})

//永久删除垃圾箱邮件
app.delete('/spam/delete', async (c) => {
	await emailService.spamDelete(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok());
})

//清空垃圾箱
app.delete('/spam/empty', async (c) => {
	await emailService.spamEmpty(c, userContext.getUserId(c));
	return c.json(result.ok());
})
