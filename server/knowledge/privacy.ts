export const allowReview = (enabled: string | undefined, consent: boolean) =>
  enabled === 'true' && consent

// 只用于候选知识整理。模式匹配不能替代人工复核。
export function redact(text: string) {
  return text
    .replace(/https?:\/\/[^\s，。]+|[\w.+-]+@[\w.-]+\.[a-z]+/gi, '[链接]')
    .replace(/(?:姓名|我叫|名字|住址|地址|微信号|my name is|address)\s*[:：]?\s*[^，。；,;\n]{1,80}/gi, '[个人资料]')
    .replace(/\d{2,4}[年./-]\d{1,2}[月./-]\d{1,2}日?|\d{1,2}[:：点时]\d{1,2}分?/g, '[日期时间]')
    .replace(/(?:[A-F0-9]{8}-){5}[A-F0-9]{8}|\+?\d[\d -]{5,}\d[Xx]?/gi, '[号码]')
}
