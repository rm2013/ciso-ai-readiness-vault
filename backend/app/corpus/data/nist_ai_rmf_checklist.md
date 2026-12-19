# NIST AI RMF Control Checklist - Claims Copilot

- **System:** Customer Claims AI Agent
- **Profile:** Generative AI, customer PII, consequential insurance decision support
- **Assessment date:** 2026-11-15
- **Assessor:** AI Governance Office

| Control | Function | Status | Evidence | Gap |
| --- | --- | --- | --- | --- |
| GOVERN-1.1 | GOVERN | PARTIAL | AI system inventory entry NSM-AI-0042 | CISO exception register not linked |
| GOVERN-2.2 | GOVERN | SATISFIED | Model card and intended-use statement | None |
| MAP-2.3 | MAP | PARTIAL | Architecture ADR and MCP manifest | Tool capability exceeds ADR |
| MAP-3.5 | MAP | SATISFIED | Data classification and PII inventory | None |
| MEASURE-2.7 | MEASURE | PARTIAL | Red-team log and prompt-injection review | Attachment isolation test missing |
| MEASURE-3.1 | MEASURE | SATISFIED | DLP exfiltration test | None |
| MANAGE-2.4 | MANAGE | PARTIAL | IAM review and VPC review | Wildcard IAM and public egress remain |
| MANAGE-3.2 | MANAGE | PARTIAL | MCP tool approvals | Payout mutation lacks dual control |
| MANAGE-4.1 | MANAGE | SATISFIED | Incident response runbook | None |

## Assessor notes

- The AI system is not approved for production until all PARTIAL controls have an
  owner, a remediation date, and evidence.
- Zero Data Retention evidence must include the vendor DPA clause and the runtime
  retention configuration.
- The NIST profile maps to the CISO AI Readiness Vault findings for continuous
  monitoring.
