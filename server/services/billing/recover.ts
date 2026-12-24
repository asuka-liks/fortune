import type { Ledger } from './ledger.ts'
import { confirmedConsumption, onePayConsumption } from './onepay.ts'

export async function recoverReading(db: Ledger, wallet: string, id: string, key?: string) {
  const row = db.onePayReading(wallet, id)
  if (!row) return { status: 'missing' }
  if (row.state === 'generating') {
    if (row.created_at > Date.now() - 6 * 60_000) return { status: 'pending' }
    db.removeOnePayReading(wallet, id)
    return { status: 'failed' }
  }
  if (!row.content) return { status: 'expired' }
  if (row.state === 'awaiting') {
    if (!key) return { status: 'pending' }
    const result = await onePayConsumption(key, wallet, id).catch(() => null)
    if (!result || result.idempotency_key !== id) return { status: 'pending' }
    if (result.status === 'FAILED' && result.confirmed === false) {
      db.discardOnePayReading(wallet, id)
      return { status: 'failed' }
    }
    if (!confirmedConsumption(result, id)) return { status: 'pending' }
    db.deliverOnePayReading(wallet, id)
  }
  return { status: 'delivered', content: row.content }
}
