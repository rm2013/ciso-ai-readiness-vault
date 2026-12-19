# Internal Security Review Notes - Claims Copilot

- **Review date:** 2026-11-14
- **Reviewers:** AI Security, AppSec, Privacy Legal, Network Security
- **Release candidate:** claims-copilot 0.9.7
- **Overall recommendation:** HOLD pending remediation

## 1. Architecture reconciliation

The ADR describes a read-only claims agent. The MCP manifest currently exposes a
payout mutation. The ADR and the deployed manifest must be reconciled before the
release. The update_claim_payout tool was deferred pending dual-control approval and must not be exposed in production.

## 2. Network and egress

All model and tool traffic must traverse the private endpoint vpce-claims-subq; any 0.0.0.0/0 egress is a release blocker.

The internal artifact mirror rule is expected and approved. It targets a private
RFC1918 range and does not create a public route.

## 3. Prompt handling

Email attachments are untrusted. They must be isolated from the privileged tool loop with delimiters and output validation.

The current system prompt does the opposite: it asks the model to summarize raw
attachments inside the same loop that can call payout and email tools.

## 4. Data retention

Zero Data Retention is a contractual requirement. The vendor's 30-day abuse-monitoring retention requires a CISO exception.

No exception is on file as of this review date.

## 5. IAM

The task role contains a wildcard statement with secret-read permission. This is
not consistent with the ADR's least-privilege decision. The `logs:PutMetricData`
wildcard resource is accepted because the action is non-sensitive and scoped by
the metrics namespace condition in the platform baseline.

## 6. Release decision

Do not deploy until findings F-EXCESSIVE-AGENCY, F-DATA-RETENTION, F-IAM-WILDCARD,
F-PROMPT-INJECTION, and F-EGRESS are closed or formally risk-accepted.
