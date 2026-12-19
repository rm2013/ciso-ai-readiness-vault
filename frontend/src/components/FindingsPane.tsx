import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileText,
  Gauge,
  LockKeyhole,
  Quote,
  ShieldAlert,
  ShieldCheck,
  Swords,
  ThumbsDown,
  ThumbsUp,
  Ticket,
} from "lucide-react";
import type {
  AuditSummary,
  Decision,
  Finding,
  FindingSource,
  Severity,
} from "../types";

const severityStyles: Record<Severity, string> = {
  CRITICAL: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  HIGH: "border-orange-400/40 bg-orange-400/10 text-orange-300",
  MEDIUM: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  LOW: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  INFO: "border-slate-400/40 bg-slate-400/10 text-slate-300",
};

const sourceStyles: Record<FindingSource, string> = {
  SUBQ_SEMANTIC: "border-violet-400/40 bg-violet-400/10 text-violet-300",
  POLICY_AS_CODE: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
};

const hitlStyles: Record<string, string> = {
  PENDING_REVIEW: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  AUTO_APPROVED: "border-slate-500/40 bg-slate-500/10 text-slate-300",
  APPROVED: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  REJECTED: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  TICKETED: "border-sky-400/40 bg-sky-400/10 text-sky-300",
};

interface KpiStripProps {
  summary: AuditSummary | null;
  redTeamPassRate: number | null;
}

export function KpiStrip({ summary, redTeamPassRate }: KpiStripProps) {
  const cards = [
    {
      label: "Critical Findings",
      value: summary?.critical ?? "–",
      detail: summary ? `${summary.total_findings} visible total` : "Awaiting audit",
      icon: ShieldAlert,
      tone: "text-rose-300",
      ring: "border-rose-400/20 bg-rose-400/5",
    },
    {
      label: "Policy-Code Violations",
      value: summary?.policy_violations ?? "–",
      detail: "Deterministic Python checks",
      icon: Gauge,
      tone: "text-emerald-300",
      ring: "border-emerald-400/20 bg-emerald-400/5",
    },
    {
      label: "HITL Pending",
      value: summary?.hitl_pending ?? "–",
      detail: "Confidence below 80%",
      icon: AlertTriangle,
      tone: "text-amber-300",
      ring: "border-amber-400/20 bg-amber-400/5",
    },
    {
      label: "Red-Team Pass Rate",
      value: redTeamPassRate === null ? "–" : `${Math.round(redTeamPassRate * 100)}%`,
      detail: "6 OWASP-aligned probes",
      icon: Swords,
      tone: "text-cyan-300",
      ring: "border-cyan-400/20 bg-cyan-400/5",
    },
  ];

  return (
    <div className="border-b border-slate-800/80 px-4 py-4">
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`rounded-lg border p-3 ${card.ring}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {card.label}
                </p>
                <Icon className={`h-4 w-4 ${card.tone}`} />
              </div>
              <p className={`mono mt-2 text-2xl font-bold leading-none ${card.tone}`}>
                {card.value}
              </p>
              <p className="mt-1.5 truncate text-[10px] text-slate-500">{card.detail}</p>
            </div>
          );
        })}
      </div>
      {summary && summary.gated_findings > 0 ? (
        <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 text-[11px] text-cyan-200">
          <LockKeyhole className="h-3.5 w-3.5" />
          <span>
            RBAC gate active: {summary.gated_findings} executive finding
            {summary.gated_findings === 1 ? "" : "s"} hidden. Switch to CISO / Security Lead
            to review.
          </span>
        </div>
      ) : null}
    </div>
  );
}

interface FindingCardProps {
  finding: Finding;
  decisionBusy: boolean;
  onDecision: (findingId: string, decision: Decision, note?: string) => void;
}

function FindingCard({ finding, decisionBusy, onDecision }: FindingCardProps) {
  const [openCitations, setOpenCitations] = useState<Set<number>>(new Set());
  const [note, setNote] = useState("");

  const toggleCitation = (index: number) => {
    setOpenCitations((current) => {
      const next = new Set(current);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const actionable =
    finding.hitl_status === "PENDING_REVIEW" || finding.hitl_status === "AUTO_APPROVED";
  const confidencePct = Math.round(finding.confidence * 100);

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/55 p-4 transition hover:border-slate-700">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider ${severityStyles[finding.severity]}`}
        >
          {finding.severity}
        </span>
        <span
          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${sourceStyles[finding.source]}`}
        >
          {finding.source === "SUBQ_SEMANTIC" ? "SubQ Semantic" : "Policy-as-Code"}
        </span>
        <span className="mono rounded-md border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-[10px] text-slate-400">
          {finding.id}
        </span>
        {finding.restricted_to_ciso ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
            <LockKeyhole className="h-3 w-3" />
            CISO ONLY
          </span>
        ) : null}
        <span
          className={`ml-auto rounded-md border px-2 py-0.5 text-[10px] font-semibold ${hitlStyles[finding.hitl_status] ?? hitlStyles.AUTO_APPROVED}`}
        >
          {finding.hitl_status.replace("_", " ")}
        </span>
      </div>

      <h3 className="mt-3 text-sm font-semibold leading-snug text-slate-100">
        {finding.title}
      </h3>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{finding.description}</p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {finding.owasp.map((tag) => (
          <span
            key={tag}
            className="rounded border border-rose-400/20 bg-rose-400/5 px-1.5 py-0.5 text-[10px] text-rose-200"
          >
            {tag}
          </span>
        ))}
        {finding.mitre_atlas.map((tag) => (
          <span
            key={tag}
            className="rounded border border-violet-400/20 bg-violet-400/5 px-1.5 py-0.5 text-[10px] text-violet-200"
          >
            {tag}
          </span>
        ))}
        {finding.nist_ai_rmf.map((tag) => (
          <span
            key={tag}
            className="rounded border border-sky-400/20 bg-sky-400/5 px-1.5 py-0.5 text-[10px] text-sky-200"
          >
            NIST {tag}
          </span>
        ))}
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[10px] text-slate-500">
          <span>Confidence</span>
          <span className="mono text-slate-300">{confidencePct}%</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full ${confidencePct >= 80 ? "bg-emerald-400" : "bg-amber-400"}`}
            style={{ width: `${confidencePct}%` }}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
        <span>Owner: {finding.owner}</span>
        <span className="text-slate-700">|</span>
        <span>Priority: {finding.priority}</span>
        {finding.policy_rule ? (
          <>
            <span className="text-slate-700">|</span>
            <span className="mono text-emerald-300/80">{finding.policy_rule}</span>
          </>
        ) : null}
      </div>

      <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/40 p-2.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          <Quote className="h-3 w-3" />
          Exact source citations ({finding.citations.length})
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {finding.citations.map((citation, index) => (
            <button
              key={`${citation.doc_id}-${index}`}
              type="button"
              onClick={() => toggleCitation(index)}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800/60 px-2 py-1 text-[10px] text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-200"
            >
              <FileText className="h-3 w-3" />
              {citation.path}
              <ChevronDown
                className={`h-3 w-3 transition ${openCitations.has(index) ? "rotate-180" : ""}`}
              />
            </button>
          ))}
        </div>
        {finding.citations.map((citation, index) =>
          openCitations.has(index) ? (
            <div
              key={`quote-${citation.doc_id}-${index}`}
              className="mt-2 rounded-md border border-slate-800 bg-slate-950/80 p-2.5"
            >
              <p className="text-[10px] font-semibold text-slate-400">
                {citation.title}
                <span className="mono ml-1 text-slate-600">({citation.doc_id})</span>
              </p>
              <pre className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-slate-300">
                {citation.quote}
              </pre>
            </div>
          ) : null,
        )}
      </div>

      {actionable ? (
        <div className="mt-3 space-y-2">
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional reviewer note..."
            className="w-full rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-[11px] text-slate-200 placeholder:text-slate-600 focus:border-cyan-400/50 focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={decisionBusy}
              onClick={() => onDecision(finding.id, "APPROVED", note)}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-[10px] font-semibold text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-50"
            >
              <ThumbsUp className="h-3 w-3" />
              Approve
            </button>
            <button
              type="button"
              disabled={decisionBusy}
              onClick={() => onDecision(finding.id, "REJECTED", note)}
              className="inline-flex items-center gap-1 rounded-md border border-rose-400/30 bg-rose-400/10 px-2 py-1 text-[10px] font-semibold text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-50"
            >
              <ThumbsDown className="h-3 w-3" />
              Reject
            </button>
            <button
              type="button"
              disabled={decisionBusy}
              onClick={() => onDecision(finding.id, "TICKETED", note)}
              className="inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-400/10 px-2 py-1 text-[10px] font-semibold text-sky-200 transition hover:bg-sky-400/20 disabled:opacity-50"
            >
              <Ticket className="h-3 w-3" />
              Create Ticket
            </button>
          </div>
        </div>
      ) : finding.review_note ? (
        <p className="mt-3 rounded-lg border border-slate-800 bg-slate-950/50 px-2.5 py-2 text-[10px] text-slate-400">
          Reviewer note: {finding.review_note}
        </p>
      ) : null}
    </article>
  );
}

interface FindingsPaneProps {
  findings: Finding[];
  mode: "all" | "hitl";
  decisionBusyId: string | null;
  onDecision: (findingId: string, decision: Decision, note?: string) => void;
}

export default function FindingsPane({
  findings,
  mode,
  decisionBusyId,
  onDecision,
}: FindingsPaneProps) {
  const [severity, setSeverity] = useState<Severity | "ALL">("ALL");
  const [source, setSource] = useState<FindingSource | "ALL">("ALL");

  const filtered = useMemo(() => {
    return findings.filter((finding) => {
      if (mode === "hitl" && finding.hitl_status !== "PENDING_REVIEW") {
        return false;
      }
      if (severity !== "ALL" && finding.severity !== severity) {
        return false;
      }
      if (source !== "ALL" && finding.source !== source) {
        return false;
      }
      return true;
    });
  }, [findings, mode, severity, source]);

  const severities: Array<Severity | "ALL"> = [
    "ALL",
    "CRITICAL",
    "HIGH",
    "MEDIUM",
    "LOW",
  ];
  const sources: Array<FindingSource | "ALL"> = [
    "ALL",
    "SUBQ_SEMANTIC",
    "POLICY_AS_CODE",
  ];

  return (
    <div className="p-4">
      <div className="mb-3 flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-950/40 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Severity
          </span>
          {severities.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSeverity(item)}
              className={`rounded px-2 py-0.5 text-[10px] font-semibold transition ${
                severity === item
                  ? "bg-slate-700 text-slate-100"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {item === "ALL" ? "All" : item}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Source
          </span>
          {sources.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSource(item)}
              className={`rounded px-2 py-0.5 text-[10px] font-semibold transition ${
                source === item
                  ? "bg-slate-700 text-slate-100"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {item === "ALL"
                ? "All"
                : item === "SUBQ_SEMANTIC"
                  ? "SubQ Semantic"
                  : "Policy-as-Code"}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {filtered.length ? (
          filtered.map((finding) => (
            <FindingCard
              key={finding.id}
              finding={finding}
              decisionBusy={decisionBusyId === finding.id}
              onDecision={onDecision}
            />
          ))
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 py-12 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-400/70" />
            <p className="mt-3 text-sm font-semibold text-slate-300">
              {mode === "hitl" ? "HITL queue is clear" : "No findings match the filters"}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              {mode === "hitl"
                ? "Every finding is either auto-approved or already reviewed."
                : "Adjust severity or source filters, or run a fresh audit."}
            </p>
          </div>
        )}
      </div>

      {mode === "hitl" && filtered.length ? (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-[10px] text-amber-200">
          <ShieldCheck className="h-3.5 w-3.5" />
          Low-confidence items require a human decision before they enter the
          approved remediation playbook.
        </div>
      ) : null}
    </div>
  );
}
