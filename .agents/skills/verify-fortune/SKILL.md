---
name: verify-fortune
description: 验收 Fortune 的 Nuxt 子路径、双语聊天、移动布局、额度、支付回调、解读恢复和数据清理。
---

# Fortune 验收

根目录先核对 `node -v` 与 `package.json` 的 engines。干净副本用 `npm ci` 安装锁定依赖，再运行 `npm test`，确认有实际执行的用例并检查失败和跳过数。运行 `npm run lint`。测试使用内存或临时 SQLite 账本和模拟提供方。构建或配置变化另跑 `npm run build`，不要复制线上环境文件或账本。

- 交互改动用隔离配置运行 `npm run dev -- --host 127.0.0.1`。在终端给出的端口打开 `/project/fortune/`，选择技能，核对缺字段时阻止提交、完整表单能进入聊天。在窄屏展开、收起历史侧栏，再切换语言。检查抽屉不挡住输入框。
- 聊天改动先跑 `node --test tests/chat.test.mjs tests/efficiency.test.mjs tests/presentation.test.mjs`。用隔离服务核对会话切换、长对话、表单保存选择和安全渲染。无测试提供方时说明未实发。
- 额度改动按[订单与额度](features/billing.md)分别检查本地预占、一人付恢复和支付回调。禁止真实购买、核销或退款。证据只留状态和差值，隐藏身份资料、恢复码、解读正文与签名。

部署任务先查[持久卷和备份流程](../../../docs/PAYMENTS.md)。运行 `node --test tests/deploy.test.mjs` 只能验证文档。实际更新前另核对挂载、原账本及备份。缺失或不一致时停止替换。

## 按功能核对

确认页面实际进入 Nuxt 子路径并能打开技能表单。测试时使用全新浏览器配置和独立数据目录，不对已有账本试单。

先看[验收索引](features/README.md)，只读相关条目。把命令、版本、样本数、前后结果与未测项保存在本次任务的证据目录，截图和日志要脱敏。关闭本次启动的进程，保留证据，不干扰其他实例。
