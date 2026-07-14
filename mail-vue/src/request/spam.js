import http from '@/axios/index.js'

export function spamList(params) {
    return http.get('/allEmail/list', {params: {...params, type: 'spam'}})
}

export function spamRestore(emailIds) {
    return http.put('/spam/restore', {emailIds})
}

export function spamDelete(emailIds) {
    return http.delete('/spam/delete', {params: {emailIds}})
}

export function spamEmpty() {
    return http.delete('/spam/empty')
}
