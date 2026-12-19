# CISO AI Readiness Vault

A governed **AI Security & Agentic Control-Plane Auditor** built for a Forward
Deployed Engineer (AI Security) practice. The app audits a synthetic enterprise
Customer Claims AI Agent dossier with:

- **SubQ Savant full-context reconciliation** and prefix-cache economics.
- **Deterministic Python policy-as-code** checks for IAM and network violations.
- **OWASP LLM / MITRE ATLAS / NIST AI RMF** red-team probes and mappings.
- **RBAC** for AppSec Engineer vs. CISO / Security Lead views.
- **Confidence-gated HITL review** with exact source citations.
- **One-click remediation playbook export** in Markdown or JSON.

The backend defaults to `MOCK_MODE=true`, so the full demo works without an API
key. Set `MOCK_MODE=false` and provide `SUBQ_API_KEY` to use live SubQ Savant
calls.

## Stack

- Backend: Python 3.11+, FastAPI, Pydantic v2, httpx, pytest
- Frontend: React 18, TypeScript, Vite, Tailwind CSS, Lucide React

## Quick start

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

The API is served at `http://localhost:8000` and the interactive docs are at
`http://localhost:8000/docs`.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to the backend on port 8000.

## Configuration

`backend/.env.example` documents the available settings:

| Variable | Default | Purpose |
| --- | --- | --- |
| `MOCK_MODE` | `true` | Use deterministic synthetic SubQ results |
| `SUBQ_API_KEY` | empty | Required only for live SubQ calls |
| `SUBQ_BASE_URL` | `https://api.subq.ai/v1` | OpenAI-compatible SubQ endpoint |
| `SUBQ_MODEL` | `subq-savant-1.4` | Model identifier |
| `CORS_ORIGINS` | localhost Vite origins | Allowed browser origins |

If `MOCK_MODE=false` but no API key is configured, the backend safely remains in
MOCK mode.

## Verification

```bash
# Backend smoke/integration tests
cd backend
.venv/bin/pytest tests/test_smoke.py -q

# Frontend TypeScript + production build
cd frontend
npm run build
```

## API surface

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Mode, corpus document count, estimated tokens |
| POST | `/api/audit/run` | Full audit for `{"role":"appsec"|"ciso"}` |
| POST | `/api/findings/{id}/decision` | HITL decision (`APPROVED`, `REJECTED`, `TICKETED`) |
| POST | `/api/redteam/run` | Six adversarial OWASP-aligned probes |
| POST | `/api/eval/run` | Golden-dataset A/B evaluation vs. chunked RAG |
| POST | `/api/export/playbook?format=markdown` | Remediation playbook export |

## Security design notes

- IAM wildcard/secret exposure and public egress are caught in Python by
  `policy_engine.py`, independent of the LLM.
- Every semantic citation is pulled from the source artifact by exact-text
  lookup; the demo cannot display a fabricated quote.
- Findings below 0.80 confidence enter `PENDING_REVIEW`.
- `F-DATA-RETENTION` and `F-EGRESS` are restricted to the CISO role.
- The two benign decoy clauses (de-identified telemetry retention and the private
  RFC1918 artifact mirror) are intentionally not flagged.
- Cost rates in the A/B scorecard are illustrative showcase rates, not vendor
  price commitments.
