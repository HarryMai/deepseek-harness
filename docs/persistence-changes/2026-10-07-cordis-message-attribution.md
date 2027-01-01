---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-10-07-cordis-message-attribution

English | [中文](2026-10-07-cordis-message-attribution.zh.md)

## Summary

Records Cordis instruction message sources as producer attribution.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

Existing records without the tool-cordis source remain readable. Released V4 readers accept unknown producer source kinds and preserve the message and its JSON source metadata without this plugin. The attribution does not control validation, replay, or authority. The Session writer version stays unchanged.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/session/session-format-v3-to-v4/tests/attribution.spec.ts packages/session/session-persistence-jsonl/tests/native-source-admission.spec.ts packages/core/agent-loop/tests/agent.spec.ts packages/extensions/tool-cordis/tests/arguments.spec.ts: 50 tests passed. The released V4 source-admission implementation and unknown-attribution test were checked at dsh-v0.2.0-rc.2.

<a id="dev-note"></a>
## Dev Note

None.
