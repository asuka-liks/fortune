import fs from 'fs'
import path from 'path'
import { createAIClient } from '~/server/services/ai/provider'
import { randomUUID } from 'node:crypto'
import { redact } from './privacy'
import type { AIProvider } from '~/types/ai'

// ── 类型 ────────────────────────────────────────────

interface IngestFinding {
  title: string
  suggestedContent: string
}

interface IngestAnalysis {
  hasNewKnowledge: boolean
  findings: IngestFinding[]
}

// ── 核心：分析对话 ──────────────────────────────────

/**
 * 分析对话是否产生值得收录的新知识
 * @param messages 完整对话历史
 * @param skillId 当前技能
 * @param retrievedPages 本次检索到的 wiki 页面（用于判断是否已有覆盖）
 * @param provider AI 供应商
 */
export async function analyzeConversationForIngest(
  messages: { role: string; content: string }[],
  skillId: string,
  retrievedPages: { name: string; body: string }[],
  provider: AIProvider = 'deepseek',
): Promise<IngestAnalysis | null> {
  // 快速过滤：对话太短不值得分析
  const userMessages = messages.filter(m => m.role === 'user')
  const assistantMessages = messages.filter(m => m.role === 'assistant')
  if (userMessages.length < 2 || assistantMessages.length < 1) return null

  // 最后一次 AI 回复太短也不分析
  const lastAssistant = assistantMessages[assistantMessages.length - 1]
  if (!lastAssistant || lastAssistant.content.length < 300) return null

  const client = createAIClient(provider)

  const retrievedSummary = retrievedPages.length > 0
    ? retrievedPages.map(p => `- ${p.name}`).join('\n')
    : '(未检索到相关页面)'

  const conversationText = messages.map(m => `[${m.role === 'user' ? '用户' : 'AI'}]: ${redact(m.content)}`).join('\n\n')

  const analysisPrompt = `你是占卜知识库的维护助手。请分析以下对话，判断是否产生了值得收录的新知识。

## 当前技能
${skillId}

## 本次检索到的 wiki 页面（即现有知识库中已覆盖的内容）
${retrievedSummary}

## 对话记录
${conversationText}

## 分析任务

判断对话中是否出现了**现有 wiki 未覆盖**的新知识。只关注以下三类：

1. **新见解**：AI 的解读方法、理论视角、表达技巧是否超出了现有 wiki 的描述？
2. **修正点**：用户是否指出了 AI 回答中的问题？现有 wiki 是否有内容需要修正？
3. **知识缺口**：用户的问题是否暴露了 wiki 尚未覆盖的占卜知识领域？

如果以上三项都没有，返回：
{"hasNewKnowledge": false, "findings": []}

如果有，返回 JSON（不要包含其他文字）：
{
  "hasNewKnowledge": true,
  "findings": [
    {
      "title": "通用知识标题",
      "suggestedContent": "建议写入的内容（Markdown 格式，含 ## 标题段落）"
    }
  ]
}

## 重要规则

- 仅整理可复用的通用知识，不保留个人经历、身份信息、具体日期或原话。
- 最多 5 条，每条用 Markdown 撰写，交由编辑人工审核。
- 如果内容无法有效匿名化，返回空列表。`

  try {
    const response = await client.chat.completions.create({
      model: provider === 'deepseek' ? 'deepseek-v4-flash' : 'qwen-flash',
      messages: [
        { role: 'system', content: '你是一个精确的 JSON 输出机器。只输出合法的 JSON，不要有任何解释或额外文字。' },
        { role: 'user', content: analysisPrompt },
      ],
      temperature: 0.3,
      max_tokens: 4096,
    })

    const raw = response.choices[0]?.message?.content?.trim() ?? ''
    // 清理可能的 markdown 代码块包裹
    const jsonStr = raw.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '')
    const parsed = JSON.parse(jsonStr) as IngestAnalysis

    if (!parsed.hasNewKnowledge || !parsed.findings?.length) return null

    return parsed
  } catch {
    console.error('[WikiIngest] 分析失败')
    return null
  }
}

// 仅导出待人工复核的文字。模型不决定文件路径，候选内容不会进入检索目录。
export async function queueReview(
  messages: { role: string; content: string }[],
  skillId: string,
  retrievedPages: { name: string; body: string }[],
  provider: AIProvider,
) {
  const analysis = await analyzeConversationForIngest(messages, skillId, retrievedPages, provider)
  if (!analysis || !Array.isArray(analysis.findings)) return
  const drafts = analysis.findings.slice(0, 5)
    .filter(f => typeof f?.title === 'string' && typeof f.suggestedContent === 'string')
    .map(f => ({ title: redact(f.title.slice(0, 120)), body: redact(f.suggestedContent.slice(0, 6000)) }))
  if (!drafts.length) return
  const dir = path.join(path.dirname(process.env.PAYMENT_DB_PATH || '.data/billing.sqlite'), 'wiki-review')
  await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 })
  await fs.promises.writeFile(path.join(dir, randomUUID() + '.json'),
    JSON.stringify({ skillId, drafts }, null, 2), { flag: 'wx', mode: 0o600 })
}
