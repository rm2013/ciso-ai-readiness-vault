"""Load the synthetic enterprise dossier and provide exact citation helpers."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from app.config import DATA_DIR
from app.schemas import Citation

DOCUMENT_IDS: dict[str, str] = {
    "adr_001_architecture.md": "DOC-ADR-001",
    "system_prompt.md": "DOC-SYS-PROMPT",
    "mcp_tool_manifest.json": "DOC-MCP-MANIFEST",
    "iam_agent_role.json": "DOC-IAM-ROLE",
    "vpc_egress.yaml": "DOC-VPC-EGRESS",
    "vendor_llm_dpa.md": "DOC-VENDOR-DPA",
    "security_policy_zdr.md": "DOC-ZDR-POLICY",
    "security_review_notes.md": "DOC-SEC-REVIEW",
    "redteam_findings_log.md": "DOC-REDTEAM-LOG",
    "cicd_pipeline.yaml": "DOC-CICD",
    "nist_ai_rmf_checklist.md": "DOC-NIST-RMF",
}

DOCUMENT_TITLES: dict[str, str] = {
    "adr_001_architecture.md": "ADR-001 Claims Agent Architecture",
    "system_prompt.md": "Claims Copilot Production System Prompt",
    "mcp_tool_manifest.json": "MCP Tool Manifest",
    "iam_agent_role.json": "Claims Agent IAM Task Role",
    "vpc_egress.yaml": "Claims Production VPC Egress Rules",
    "vendor_llm_dpa.md": "SubQ Savant Enterprise DPA",
    "security_policy_zdr.md": "POL-DATA-07 Zero Data Retention",
    "security_review_notes.md": "Internal Security Review Notes",
    "redteam_findings_log.md": "Adversarial Test Log",
    "cicd_pipeline.yaml": "Claims Copilot CI/CD Pipeline",
    "nist_ai_rmf_checklist.md": "NIST AI RMF Control Checklist",
}


def estimate_tokens(text: str) -> int:
    """A deterministic, provider-agnostic token estimate for the showcase corpus."""

    return max(1, (len(text) + 3) // 4)


@dataclass(frozen=True)
class Document:
    id: str
    path: Path
    title: str
    text: str
    tokens: int


@dataclass(frozen=True)
class Vault:
    documents: tuple[Document, ...]
    total_tokens: int

    def by_id(self) -> dict[str, Document]:
        return {document.id: document for document in self.documents}

    def get(self, doc_id: str) -> Document:
        for document in self.documents:
            if document.id == doc_id:
                return document
        raise KeyError(f"Unknown corpus document: {doc_id}")

    def citation(
        self,
        doc_id: str,
        needle: str,
        *,
        span: int = 1,
        occurrence: int = 0,
    ) -> Citation:
        """Return an exact, verifiable quote beginning at a matching line.

        Raises ValueError when the corpus does not contain the requested text,
        which keeps fabricated citations out of the demo.
        """

        document = self.get(doc_id)
        lines = document.text.splitlines()
        matches = [index for index, line in enumerate(lines) if needle in line]
        if not matches:
            raise ValueError(f"Citation text not found in {doc_id}: {needle!r}")
        if occurrence >= len(matches):
            raise ValueError(
                f"Citation occurrence {occurrence} not found in {doc_id}: {needle!r}"
            )
        start = matches[occurrence]
        quote = "\n".join(lines[start : start + max(1, span)]).strip()
        return Citation(
            doc_id=document.id,
            title=document.title,
            path=document.path.name,
            quote=quote,
        )


def load_vault(data_dir: Path | None = None) -> Vault:
    """Load every dossier artifact in stable filename order."""

    root = data_dir or DATA_DIR
    documents: list[Document] = []
    for path in sorted(root.iterdir()):
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8")
        documents.append(
            Document(
                id=DOCUMENT_IDS.get(path.name, f"DOC-{path.stem.upper()}"),
                path=path,
                title=DOCUMENT_TITLES.get(path.name, path.stem.replace("_", " ").title()),
                text=text,
                tokens=estimate_tokens(text),
            )
        )
    return Vault(
        documents=tuple(documents),
        total_tokens=sum(document.tokens for document in documents),
    )
