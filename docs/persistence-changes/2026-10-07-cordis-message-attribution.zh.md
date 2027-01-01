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
    previous: "2026-12-16-browser-screenshot-css-viewport"
    after: "e01109a7c3e716869ab81f0161f2f2906e61aa37294289fd7459d03aaac29bb5"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-12-16-browser-screenshot-css-viewport"
    after: "a98a7c3570e583e203e15c8578d4e16f4b490565e1efe82be87fdb158bf18d1a"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-12-16-browser-screenshot-css-viewport"
    after: "5dda39b7fc177117837a59d9ae16b1a27088a6d11467e29a9e56a7172d04e7a8"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-12-16-browser-screenshot-css-viewport"
    after: "743d81e247838d39df06111974c5cbc7a11c822bdf1bd6af6ecb8821be8fb1bd"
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
