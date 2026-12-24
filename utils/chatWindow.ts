import type { ChatMessage } from '../types/chat'

// 18 轮上下文及本轮提问，另留位置给早期对话摘录。只在本机整理，不产生额外 AI 调用。
export function chatWindow(history: ChatMessage[]) {
  const messages = history.filter(m => m.role !== 'system' && m.content.trim())
  const recent = messages.slice(-37).map(({ role, content }) => ({
    role: role as 'user' | 'assistant', content: content.slice(0, 10000),
  }))
  if (messages.length <= recent.length) return recent
  const past = messages.slice(0, -recent.length)
  const excerpts = past.length <= 12 ? past : [...past.slice(0, 2), ...past.slice(-10)]
  const summary = excerpts.map(m => m.role + ': ' + m.content.trim().slice(0, 140)).join('\n')
  return [{ role: 'user' as const, content: '[Earlier conversation excerpts]\n' + summary }, ...recent]
}
