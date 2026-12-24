<template>
  <div class="space-y-3 text-sm">
    <p class="text-xs text-gray-600 break-all">{{ english ? 'Purchase reference' : '本次购买编号' }} · {{ onePayCheckout.purchaseId }}</p>
    <p role="status" class="bg-[#e9ebe4] p-3 text-[#1c302d]">
      {{ english ? 'Current Alipay balance' : '当前支付宝余额' }} · {{ balance ?? '—' }}
      <span class="block text-xs">{{ english ? 'Balance updates do not verify this specific order.' : '余额变化仅供参考，本笔订单状态请在支付宝核对。' }}</span>
    </p>
    <p class="text-gray-600">{{ copy.alipayCheckoutHelp }}</p>
    <iframe :src="onePayCheckout.qrUrl" :title="copy.alipayQrTitle" referrerpolicy="no-referrer"
      class="h-80 w-full rounded-lg border bg-white" />
    <a :href="onePayCheckout.appUrl" class="block w-full bg-[#a84637] py-3 text-center font-medium text-white">{{ copy.openAlipay }}</a>
    <a :href="onePayCheckout.qrUrl" target="_blank" rel="noopener noreferrer" class="block text-center text-[#a84637] underline">{{ copy.openQrPage }}</a>
    <button class="min-h-11 w-full border border-[#1c302d] py-3 text-[#1c302d] disabled:opacity-50" :disabled="busy"
      @click="$emit('refresh')">{{ copy.refreshBalance }}</button>
    <button class="min-h-11 text-[#a84637] underline" @click="$emit('back')">{{ copy.back }}</button>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  onePayCheckout: { purchaseId: string; appUrl: string; qrUrl: string }
  balance?: number
  copy: Record<string, string>
  busy: boolean
  english: boolean
}>()
defineEmits<{ refresh: []; back: [] }>()
</script>
