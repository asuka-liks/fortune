import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { renderToString } from 'vue/server-renderer'
import { h } from 'vue'

test('两处复制按钮都显式传入展示的恢复码', () => {
  const source = readFileSync('components/payments/PaymentPanel.vue', 'utf8')
  assert.ok(source.includes('@click="copyCode(newCode)"'))
  assert.ok(source.includes('@copy="copyCode"'))
  const restore = readFileSync('components/payments/AccountRestore.vue', 'utf8')
  assert.ok(restore.includes("$emit('copy', grantRecoveryCode)"))
})

test('AI 原始 HTML 只显示为文字，允许 Markdown 排版和 HTTPS 链接', async () => {
  assert.ok(!readFileSync('components/ui/MarkdownRenderer.vue', 'utf8').includes('v-html'))
  const { renderReading } = await import('../utils/renderReading.ts')
  const html = await renderToString(h('div', renderReading(
    '**重点** <div>文字</div> [示例](https://example.com) [本地](file:///demo) ![图](https://example.com/a.png)')))
  assert.match(html, /<strong>重点<\/strong>/)
  assert.match(html, /&lt;div&gt;/)
  assert.match(html, /href="https:\/\/example.com/)
  assert.doesNotMatch(html, /file:|<img/)
})
