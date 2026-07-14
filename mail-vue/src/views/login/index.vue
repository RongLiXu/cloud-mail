<template>
	<div id="login-box" v-loading="oauthLoading" element-loading-text="登录中...">
		<!-- 自定义背景图 -->
		<div v-if="settingStore.settings.background" class="custom-background" :style="background"></div>

		<div class="split-container" :class="{ 'has-custom-bg': settingStore.settings.background }">
			<!-- 左侧：品牌展示区 -->
			<div class="brand-panel">
				<div class="brand-inner">
					<div class="brand-icon-wrapper">
						<Icon icon="mingcute:mail-send-line" width="52" height="52" color="#fff" />
					</div>
					<h1 class="brand-title">{{ settingStore.settings.title }}</h1>
					<p class="brand-slogan">{{ show === 'login' ? $t('loginSlogan') : $t('regSlogan') }}</p>
				</div>
				<!-- 装饰性背景圆 -->
				<div class="decor-circle decor-1"></div>
				<div class="decor-circle decor-2"></div>
				<div class="decor-circle decor-3"></div>
			</div>

			<!-- 右侧：表单区 -->
			<div class="form-panel">
				<div class="form-card" :style="{ background: loginOpacity }">
					<!-- Tab 切换栏 -->
					<div class="tab-bar" :class="{ 'single-tab': settingStore.settings.register !== 0 }">
						<button
							type="button"
							:class="['tab-btn', { active: show === 'login' }]"
							@click="show = 'login'"
						>{{ $t('loginBtn') }}</button>
						<button
							v-if="settingStore.settings.register === 0"
							type="button"
							:class="['tab-btn', { active: show === 'register' }]"
							@click="show = 'register'"
						>{{ $t('regBtn') }}</button>
						<span class="tab-indicator" :class="{ right: show === 'register' }"></span>
					</div>

					<!-- 表单描述 -->
					<p class="form-desc">{{ show === 'login' ? $t('loginTitle') : $t('regTitle') }}</p>

					<!-- 表单区域 - 带动画过渡 -->
					<Transition name="slide-fade" mode="out-in">
						<!-- ==================== 登录表单 ==================== -->
						<div v-if="show === 'login'" key="login" class="form-body">
							<el-input
								:class="!hideLoginDomain ? 'email-input' : ''"
								v-model="form.email"
								type="text"
								:placeholder="$t('emailAccount')"
								autocomplete="off"
								size="large"
							>
								<template #prefix>
									<Icon icon="mingcute:mail-line" width="18" height="18" style="color: var(--el-text-color-secondary)" />
								</template>
								<template #append v-if="!hideLoginDomain">
									<div @click.stop="openSelect" class="domain-trigger">
										<el-select
											ref="mySelect"
											v-model="suffix"
											:placeholder="$t('select')"
											class="domain-select"
										>
											<el-option v-for="item in domainList" :key="item" :label="item" :value="item" />
										</el-select>
										<span>{{ suffix }}</span>
										<Icon icon="mingcute:down-small-fill" width="16" height="16" />
									</div>
								</template>
							</el-input>

							<el-input
								v-model="form.password"
								:placeholder="$t('password')"
								type="password"
								show-password
								autocomplete="off"
								size="large"
								@keyup.enter="submit"
							>
								<template #prefix>
									<Icon icon="mingcute:lock-line" width="18" height="18" style="color: var(--el-text-color-secondary)" />
								</template>
							</el-input>

							<el-button class="submit-btn" type="primary" size="large" @click="submit" :loading="loginLoading">
								{{ $t('loginBtn') }}
							</el-button>

							<div v-if="anyOauth" class="divider">
								<span class="divider-text">或</span>
							</div>

							<div class="oauth-btn-list">
								<el-button v-if="settingStore.settings.linuxdoSwitch" class="oauth-btn" size="large" @click="linuxDoLogin">
									<el-avatar src="/image/linuxdo.webp" :size="20" style="margin-right: 8px" />LinuxDo 登录
								</el-button>
								<el-button v-if="settingStore.settings.googleSwitch" class="oauth-btn" size="large" @click="googleLogin">
									<Icon icon="mingcute:google-fill" width="20" height="20" style="margin-right: 8px" />Google 登录
								</el-button>
								<el-button v-if="settingStore.settings.qqSwitch" class="oauth-btn" size="large" @click="qqLogin">
									<Icon icon="mingcute:qq-fill" width="20" height="20" style="margin-right: 8px" />QQ 登录
								</el-button>
								<el-button v-if="settingStore.settings.wechatSwitch" class="oauth-btn" size="large" @click="wechatLogin">
									<Icon icon="mingcute:wechat-fill" width="20" height="20" style="margin-right: 8px" />WeChat 登录
								</el-button>
								<el-button v-if="settingStore.settings.sinaSwitch" class="oauth-btn" size="large" @click="sinaLogin">
									<Icon icon="mingcute:weibo-fill" width="20" height="20" style="margin-right: 8px" />微博登录
								</el-button>
								<el-button v-if="settingStore.settings.appleSwitch" class="oauth-btn" size="large" @click="appleLogin">
									<Icon icon="mingcute:apple-fill" width="20" height="20" style="margin-right: 8px" />Apple 登录
								</el-button>
								<el-button v-if="settingStore.settings.githubSwitch" class="oauth-btn" size="large" @click="githubLogin">
									<Icon icon="mingcute:github-fill" width="20" height="20" style="margin-right: 8px" />GitHub 登录
								</el-button>
								<el-button v-if="settingStore.settings.giteeSwitch" class="oauth-btn" size="large" @click="giteeLogin">
									<Icon icon="mingcute:github-fill" width="20" height="20" style="margin-right: 8px" />Gitee 登录
								</el-button>
								<el-button v-if="settingStore.settings.ssoSwitch" class="oauth-btn" size="large" @click="ssoLogin">
									<Icon icon="mingcute:user-3-fill" width="20" height="20" style="margin-right: 8px" />Continue with SSO
								</el-button>
							</div>
						</div>

						<!-- ==================== 注册表单 ==================== -->
						<div v-else key="register" class="form-body">
							<el-input
								:class="!hideLoginDomain ? 'email-input' : ''"
								v-model="registerForm.email"
								type="text"
								:placeholder="$t('emailAccount')"
								autocomplete="off"
								size="large"
							>
								<template #prefix>
									<Icon icon="mingcute:mail-line" width="18" height="18" style="color: var(--el-text-color-secondary)" />
								</template>
								<template #append v-if="!hideLoginDomain">
									<div @click.stop="openSelect" class="domain-trigger">
										<el-select
											ref="mySelect"
											v-model="suffix"
											:placeholder="$t('select')"
											class="domain-select"
										>
											<el-option v-for="item in domainList" :key="item" :label="item" :value="item" />
										</el-select>
										<span>{{ suffix }}</span>
										<Icon icon="mingcute:down-small-fill" width="16" height="16" />
									</div>
								</template>
							</el-input>

							<el-input
								v-model="registerForm.password"
								:placeholder="$t('password')"
								type="password"
								show-password
								autocomplete="off"
								size="large"
							>
								<template #prefix>
									<Icon icon="mingcute:lock-line" width="18" height="18" style="color: var(--el-text-color-secondary)" />
								</template>
							</el-input>

							<el-input
								v-model="registerForm.confirmPassword"
								:placeholder="$t('confirmPwd')"
								type="password"
								show-password
								autocomplete="off"
								size="large"
							>
								<template #prefix>
									<Icon icon="mingcute:lock-line" width="18" height="18" style="color: var(--el-text-color-secondary)" />
								</template>
							</el-input>

							<el-input
								v-if="settingStore.settings.regKey === 0"
								v-model="registerForm.code"
								:placeholder="$t('regKey')"
								type="text"
								autocomplete="off"
								size="large"
							>
								<template #prefix>
									<Icon icon="mingcute:key-2-line" width="18" height="18" style="color: var(--el-text-color-secondary)" />
								</template>
							</el-input>

							<el-input
								v-if="settingStore.settings.regKey === 2"
								v-model="registerForm.code"
								:placeholder="$t('regKeyOptional')"
								type="text"
								autocomplete="off"
								size="large"
							>
								<template #prefix>
									<Icon icon="mingcute:key-2-line" width="18" height="18" style="color: var(--el-text-color-secondary)" />
								</template>
							</el-input>

							<div v-show="verifyShow"
								class="register-turnstile"
								:data-sitekey="settingStore.settings.siteKey"
								data-callback="onTurnstileSuccess"
								data-error-callback="onTurnstileError"
								data-after-interactive-callback="loadAfter"
								data-before-interactive-callback="loadBefore"
							>
								<span style="font-size: 12px;color: #F56C6C" v-if="botJsError">{{ $t('verifyModuleFailed') }}</span>
							</div>

							<el-button class="submit-btn" type="primary" size="large" @click="submitRegister" :loading="registerLoading">
								{{ $t('regBtn') }}
							</el-button>

							<div v-if="anyOauth" class="divider">
								<span class="divider-text">或</span>
							</div>

							<div class="oauth-btn-list">
								<el-button v-if="settingStore.settings.linuxdoSwitch" class="oauth-btn" size="large" @click="linuxDoLogin">
									<el-avatar src="/image/linuxdo.webp" :size="20" style="margin-right: 8px" />LinuxDo 登录
								</el-button>
								<el-button v-if="settingStore.settings.googleSwitch" class="oauth-btn" size="large" @click="googleLogin">
									<Icon icon="mingcute:google-fill" width="20" height="20" style="margin-right: 8px" />Google 登录
								</el-button>
								<el-button v-if="settingStore.settings.qqSwitch" class="oauth-btn" size="large" @click="qqLogin">
									<Icon icon="mingcute:qq-fill" width="20" height="20" style="margin-right: 8px" />QQ 登录
								</el-button>
								<el-button v-if="settingStore.settings.wechatSwitch" class="oauth-btn" size="large" @click="wechatLogin">
									<Icon icon="mingcute:wechat-fill" width="20" height="20" style="margin-right: 8px" />WeChat 登录
								</el-button>
								<el-button v-if="settingStore.settings.sinaSwitch" class="oauth-btn" size="large" @click="sinaLogin">
									<Icon icon="mingcute:weibo-fill" width="20" height="20" style="margin-right: 8px" />微博登录
								</el-button>
								<el-button v-if="settingStore.settings.appleSwitch" class="oauth-btn" size="large" @click="appleLogin">
									<Icon icon="mingcute:apple-fill" width="20" height="20" style="margin-right: 8px" />Apple 登录
								</el-button>
								<el-button v-if="settingStore.settings.githubSwitch" class="oauth-btn" size="large" @click="githubLogin">
									<Icon icon="mingcute:github-fill" width="20" height="20" style="margin-right: 8px" />GitHub 登录
								</el-button>
								<el-button v-if="settingStore.settings.giteeSwitch" class="oauth-btn" size="large" @click="giteeLogin">
									<Icon icon="mingcute:github-fill" width="20" height="20" style="margin-right: 8px" />Gitee 登录
								</el-button>
								<el-button v-if="settingStore.settings.ssoSwitch" class="oauth-btn" size="large" @click="ssoLogin">
									<Icon icon="mingcute:user-3-fill" width="20" height="20" style="margin-right: 8px" />Continue with SSO
								</el-button>
							</div>
						</div>
					</Transition>
				</div>
			</div>
		</div>

		<!-- OAuth 绑定弹窗 -->
		<el-dialog class="bind-dialog" v-model="showBindForm" title="注册邮箱">
			<div class="bind-container">
				<el-input
					:class="!hideLoginDomain ? 'email-input' : ''"
					v-model="bindForm.email"
					type="text"
					:placeholder="$t('emailAccount')"
					autocomplete="off"
				>
					<template #append v-if="!hideLoginDomain">
						<div @click.stop="openSelect" class="domain-trigger">
							<el-select
								ref="mySelect"
								v-model="suffix"
								:placeholder="$t('select')"
								class="domain-select"
							>
								<el-option v-for="item in domainList" :key="item" :label="item" :value="item" />
							</el-select>
							<span>{{ suffix }}</span>
							<Icon icon="mingcute:down-small-fill" width="16" height="16" />
						</div>
					</template>
				</el-input>
				<el-input v-if="settingStore.settings.regKey === 0" v-model="bindForm.code" :placeholder="$t('regKey')"
					type="text" autocomplete="off" />
				<el-input v-if="settingStore.settings.regKey === 2" v-model="bindForm.code"
					:placeholder="$t('regKeyOptional')" type="text" autocomplete="off" />
				<el-button class="submit-btn" type="primary" @click="bind" :loading="bindLoading">绑定</el-button>
			</div>
		</el-dialog>

		<!-- GitHub 链接 -->
		<a v-show="settingStore.settings.projectLink" class="github-link" href="https://github.com/maillab/cloud-mail" target="_blank">
			<Icon icon="mingcute:github-line" width="20" height="20" />
		</a>
	</div>
</template>

<script setup>
import router from '@/router';
import { computed, nextTick, reactive, ref } from 'vue';
import { login } from '@/request/login.js';
import { register } from '@/request/login.js';
import { websiteConfig } from '@/request/setting.js';
import { isEmail } from '@/utils/verify-utils.js';
import { useSettingStore } from '@/store/setting.js';
import { useAccountStore } from '@/store/account.js';
import { useUserStore } from '@/store/user.js';
import { useUiStore } from '@/store/ui.js';
import { Icon } from '@iconify/vue';
import { cvtR2Url } from '@/utils/convert.js';
import { loginUserInfo } from '@/request/my.js';
import { permsToRouter } from '@/perm/perm.js';
import { useI18n } from 'vue-i18n';
import { oauthState, oauthBindUser, oauthLinuxDoLogin, oauthGoogleLogin, oauthQQLogin, oauthWechatLogin, oauthSinaLogin, oauthAppleLogin, oauthGithubLogin, oauthGiteeLogin, oauthSsoLogin } from '@/request/oauth.js';

const { t } = useI18n();
const accountStore = useAccountStore();
const userStore = useUserStore();
const uiStore = useUiStore();
const settingStore = useSettingStore();
const loginLoading = ref(false);
const bindLoading = ref(false);
const oauthLoading = ref(false);
const showBindForm = ref(false);
const show = ref('login');

const bindForm = reactive({
	email: '',
	oauthUserId: '',
	bindToken: '',
	code: '',
});

const form = reactive({
	email: '',
	password: '',
});
const mySelect = ref();
const suffix = ref('');
const registerForm = reactive({
	email: '',
	password: '',
	confirmPassword: '',
	code: null,
});
const domainList = settingStore.domainList;
const registerLoading = ref(false);
suffix.value = domainList[0];
const verifyShow = ref(false);
let verifyToken = '';
let turnstileId = null;
let botJsError = ref(false);
let verifyErrorCount = 0;

window.onTurnstileSuccess = (token) => {
	verifyToken = token;
};

window.onTurnstileError = (e) => {
	if (verifyErrorCount >= 4) {
		return;
	}
	verifyErrorCount++;
	console.warn('人机验加载失败', e);
	setTimeout(() => {
		nextTick(() => {
			if (!turnstileId) {
				turnstileId = window.turnstile.render('.register-turnstile');
			} else {
				window.turnstile.reset(turnstileId);
			}
		});
	}, 1500);
};

window.loadAfter = (e) => {
	console.log('loadAfter');
};

window.loadBefore = (e) => {
	console.log('loadBefore');
};

const loginOpacity = computed(() => {
	const opacity = settingStore.settings.loginOpacity;
	return uiStore.dark ? `rgba(0, 0, 0, ${opacity})` : `rgba(255, 255, 255, ${opacity})`;
});

const hideLoginDomain = computed(() => settingStore.settings.loginDomain === 1);

const background = computed(() => {
	return settingStore.settings.background
		? {
				'background-image': `url(${cvtR2Url(settingStore.settings.background)})`,
				'background-repeat': 'no-repeat',
				'background-size': 'cover',
				'background-position': 'center',
			}
		: '';
});

const openSelect = () => {
	mySelect.value.toggleMenu();
};

// 使用服务端签发的 state JWT（防 CSRF），存储 provider 映射供回调使用
async function buildOauthState(provider) {
	const { state } = await oauthState(provider);
	let states = {};
	try { states = JSON.parse(sessionStorage.getItem('oauth_states') || '{}'); } catch {}
	states[state] = { provider, ts: Date.now() };
	sessionStorage.setItem('oauth_states', JSON.stringify(states));
	return state;
}

// 校验并消费 state，返回 provider 名（失败返回 null）
function consumeOauthState(state) {
	if (!state) return null;
	let states = {};
	try { states = JSON.parse(sessionStorage.getItem('oauth_states') || '{}'); } catch {}
	const entry = states[state];
	if (!entry) return null;
	// 5 分钟有效（与服务端 JWT 过期一致）
	if (Date.now() - entry.ts > 300000) {
		delete states[state];
		sessionStorage.setItem('oauth_states', JSON.stringify(states));
		return null;
	}
	delete states[state];
	sessionStorage.setItem('oauth_states', JSON.stringify(states));
	return entry.provider;
}

const getFullEmail = (email) => {
	return hideLoginDomain.value ? email : email + suffix.value;
};

const getEmailName = (email) => {
	return email.split('@')[0];
};

async function linuxDoLogin() {
	const clientId = settingStore.settings.linuxdoClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.linuxdoCallbackUrl);
	const state = await buildOauthState('linuxdo');
	window.location.href =
		`https://connect.linux.do/oauth2/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=openid+profile+email&state=${state}`;
}

async function googleLogin() {
	const clientId = settingStore.settings.googleClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.googleCallbackUrl);
	const state = await buildOauthState('google');
	const scope = encodeURIComponent('openid profile email');
	window.location.href =
		`https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=${scope}&state=${state}`;
}

async function qqLogin() {
	const clientId = settingStore.settings.qqClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.qqCallbackUrl);
	const state = await buildOauthState('qq');
	window.location.href =
		`https://graph.qq.com/oauth2.0/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&state=${state}`;
}

async function wechatLogin() {
	const clientId = settingStore.settings.wechatClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.wechatCallbackUrl);
	const state = await buildOauthState('wechat');
	const scope = 'snsapi_login';
	window.location.href =
		`https://open.weixin.qq.com/connect/qrconnect?appid=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=${scope}&state=${state}`;
}

async function sinaLogin() {
	const clientId = settingStore.settings.sinaClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.sinaCallbackUrl);
	const state = await buildOauthState('sina');
	const scope = 'all';
	window.location.href =
		`https://api.weibo.com/oauth2/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=${scope}&state=${state}`;
}

async function appleLogin() {
	const clientId = settingStore.settings.appleClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.appleCallbackUrl);
	const state = await buildOauthState('apple');
	const scope = encodeURIComponent('name email');
	window.location.href =
		`https://appleid.apple.com/auth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=${scope}&state=${state}&response_mode=query`;
}

async function githubLogin() {
	const clientId = settingStore.settings.githubClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.githubCallbackUrl);
	const state = await buildOauthState('github');
	const scope = encodeURIComponent('user:email');
	window.location.href =
		`https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=${scope}&state=${state}`;
}

async function giteeLogin() {
	const clientId = settingStore.settings.giteeClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.giteeCallbackUrl);
	const state = await buildOauthState('gitee');
	const scope = encodeURIComponent('user_info');
	window.location.href =
		`https://gitee.com/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=${scope}&state=${state}`;
}

async function ssoLogin() {
	const clientId = settingStore.settings.ssoClientId;
	const redirectUri = encodeURIComponent(settingStore.settings.ssoCallbackUrl);
	const state = await buildOauthState('sso');
	const scope = encodeURIComponent(settingStore.settings.ssoScope || 'openid profile email');
	const authorizeUrl = settingStore.settings.ssoAuthorizeUrl;
	if (!authorizeUrl) {
		ElMessage({ message: 'SSO 未配置授权端点', type: 'error', plain: true });
		return;
	}
	const sep = authorizeUrl.includes('?') ? '&' : '?';
	window.location.href =
		`${authorizeUrl}${sep}client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=${scope}&state=${state}`;
}

const anyOauth = computed(() =>
	settingStore.settings.linuxdoSwitch ||
	settingStore.settings.googleSwitch ||
	settingStore.settings.qqSwitch ||
	settingStore.settings.wechatSwitch ||
	settingStore.settings.sinaSwitch ||
	settingStore.settings.appleSwitch ||
	settingStore.settings.githubSwitch ||
	settingStore.settings.giteeSwitch ||
	settingStore.settings.ssoSwitch
);

linuxDoGetUser();

async function linuxDoGetUser() {
	const params = new URLSearchParams(window.location.search);
	const code = params.get('code');
	const rawState = params.get('state') || '';

	// 校验并消费 state（CSRF 防护），同时取出 provider
	const provider = consumeOauthState(rawState);

	if (code) {
		if (!provider) {
			ElMessage({ message: '登录状态已过期，请重新登录', type: 'error', plain: true });
			const cleanUrl = window.location.origin + window.location.pathname;
			window.history.replaceState({}, '', cleanUrl);
			return;
		}
		oauthLoading.value = true;
		let oauthApi;
		if (provider === 'google') oauthApi = oauthGoogleLogin;
		else if (provider === 'qq') oauthApi = oauthQQLogin;
		else if (provider === 'wechat') oauthApi = oauthWechatLogin;
		else if (provider === 'sina') oauthApi = oauthSinaLogin;
		else if (provider === 'apple') oauthApi = oauthAppleLogin;
		else if (provider === 'github') oauthApi = oauthGithubLogin;
		else if (provider === 'gitee') oauthApi = oauthGiteeLogin;
		else if (provider === 'sso') oauthApi = oauthSsoLogin;
		else oauthApi = oauthLinuxDoLogin;

		oauthApi(code, rawState)
			.then((data) => {
				bindForm.oauthUserId = data.userInfo.oauthUserId;
				bindForm.bindToken = data.userInfo.bindToken || '';

				if (!data.token) {
					showBindForm.value = true;
					oauthLoading.value = false;
					ElMessage({
						message: '请注册绑定一个邮箱',
						type: 'warning',
						duration: 4000,
						plain: true,
					});
					return;
				}

				saveToken(data.token);
			})
			.catch((err) => {
				oauthLoading.value = false;
				console.error('OAuth login error:', err);
			});
	}

	const cleanUrl = window.location.origin + window.location.pathname;
	window.history.replaceState({}, '', cleanUrl);
}

function bind() {
	if (!bindForm.email) {
		ElMessage({
			message: t('emptyEmailMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	if (getEmailName(bindForm.email).length < settingStore.settings.minEmailPrefix) {
		ElMessage({
			message: t('minEmailPrefix', { msg: settingStore.settings.minEmailPrefix }),
			type: 'error',
			plain: true,
		});
		return;
	}

	let email = getFullEmail(bindForm.email);

	if (!isEmail(email)) {
		ElMessage({
			message: t('notEmailMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	if (settingStore.settings.regKey === 0) {
		if (!bindForm.code) {
			ElMessage({
				message: t('emptyRegKeyMsg'),
				type: 'error',
				plain: true,
			});
			return;
		}
	}

	const formData = { email, oauthUserId: bindForm.oauthUserId, bindToken: bindForm.bindToken, code: bindForm.code };

	bindLoading.value = true;
	oauthBindUser(formData)
		.then((data) => {
			saveToken(data.token);
		})
		.catch(() => {
			bindLoading.value = false;
		});
}

const submit = () => {
	if (!form.email) {
		ElMessage({
			message: t('emptyEmailMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	let email = getFullEmail(form.email);

	if (!isEmail(email)) {
		ElMessage({
			message: t('notEmailMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	if (!form.password) {
		ElMessage({
			message: t('emptyPwdMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	loginLoading.value = true;
	login(email, form.password)
		.then(async (data) => {
			await saveToken(data.token);
		})
		.finally(() => {
			loginLoading.value = false;
		});
};

async function saveToken(token) {
	localStorage.setItem('token', token);
	refreshWebsiteConfig();
	const user = await loginUserInfo();
	accountStore.currentAccountId = user.account.accountId;
	accountStore.currentAccount = user.account;
	userStore.user = user;
	const routers = permsToRouter(user.permKeys);
	routers.forEach((routerData) => {
		router.addRoute('layout', routerData);
	});
	await router.replace({ name: 'layout' });
	uiStore.showNotice();
	oauthLoading.value = false;
	bindLoading.value = false;
}

function refreshWebsiteConfig() {
	websiteConfig()
		.then((setting) => {
			settingStore.settings = setting;
			settingStore.domainList = setting.domainList;
			if (!suffix.value && setting.domainList.length > 0) {
				suffix.value = setting.domainList[0];
			}
			document.title = setting.title;
		})
		.catch((e) => {
			console.error(e);
		});
}

function submitRegister() {
	if (!registerForm.email) {
		ElMessage({
			message: t('emptyEmailMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	if (getEmailName(registerForm.email).length < settingStore.settings.minEmailPrefix) {
		ElMessage({
			message: t('minEmailPrefix', { msg: settingStore.settings.minEmailPrefix }),
			type: 'error',
			plain: true,
		});
		return;
	}

	const email = getFullEmail(registerForm.email);

	if (!isEmail(email)) {
		ElMessage({
			message: t('notEmailMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	if (!registerForm.password) {
		ElMessage({
			message: t('emptyPwdMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	if (registerForm.password.length < 6) {
		ElMessage({
			message: t('pwdLengthMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	if (registerForm.password !== registerForm.confirmPassword) {
		ElMessage({
			message: t('confirmPwdFailMsg'),
			type: 'error',
			plain: true,
		});
		return;
	}

	if (settingStore.settings.regKey === 0) {
		if (!registerForm.code) {
			ElMessage({
				message: t('emptyRegKeyMsg'),
				type: 'error',
				plain: true,
			});
			return;
		}
	}

	if (!verifyToken && (settingStore.settings.registerVerify === 0 || (settingStore.settings.registerVerify === 2 && settingStore.settings.regVerifyOpen))) {
		if (!verifyShow.value) {
			verifyShow.value = true;
			nextTick(() => {
				if (!turnstileId) {
					try {
						turnstileId = window.turnstile.render('.register-turnstile');
					} catch (e) {
						botJsError.value = true;
						console.log('人机验证js加载失败');
					}
				} else {
					window.turnstile.reset(turnstileId);
				}
			});
		} else if (!botJsError.value) {
			ElMessage({
				message: t('botVerifyMsg'),
				type: 'error',
				plain: true,
			});
		}
		return;
	}

	registerLoading.value = true;

	const formData = {
		email,
		password: registerForm.password,
		token: verifyToken,
		code: registerForm.code,
	};

	register(formData)
		.then(({ regVerifyOpen }) => {
			show.value = 'login';
			registerForm.email = '';
			registerForm.password = '';
			registerForm.confirmPassword = '';
			registerForm.code = '';
			registerLoading.value = false;
			verifyToken = '';
			settingStore.settings.regVerifyOpen = regVerifyOpen;
			verifyShow.value = false;
			ElMessage({
				message: t('regSuccessMsg'),
				type: 'success',
				plain: true,
			});
		})
		.catch((res) => {
			registerLoading.value = false;

			if (res.code === 400) {
				verifyToken = '';
				settingStore.settings.regVerifyOpen = true;
				if (turnstileId) {
					window.turnstile.reset(turnstileId);
				} else {
					nextTick(() => {
						turnstileId = window.turnstile.render('.register-turnstile');
					});
				}
				verifyShow.value = true;
			}
		});
}
</script>

<style>
.el-select-dropdown__item {
	padding: 0 15px;
}

.no-autofill-pwd {
	.el-input__inner {
		-webkit-text-security: disc !important;
	}
}
</style>

<style lang="scss" scoped>
/* ============================================================
   整体布局
   ============================================================ */
#login-box {
	width: 100%;
	height: 100%;
	position: relative;
	overflow: hidden;
}

.custom-background {
	position: absolute;
	inset: 0;
	z-index: 0;
}

.split-container {
	position: relative;
	z-index: 1;
	display: flex;
	width: 100%;
	height: 100%;
}

/* ============================================================
   左侧品牌面板
   ============================================================ */
.brand-panel {
	width: 42%;
	height: 100%;
	background: linear-gradient(150deg, #1890ff 0%, #0d6efd 40%, #063178 100%);
	display: flex;
	align-items: center;
	justify-content: center;
	position: relative;
	overflow: hidden;
	flex-shrink: 0;
}

.brand-inner {
	position: relative;
	z-index: 2;
	text-align: center;
	padding: 40px;
}

.brand-icon-wrapper {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 88px;
	height: 88px;
	border-radius: 24px;
	background: rgba(255, 255, 255, 0.15);
	backdrop-filter: blur(10px);
	-webkit-backdrop-filter: blur(10px);
	margin-bottom: 28px;
}

.brand-title {
	font-size: 28px;
	font-weight: 700;
	color: #fff;
	margin: 0 0 12px 0;
	letter-spacing: 1px;
}

.brand-slogan {
	font-size: 15px;
	color: rgba(255, 255, 255, 0.8);
	margin: 0;
	line-height: 1.6;
}

/* 装饰性背景圆 */
.decor-circle {
	position: absolute;
	border-radius: 50%;
	background: rgba(255, 255, 255, 0.06);
	pointer-events: none;
}

.decor-1 {
	width: 360px;
	height: 360px;
	top: -120px;
	right: -100px;
}

.decor-2 {
	width: 240px;
	height: 240px;
	bottom: -60px;
	left: -80px;
}

.decor-3 {
	width: 160px;
	height: 160px;
	top: 40%;
	left: 60%;
}

/* 自定义背景图时，品牌面板增加遮罩 */
.has-custom-bg .brand-panel {
	background: rgba(0, 0, 0, 0.45);
	backdrop-filter: blur(12px);
	-webkit-backdrop-filter: blur(12px);
}

/* ============================================================
   右侧表单面板
   ============================================================ */
.form-panel {
	width: 58%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	background: var(--el-bg-color);
	overflow-y: auto;
}

.form-card {
	width: 420px;
	max-width: calc(100% - 64px);
	padding: 44px 40px 40px;
	border-radius: 16px;
	border: 1px solid var(--el-border-color-light);
	box-shadow: var(--el-box-shadow-light);
}

.has-custom-bg .form-card {
	backdrop-filter: blur(20px);
	-webkit-backdrop-filter: blur(20px);
	border-color: rgba(255, 255, 255, 0.15);
}

/* ============================================================
   Tab 切换栏
   ============================================================ */
.tab-bar {
	display: flex;
	position: relative;
	margin-bottom: 6px;
	border-bottom: 2px solid var(--el-border-color-light);
}

.tab-btn {
	flex: 1;
	padding: 10px 0 14px;
	border: none;
	background: none;
	font-size: 16px;
	font-weight: 500;
	color: var(--el-text-color-secondary);
	cursor: pointer;
	position: relative;
	transition: color 0.25s ease;
	text-align: center;

	&.active {
		color: var(--el-color-primary);
	}

	&:hover:not(.active) {
		color: var(--el-text-color-primary);
	}
}

.tab-indicator {
	position: absolute;
	bottom: -2px;
	left: 0;
	width: 50%;
	height: 2px;
	background: var(--el-color-primary);
	border-radius: 2px;
	transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);

	&.right {
		transform: translateX(100%);
	}
}

/* 仅登录时（注册关闭）indicator 占满 */
.tab-bar.single-tab .tab-indicator {
	width: 100%;
}

.tab-bar.single-tab .tab-btn {
	cursor: default;
}

/* ============================================================
   表单描述
   ============================================================ */
.form-desc {
	margin: 0 0 22px;
	font-size: 13px;
	color: var(--form-desc-color);
	line-height: 1.5;
}

/* ============================================================
   表单主体
   ============================================================ */
.form-body {
	display: flex;
	flex-direction: column;
}

/* 过渡动画 */
.slide-fade-enter-active,
.slide-fade-leave-active {
	transition: opacity 0.25s ease, transform 0.25s ease;
}

.slide-fade-enter-from {
	opacity: 0;
	transform: translateX(12px);
}

.slide-fade-leave-to {
	opacity: 0;
	transform: translateX(-12px);
}

/* ============================================================
   表单控件
   ============================================================ */
:deep(.el-input) {
	margin-bottom: 16px;
}

:deep(.el-input__wrapper) {
	border-radius: 8px;
	background: var(--el-bg-color);
	box-shadow: 0 0 0 1px var(--el-border-color-light) inset;
	transition: box-shadow 0.2s ease;

	&:hover {
		box-shadow: 0 0 0 1px var(--el-border-color) inset;
	}
}

:deep(.el-input.is-focus .el-input__wrapper) {
	box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}

.email-input :deep(.el-input__wrapper) {
	border-radius: 8px 0 0 8px;
}

:deep(.el-input-group__append) {
	padding: 0 !important;
	padding-left: 10px !important;
	padding-right: 6px !important;
	background: var(--el-bg-color);
	border-radius: 0 8px 8px 0;
	box-shadow: 0 0 0 1px var(--el-border-color-light) inset;
}

.domain-trigger {
	display: flex;
	align-items: center;
	gap: 4px;
	cursor: pointer;
	color: var(--el-text-color-primary);
	font-size: 14px;
	white-space: nowrap;
	user-select: none;
}

.domain-select {
	position: absolute;
	right: 30px;
	width: 100px;
	opacity: 0;
	pointer-events: none;
}

.submit-btn {
	width: 100%;
	height: 44px;
	border-radius: 8px;
	font-size: 15px;
	font-weight: 500;
	margin-top: 4px;
}

.oauth-btn {
	width: 100%;
	height: 44px;
	border-radius: 8px;
	font-size: 14px;
	border: 1px solid var(--el-border-color-light);
	background: var(--el-bg-color);
	color: var(--el-text-color-primary);

	&:hover {
		border-color: var(--el-border-color);
		background: var(--el-fill-color-light);
	}
}

.oauth-btn-list {
	display: flex;
	flex-direction: column;
	gap: 10px;
}

/* ============================================================
   分隔线 "或"
   ============================================================ */
.divider {
	display: flex;
	align-items: center;
	margin: 18px 0;

	&::before,
	&::after {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--el-border-color-light);
	}
}

.divider-text {
	padding: 0 14px;
	font-size: 13px;
	color: var(--el-text-color-secondary);
}

/* ============================================================
   Turnstile 验证
   ============================================================ */
.register-turnstile {
	margin-bottom: 16px;
	display: flex;
	justify-content: center;
}

/* ============================================================
   OAuth 绑定弹窗
   ============================================================ */
:deep(.bind-dialog) {
	width: 400px !important;
	@media (max-width: 440px) {
		width: calc(100% - 40px) !important;
		margin-right: 20px !important;
		margin-left: 20px !important;
	}
}

.bind-container {
	display: flex;
	flex-direction: column;
	gap: 14px;
}

/* ============================================================
   GitHub 链接
   ============================================================ */
.github-link {
	position: fixed;
	width: 36px;
	height: 36px;
	display: flex;
	justify-content: center;
	align-items: center;
	border-radius: 50%;
	background: var(--el-bg-color);
	bottom: 16px;
	right: 16px;
	z-index: 100;
	border: 1px solid var(--el-border-color-light);
	box-shadow: var(--el-box-shadow-light);
	cursor: pointer;
	color: var(--el-text-color-secondary);
	transition: color 0.2s, box-shadow 0.2s;

	&:hover {
		color: var(--el-color-primary);
		box-shadow: var(--el-box-shadow);
	}
}

/* ============================================================
   响应式设计
   ============================================================ */
@media (max-width: 1024px) {
	.brand-panel {
		width: 38%;
	}

	.form-panel {
		width: 62%;
	}

	.form-card {
		padding: 36px 28px 32px;
	}

	.brand-title {
		font-size: 24px;
	}
}

@media (max-width: 767px) {
	.brand-panel {
		display: none;
	}

	.form-panel {
		width: 100%;
		background: var(--el-bg-color);
	}

	.form-card {
		width: 100%;
		max-width: 100%;
		margin: 0 20px;
		padding: 32px 24px 28px;
		border-radius: 12px;
	}

	.slide-fade-enter-from {
		transform: translateX(6px);
	}

	.slide-fade-leave-to {
		transform: translateX(-6px);
	}
}
</style>
