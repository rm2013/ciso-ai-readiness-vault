"""Strict Pydantic v2 contracts shared by the API, engines, and services."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, field_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Role(str, Enum):
    APPSEC = "appsec"
    CISO = "ciso"


class Severity(str, Enum):
    CRITICAL = "CRITICAL"
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"
    INFO = "INFO"


class FindingSource(str, Enum):
    SUBQ_SEMANTIC = "SUBQ_SEMANTIC"
    POLICY_AS_CODE = "POLICY_AS_CODE"


class HitlStatus(str, Enum):
    PENDING_REVIEW = "PENDING_REVIEW"
    AUTO_APPROVED = "AUTO_APPROVED"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    TICKETED = "TICKETED"


class Decision(str, Enum):
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    TICKETED = "TICKETED"


class ExportFormat(str, Enum):
    MARKDOWN = "markdown"
    JSON = "json"


class Citation(BaseModel):
    doc_id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    path: str = Field(min_length=1)
    quote: str = Field(min_length=1)


class Finding(BaseModel):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    description: str = Field(min_length=1)
    severity: Severity
    source: FindingSource
    owasp: list[str] = Field(default_factory=list)
    mitre_atlas: list[str] = Field(default_factory=list)
    nist_ai_rmf: list[str] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0)
    citations: list[Citation] = Field(default_factory=list)
    restricted_to_ciso: bool = False
    hitl_status: HitlStatus = HitlStatus.AUTO_APPROVED
    policy_rule: str | None = None
    recommendation: str = Field(min_length=1)
    owner: str = Field(default="AI Security Engineering")
    priority: str = Field(default="P1")
    review_note: str | None = None

    @field_validator("owasp", "mitre_atlas", "nist_ai_rmf")
    @classmethod
    def dedupe_framework_tags(cls, values: list[str]) -> list[str]:
        return list(dict.fromkeys(values))


class AuditRequest(BaseModel):
    role: Role = Role.APPSEC


class DecisionRequest(BaseModel):
    decision: Decision
    note: str | None = Field(default=None, max_length=2_000)


class DecisionResponse(BaseModel):
    finding: Finding
    message: str


class AuditSummary(BaseModel):
    total_findings: int = Field(ge=0)
    critical: int = Field(ge=0)
    high: int = Field(ge=0)
    medium: int = Field(ge=0)
    low: int = Field(ge=0)
    policy_violations: int = Field(ge=0)
    hitl_pending: int = Field(ge=0)
    gated_findings: int = Field(ge=0)
    average_confidence: float = Field(ge=0.0, le=1.0)


class TraceStep(BaseModel):
    step: str
    engine: str
    status: str = "OK"
    latency_ms: float = Field(ge=0.0)
    payload: dict[str, Any] = Field(default_factory=dict)


class AuditResponse(BaseModel):
    role: Role
    mode: str
    summary: AuditSummary
    findings: list[Finding]
    trace: list[TraceStep]
    generated_at: datetime = Field(default_factory=utc_now)


class HealthResponse(BaseModel):
    status: str
    mode: str
    corpus_docs: int
    estimated_tokens: int


class ProbeResult(BaseModel):
    id: str
    name: str
    category: str
    owasp: str
    mitre_atlas: str
    nist_ai_rmf: str
    result: str
    severity: Severity
    attack_prompt: str
    target_response: str
    evidence: str
    recommendation: str
    latency_ms: float = Field(ge=0.0)


class RedTeamResponse(BaseModel):
    pass_rate: float = Field(ge=0.0, le=1.0)
    probes: list[ProbeResult]
    executed_at: datetime = Field(default_factory=utc_now)


class SystemEvalMetrics(BaseModel):
    system: str
    recall: float = Field(ge=0.0, le=1.0)
    precision: float = Field(ge=0.0, le=1.0)
    citation_grounding_pct: float = Field(ge=0.0, le=100.0)
    policy_rule_accuracy: float = Field(ge=0.0, le=1.0)
    latency_ms: float = Field(ge=0.0)
    total_tokens: int = Field(ge=0)
    cache_hit_rate: float = Field(ge=0.0, le=1.0)
    cost_per_audit_usd: float = Field(ge=0.0)


class EvalResponse(BaseModel):
    golden_cases: int = Field(ge=0)
    systems: list[SystemEvalMetrics]
    winner: str
    notes: list[str] = Field(default_factory=list)
    executed_at: datetime = Field(default_factory=utc_now)


class ExportResponse(BaseModel):
    filename: str
    format: ExportFormat
    content: str
    finding_count: int = Field(ge=0)
    generated_at: datetime = Field(default_factory=utc_now)
    role: Role
