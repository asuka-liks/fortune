import type { ChatMessage } from '~/types/chat'
import { generateUUID } from '~/utils/uuid'

export function useChat() {
  const baseURL = useRuntimeConfig().app.baseURL
  const chatStore = useChatStore()
  const settingsStore = useSettingsStore()
  const localeStore = useLocaleStore()
  const { t } = useI18n()

  let abortController: AbortController | null = null

  // 配额状态
  const remainingQuota = ref(0)
  const quotaTotal = ref(5)
  const isQuotaExhausted = computed(() => remainingQuota.value <= 0)

  /** 从服务端查询当前 IP 的剩余对话次数 */
  async function fetchQuota(): Promise<void> {
    try {
      const res = await fetch(`${baseURL}api/fortune/quota`, { cache: 'no-store' })
      if (res.ok) {
        const data = await res.json()
        remainingQuota.value = data.remaining
        quotaTotal.value = data.total
      }
    } catch {
      remainingQuota.value = 0
    }
  }

  /** 发送消息并接收流式回复 */
  async function sendMessage(text: string): Promise<void> {
    const session = chatStore.activeSession
    if (!session) {
      chatStore.setError(t('error.createSession'))
      return
    }

    if (!session.skillId || !session.context) {
      chatStore.setError(t('error.selectSkill'))
      return
    }

    if (session.pendingReading || !chatStore.beginStream(session.id)) return
    abortController = new AbortController()
    chatStore.setError(null)
    try {
      await streamReply(session, text, abortController.signal)
    } catch (err: unknown) {
      if (chatStore.activeSessionId === session.id && !(err instanceof Error && err.name === 'AbortError')) {
        chatStore.setError(err instanceof Error ? err.message : t('error.retry'))
      }
    } finally {
      chatStore.endStream()
      abortController = null
      await fetchQuota()
    }
  }

  async function streamReply(session: import('~/types/chat').ChatSession, text: string, signal: AbortSignal) {
    await fetchQuota()
    if (signal.aborted || !chatStore.sessions.some(s => s.id === session.id)) return
    if (remainingQuota.value <= 0) throw new Error(t('error.quotaExhausted'))

    // 添加用户消息
    const userMsg: ChatMessage = {
      id: generateUUID(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
    }
    chatStore.addMessage(session.id, userMsg)

    // 创建 AI 消息占位
    const assistantMsg: ChatMessage = {
      id: generateUUID(),
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
    }
    chatStore.addMessage(session.id, assistantMsg)

    // 构建请求体
    const context = session.context

    // 过滤掉空的 AI 占位消息（内容为空的就是刚添加的占位）
    const messages = session.messages
      .filter(m => !(m.role === 'assistant' && m.content === ''))
      .map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }))

    session.pendingReading = { requestId: userMsg.id, replyId: assistantMsg.id }
    try {
      const response = await fetch(`${baseURL}api/fortune/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: userMsg.id,
          skillId: session.skillId,
          context,
          messages,
          provider: settingsStore.preferredProvider,
          locale: localeStore.locale,
        }),
        signal,
      })

      if (response.headers.get('X-Reading-Mode') === 'local' ||
        (response.status >= 400 && response.status < 500 && response.status !== 409)) {
        delete session.pendingReading
      }
      if (!response.ok) {
        if (response.status === 402) {
          remainingQuota.value = 0
          throw new Error(t('error.quotaExhausted'))
        }
        const errText = await response.text()
        throw new Error(errText || `Request failed (${response.status})`)
      }

      // 读取 SSE 流（Nitro EventStream 格式：data: <content>\n\n）
      const reader = response.body?.getReader()
      if (!reader) throw new Error('Cannot read response stream')

      const decoder = new TextDecoder()
      let buffer = ''
      const sseDataLines: string[] = [] // 积累同一 SSE 事件的多条 data: 行

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        buffer = buffer.replaceAll('\r', '') // 移除 Windows 回车符

        // 按行解析 SSE 事件
        // SSE 协议：每个事件由多条 "field: value" 行组成，以空行结束
        // 多条 data: 行属于同一事件，需用 \n 拼接
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? '' // 保留未完成的行

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            sseDataLines.push(line.slice(6))
          } else if (line === '' && sseDataLines.length > 0) {
            // 空行 = 事件结束，flush 积累的 data 行
            const content = sseDataLines.join('\n')
            sseDataLines.length = 0
            if (content === '__NOT_CHARGED__') { delete session.pendingReading; continue }
            if (content.startsWith('__ERROR__:')) throw new Error(content.slice(10))
            if (content === '__DONE__') {
              delete session.pendingReading
              return
            }
            chatStore.appendReply(session.id, assistantMsg.id, content)
          }
          // 忽略 event:, id:, retry: 等行
        }
      }

      // 流结束后 flush 残余数据（以防最后没有空行）
      if (sseDataLines.length > 0) {
        const content = sseDataLines.join('\n')
        if (content.startsWith('__ERROR__:')) throw new Error(content.slice(10))
        if (content === '__DONE__') { delete session.pendingReading; return }
        else {
          chatStore.appendReply(session.id, assistantMsg.id, content)
        }
      }
      throw new Error(t('error.retry'))
    } finally {
      if (!session.pendingReading && !session.messages.find(m => m.id === assistantMsg.id)?.content) {
        session.messages = session.messages.filter(m => m.id !== assistantMsg.id)
      }
    }
  }

  const recovering = ref(false)
  async function recoverReading() {
    const session = chatStore.activeSession
    const pending = session?.pendingReading
    if (!session || !pending || recovering.value || chatStore.isStreaming) return
    recovering.value = true
    chatStore.setError(null)
    const en = localeStore.locale === 'en'
    try {
      const res = await fetch(baseURL + 'api/fortune/recover', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: pending.requestId }),
      })
      const data = await res.json()
      if (res.status === 401 || data.status === 'missing') {
        throw new Error(en ? 'No reading found. Check your credit account.' : '查不到本次解读，请确认是否已恢复原额度账户。')
      }
      if (data.status === 'failed' || data.status === 'expired') {
        delete session.pendingReading
        throw new Error(data.status === 'failed' ? (en ? 'Not charged.' : '本次未扣次数。') :
          (en ? 'The recovery window has ended.' : '解读正文已到期清理。'))
      }
      if (!res.ok || data.status !== 'delivered' || !data.content) {
        throw new Error(en ? 'Still pending. Check again later.' : '暂未确认，请稍后再次查询。')
      }
      const reply = session.messages.find(m => m.id === pending.replyId && m.role === 'assistant')
      if (reply) reply.content = data.content
      delete session.pendingReading
      await fetchQuota()
    } catch (error) {
      if (chatStore.activeSessionId === session.id) chatStore.setError(error instanceof Error ? error.message : t('error.retry'))
    } finally { recovering.value = false }
  }

  /** 停止生成 */
  function stopGeneration() {
    abortController?.abort()
  }

  return {
    sendMessage,
    stopGeneration,
    recoverReading,
    recovering,
    remainingQuota,
    quotaTotal,
    isQuotaExhausted,
    fetchQuota,
  }
}
