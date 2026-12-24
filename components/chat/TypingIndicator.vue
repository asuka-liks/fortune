<template>
  <div class="message-line" role="status" :aria-label="locale === 'en' ? 'Reading in progress' : '正在解读'">
    <div class="message-role" aria-hidden="true">{{ locale === 'en' ? 'F' : '象' }}</div>
    <div class="message-body flex items-center gap-2">
      <span class="text-xs text-[#52615b]">{{ status }}</span>
      <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-[#a84637]" style="animation-delay: 0ms" />
      <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-[#a84637]" style="animation-delay: 150ms" />
      <span class="h-1.5 w-1.5 animate-bounce rounded-full bg-[#a84637]" style="animation-delay: 300ms" />
    </div>
  </div>
</template>
<script setup lang="ts">
const { locale } = useI18n()
const chat = useChatStore()
const seconds = ref(0)
let timer: ReturnType<typeof setInterval>
onMounted(() => { timer = setInterval(() => { seconds.value++ }, 1000) })
onBeforeUnmount(() => clearInterval(timer))
const status = computed(() => {
  const en = locale.value === 'en'
  const text = chat.messages.at(-1)?.content
    ? (en ? 'Writing' : '正在撰写')
    : chat.activeSession?.pendingReading && seconds.value > 2
      ? (en ? 'Waiting for complete reading and credit confirmation' : '等待完整解读与扣次确认')
      : (en ? 'Analysing' : '正在分析')
  return text + ' · ' + seconds.value + (en ? 's' : ' 秒')
})
</script>
