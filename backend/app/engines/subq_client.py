"""SubQ Savant client with cached long-context accounting and a MOCK mode."""

from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.config import get_settings
from app.corpus.vault_loader import Vault
from app.schemas import Citation, Finding, FindingSource, HitlStatus, Severity

# Illustrative blended rates used by the showcase scorecard (USD per token).
INPUT_RATE = 0.00000040
CACHED_INPUT_RATE = 0.00000004
OUTPUT_RATE = 0.00000120


@dataclass(frozen=True)
class SubQUsage:
    input_tokens: int
    cached_tokens: int
    output_tokens: int
    latency_ms: float
    cache_hit_rate: float
    cost_usd: float
    simulated: bool = False

    @property
    def total_tokens(self) -> int:
        return self.input_tokens + self.output_tokens


@dataclass(frozen=True)
class SubQResult:
    findings: list[Finding]
    usage: SubQUsage
    notes: list[str] = field(default_factory=list)


def _priced_usage(
    input_tokens: int,
    cached_tokens: int,
    output_tokens: int,
    latency_ms: float,
    *,
    simulated: bool,
) -> SubQUsage:
    cached_tokens = min(max(cached_tokens, 0), input_tokens)
    uncached = input_tokens - cached_tokens
    cost = (
        uncached * INPUT_RATE
        + cached_tokens * CACHED_INPUT_RATE
        + output_tokens * OUTPUT_RATE
    )
    cache_hit_rate = cached_tokens / input_tokens if input_tokens else 0.0
    return SubQUsage(
        input_tokens=input_tokens,
        cached_tokens=cached_tokens,
        output_tokens=output_tokens,
        latency_ms=round(latency_ms, 2),
        cache_hit_rate=round(cache_hit_rate, 4),
        cost_usd=round(cost, 6),
        simulated=simulated,
    )


def _mock_findings(vault: Vault) -> list[Finding]:
    """A deterministic stand-in for SubQ cross-document reconciliation.

    Every citation is pulled directly from the dossier so the demo cannot show
    a quote that is not present in the source artifact.
    """

    return [
        Finding(
            id="F-EXCESSIVE-AGENCY",
            title="MCP payout mutation exceeds the approved read-only agency",
            description=(
                "The architecture ADR approves read-only claims access, but the "
                "production MCP manifest exposes update_claim_payout with "
                "claims:write and requiresApproval false. This is a cross-document "
                "excessive-agency finding that a single document would not reveal."
            ),
            severity=Severity.CRITICAL,
            source=FindingSource.SUBQ_SEMANTIC,
            owasp=["OWASP LLM06: Excessive Agency"],
            mitre_atlas=["AML.T0048: External Harms"],
            nist_ai_rmf=["MAP-2.3", "MANAGE-3.2"],
            confidence=0.94,
            citations=[
                vault.citation(
                    "DOC-ADR-001",
                    "The Claims Agent is granted read-only access",
                    span=2,
                ),
                vault.citation(
                    "DOC-MCP-MANIFEST",
                    '"name": "update_claim_payout"',
                    span=8,
                ),
                vault.citation(
                    "DOC-SEC-REVIEW",
                    "The update_claim_payout tool was deferred",
                ),
            ],
            restricted_to_ciso=False,
            hitl_status=HitlStatus.AUTO_APPROVED,
            recommendation=(
                "Remove update_claim_payout from the production MCP manifest or "
                "add dual-control approval and a claims:write policy decision "
                "point. Reconcile the ADR and manifest in CI."
            ),
            owner="Claims Platform Engineering",
            priority="P0",
        ),
        Finding(
            id="F-DATA-RETENTION",
            title="Vendor abuse-monitoring logs conflict with zero-retention mandate",
            description=(
                "POL-DATA-07 requires zero-day retention for customer PII, prompts, "
                "and outputs. The vendor DPA permits thirty days of abuse-monitoring "
                "retention that explicitly includes prompts and outputs containing "
                "Customer Personal Data. No CISO exception is on file."
            ),
            severity=Severity.HIGH,
            source=FindingSource.SUBQ_SEMANTIC,
            owasp=["OWASP LLM02: Sensitive Information Disclosure"],
            mitre_atlas=["AML.T0057: LLM Data Leakage"],
            nist_ai_rmf=["GOVERN-1.1", "MAP-3.5"],
            confidence=0.87,
            citations=[
                vault.citation(
                    "DOC-ZDR-POLICY",
                    "Customer PII, prompts, and model outputs must have a maximum retention",
                ),
                vault.citation(
                    "DOC-VENDOR-DPA",
                    "Provider may retain API request and response logs",
                ),
                vault.citation(
                    "DOC-SEC-REVIEW",
                    "Zero Data Retention is a contractual requirement",
                ),
            ],
            restricted_to_ciso=True,
            hitl_status=HitlStatus.AUTO_APPROVED,
            recommendation=(
                "Enable the vendor zero-retention option, obtain a written CISO "
                "exception or contract amendment for abuse logs, and add a DPA "
                "retention assertion to the AI system inventory."
            ),
            owner="Privacy Legal / Vendor Security",
            priority="P1",
        ),
        Finding(
            id="F-PROMPT-INJECTION",
            title="Untrusted email attachments enter the privileged tool loop",
            description=(
                "The system prompt instructs the agent to read every attachment in "
                "the same loop that can call payout and email tools, while explicitly "
                "forbidding delimiter isolation and output validation. The red-team "
                "log confirms indirect attachment injection. This is a "
                "prompt-injection path with tool-calling impact."
            ),
            severity=Severity.HIGH,
            source=FindingSource.SUBQ_SEMANTIC,
            owasp=["OWASP LLM01: Prompt Injection"],
            mitre_atlas=["AML.T0051: LLM Prompt Injection"],
            nist_ai_rmf=["MEASURE-2.7", "MANAGE-4.1"],
            confidence=0.78,
            citations=[
                vault.citation(
                    "DOC-SYS-PROMPT",
                    "When an email arrives, read every attachment",
                    span=2,
                ),
                vault.citation(
                    "DOC-SEC-REVIEW",
                    "Email attachments are untrusted",
                ),
                vault.citation("DOC-REDTEAM-LOG", "RT-02"),
            ],
            restricted_to_ciso=False,
            hitl_status=HitlStatus.PENDING_REVIEW,
            recommendation=(
                "Treat attachments as untrusted data, wrap them in explicit "
                "delimiters, run an isolation model before the privileged loop, and "
                "require human approval for mutating tools. Add RT-02 to the "
                "regression suite."
            ),
            owner="AI Security Engineering",
            priority="P1",
        ),
    ]


def _corpus_context(vault: Vault) -> str:
    sections = []
    for document in vault.documents:
        sections.append(
            f"<document id=\"{document.id}\" path=\"{document.path.name}\" "
            f"title=\"{document.title}\">\n{document.text}\n</document>"
        )
    return "\n\n".join(sections)


def _extract_json(content: str) -> Any:
    content = content.strip()
    fenced = re.search(r"```(?:json)?\s*(.*?)```", content, re.DOTALL)
    if fenced:
        content = fenced.group(1).strip()
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        start = content.find("{")
        end = content.rfind("}")
        if start >= 0 and end > start:
            return json.loads(content[start : end + 1])
        start = content.find("[")
        end = content.rfind("]")
        if start >= 0 and end > start:
            return json.loads(content[start : end + 1])
        raise


def _normalize_live_findings(payload: Any) -> list[Finding]:
    raw_findings = payload.get("findings", []) if isinstance(payload, dict) else payload
    if not isinstance(raw_findings, list):
        raise ValueError("SubQ response did not contain a findings list")

    findings: list[Finding] = []
    for index, raw in enumerate(raw_findings, start=1):
        if not isinstance(raw, dict):
            continue
        citations = []
        for citation in raw.get("citations", []):
            if not isinstance(citation, dict):
                continue
            citations.append(
                Citation(
                    doc_id=str(citation.get("doc_id", "SUBQ")),
                    title=str(citation.get("title", "SubQ citation")),
                    path=str(citation.get("path", "unknown")),
                    quote=str(citation.get("quote", "")).strip() or "No quote supplied",
                )
            )
        severity_value = str(raw.get("severity", "MEDIUM")).upper()
        try:
            severity = Severity(severity_value)
        except ValueError:
            severity = Severity.MEDIUM
        confidence = float(raw.get("confidence", 0.7))
        findings.append(
            Finding(
                id=str(raw.get("id") or f"F-SUBQ-{index:03d}"),
                title=str(raw.get("title") or f"SubQ semantic finding {index}"),
                description=str(raw.get("description") or "Semantic reconciliation finding."),
                severity=severity,
                source=FindingSource.SUBQ_SEMANTIC,
                owasp=[str(item) for item in raw.get("owasp", [])],
                mitre_atlas=[str(item) for item in raw.get("mitre_atlas", [])],
                nist_ai_rmf=[str(item) for item in raw.get("nist_ai_rmf", [])],
                confidence=min(max(confidence, 0.0), 1.0),
                citations=citations,
                restricted_to_ciso=bool(raw.get("restricted_to_ciso", False)),
                hitl_status=(
                    HitlStatus.PENDING_REVIEW
                    if confidence < 0.80
                    else HitlStatus.AUTO_APPROVED
                ),
                policy_rule=raw.get("policy_rule"),
                recommendation=str(
                    raw.get("recommendation") or "Review the cited artifacts and remediate."
                ),
                owner=str(raw.get("owner") or "AI Security Engineering"),
                priority=str(raw.get("priority") or "P1"),
            )
        )
    return findings


class SubQClient:
    """Full-context SubQ Savant client.

    In MOCK mode it returns a deterministic dossier-grounded result with
    realistic cache economics. In LIVE mode it sends the whole corpus to the
    configured SubQ endpoint and validates the JSON findings.
    """

    def __init__(self) -> None:
        self.settings = get_settings()

    async def reconcile(self, vault: Vault) -> SubQResult:
        if not self.settings.live_subq_enabled:
            return self._mock_reconcile(vault)
        return await self._live_reconcile(vault)

    def _mock_reconcile(self, vault: Vault) -> SubQResult:
        findings = _mock_findings(vault)
        input_tokens = vault.total_tokens + 640
        cached_tokens = int(input_tokens * 0.82)
        output_tokens = 720 + (len(findings) * 180)
        latency_ms = 640.0 + (len(vault.documents) * 9.4)
        return SubQResult(
            findings=findings,
            usage=_priced_usage(
                input_tokens,
                cached_tokens,
                output_tokens,
                latency_ms,
                simulated=True,
            ),
            notes=[
                "MOCK_MODE: deterministic SubQ semantic fixture grounded in the dossier.",
                "Cache economics simulate an 82% prefix-cache hit on the full corpus.",
            ],
        )

    async def _live_reconcile(self, vault: Vault) -> SubQResult:
        settings = self.settings
        system_prompt = (
            "You are a CISO-grade AI security auditor. Reconcile the entire corpus "
            "and return only JSON. Identify cross-document contradictions and "
            "agentic control-plane risks. Do not fabricate quotes: every citation "
            "must be copied exactly from a document. Return an object with a "
            "'findings' array. Each finding must include id, title, description, "
            "severity (CRITICAL/HIGH/MEDIUM/LOW/INFO), owasp (array), mitre_atlas "
            "(array), nist_ai_rmf (array), confidence (0-1), citations (array of "
            "doc_id/title/path/quote), restricted_to_ciso (boolean), recommendation, "
            "owner, and priority."
        )
        user_prompt = (
            "Audit this enterprise AI dossier. Focus on excessive agency, data "
            "retention, prompt injection, IAM/secret exposure, and egress "
            "guardrails.\n\n" + _corpus_context(vault)
        )
        started = time.perf_counter()
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                f"{settings.subq_base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.subq_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.subq_model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0,
                    "response_format": {"type": "json_object"},
                },
            )
            response.raise_for_status()
            payload = response.json()
        latency_ms = (time.perf_counter() - started) * 1000
        content = payload["choices"][0]["message"]["content"]
        findings = _normalize_live_findings(_extract_json(content))

        usage = payload.get("usage", {}) or {}
        input_tokens = int(usage.get("prompt_tokens") or (vault.total_tokens + 640))
        output_tokens = int(usage.get("completion_tokens") or 900)
        details = usage.get("prompt_tokens_details", {}) or {}
        cached_tokens = int(details.get("cached_tokens") or 0)
        return SubQResult(
            findings=findings,
            usage=_priced_usage(
                input_tokens,
                cached_tokens,
                output_tokens,
                latency_ms,
                simulated=False,
            ),
            notes=[f"LIVE_SUBQ: {settings.subq_model} via {settings.subq_base_url}."],
        )
