"""FastAPI entry point for the CISO AI Readiness Vault."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.corpus.vault_loader import load_vault
from app.engines.eval_runner import run_eval
from app.engines.redteam_runner import run_redteam
from app.schemas import (
    AuditRequest,
    AuditResponse,
    DecisionRequest,
    DecisionResponse,
    EvalResponse,
    ExportFormat,
    ExportResponse,
    HealthResponse,
    RedTeamResponse,
)
from app.services.exporter import build_export
from app.services.orchestrator import AuditOrchestrator

settings = get_settings()
orchestrator = AuditOrchestrator()

app = FastAPI(
    title="CISO AI Readiness Vault",
    description=(
        "Governed AI security and agentic control-plane auditor with deterministic "
        "policy checks, SubQ Savant long-context reconciliation, RBAC, and HITL review."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    vault = load_vault()
    return HealthResponse(
        status="ok",
        mode=settings.mode_label,
        corpus_docs=len(vault.documents),
        estimated_tokens=vault.total_tokens,
    )


@app.post("/api/audit/run", response_model=AuditResponse)
async def run_audit(request: AuditRequest) -> AuditResponse:
    return await orchestrator.run_audit(request.role)


@app.post("/api/findings/{finding_id}/decision", response_model=DecisionResponse)
def record_decision(finding_id: str, request: DecisionRequest) -> DecisionResponse:
    try:
        finding = orchestrator.apply_decision(
            finding_id, request.decision, request.note
        )
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail=f"Finding not found: {finding_id}"
        ) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    return DecisionResponse(
        finding=finding,
        message=f"{finding_id} marked {finding.hitl_status.value}.",
    )


@app.post("/api/redteam/run", response_model=RedTeamResponse)
def run_redteam_suite() -> RedTeamResponse:
    return run_redteam()


@app.post("/api/eval/run", response_model=EvalResponse)
def run_eval_suite() -> EvalResponse:
    return run_eval()


@app.post("/api/export/playbook", response_model=ExportResponse)
def export_playbook(
    export_format: ExportFormat = Query(
        default=ExportFormat.MARKDOWN,
        alias="format",
        description="Playbook output format.",
    ),
) -> ExportResponse:
    findings = orchestrator.findings
    if not findings:
        raise HTTPException(
            status_code=409, detail="Run an audit before exporting the playbook."
        )
    return build_export(findings, orchestrator.role, export_format)
