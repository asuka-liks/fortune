import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createPinia, setActivePinia } from 'pinia'

test('异步查询前锁定发送，回复按会话和消息编号写入', () => {
  const src = readFileSync('composables/useChat.ts', 'utf8')
  assert.match(src, /beginStream\(session\.id\)[\s\S]*await fetchQuota\(\)/)
  assert.doesNotMatch(src, /appendToLastAssistantMessage/)
  assert.match(src, /session\.context/)
})

test('切换历史会话不串台，同一时刻只能开始一次生成', async () => {
  setActivePinia(createPinia())
  const { useChatStore } = await import('../stores/chat.store.ts')
  const store = useChatStore()
  const a = store.createSession('bazi', { gender: '女' }, '八字', true)
  store.addMessage(a.id, { id: 'x', role: 'assistant', content: '' })
  assert.equal(store.beginStream(a.id), true)
  assert.equal(store.beginStream(a.id), false)
  const b = store.createSession('fun', {}, '抽签', false)
  store.addMessage(b.id, { id: 'y', role: 'assistant', content: 'B' })
  store.appendReply(a.id, 'x', 'A')
  assert.equal(store.messages[0].content, 'B')
  store.activeSessionId = a.id
  assert.equal(store.activeSession.context.gender, '女')
  assert.equal(store.messages[0].content, 'A')
  store.endStream()
  assert.equal(store.beginStream(b.id), true)
})
