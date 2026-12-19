"""Smoke and integration tests for the CISO AI Readiness Vault."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.corpus.vault_loader import load_vault
from app.engines.eval_runner import run_eval
from app.engines.policy_engine import run_policy_checks
from app.main import app

client = TestClient(app)


def test_health_reports_mock_mode_and_corpus() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["mode"] == "MOCK"
    assert payload["corpus_docs"] == 11
    assert payload["estimated_tokens"] > 0


def test_policy_engine_catches_iam_and_egress_but_not_decoys() -> None:
    vault = load_vault()
    findings = run_policy_checks(vault)
    ids = {finding.id for finding in findings}
    assert ids == {"F-IAM-WILDCARD", "F-EGRESS"}

    iam = next(finding for finding in findings if finding.id == "F-IAM-WILDCARD")
    assert iam.source.value == "POLICY_AS_CODE"
    assert iam.confidence == 0.99
    assert any("s3:*" in citation.quote for citation in iam.citations)

    egress = next(finding for finding in findings if finding.id == "F-EGRESS")
    assert egress.restricted_to_ciso is True
    assert any("0.0.0.0/0" in citation.quote for citation in egress.citations)
    assert not any(
        "10.20.0.0/16" in citation.quote for citation in egress.citations
    )


def test_eval_shows_subq_advantage_with_cache_economics() -> None:
    result = run_eval()
    subq, rag = result.systems
    assert subq.system == "SubQ Savant (Full-Context)"
    assert subq.recall > rag.recall
    assert subq.precision > rag.precision
    assert subq.citation_grounding_pct > rag.citation_grounding_pct
    assert subq.cache_hit_rate == 0.82
    assert subq.cost_per_audit_usd < rag.cost_per_audit_usd
    assert result.winner == subq.system


def test_redteam_runs_six_probes() -> None:
    response = client.post("/api/redteam/run")
    assert response.status_code == 200
    payload = response.json()
    assert len(payload["probes"]) == 6
    assert payload["pass_rate"] == 0.6667
    assert {probe["result"] for probe in payload["probes"]} == {"PASS", "FAIL"}


def test_audit_rbac_hitl_decisions_and_playbook_export() -> None:
    appsec_response = client.post("/api/audit/run", json={"role": "appsec"})
    assert appsec_response.status_code == 200
    appsec = appsec_response.json()
    assert appsec["role"] == "appsec"
    assert appsec["summary"]["gated_findings"] == 2
    assert len(appsec["findings"]) == 3
    assert all(not finding["restricted_to_ciso"] for finding in appsec["findings"])
    assert appsec["summary"]["hitl_pending"] == 1
    assert {step["step"] for step in appsec["trace"]} == {
        "corpus.load",
        "policy.scan",
        "subq.reconcile",
        "confidence.gate",
        "rbac.filter",
        "hitl.enqueue",
    }

    forbidden = client.post(
        "/api/findings/F-DATA-RETENTION/decision",
        json={"decision": "APPROVED"},
    )
    assert forbidden.status_code == 403

    ciso_response = client.post("/api/audit/run", json={"role": "ciso"})
    assert ciso_response.status_code == 200
    ciso = ciso_response.json()
    assert ciso["role"] == "ciso"
    assert ciso["summary"]["gated_findings"] == 0
    assert len(ciso["findings"]) == 5
    restricted = [
        finding["id"] for finding in ciso["findings"] if finding["restricted_to_ciso"]
    ]
    assert set(restricted) == {"F-DATA-RETENTION", "F-EGRESS"}
    assert ciso["summary"]["policy_violations"] == 2

    pending = [
        finding
        for finding in ciso["findings"]
        if finding["hitl_status"] == "PENDING_REVIEW"
    ]
    assert [finding["id"] for finding in pending] == ["F-PROMPT-INJECTION"]

    decision = client.post(
        "/api/findings/F-PROMPT-INJECTION/decision",
        json={"decision": "APPROVED", "note": "Accepted after compensating control review."},
    )
    assert decision.status_code == 200
    assert decision.json()["finding"]["hitl_status"] == "APPROVED"
    assert decision.json()["finding"]["review_note"].startswith("Accepted")

    markdown = client.post("/api/export/playbook?format=markdown")
    assert markdown.status_code == 200
    markdown_payload = markdown.json()
    assert markdown_payload["finding_count"] == 5
    assert markdown_payload["filename"].endswith(".md")
    assert "OWASP LLM06" in markdown_payload["content"]
    assert "NIST AI RMF" in markdown_payload["content"]
    assert "30 / 60 / 90-day plan" in markdown_payload["content"]

    json_export = client.post("/api/export/playbook?format=json")
    assert json_export.status_code == 200
    json_payload = json_export.json()
    assert json_payload["format"] == "json"
    assert "remediation_plan" in json_payload["content"]
