<template>
  <div class="prose prose-sm max-w-none prose-headings:text-[#1c302d] prose-p:text-[#1c302d] prose-strong:text-[#1c302d] prose-li:text-[#1c302d]">
    <ReadingBody />
  </div>
</template>

<script setup lang="ts">
import { renderReading } from '~/utils/renderReading'

const props = defineProps<{ content: string }>()
const ReadingBody = () => renderReading(props.content)
</script>
