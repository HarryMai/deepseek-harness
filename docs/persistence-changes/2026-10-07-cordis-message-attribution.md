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
## Compatibility

Existing records without the tool-cordis source remain readable. Released V4 readers accept unknown producer source kinds and preserve the message and its JSON source metadata without this plugin. The attribution does not control validation, replay, or authority. The Session writer version stays unchanged.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/session/session-format-v3-to-v4/tests/attribution.spec.ts packages/session/session-persistence-jsonl/tests/native-source-admission.spec.ts packages/core/agent-loop/tests/agent.spec.ts packages/extensions/tool-cordis/tests/arguments.spec.ts: 50 tests passed. The released V4 source-admission implementation and unknown-attribution test were checked at dsh-v0.2.0-rc.2.

<a id="dev-note"></a>
## Dev Note

None.
