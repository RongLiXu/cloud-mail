<template>
  <div class="email-list-box">
    <emailScroll ref="spamScroll"
                 :get-emailList="getEmailList"
                 :email-delete="handleDelete"
                 :email-restore="handleRestore"
                 :star-add="starAdd"
                 :star-cancel="starCancel"
                 :show-star="false"
                 show-user-info
                 show-status
                 actionLeft="4px"
                 :show-account-icon="false"
                 :time-sort="params.timeSort"
                 :item-height="65"
                 @jump="jumpContent"
                 @refresh-before="refreshBefore"
                 @right-search="rightSearch"
                 :type="'spam'"
    >
      <template #first>
        <el-input
            v-model="searchValue"
            :placeholder="$t('searchByContent')"
            class="search-input"
        >
          <template #prefix>
            <div @click.stop="openSelect">
              <el-select
                  ref="mySelect"
                  v-model="params.searchType"
                  :placeholder="$t('select')"
                  class="select"
              >
                <el-option key="3" :label="$t('sender')" :value="'name'"/>
                <el-option key="4" :label="$t('subject')" :value="'subject'"/>
                <el-option key="2" :label="$t('selectEmail')" :value="'account'"/>
              </el-select>
              <div class="search-type">
                <span>{{ selectTitle }}</span>
                <Icon class="setting-icon" icon="mingcute:down-small-fill" width="20" height="20"/>
              </div>
            </div>
          </template>
        </el-input>
        <Icon class="icon" icon="iconoir:search" @click="search" width="20" height="20"/>
        <Icon class="icon" @click="changeTimeSort" icon="material-symbols-light:timer-arrow-down-outline"
              v-if="params.timeSort === 0" width="28" height="28"/>
        <Icon class="icon" @click="changeTimeSort" icon="material-symbols-light:timer-arrow-up-outline" v-else
              width="28" height="28"/>
        <el-button size="small" @click="handleEmpty" type="danger" plain class="empty-btn">
          {{ $t('emptyTrash') }}
        </el-button>
      </template>
    </emailScroll>
  </div>
</template>

<script setup>
import {starAdd, starCancel} from "@/request/star.js";
import emailScroll from "@/components/email-scroll/index.vue"
import {defineOptions, reactive, ref, computed, watch, onMounted} from "vue";
import {useEmailStore} from "@/store/email.js";
import {
  spamList,
  spamRestore,
  spamDelete,
  spamEmpty
} from "@/request/spam.js";
import {Icon} from "@iconify/vue";
import router from "@/router/index.js";
import {useI18n} from 'vue-i18n';

defineOptions({
  name: 'spam'
})

const {t} = useI18n();
const emailStore = useEmailStore();
const spamScroll = ref({})
const searchValue = ref('')
const mySelect = ref()

onMounted(() => {
})

const openSelect = () => {
  mySelect.value.toggleMenu()
}

const params = reactive({
  timeSort: 0,
  name: null,
  subject: null,
  accountEmail: null,
  searchType: 'name'
})

const selectTitle = computed(() => {
  if (params.searchType === 'account') return t('selectEmail')
  if (params.searchType === 'name') return t('sender')
  if (params.searchType === 'subject') return t('subject')
})

function refreshBefore() {
  searchValue.value = null
  params.timeSort = 0
  params.name = null
  params.subject = null
  params.accountEmail = null
  params.searchType = 'name'
}

function search() {
  params.name = null
  params.subject = null
  params.accountEmail = null

  if (params.searchType === 'name') {
    params.name = searchValue.value
  }
  if (params.searchType === 'subject') {
    params.subject = searchValue.value
  }
  if (params.searchType === 'account') {
    params.accountEmail = searchValue.value
  }

  spamScroll.value.refreshList();
}

function changeTimeSort() {
  params.timeSort = params.timeSort ? 0 : 1
  search()
}

function rightSearch(type, value) {
  params.searchType = type;
  searchValue.value = value;
  search();
}

function jumpContent(email) {
  emailStore.contentData.email = emailStore.toContentEmail(email)
  emailStore.contentData.delType = 'spam'
  emailStore.contentData.showStar = false
  emailStore.contentData.showReply = false
  router.push({name: 'content', params: {mailbox: 'spam'}})
}

function getEmailList(emailId, size) {
  return emailStore.fetchList(full =>
    spamList({emailId, size, full, ...params})
  )
}

function handleDelete(emailIds) {
  return spamDelete(Array.isArray(emailIds) ? emailIds.join(',') : emailIds)
}

function handleRestore(emailIds) {
  return spamRestore(emailIds)
}

function handleEmpty() {
  ElMessageBox.confirm(
      t('emptySpamConfirm'),
      {
        confirmButtonText: t('confirm'),
        cancelButtonText: t('cancel'),
        type: 'warning',
      }
  ).then(() => {
    spamEmpty().then(() => {
      ElMessage({
        message: t('clearSuccess'),
        type: "success",
        plain: true
      })
      spamScroll.value.refreshList();
    })
  })
}

</script>

<style scoped lang="scss">
.email-list-box {
  height: 100%;
  width: 100%;
  overflow: hidden;
}

.select {
  position: absolute;
  width: 40px;
  opacity: 0;
  pointer-events: none;
}

.search-type {
  display: flex;
  color: var(--el-text-color-regular);
}

.search-input {
  width: 100%;
  max-width: 280px;
  height: 28px;

  .setting-icon {
    position: relative;
    top: 3px;
  }
}

:deep(.header-actions) {
  padding-top: 8px;
  padding-bottom: 8px;
}

:deep(.el-select__wrapper) {
  padding: 2px 10px;
  min-height: 28px;
}

.icon {
  cursor: pointer;
}

.empty-btn {
  margin-left: 4px;
}
</style>
