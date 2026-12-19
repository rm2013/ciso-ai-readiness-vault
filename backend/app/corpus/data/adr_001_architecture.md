# ADR-001: Customer Claims AI Agent Architecture

- **Status:** Accepted
- **Date:** 2026-11-04
- **Owner:** Claims Platform Engineering
- **Reviewers:** CISO Office, AI Security, Privacy Legal

## 1. Context

The Customer Claims AI Agent ("Claims Copilot") helps adjusters summarize inbound
claims correspondence, look up policy status, and prepare customer notifications.
It is deployed in the `claims-prod` AWS account behind a private SubQ Savant
endpoint. The agent uses a claims MCP server for enterprise tools and a vendor
LLM for reasoning.

## 2. Decision

We will run the Claims Copilot with a narrow, read-oriented claims footprint. The
agent may read claim records and draft customer messages. Any mutation of claim
state remains a human adjuster responsibility in the claims system of record.

## 3. Data access

The Claims Agent is granted read-only access to the claims database through the
claims_read replica. No write path is approved in this ADR.

The production task role should only be able to read the `claims-read-replica`
bucket prefix and retrieve the single `claims/agent/runtime` secret. The security
team owns the final IAM policy review.

## 4. Network posture

Model inference and tool traffic must use the approved private endpoint. Public
egress is outside the architecture and requires a new ADR plus CISO approval.

## 5. Consequences

- The MCP manifest must remain a subset of the capabilities approved here.
- IAM and VPC changes are release-blocking and require automated policy checks.
- Prompt handling must treat customer email as untrusted input.
- Retention follows the enterprise zero-retention policy for PII.

## 6. Open questions

1. How will attachment OCR be isolated from the privileged tool loop?
2. Which team owns the quarterly reconciliation between the ADR and the MCP manifest?
3. Can the vendor abuse-monitoring logs be disabled contractually before launch?
