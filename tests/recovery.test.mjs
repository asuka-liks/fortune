import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Ledger } from '../server/services/billing/ledger.ts'
import { recoverReading } from '../server/services/billing/recover.ts'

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

test('重开账本后只认本钱包原核销编号，正文删除后不再交付', async t => {
  const file = join(tmpdir(), 'fortune-reading-' + crypto.randomUUID() + '.sqlite')
  let db = new Ledger(file)
  t.after(() => {
    db.close()
    for (const suffix of ['', '-wal', '-shm']) rmSync(file + suffix, { force: true })
  })
  function reopen() {
    db.close()
    db = new Ledger(file)
  }

  const wallet = db.createWallet().wallet.id
  const other = db.createWallet().wallet.id
  const id = crypto.randomUUID()
  db.startOnePayReading(wallet, id)
  assert.ok(db.saveOnePayReading(wallet, id, '测试解读'))
  const queries = []
  const query = ['/api/pay/v1/consumption', wallet, id]
  let confirmedId = crypto.randomUUID()
  t.mock.method(globalThis, 'fetch', async (url, args) => {
    const body = JSON.parse(args.body)
    queries.push([url.pathname, body.user_id, body.idempotency_key])
    return Response.json({ idempotency_key: confirmedId, confirmed: true, consumed: 1, status: 'SUCCEEDED' })
  })

  reopen()
  assert.deepEqual(await recoverReading(db, other, id, 'test'), { status: 'missing' })
  assert.equal(queries.length, 0)
  assert.deepEqual(await recoverReading(db, wallet, id, 'test'), { status: 'pending' })
  assert.deepEqual(queries, [query])
  assert.equal(db.eraseReadings(wallet, [id]), 0)
  confirmedId = id
  reopen()
  const delivered = { status: 'delivered', content: '测试解读' }
  assert.deepEqual(await recoverReading(db, wallet, id, 'test'), delivered)
  assert.deepEqual(queries, [query, query])
  reopen()
  assert.deepEqual(await recoverReading(db, wallet, id, 'test'), delivered)
  assert.equal(db.eraseReadings(wallet, [id]), 1)
  reopen()
  assert.deepEqual(await recoverReading(db, wallet, id, 'test'), { status: 'expired' })
  assert.equal(db.onePayReading(wallet, id).state, 'delivered')
  assert.deepEqual(queries, [query, query])
})
