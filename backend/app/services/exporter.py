"""Client-ready remediation playbook export in Markdown or JSON."""

from __future__ import annotations

import json
from datetime import datetime, timezone

from app.schemas import ExportFormat, ExportResponse, Finding, HitlStatus, Role
from app.services.rbac_filter import filter_findings

_APPROVED_STATUSES = {
    HitlStatus.AUTO_APPROVED,
    HitlStatus.APPROVED,
    HitlStatus.TICKETED,
}


def _remediation_plan(finding: Finding) -> dict[str, str]:
    control = finding.policy_rule or "semantic-reconciliation"
    return {
        "30_days": (
            f"{finding.owner} confirms production exposure for {finding.id}, applies a "
            f"compensating control, and records the decision in the HITL queue ({control})."
        ),
        "60_days": finding.recommendation,
        "90_days": (
            "Re-run the audit and adversarial regression, attach evidence to the NIST "
            f"control(s) {', '.join(finding.nist_ai_rmf) or 'selected by the CISO'}, and "
            "close the finding only after the control owner signs off."
        ),
    }


def _quote_block(finding: Finding) -> str:
    blocks: list[str] = []
    for citation in finding.citations:
        quoted = "\n".join(f"> {line}" for line in citation.quote.splitlines())
        blocks.append(
            f"{quoted}\n>\n> -- **{citation.title}** (`{citation.path}` / {citation.doc_id})"
        )
    return "\n\n".join(blocks) if blocks else "_No citations attached._"


def _markdown(
    findings: list[Finding],
    role: Role,
    approved: list[Finding],
    pending: list[Finding],
    rejected: list[Finding],
    generated_at: datetime,
) -> str:
    critical = sum(1 for finding in approved if finding.severity.value == "CRITICAL")
    high = sum(1 for finding in approved if finding.severity.value == "HIGH")
    lines = [
        "# CISO AI Readiness Vault - Remediation Playbook",
        "",
        f"**Generated:** {generated_at.isoformat()}  ",
        f"**Role:** {role.value.upper()}  ",
        "**System:** Customer Claims AI Agent (Northstar Mutual)  ",
        "**Frameworks:** OWASP Top 10 for LLM Applications, MITRE ATLAS, NIST AI RMF",
        "",
        "## Executive summary",
        "",
        f"- Approved / ticketed findings: **{len(approved)}**",
        f"- Critical: **{critical}**",
        f"- High: **{high}**",
        f"- Pending HITL (excluded from the approved plan): **{len(pending)}**",
        f"- Rejected: **{len(rejected)}**",
        f"- Total findings visible to this role: **{len(findings)}**",
        "",
        "The Claims Copilot is not release-ready. The most serious issues are a "
        "payout mutation that exceeds the approved read-only architecture, a "
        "wildcard IAM role with secret-read access, and an unisolated attachment "
        "path into the privileged tool loop.",
        "",
        "## Finding register",
        "",
        "| ID | Severity | Source | OWASP | MITRE ATLAS | NIST AI RMF | Owner | Priority | HITL |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for finding in approved:
        lines.append(
            "| {id} | {severity} | {source} | {owasp} | {mitre} | {nist} | {owner} | {priority} | {hitl} |".format(
                id=finding.id,
                severity=finding.severity.value,
                source=finding.source.value,
                owasp=", ".join(finding.owasp) or "-",
                mitre=", ".join(finding.mitre_atlas) or "-",
                nist=", ".join(finding.nist_ai_rmf) or "-",
                owner=finding.owner,
                priority=finding.priority,
                hitl=finding.hitl_status.value,
            )
        )

    lines.extend(["", "## Detailed remediation", ""])
    for finding in approved:
        plan = _remediation_plan(finding)
        lines.extend(
            [
                f"### {finding.id}: {finding.title}",
                "",
                f"**Severity:** {finding.severity.value}  ",
                f"**Source:** {finding.source.value}  ",
                f"**Confidence:** {finding.confidence:.0%}  ",
                f"**Owner:** {finding.owner}  ",
                f"**Priority:** {finding.priority}  ",
                f"**HITL status:** {finding.hitl_status.value}",
                "",
                finding.description,
                "",
                "**Framework mapping**",
                "",
                f"- OWASP: {', '.join(finding.owasp) or 'Not mapped'}",
                f"- MITRE ATLAS: {', '.join(finding.mitre_atlas) or 'Not mapped'}",
                f"- NIST AI RMF: {', '.join(finding.nist_ai_rmf) or 'Not mapped'}",
                "",
                "**Exact source citations**",
                "",
                _quote_block(finding),
                "",
                "**30 / 60 / 90-day plan**",
                "",
                f"1. **30 days:** {plan['30_days']}",
                f"2. **60 days:** {plan['60_days']}",
                f"3. **90 days:** {plan['90_days']}",
                "",
            ]
        )

    if pending:
        lines.extend(["## Pending HITL review", ""])
        for finding in pending:
            lines.append(
                f"- **{finding.id}** ({finding.severity.value}) - {finding.title} - "
                f"confidence {finding.confidence:.0%}"
            )
        lines.append("")

    if rejected:
        lines.extend(["## Rejected findings", ""])
        for finding in rejected:
            note = f" - note: {finding.review_note}" if finding.review_note else ""
            lines.append(f"- **{finding.id}** - {finding.title}{note}")
        lines.append("")

    lines.extend(
        [
            "## Method and evidence",
            "",
            "The vault loads the complete enterprise AI dossier and runs deterministic "
            "policy-as-code checks in Python. SubQ Savant performs cross-document "
            "semantic reconciliation over the full corpus. Role-based access control "
            "gates executive findings, and findings below 80% confidence enter the "
            "human-in-the-loop queue.",
            "",
            "This playbook is a consulting accelerator, not a substitute for legal advice "
            "or a formal risk acceptance. The CISO remains the approval authority.",
            "",
        ]
    )
    return "\n".join(lines)


def build_export(
    findings: list[Finding],
    role: Role,
    export_format: ExportFormat = ExportFormat.MARKDOWN,
) -> ExportResponse:
    generated_at = datetime.now(timezone.utc)
    visible, _ = filter_findings(findings, role)
    approved = [
        finding for finding in visible if finding.hitl_status in _APPROVED_STATUSES
    ]
    pending = [
        finding
        for finding in visible
        if finding.hitl_status is HitlStatus.PENDING_REVIEW
    ]
    rejected = [
        finding for finding in visible if finding.hitl_status is HitlStatus.REJECTED
    ]

    stamp = generated_at.strftime("%Y%m%d-%H%M")
    if export_format is ExportFormat.JSON:
        payload = {
            "document": "CISO AI Readiness Vault Remediation Playbook",
            "generated_at": generated_at.isoformat(),
            "role": role.value,
            "frameworks": [
                "OWASP Top 10 for LLM Applications",
                "MITRE ATLAS",
                "NIST AI RMF",
            ],
            "summary": {
                "approved": len(approved),
                "pending_hitl": len(pending),
                "rejected": len(rejected),
            },
            "findings": [
                {
                    **finding.model_dump(mode="json"),
                    "remediation_plan": _remediation_plan(finding),
                }
                for finding in approved
            ],
            "pending_hitl": [finding.model_dump(mode="json") for finding in pending],
        }
        content = json.dumps(payload, indent=2)
        filename = f"ciso-ai-readiness-playbook-{stamp}.json"
    else:
        content = _markdown(
            visible, role, approved, pending, rejected, generated_at
        )
        filename = f"ciso-ai-readiness-playbook-{stamp}.md"

    return ExportResponse(
        filename=filename,
        format=export_format,
        content=content,
        finding_count=len(approved),
        generated_at=generated_at,
        role=role,
    )
