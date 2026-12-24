import type { ChatSession } from '../types/chat'

export function sessionSnapshot({ context, ...session }: ChatSession) {
  return JSON.stringify(session.rememberContext ? { ...session, context } : session)
}
