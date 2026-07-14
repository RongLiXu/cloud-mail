import http from '@/axios/index.js';

export function oauthState(provider) {
    return http.post('/oauth/state', { provider })
}

export function oauthLinuxDoLogin(code, state) {
    return http.post('/oauth/linuxDo/login',{code, state})
}

export function oauthGoogleLogin(code, state) {
    return http.post('/oauth/google/login', {code, state})
}

export function oauthQQLogin(code, state) {
    return http.post('/oauth/qq/login', {code, state})
}

export function oauthWechatLogin(code, state) {
    return http.post('/oauth/wechat/login', {code, state})
}

export function oauthSinaLogin(code, state) {
    return http.post('/oauth/sina/login', {code, state})
}

export function oauthAppleLogin(code, state) {
    return http.post('/oauth/apple/login', {code, state})
}

export function oauthGithubLogin(code, state) {
    return http.post('/oauth/github/login', {code, state})
}

export function oauthGiteeLogin(code, state) {
    return http.post('/oauth/gitee/login', {code, state})
}

export function oauthSsoLogin(code, state) {
    return http.post('/oauth/sso/login', {code, state})
}

export function oauthBindUser(form) {
    return http.put('/oauth/bindUser', form)
}
