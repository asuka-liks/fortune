<template>
  <div class="flex h-full flex-col">
    <PaymentPanel ref="paymentPanel" />
    <div v-if="showSelection" class="page-stage">
      <EmptyState @select="handleSelectSkill" />
    </div>
    <!-- 选中技能后在主区域填写，不再挤占聊天顶部 -->
    <div v-else-if="showSkillForm" class="page-stage">
      <div class="form-stage">
        <div class="form-stage-head">
          <span class="eyebrow">{{ locale === 'en' ? 'PREPARE YOUR READING' : '开始解读前' }}</span>
          <button class="quiet-button" @click="skillStore.deactivateSkill()">← {{ locale === 'en' ? 'All methods' : '返回选择' }}</button>
        </div>
      <label class="mb-4 flex items-start gap-2 text-xs leading-5 text-[#52615b]">
        <input v-model="rememberContext" class="mt-1" type="checkbox">
        {{ locale === 'en' ? 'Save form details on this device for follow-ups after reload. Delete the chat to remove them.' : '在本机保存表单资料，刷新后可继续追问。删除对话即可移除资料。' }}
      </label>
      <label class="mb-4 flex items-start gap-2 text-xs leading-5 text-[#52615b]">
        <input v-model="shareKnowledge" class="mt-1" type="checkbox">
        {{ locale === 'en' ? 'Allow AI to extract redacted knowledge suggestions from this conversation for manual review. Personal details may remain.' : '允许 AI 从本次对话中整理脱敏知识建议，供人工审核。自动脱敏可能有遗漏。' }}
      </label>
      <BaZiForm
        v-if="skillStore.activeSkillId === 'bazi'"
        @submit="handleSkillSubmit"
      />
      <AstrologyForm
        v-else-if="skillStore.activeSkillId === 'astrology'"
        @submit="handleSkillSubmit"
      />
      <TarotForm
        v-else-if="skillStore.activeSkillId === 'tarot'"
        @submit="handleSkillSubmit"
      />
      <BaguaForm
        v-else-if="skillStore.activeSkillId === 'bagua'"
        @submit="handleSkillSubmit"
      />
      <FunForm
        v-else-if="skillStore.activeSkillId === 'fun'"
        @submit="handleSkillSubmit"
      />
      </div>
    </div>

    <!-- 聊天容器 -->
    <template v-else>
      <div v-if="chatStore.activeSession?.pendingReading && !chatStore.isStreaming" class="mx-4 flex flex-wrap items-center gap-4 text-sm" role="status">
      <button class="quiet-button font-semibold" :disabled="recovering" @click="recoverReading">
        {{ locale === 'en' ? 'Recover reading (no new charge)' : '恢复本次解读（不会再次扣费）' }}
      </button>
      <button class="quiet-button" :disabled="recovering" @click="dismissPending">
        {{ locale === 'en' ? 'Dismiss' : '放弃恢复' }}
      </button>
    </div>
    <ChatContainer
      :messages="chatStore.messages"
      :key="chatStore.activeSessionId ?? 'empty'"
      :is-streaming="chatStore.isStreaming && chatStore.streamingId === chatStore.activeSessionId"
      :error="chatStore.error"
      :can-chat="!!chatStore.activeSession?.context && !chatStore.activeSession.pendingReading && (!chatStore.isStreaming || chatStore.streamingId === chatStore.activeSessionId)"
      :skill-name="activeSkillName"
      :remaining-quota="remainingQuota"
      :quota-total="quotaTotal"
      @send="handleSend"
      @buy="paymentPanel?.openShop()"
      @restore="paymentPanel?.openRestore()"
      @stop="handleStop"
      @change-skill="handleChangeSkill"
      @dismiss-error="chatStore.setError(null)"
    />
    </template>
  </div>
</template>

<script setup lang="ts">
const paymentPanel = ref<{ openShop: () => void; openRestore: () => void } | null>(null)
const chatStore = useChatStore()
const skillStore = useSkillStore()
const { sendMessage, stopGeneration, recoverReading, recovering, remainingQuota, quotaTotal } = useChat()
useChatPersistence()

const { t, locale } = useI18n()
const choosingAgain = ref(false)
const rememberContext = ref(false)
const shareKnowledge = ref(false)

const showSelection = computed(() => choosingAgain.value || (!skillStore.activeSkillId && chatStore.messages.length === 0))

watch(() => chatStore.activeSessionId, () => {
  choosingAgain.value = false
  chatStore.setError(null)
})

const activeSkillName = computed(() => {
  const id = chatStore.activeSession?.skillId
  if (!id) return undefined
  return t(`skill.${id}.name`)
})

// 是否显示技能表单：已选技能但尚未就绪
const showSkillForm = computed(
  () => skillStore.activeSkillId && !skillStore.isSkillReady,
)

function handleSelectSkill(id: import('~/types/skill').SkillId) {
  choosingAgain.value = false
  rememberContext.value = false
  shareKnowledge.value = false
  skillStore.activateSkill(id)
}

function handleChangeSkill() {
  skillStore.deactivateSkill()
  choosingAgain.value = true
}

const autoStartKeys: Record<string, string> = {
  bazi: 'chat.autoStartBazi',
  astrology: 'chat.autoStartAstrology',
  tarot: 'chat.autoStartTarot',
  bagua: 'chat.autoStartBagua',
  fun: 'chat.autoStartFun',
}

function handleSkillSubmit(context: Record<string, string>) {
  // 提交表单时才新建会话
  if (chatStore.isStreaming) {
    window.alert(locale.value === 'en' ? 'Wait for the current reading to finish.' : '请等待当前解读完成再提交。')
    return
  }
  const name = t(`skill.${skillStore.activeSkillId}.name`)
  const question = rememberContext.value ? context.question?.trim() : ''
  const title = question && !['未指定问题', 'Not specified'].includes(question) ? name + ' · ' + question.slice(0, 24) : name
  const session = chatStore.createSession(skillStore.activeSkillId!, context, title, rememberContext.value)
  session.shareKnowledge = shareKnowledge.value
  shareKnowledge.value = false
  rememberContext.value = false
  for (const [key, value] of Object.entries(context)) {
    skillStore.setContext(key, value)
  }
  skillStore.isSkillReady = true

  // 自动发送一条消息，触发 AI 回复
  const skillId = skillStore.activeSkillId!
  sendMessage(t(autoStartKeys[skillId]))
}

async function handleSend(text: string) {
  const session = chatStore.activeSession
  if (session && session.title === activeSkillName.value && session.messages.length === 2) {
    session.title += ' · ' + text.slice(0, 24)
  }
  await sendMessage(text)
}

function dismissPending() {
  const session = chatStore.activeSession
  if (session && window.confirm(locale.value === 'en' ? 'Remove the recovery link? This does not reverse a charge.' : '确定移除本次恢复入口？已扣的次数不会自动退回。')) {
    delete session.pendingReading
    chatStore.setError(null)
  }
}

function handleStop() {
  stopGeneration()
}
</script>
