<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="sidebar-heading hidden lg:block">
      <p class="eyebrow">Your readings</p>
      <h2 class="font-display mt-2 text-xl font-semibold">{{ t('sidebar.history') }}</h2>
    </div>
    <div class="sidebar-history">
      <div class="space-y-1">
        <div
          v-for="session in chatStore.sessions"
          :key="session.id"
          class="group relative"
        >
          <!-- 正常显示模式 -->
          <div
            v-if="editingId !== session.id"
            class="flex items-center"
          >
            <button
              :class="[
                'history-item flex-1 truncate',
                chatStore.activeSessionId === session.id
                  ? 'active'
                  : '',
              ]"
              @click="handleSelectSession(session.id)"
              @dblclick="startRename(session.id, session.title)"
            >
              {{ session.title || t('sidebar.newChatDefault') }}
            </button>
            <!-- 删除按钮，hover 时显示 -->
            <button
              class="ml-0.5 shrink-0 rounded p-2 text-[#738077] lg:opacity-0 transition-opacity hover:text-[#a84637] group-hover:opacity-100 focus:opacity-100"
              :aria-label="(locale === 'en' ? 'Delete ' : '删除 ') + session.title"
              :disabled="chatStore.streamingId === session.id"
              @click="handleDelete(session.id)"
            >
              <svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- 编辑模式 -->
          <input
            v-else
            :data-rename-input="session.id"
            v-model="renameText"
            class="w-full rounded border border-[#a84637] bg-[#fbf9f4] px-2 py-2 text-sm text-[#1c302d]"
            maxlength="50"
            @keydown.enter="confirmRename(session.id)"
            @keydown.escape="cancelRename"
            @blur="confirmRename(session.id)"
          />
        </div>
        <p v-if="chatStore.sessions.length === 0" class="px-3 py-3 text-xs leading-6 text-[#738077]">
          {{ t('sidebar.empty') }}
        </p>
      </div>
    </div>
    <div class="sidebar-bottom">
      <button class="flex min-h-11 w-full items-center justify-center gap-2 border border-[#1c302d] px-3 text-sm text-[#1c302d] transition-colors hover:bg-[#1c302d] hover:text-white" @click="handleNewChat">
        <span aria-hidden="true">＋</span>{{ t('sidebar.newChat').replace('+ ', '') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBillingStore } from '~/stores/billing.store'
const chatStore = useChatStore()
const skillStore = useSkillStore()
const { t, locale } = useI18n()
const baseURL = useRuntimeConfig().app.baseURL
const billing = useBillingStore()
const emit = defineEmits<{ selectSession: [] }>()

// ---- 重命名 ----
const editingId = ref<string | null>(null)
const renameText = ref('')

function startRename(id: string, currentTitle: string) {
  editingId.value = id
  renameText.value = currentTitle
  nextTick(() => {
    // 自动聚焦到输入框
    const el = document.querySelector<HTMLInputElement>(
      `[data-rename-input="${id}"]`,
    )
    el?.focus()
    el?.select()
  })
}

function confirmRename(id: string) {
  if (editingId.value !== id) return
  chatStore.renameSession(id, renameText.value)
  editingId.value = null
}

function cancelRename() {
  editingId.value = null
}

// ---- 删除 ----
async function handleDelete(id: string) {
  const session = chatStore.sessions.find(item => item.id === id)
  if (!session || chatStore.streamingId === id) return
  const en = locale.value === 'en'
  if (session.pendingReading) {
    window.alert(en ? 'Recover or dismiss the pending reading first.' : '请先恢复解读或明确放弃恢复。')
    return
  }
  if (!window.confirm(en
    ? billing.overview?.hasWallet ? 'Delete this chat and form data on this device? Also clear delivered OnePay text for the current account. Billing records stay intact.' : 'No credit account is active. Delete only the local copy?'
    : billing.overview?.hasWallet ? '删除本机对话与表单资料，同时清除当前额度账户下对应的已交付一人付正文？账单记录将保留。' : '未连接额度账户，仅删除本机记录？')) return
  const ids = billing.overview?.hasWallet ? session.messages.filter(m => m.role === 'user').map(m => m.id) : []
  try {
    for (let i = 0; i < ids.length; i += 100) {
      const result = await fetch(baseURL + 'api/fortune/erase', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: ids.slice(i, i + 100) }),
      })
      if (result.status === 401) {
        if (!window.confirm(en ? 'No credit account is active. Delete only the local copy?' : '当前没有额度账户，仅删除本机记录？')) return
        break
      }
      if (!result.ok) throw new Error()
    }
  } catch {
    if (!window.confirm(en ? 'Server cleanup failed. Delete only the local copy?' : '服务器清理失败，仅删除本机记录？')) return
  }
  if (chatStore.streamingId === id || session.pendingReading) return
  const wasActive = chatStore.activeSessionId === id
  chatStore.deleteSession(id)
  if (wasActive) skillStore.deactivateSkill()
}

function handleSelectSession(id: string) {
  chatStore.activeSessionId = id
  skillStore.deactivateSkill()
  emit('selectSession')
}

function handleNewChat() {
  chatStore.activeSessionId = null
  skillStore.deactivateSkill()
  emit('selectSession')
}
</script>
