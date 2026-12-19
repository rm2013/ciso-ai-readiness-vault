"""Audit orchestration, trace generation, and in-memory HITL state."""

from __future__ import annotations

import time
from datetime import datetime, timezone

from app.config import get_settings
from app.corpus.vault_loader import load_vault
from app.engines.policy_engine import run_policy_checks
from app.engines.subq_client import SubQClient
from app.schemas import (
    AuditResponse,
    AuditSummary,
    Decision,
    Finding,
    HitlStatus,
    Role,
    Severity,
    TraceStep,
)
from app.services.rbac_filter import filter_findings

_SEVERITY_ORDER = {
    Severity.CRITICAL: 0,
    Severity.HIGH: 1,
    Severity.MEDIUM: 2,
    Severity.LOW: 3,
    Severity.INFO: 4,
}


def _elapsed_ms(started: float) -> float:
    return round((time.perf_counter() - started) * 1000, 2)


class AuditOrchestrator:
    """Coordinates corpus, deterministic, semantic, RBAC, and HITL stages."""

    def __init__(self, subq_client: SubQClient | None = None) -> None:
        self.subq_client = subq_client or SubQClient()
        self._findings: list[Finding] = []
        self._role = Role.APPSEC

    @property
    def role(self) -> Role:
        return self._role

    @property
    def findings(self) -> list[Finding]:
        return list(self._findings)

    async def run_audit(self, role: Role) -> AuditResponse:
        trace: list[TraceStep] = []
        self._role = role

        started = time.perf_counter()
        vault = load_vault()
        trace.append(
            TraceStep(
                step="corpus.load",
                engine="vault_loader",
                latency_ms=_elapsed_ms(started),
                payload={
                    "documents": len(vault.documents),
                    "estimated_tokens": vault.total_tokens,
                    "document_ids": [document.id for document in vault.documents],
                },
            )
        )

        started = time.perf_counter()
        policy_findings = run_policy_checks(vault)
        trace.append(
            TraceStep(
                step="policy.scan",
                engine="policy_engine",
                latency_ms=_elapsed_ms(started),
                payload={
                    "rules": ["IAM-001", "EGRESS-001"],
                    "violations": len(policy_findings),
                    "finding_ids": [finding.id for finding in policy_findings],
                },
            )
        )

        subq_result = await self.subq_client.reconcile(vault)
        trace.append(
            TraceStep(
                step="subq.reconcile",
                engine="subq_client",
                latency_ms=subq_result.usage.latency_ms,
                payload={
                    "model_mode": self.subq_client.settings.mode_label,
                    "input_tokens": subq_result.usage.input_tokens,
                    "cached_tokens": subq_result.usage.cached_tokens,
                    "output_tokens": subq_result.usage.output_tokens,
                    "cache_hit_rate": subq_result.usage.cache_hit_rate,
                    "cost_usd": subq_result.usage.cost_usd,
                    "simulated": subq_result.usage.simulated,
                    "findings": len(subq_result.findings),
                    "notes": subq_result.notes,
                },
            )
        )

        merged = {finding.id: finding for finding in subq_result.findings}
        for finding in policy_findings:
            merged[finding.id] = finding

        started = time.perf_counter()
        gated: list[Finding] = []
        for finding in merged.values():
            status = (
                HitlStatus.PENDING_REVIEW
                if finding.confidence < 0.80
                else HitlStatus.AUTO_APPROVED
            )
            gated.append(finding.model_copy(update={"hitl_status": status, "review_note": None}))
        self._findings = sorted(
            gated,
            key=lambda finding: (_SEVERITY_ORDER[finding.severity], finding.id),
        )
        trace.append(
            TraceStep(
                step="confidence.gate",
                engine="orchestrator",
                latency_ms=_elapsed_ms(started),
                payload={
                    "threshold": 0.80,
                    "pending_review": [
                        finding.id
                        for finding in self._findings
                        if finding.hitl_status is HitlStatus.PENDING_REVIEW
                    ],
                },
            )
        )

        started = time.perf_counter()
        visible, gated_count = filter_findings(self._findings, role)
        trace.append(
            TraceStep(
                step="rbac.filter",
                engine="rbac_filter",
                latency_ms=_elapsed_ms(started),
                payload={
                    "role": role.value,
                    "visible": len(visible),
                    "restricted_gated": gated_count,
                },
            )
        )

        started = time.perf_counter()
        pending = [
            finding.id
            for finding in visible
            if finding.hitl_status is HitlStatus.PENDING_REVIEW
        ]
        trace.append(
            TraceStep(
                step="hitl.enqueue",
                engine="orchestrator",
                latency_ms=_elapsed_ms(started),
                payload={"queue": pending, "count": len(pending)},
            )
        )

        return AuditResponse(
            role=role,
            mode=get_settings().mode_label,
            summary=self._summarize(visible, gated_count),
            findings=visible,
            trace=trace,
            generated_at=datetime.now(timezone.utc),
        )

    def _summarize(self, findings: list[Finding], gated_count: int) -> AuditSummary:
        severity_counts = {
            severity: sum(1 for finding in findings if finding.severity is severity)
            for severity in Severity
        }
        average_confidence = (
            round(sum(finding.confidence for finding in findings) / len(findings), 4)
            if findings
            else 0.0
        )
        return AuditSummary(
            total_findings=len(findings),
            critical=severity_counts[Severity.CRITICAL],
            high=severity_counts[Severity.HIGH],
            medium=severity_counts[Severity.MEDIUM],
            low=severity_counts[Severity.LOW],
            policy_violations=sum(
                1 for finding in findings if finding.source.value == "POLICY_AS_CODE"
            ),
            hitl_pending=sum(
                1 for finding in findings if finding.hitl_status is HitlStatus.PENDING_REVIEW
            ),
            gated_findings=gated_count,
            average_confidence=average_confidence,
        )

    def apply_decision(
        self,
        finding_id: str,
        decision: Decision,
        note: str | None = None,
    ) -> Finding:
        for index, finding in enumerate(self._findings):
            if finding.id != finding_id:
                continue
            if self._role is Role.APPSEC and finding.restricted_to_ciso:
                raise PermissionError(
                    "This finding is restricted to the CISO / Security Lead role."
                )
            updated = finding.model_copy(
                update={
                    "hitl_status": HitlStatus(decision.value),
                    "review_note": note,
                }
            )
            self._findings[index] = updated
            return updated
        raise KeyError(finding_id)
