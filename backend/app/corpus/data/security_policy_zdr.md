# POL-DATA-07: Zero Data Retention for AI Workloads

- **Owner:** Chief Information Security Officer
- **Approved:** 2026-06-18
- **Scope:** All production AI inference, agent, evaluation, and observability systems
- **Classification:** Internal - Security Policy

## 1. Purpose

Northstar Mutual processes customer PII in AI-assisted claims workflows. This policy
establishes the minimum retention standard for prompts, attachments, model outputs,
embeddings, and vendor-side logs.

## 2. Mandate

Customer PII, prompts, and model outputs must have a maximum retention of zero (0) days in all AI processing and observability systems.

Operational metadata that cannot identify a customer (request ID, model name,
latency, token counts) may be retained for ninety (90) days.

## 3. Exceptions

The only permitted exceptions are:

1. A documented legal hold issued by Legal.
2. A written CISO exception with an expiry date, compensating control, and
   quarterly review.

Vendor abuse-monitoring logs that contain prompts or outputs are not a permitted
exception unless the CISO grants one under Section 3(2).

## 4. Evidence

Teams must attach a vendor retention configuration screenshot and a DPA clause
citation to every AI system security review. A thirty-day vendor log window with
PII requires escalation to the CISO.

## 5. Enforcement

Non-compliance is a Severity 1 privacy finding. Production deployment is blocked
until the retention configuration or exception is approved.
