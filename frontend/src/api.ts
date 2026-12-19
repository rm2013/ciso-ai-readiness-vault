import type {
  AuditResponse,
  Decision,
  DecisionResponse,
  EvalResponse,
  ExportFormat,
  ExportResponse,
  HealthResponse,
  RedTeamResponse,
  Role,
} from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let detail = `${response.status} ${response.statusText}`;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) {
        detail = payload.detail;
      }
    } catch {
      // Keep the HTTP status text when the body is not JSON.
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/api/health");
}

export function runAudit(role: Role): Promise<AuditResponse> {
  return request<AuditResponse>("/api/audit/run", {
    method: "POST",
    body: JSON.stringify({ role }),
  });
}

export function recordDecision(
  findingId: string,
  decision: Decision,
  note?: string,
): Promise<DecisionResponse> {
  return request<DecisionResponse>(`/api/findings/${encodeURIComponent(findingId)}/decision`, {
    method: "POST",
    body: JSON.stringify({ decision, note: note?.trim() || null }),
  });
}

export function runRedTeam(): Promise<RedTeamResponse> {
  return request<RedTeamResponse>("/api/redteam/run", { method: "POST" });
}

export function runEval(): Promise<EvalResponse> {
  return request<EvalResponse>("/api/eval/run", { method: "POST" });
}

export function exportPlaybook(format: ExportFormat = "markdown"): Promise<ExportResponse> {
  return request<ExportResponse>(`/api/export/playbook?format=${format}`, {
    method: "POST",
  });
}
