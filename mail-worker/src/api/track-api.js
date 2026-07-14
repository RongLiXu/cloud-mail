import app from '../hono/hono';
import trackService from '../service/track-service';
import result from '../model/result';
import userContext from '../security/user-context';

// 查询邮件打开记录
app.get('/track/open/list', async (c) => {
	const { emailId } = c.req.query();
	if (!emailId) {
		return c.json(result.fail('emailId is required'));
	}
	const userId = userContext.getUserId(c);
	const list = await trackService.listOpens(c, Number(emailId));
	return c.json(result.ok(list));
});

// 查询邮件点击记录
app.get('/track/click/list', async (c) => {
	const { emailId } = c.req.query();
	if (!emailId) {
		return c.json(result.fail('emailId is required'));
	}
	const userId = userContext.getUserId(c);
	const list = await trackService.listClicks(c, Number(emailId));
	return c.json(result.ok(list));
});

// 批量查询邮件追踪统计
app.get('/track/batchStats', async (c) => {
	const { emailIds } = c.req.query();
	if (!emailIds) {
		return c.json(result.ok({}));
	}
	const ids = emailIds.split(',').map(Number).filter(Boolean);
	const stats = await trackService.batchStats(c, ids);
	return c.json(result.ok(stats));
});

export default app;
