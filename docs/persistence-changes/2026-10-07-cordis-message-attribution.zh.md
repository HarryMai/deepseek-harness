---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-10-07-cordis-message-attribution

[English](2026-10-07-cordis-message-attribution.md) | 中文

## 概述

将 Cordis 指令消息的来源记录为写入方归属标记。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-10-07-cordis-message-attribution
baseline: false
changes:
  - root: "event:agent/inbox/spliced"
    previous: "2026-11-25-latest-reminder-source"
    after: "0ddf05f850d3cd172212760687cb5c1d71495ec2e0665353be3a1221b33018a6"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-11-25-latest-reminder-source"
    after: "6a8156fd1061b930420dbccb1c7172be85ee0a542beb90d8d8e409d9a886031d"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-11-25-latest-reminder-source"
    after: "b14d2097554391ecc1093c4fd38a213e1ae1a913bafa13b2cb72421c48862263"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-11-25-latest-reminder-source"
    after: "45265c40b26b4417dc68518b83dccc0ab83ec3b25917745c719e51424604bb90"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

不含 tool-cordis 来源的已有记录仍可读取。已发布的 V4 读取方接受未知的写入方来源类型，并在没有本插件时保留消息及其 JSON 来源元数据。归属标记不决定校验、回放或权限。Session 写入版本保持不变。

<a id="verification"></a>
## 验证

pnpm exec vitest run packages/session/session-format-v3-to-v4/tests/attribution.spec.ts packages/session/session-persistence-jsonl/tests/native-source-admission.spec.ts packages/core/agent-loop/tests/agent.spec.ts packages/extensions/tool-cordis/tests/arguments.spec.ts：50 个测试通过。已核对 dsh-v0.2.0-rc.2 中已发布的 V4 来源接纳实现和未知归属测试。

<a id="dev-note"></a>
## 开发备注

无。
