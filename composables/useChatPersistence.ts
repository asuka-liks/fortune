import { sessionSnapshot } from '~/utils/sessionSnapshot'

const STORAGE_KEY = 'fortune-chat-sessions'

export function useChatPersistence() {
  const chat = useChatStore()
  const snapshots = new Map<string, string>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const watchers = new Map<string, () => void>()
  const { locale } = useI18n()

  function flush() {
    try {
      const records = chat.sessions.map(session => {
        const timer = timers.get(session.id)
        if (timer) clearTimeout(timer)
        if (timer || !snapshots.has(session.id)) snapshots.set(session.id, sessionSnapshot(session))
        timers.delete(session.id)
        return snapshots.get(session.id)
      })
      if (records.length) localStorage.setItem(STORAGE_KEY, '[' + records.join(',') + ']')
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      chat.setError(locale.value === 'en' ? 'Could not save chat history on this device.' : '本机未能保存聊天记录，请检查浏览器存储空间。')
    }
  }

  function trackSessions() {
    const ids = new Set(chat.sessions.map(s => s.id))
    for (const [id, stop] of watchers) {
      if (ids.has(id)) continue
      stop()
      watchers.delete(id)
      clearTimeout(timers.get(id))
      timers.delete(id)
      snapshots.delete(id)
    }
    for (const session of chat.sessions) {
      const id = session.id
      if (watchers.has(id)) continue
      // 只跟踪当前变化的消息，避免逐字遍历所有历史记录。
      const stop = watch(() => [session.title, session.messages.length,
        session.messages.at(-1)?.content, session.pendingReading?.requestId], (next, prev) => {
        clearTimeout(timers.get(id))
        timers.set(id, setTimeout(flush, 500))
        if (next[3] !== prev[3] || !chat.isStreaming) flush()
      })
      watchers.set(id, stop)
    }
    flush()
  }

  let stopTracking: (() => void) | undefined
  onMounted(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw && !chat.sessions.length) {
        const saved = JSON.parse(raw)
        if (Array.isArray(saved) && saved.length) {
          chat.sessions = saved
          chat.activeSessionId = saved[0].id
        }
      }
    } catch {
      chat.setError(locale.value === 'en' ? 'Chat history could not be loaded.' : '无法读取本机聊天记录。')
      return
    }
    stopTracking = watch(() => chat.sessions.map(s => s.id), trackSessions, { immediate: true })
    window.addEventListener('pagehide', flush)
  })
  watch(() => chat.isStreaming, busy => { if (!busy) flush() }, { flush: 'post' })
  onBeforeUnmount(() => {
    window.removeEventListener('pagehide', flush)
    if (stopTracking) flush()
    stopTracking?.()
    watchers.forEach(stop => stop())
  })
}
