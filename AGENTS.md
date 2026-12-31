# Fortune

- 用 Node 22.18 及以上的 22.x。Nuxt 子路径 `/project/fortune/`，组件无目录前缀。技能表单到 Pinia、`composables/useChat.ts`、Nitro SSE 的链路需兼顾中英文和移动端。
- 本地额度在完整回复后结算，未完成时释放预占。一人付先保存完整解读，再按原请求号核销，确认后交付。超时保留待确认记录，恢复时只查原请求。
- 支付密钥只在服务端。表单默认不随会话保存，聊天文本仍可能含个人资料。知识建议需服务端启用、用户同意、脱敏和人工审核。
- 单实例使用持久化 SQLite 卷。替换容器前按 [支付与备份说明](docs/PAYMENTS.md) 核对挂载并备份，保护账本、恢复码和会话。见 [验收流程](.agents/skills/verify-fortune/SKILL.md)。
