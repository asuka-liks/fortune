import { defineStore } from 'pinia'
import type { ChatMessage, ChatSession } from '~/types/chat'
import { computed, ref } from 'vue'
import { generateUUID } from '../utils/uuid.ts'

export const useChatStore = defineStore('chat', () => {
  const sessions = ref<ChatSession[]>([])
  const activeSessionId = ref<string | null>(null)
  const streamingId = ref<string | null>(null)
  const isStreaming = computed(() => streamingId.value !== null)
  const error = ref<string | null>(null)

  const activeSession = computed(() =>
    sessions.value.find(s => s.id === activeSessionId.value) ?? null,
  )

  const messages = computed(() => activeSession.value?.messages ?? [])

  function createSession(skillId: ChatSession['skillId'], context: Record<string, string>, title: string, rememberContext: boolean) {
    const id = generateUUID()
    const session: ChatSession = {
      id, title, skillId, context: { ...context }, rememberContext,
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    sessions.value.unshift(session)
    activeSessionId.value = id
    return session
  }

  function addMessage(sessionId: string, message: ChatMessage) {
    const session = sessions.value.find(s => s.id === sessionId)
    if (session) {
      session.messages.push(message)
      session.updatedAt = Date.now()
    }
  }

  function appendReply(sessionId: string, messageId: string, token: string) {
    const session = sessions.value.find(s => s.id === sessionId)
    const target = session?.messages.find(m => m.id === messageId)
    if (target?.role === 'assistant') target.content += token
  }

  function renameSession(sessionId: string, title: string) {
    const session = sessions.value.find(s => s.id === sessionId)
    if (session) {
      session.title = title.trim() || 'Untitled'
    }
  }

  function deleteSession(sessionId: string) {
    sessions.value = sessions.value.filter(s => s.id !== sessionId)
    if (activeSessionId.value === sessionId) {
      activeSessionId.value = sessions.value[0]?.id ?? null
    }
  }

  function clearCurrentSession() {
    if (activeSession.value) {
      activeSession.value.messages = []
    }
  }

  function beginStream(id: string) {
    if (streamingId.value) return false
    streamingId.value = id
    return true
  }

  function endStream() {
    streamingId.value = null
  }

  function setError(val: string | null) {
    error.value = val
  }

  return {
    sessions,
    activeSessionId,
    isStreaming,
    error,
    activeSession,
    messages,
    createSession,
    addMessage,
    appendReply,
    renameSession,
    deleteSession,
    clearCurrentSession,
    streamingId,
    beginStream,
    endStream,
    setError,
  }
})
