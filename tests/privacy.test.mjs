import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Ledger } from '../server/services/billing/ledger.ts'

test('解读到期或主动删除只清除本人已交付的正文，保留待确认记录和核销编号', t => {
  const db = new Ledger(':memory:')
  t.after(() => db.close())
  const wallet = db.createWallet().wallet.id
  const now = Date.now()
  for (const id of ['old', 'pending', 'new']) {
    db.startOnePayReading(wallet, id, id === 'new' ? now : now - 8 * 86400000)
    db.saveOnePayReading(wallet, id, 'private')
    if (id !== 'pending') db.deliverOnePayReading(wallet, id)
  }
  db.quota('test', wallet, now)
  assert.equal(db.onePayReading(wallet, 'old').content, null)
  assert.equal(db.onePayReading(wallet, 'old').state, 'delivered')
  assert.equal(db.onePayReading(wallet, 'pending').content, 'private')
  assert.equal(db.eraseReadings('other', ['new']), 0)
  assert.equal(db.eraseReadings(wallet, ['pending', 'new']), 1)
  assert.equal(db.eraseReadings(wallet, ['new']), 0)
  assert.equal(db.onePayReading(wallet, 'new').content, null)
  assert.equal(db.onePayReading(wallet, 'pending').content, 'private')
})

test('知识建议需要双重同意，脱敏后进入待审核区', async () => {
  const ingest = readFileSync('server/knowledge/ingest.ts', 'utf8')
  assert.doesNotMatch(ingest, /executeIngest\(analysis\.findings\)/)
  const { allowReview, redact } = await import('../server/knowledge/privacy.ts')
  assert.equal(allowReview(undefined, true), false)
  assert.equal(allowReview('true', false), false)
  assert.equal(allowReview('true', true), true)
  const sample = '姓名：王小明，电话 13800001234，a@example.com，1999年2月3日，09:22，https://example.com/test'
  assert.doesNotMatch(redact(sample), /王小明|13800001234|example|1999|09:22/)
})

test('余额增加不直接断言本次支付宝订单已支付，旧的敬请期待文案已下线', () => {
  assert.ok(!readFileSync('components/payments/PaymentPanel.vue', 'utf8').includes('onePayConfirmed'))
  assert.ok(!readFileSync('locales/zh-CN.ts', 'utf8').includes('敬请期待更新'))
})
