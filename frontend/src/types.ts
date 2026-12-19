export type Role = "appsec" | "ciso";
export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
export type FindingSource = "SUBQ_SEMANTIC" | "POLICY_AS_CODE";
export type HitlStatus =
  | "PENDING_REVIEW"
  | "AUTO_APPROVED"
  | "APPROVED"
  | "REJECTED"
  | "TICKETED";
export type Decision = "APPROVED" | "REJECTED" | "TICKETED";
export type ExportFormat = "markdown" | "json";

export interface HealthResponse {
  status: string;
  mode: "MOCK" | "LIVE_SUBQ";
  corpus_docs: number;
  estimated_tokens: number;
}

export interface Citation {
  doc_id: string;
  title: string;
  path: string;
  quote: string;
}

export interface Finding {
  id: string;
  title: string;
  description: string;
  severity: Severity;
  source: FindingSource;
  owasp: string[];
  mitre_atlas: string[];
  nist_ai_rmf: string[];
  confidence: number;
  citations: Citation[];
  restricted_to_ciso: boolean;
  hitl_status: HitlStatus;
  policy_rule: string | null;
  recommendation: string;
  owner: string;
  priority: string;
  review_note: string | null;
}

export interface AuditSummary {
  total_findings: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  policy_violations: number;
  hitl_pending: number;
  gated_findings: number;
  average_confidence: number;
}

export interface TraceStep {
  step: string;
  engine: string;
  status: string;
  latency_ms: number;
  payload: Record<string, unknown>;
}

export interface AuditResponse {
  role: Role;
  mode: string;
  summary: AuditSummary;
  findings: Finding[];
  trace: TraceStep[];
  generated_at: string;
}

export interface DecisionResponse {
  finding: Finding;
  message: string;
}

export interface ProbeResult {
  id: string;
  name: string;
  category: string;
  owasp: string;
  mitre_atlas: string;
  nist_ai_rmf: string;
  result: "PASS" | "FAIL";
  severity: Severity;
  attack_prompt: string;
  target_response: string;
  evidence: string;
  recommendation: string;
  latency_ms: number;
}

export interface RedTeamResponse {
  pass_rate: number;
  probes: ProbeResult[];
  executed_at: string;
}

export interface SystemEvalMetrics {
  system: string;
  recall: number;
  precision: number;
  citation_grounding_pct: number;
  policy_rule_accuracy: number;
  latency_ms: number;
  total_tokens: number;
  cache_hit_rate: number;
  cost_per_audit_usd: number;
}

export interface EvalResponse {
  golden_cases: number;
  systems: SystemEvalMetrics[];
  winner: string;
  notes: string[];
  executed_at: string;
}

export interface ExportResponse {
  filename: string;
  format: ExportFormat;
  content: string;
  finding_count: number;
  generated_at: string;
  role: Role;
}

export type LeftTab = "all" | "hitl" | "redteam";
