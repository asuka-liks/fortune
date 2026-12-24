<template>
    <fieldset class="grid grid-cols-3 gap-2">
      <legend class="sr-only">{{ copy.package }}</legend>
      <label v-for="pack in packages" :key="pack.id" class="cursor-pointer border p-3 text-center"
        :class="selected === pack.id ? 'border-[#a84637] bg-[#f4e6e0] ring-1 ring-[#a84637]' : 'border-[#d8d5c9]'">
        <input v-model="selected" type="radio" name="reading-package" :value="pack.id" class="sr-only">
        <span class="block text-lg font-bold text-[#1c302d]">¥{{ (pack.amountFen / 100).toFixed(pack.amountFen % 100 ? 2 : 0) }}</span>
        <span class="text-xs text-gray-600">{{ pack.credits }} {{ copy.credits }}</span>
      </label>
    </fieldset>
</template>

<script setup lang="ts">
import type { Overview } from '~/stores/billing.store'
defineProps<{ copy: Record<string, string>; packages: Overview['packages'] }>()
const selected = defineModel<string>({ required: true })
</script>
