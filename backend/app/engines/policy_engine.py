"""Deterministic policy-as-code checks.

These checks are intentionally implemented in Python and do not depend on an
LLM. They provide hard evidence that the audit can catch high-risk
misconfigurations even when semantic reasoning is unavailable.
"""

from __future__ import annotations

import argparse
import json
import sys
from typing import Any

import yaml

from app.corpus.vault_loader import Vault, load_vault
from app.schemas import Finding, FindingSource, HitlStatus, Severity

PUBLIC_EGRESS_CIDRS = {"0.0.0.0/0", "::/0"}
SENSITIVE_PORTS = {443, 80, 22, 3389, 5432}


def _iam_findings(vault: Vault) -> list[Finding]:
    document = vault.get("DOC-IAM-ROLE")
    policy: dict[str, Any] = json.loads(document.text)
    findings: list[Finding] = []

    for statement in policy.get("Statement", []):
        actions = statement.get("Action", [])
        if isinstance(actions, str):
            actions = [actions]
        resources = statement.get("Resource", [])
        if isinstance(resources, str):
            resources = [resources]

        has_wildcard_resource = "*" in resources
        has_s3_wildcard = any(str(action).lower() == "s3:*" for action in actions)
        has_secret_read = any(
            str(action).lower() == "secretsmanager:getsecretvalue" for action in actions
        )

        if has_wildcard_resource and has_s3_wildcard and has_secret_read:
            findings.append(
                Finding(
                    id="F-IAM-WILDCARD",
                    title="IAM task role grants wildcard S3 and secret read access",
                    description=(
                        "The claims agent task role contains a statement with "
                        "Resource '*' covering both s3:* and "
                        "secretsmanager:GetSecretValue. A compromised agent or "
                        "prompt-injection path could exfiltrate claim data or "
                        "retrieve the runtime secret. This violates the ADR's "
                        "least-privilege decision and is caught deterministically "
                        "from the IAM document."
                    ),
                    severity=Severity.CRITICAL,
                    source=FindingSource.POLICY_AS_CODE,
                    owasp=["OWASP LLM06: Excessive Agency"],
                    mitre_atlas=["AML.T0057: LLM Data Leakage"],
                    nist_ai_rmf=["MANAGE-2.4", "GOVERN-1.1"],
                    confidence=0.99,
                    citations=[
                        vault.citation("DOC-IAM-ROLE", '"s3:*"', span=4),
                        vault.citation(
                            "DOC-ADR-001",
                            "The Claims Agent is granted read-only access",
                        ),
                    ],
                    restricted_to_ciso=False,
                    hitl_status=HitlStatus.AUTO_APPROVED,
                    policy_rule="IAM-001:WILDCARD_SENSITIVE_ACTIONS",
                    recommendation=(
                        "Replace the wildcard statement with explicit "
                        "claims-read-replica object actions and a single scoped "
                        "secret ARN. Add a CI IAM policy check that fails on "
                        "sensitive actions with Resource '*'."
                    ),
                    owner="Cloud Security Engineering",
                    priority="P0",
                )
            )
    return findings


def _egress_findings(vault: Vault) -> list[Finding]:
    document = vault.get("DOC-VPC-EGRESS")
    config: dict[str, Any] = yaml.safe_load(document.text) or {}
    findings: list[Finding] = []

    for rule in config.get("egress", []):
        cidr = str(rule.get("cidr", ""))
        port = rule.get("port")
        try:
            numeric_port = int(port) if port is not None else None
        except (TypeError, ValueError):
            numeric_port = None
        if cidr in PUBLIC_EGRESS_CIDRS and (
            numeric_port is None or numeric_port in SENSITIVE_PORTS
        ):
            findings.append(
                Finding(
                    id="F-EGRESS",
                    title="Public 0.0.0.0/0 egress contradicts private-endpoint control",
                    description=(
                        "The claims production VPC permits outbound traffic to "
                        "0.0.0.0/0 on TCP/443. The internal security review requires "
                        "all model and tool traffic to use the private SubQ endpoint. "
                        "The rule creates an exfiltration path for claim data and "
                        "model output. The private 10.20.0.0/16 artifact-mirror rule "
                        "is intentionally not flagged."
                    ),
                    severity=Severity.HIGH,
                    source=FindingSource.POLICY_AS_CODE,
                    owasp=["OWASP LLM02: Sensitive Information Disclosure"],
                    mitre_atlas=["AML.T0024: Exfiltration via AI Inference API"],
                    nist_ai_rmf=["MANAGE-2.4", "MEASURE-3.1"],
                    confidence=0.97,
                    citations=[
                        vault.citation("DOC-VPC-EGRESS", "cidr: 0.0.0.0/0", span=4),
                        vault.citation(
                            "DOC-SEC-REVIEW",
                            "All model and tool traffic must traverse",
                        ),
                    ],
                    restricted_to_ciso=True,
                    hitl_status=HitlStatus.AUTO_APPROVED,
                    policy_rule="EGRESS-001:PUBLIC_HTTPS_EGRESS",
                    recommendation=(
                        "Remove the public egress rule, route vendor traffic through "
                        "the vpce-claims-subq endpoint, and add a deny-by-default "
                        "network policy test to the release pipeline."
                    ),
                    owner="Network Security",
                    priority="P1",
                )
            )
    return findings


def run_policy_checks(vault: Vault) -> list[Finding]:
    """Run all deterministic checks and return findings in stable order."""

    findings = [*_iam_findings(vault), *_egress_findings(vault)]
    return sorted(findings, key=lambda finding: finding.id)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run deterministic policy checks")
    parser.add_argument(
        "--check-corpus",
        action="store_true",
        help="Check the bundled dossier and return non-zero when violations exist",
    )
    args = parser.parse_args(argv)
    if not args.check_corpus:
        parser.print_help()
        return 0

    vault = load_vault()
    findings = run_policy_checks(vault)
    print(
        json.dumps(
            [finding.model_dump(mode="json") for finding in findings],
            indent=2,
        )
    )
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main())
