# 选择技能与切换语言

表单、历史抽屉和语言切换可以在窄屏操作。

## Sub-features

- `form-form` 正确提交所选技能。
- `form-sidebar` 历史抽屉可收起。

## How to get to it (user POV)

从「新对话」进入「八字命理」或「塔罗占卜」。

## Driving it with 浏览器与 Node 测试

Preconditions:

新浏览器会话，375px 和桌面两种视口。

1. 打开八字表单，检查必填项缺失时不会开始分析，再填入虚构数据。切换至塔罗，确认没有沿用上一个技能的字段。
2. 切换语言并打开、收起「对话历史」，确认输入区可操作。运行 `node --test tests/ui-responsive.test.mjs` 交叉检查。

## Gotchas

样式文件通过检查不足以证明手机交互成功。
