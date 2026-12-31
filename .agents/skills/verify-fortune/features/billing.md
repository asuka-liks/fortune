# 订单与额度

重复回调、异常金额和取消不会多记额度。

## Sub-features

- `billing-notify` 重复通知不能重复入账。
- `billing-consume` 外部次数消费可复核。
- `billing-recover` 重开账本后仍可凭原编号恢复，清除正文后不再交付。

## How to get to it (user POV)

从次数入口查看可用额度，支付链路由隔离测试模拟。

## Driving it with 浏览器与 Node 测试

Preconditions:

使用 Node 22.18+ 的 22.x。测试需可写临时目录，账本由用例创建并清理。

1. 运行 `node --test tests/billing.test.mjs`，核对回调、预占和重复处理用例。
2. 运行 `node --test tests/onepay.test.mjs`，核对失败、状态回查和消费记录。
3. 运行 `node --test tests/recovery.test.mjs tests/privacy.test.mjs`。重新打开临时账本，使用其他钱包查不到记录，原钱包收到错号回执时保持待确认。原编号确认后重复恢复不再查单。删除正文后再次打开账本，确认状态为 `expired` 且保留核销记录。

## Gotchas

余额增加不能证明某笔订单已支付。业务配置可能暂停新购。禁止为验收开启生产支付或执行真实退款。
