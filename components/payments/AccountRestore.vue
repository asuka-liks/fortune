<template>
  <form class="space-y-4" @submit.prevent="$emit('restore')">
    <p class="text-sm text-gray-600">{{ copy.restoreHelp }}</p>
    <p v-if="grantCredits" class="border border-[#c6d4c7] bg-[#e9ebe4] p-3 text-sm text-[#1c302d]" role="status">
      {{ copy.creditsAdded.replace('{n}', String(grantCredits)) }}
    </p>
    <div v-if="grantRecoveryCode" class="space-y-2 border border-[#d8d5c9] bg-[#fffefa] p-3 text-sm">
      <p>{{ copy.newRecoveryHelp }}</p>
      <pre class="whitespace-pre-wrap break-all font-mono">{{ grantRecoveryCode }}</pre>
      <button type="button" class="min-h-11 text-[#a84637] underline" @click="$emit('copy', grantRecoveryCode)">{{ copied ? copy.copied : copy.copy }}</button>
    </div>
    <label class="block text-sm font-medium text-gray-700" for="recovery-input">{{ copy.code }}</label>
    <textarea id="recovery-input" v-model="restoreCode" autocomplete="off" spellcheck="false" rows="3"
      class="w-full rounded-lg border p-3 font-mono text-sm" :placeholder="copy.code" />
    <button type="submit" class="min-h-11 w-full bg-[#a84637] py-3 text-white hover:bg-[#843428] disabled:opacity-50" :disabled="busy || !restoreCode.trim()">{{ copy.restore }}</button>
    <button type="button" class="min-h-11 text-sm text-[#a84637] underline" @click="$emit('back')">{{ copy.back }}</button>
  </form>
</template>

<script setup lang="ts">
defineProps<{ copy: Record<string, string>; grantCredits: number; grantRecoveryCode: string; copied: boolean; busy: boolean }>()
defineEmits<{ restore: []; back: []; copy: [code: string] }>()
const restoreCode = defineModel<string>({ required: true })
</script>
