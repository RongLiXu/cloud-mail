import http from '@/axios/index.js';

export function trackOpenList(emailId) {
	return http.get('/track/open/list', { params: { emailId } });
}

export function trackClickList(emailId) {
	return http.get('/track/click/list', { params: { emailId } });
}

export function trackBatchStats(emailIds) {
	return http.get('/track/batchStats', { params: { emailIds: emailIds.join(',') } });
}
