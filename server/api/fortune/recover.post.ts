import { z } from 'zod'
import { sameOriginMutation, ledger, requireWallet, billingError } from '../../services/billing/http'
import { onePayConfig } from '../../services/billing/onepay'
import { recoverReading } from '../../services/billing/recover'

export default defineEventHandler(async event => {
  sameOriginMutation(event)
  const wallet = requireWallet(event)
  const input = z.object({ requestId: z.string().uuid() }).strict().safeParse(await readBody(event))
  if (!input.success) throw createError({ statusCode: 400, message: '请求编号无效' })
  const db = ledger()
  try {
    db.limit('recover-reading:' + wallet.id, 12, 60_000)
    return await recoverReading(db, wallet.id, input.data.requestId, onePayConfig()?.key)
  } catch (error) { billingError(error) }
})
