import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Overview {
  enabled: boolean; hasWallet: boolean; recoverySaved: boolean
  channels: { wxpay: boolean; alipayPackages: string[] }; onePayUnavailable: boolean
  quota: { free: number; paid: number; xiaodou: number; onepay: number; total: number; remaining: number }
  packages: { id: string; amountFen: number; credits: number }[]
  orders: { id: string; amountFen: number; credits: number; status: string; createdAt: number }[]
}

export const useBillingStore = defineStore('billing', () => {
  const overview = ref<Overview | null>(null)
  const unavailable = ref(false)
  let pending: Promise<void> | undefined

  function refresh(base: string, force = false) {
    if (!force && pending) return pending
    const task: Promise<void> = fetch(base + 'api/billing/overview', { cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('余额刷新失败')
        const data: Overview = await response.json()
        if (pending === task) {
          overview.value = data
          unavailable.value = false
        }
      })
      .catch(error => {
        if (pending === task) unavailable.value = true
        throw error
      })
      .finally(() => { if (pending === task) pending = undefined })
    pending = task
    return task
  }

  return { overview, unavailable, refresh }
})
