import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Ledger } from '../server/services/billing/ledger.ts'

test('取消和断线后仍能通过原请求号独立恢复解读', () => {
  const chat = readFileSync('composables/useChat.ts', 'utf8')
  assert.ok(chat.includes('pendingReading') && chat.includes('api/fortune/recover'))
  assert.ok(!chat.includes('session.messages.pop()'))
})

test('恢复只查原核销结果，不再次购买或生成，且隔离钱包', async t => {
  const db = new Ledger(':memory:')
  t.after(() => db.close())
  const wallet = db.createWallet().wallet.id
  const id = crypto.randomUUID()
  db.startOnePayReading(wallet, id)
  db.saveOnePayReading(wallet, id, '完整解读')
  db.removeOnePayReading(wallet, id)
  const { recoverReading } = await import('../server/services/billing/recover.ts')
  assert.equal((await recoverReading(db, 'other', id, 'test')).status, 'missing')
  let count = 0
  t.mock.method(globalThis, 'fetch', async (url, args) => {
    count++
    assert.equal(url.pathname, '/api/pay/v1/consumption')
    assert.equal(JSON.parse(args.body).idempotency_key, id)
    if (count === 1) throw new Error('offline')
    return Response.json({ idempotency_key: id, confirmed: true, consumed: 1, status: 'SUCCEEDED' })
  })
  assert.equal((await recoverReading(db, wallet, id, 'test')).status, 'pending')
  assert.equal(count, 1)
  assert.equal((await recoverReading(db, wallet, id, 'test')).content, '完整解读')
  assert.equal((await recoverReading(db, wallet, id)).content, '完整解读')
  assert.equal(count, 2)
})
