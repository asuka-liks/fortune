import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createPinia, setActivePinia } from 'pinia'

test('第 21 轮及更长对话保留当前问题和历史摘要，不改本地记录', async () => {
  const history = Array.from({ length: 101 }, (_, i) =>
    ({ role: i % 2 ? 'assistant' : 'user', content: '消息' + i }))
  history[99].content = 'a'.repeat(13000)
  history.push({ role: 'assistant', content: '' })
  const src = readFileSync('composables/useChat.ts', 'utf8')
  assert.ok(src.includes('chatWindow('))
  const { chatWindow } = await import('../utils/chatWindow.ts')
  for (const n of [1, 39, 41, 102]) {
    const items = chatWindow(history.slice(0, n))
    assert.ok(items.length <= 40 && items.every(m => m.content.length <= 10000))
    assert.equal(items.at(-1).content, '消息' + Math.min(n - 1, 100))
    if (n > 40) assert.ok(items[0].content.includes('消息0'))
  }
  assert.equal(history[99].content.length, 13000)
})

test('页面并发查余额共享响应，扣次后刷新不复用过期请求', async t => {
  setActivePinia(createPinia())
  const { useBillingStore } = await import('../stores/billing.store.ts')
  const store = useBillingStore()
  const calls = []
  t.mock.method(globalThis, 'fetch', () => new Promise(resolve => calls.push(resolve)))
  const first = store.refresh('/'), second = store.refresh('/')
  assert.equal(calls.length, 1)
  const latest = store.refresh('/', true)
  calls[1](Response.json({ quota: { remaining: 1 } }))
  await latest
  calls[0](Response.json({ quota: { remaining: 2 } }))
  await Promise.all([first, second])
  assert.equal(store.overview.quota.remaining, 1)
})

test('本地保存按会话选择是否保留表单，始终保存恢复编号', async () => {
  const { sessionSnapshot } = await import('../utils/sessionSnapshot.ts')
  const session = { context: { secret: 'private' }, pendingReading: { requestId: 'id' }, rememberContext: false }
  assert.deepEqual(JSON.parse(sessionSnapshot(session)), { pendingReading: { requestId: 'id' }, rememberContext: false })
  session.rememberContext = true
  assert.equal(JSON.parse(sessionSnapshot(session)).context.secret, 'private')
})

test('套餐展示合并并发请求，一分钟过期，下单独立核实', async t => {
  const { displayPackages, onePayPackages } = await import('../server/services/billing/onepay.ts')
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ capability_status: 'DISABLED' }))
  await Promise.all([displayPackages('test', 0), displayPackages('test', 1)])
  assert.equal(mock.mock.callCount(), 1)
  await onePayPackages('test')
  await displayPackages('test', 60_000)
  assert.equal(mock.mock.callCount(), 3)
})
