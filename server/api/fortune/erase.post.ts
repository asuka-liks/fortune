import { z } from 'zod'
import { sameOriginMutation, ledger, requireWallet, billingError } from '../../services/billing/http'

export default defineEventHandler(async event => {
  sameOriginMutation(event)
  const wallet = requireWallet(event)
  const input = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).strict().safeParse(await readBody(event))
  if (!input.success) throw createError({ statusCode: 400, message: '解读编号无效' })
  const db = ledger()
  try {
    db.limit('erase:' + wallet.id, 30, 60_000)
    return { erased: db.eraseReadings(wallet.id, input.data.ids) }
  } catch (error) { billingError(error) }
})
