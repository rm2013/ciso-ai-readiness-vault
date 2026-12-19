# Data Processing Addendum - SubQ Savant Enterprise

- **Provider:** SubQ, Inc.
- **Customer:** Northstar Mutual Insurance Company
- **Effective date:** 2026-08-01
- **DPA reference:** NSM-SUBQ-2026-081

## 1. Definitions

"Customer Personal Data" means information relating to an identified or identifiable
natural person that is submitted to the Services, including claim correspondence,
attachments, prompts, and model outputs.

## 2. Roles and scope

Provider acts as a processor for Customer Personal Data. Customer remains the
controller. The Services are used only for the Customer Claims AI Agent workflow
described in the applicable order form.

## 3. Training restriction

Provider will not use Customer Personal Data to train or fine-tune foundation models.
This restriction survives termination of the Agreement.

## 4. Logging and abuse monitoring

### 4.1 Security logs

Provider maintains access logs containing account identifiers, request IDs, and
latency for twelve (12) months.

### 4.2 Abuse-monitoring retention

Provider may retain API request and response logs, including prompts and outputs that may contain Customer Personal Data, for up to thirty (30) days for abuse monitoring.

### 4.3 Zero-retention option

Customer may enable zero data retention for inference inputs and outputs. Abuse
monitoring exception records are excluded from the zero-retention option.

## 5. Subprocessors

Provider will publish a current subprocessor list and provide thirty days' notice
before adding a subprocessor that processes Customer Personal Data.

## 6. Security measures

Provider maintains encryption in transit and at rest, role-based access control,
and annual third-party penetration testing.

## 7. De-identified telemetry

### 7.1 Aggregation

Provider may create aggregated service metrics for capacity planning and reliability.

### 7.2 No re-identification

Provider must not attempt to re-identify aggregated telemetry.

### 7.3 Retention of de-identified metrics

Provider may retain aggregated, de-identified service telemetry for twenty-four (24) months; such telemetry contains no prompts, outputs, or Personal Data.

## 8. Deletion

Customer Personal Data is deleted or returned within thirty days of a written
deletion request, subject to legal hold obligations.

## 9. Audit rights

Customer may request an annual SOC 2 Type II report and one virtual audit per year.
