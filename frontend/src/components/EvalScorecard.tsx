import { GitCompareArrows, Sparkles, Trophy } from "lucide-react";
import type { EvalResponse, SystemEvalMetrics } from "../types";

type NumericMetricKey =
  | "recall"
  | "precision"
  | "citation_grounding_pct"
  | "policy_rule_accuracy"
  | "latency_ms"
  | "total_tokens"
  | "cache_hit_rate"
  | "cost_per_audit_usd";

interface MetricDefinition {
  key: NumericMetricKey;
  label: string;
  format: (value: number) => string;
  higherIsBetter: boolean;
  hint: string;
}

const integer = new Intl.NumberFormat("en-US");

const METRICS: MetricDefinition[] = [
  {
    key: "recall",
    label: "Recall",
    format: (value) => `${(value * 100).toFixed(0)}%`,
    higherIsBetter: true,
    hint: "Golden vulnerabilities found",
  },
  {
    key: "precision",
    label: "Precision",
    format: (value) => `${(value * 100).toFixed(0)}%`,
    higherIsBetter: true,
    hint: "Signal vs false positives",
  },
  {
    key: "citation_grounding_pct",
    label: "Citation grounding",
    format: (value) => `${value.toFixed(1)}%`,
    higherIsBetter: true,
    hint: "Quotes verifiable in corpus",
  },
  {
    key: "policy_rule_accuracy",
    label: "Policy rule accuracy",
    format: (value) => `${(value * 100).toFixed(0)}%`,
    higherIsBetter: true,
    hint: "Deterministic control match",
  },
  {
    key: "latency_ms",
    label: "Latency",
    format: (value) => `${integer.format(Math.round(value))} ms`,
    higherIsBetter: false,
    hint: "End-to-end audit time",
  },
  {
    key: "total_tokens",
    label: "Total tokens",
    format: (value) => integer.format(value),
    higherIsBetter: false,
    hint: "Context + completion",
  },
  {
    key: "cache_hit_rate",
    label: "Cache hit rate",
    format: (value) => `${(value * 100).toFixed(0)}%`,
    higherIsBetter: true,
    hint: "Prefix-cache economics",
  },
  {
    key: "cost_per_audit_usd",
    label: "Cost / audit",
    format: (value) => `$${value.toFixed(4)}`,
    higherIsBetter: false,
    hint: "Blended token cost",
  },
];

function barWidth(
  metric: MetricDefinition,
  value: number,
  values: [number, number],
): number {
  const max = Math.max(...values);
  const min = Math.min(...values);
  if (metric.higherIsBetter) {
    return max > 0 ? Math.max(6, (value / max) * 100) : 0;
  }
  return value > 0 ? Math.max(6, Math.min(100, (min / value) * 100)) : 100;
}

function MetricRow({
  metric,
  subq,
  rag,
}: {
  metric: MetricDefinition;
  subq: SystemEvalMetrics;
  rag: SystemEvalMetrics;
}) {
  const subqValue = subq[metric.key];
  const ragValue = rag[metric.key];
  const values: [number, number] = [subqValue, ragValue];
  const subqWins = metric.higherIsBetter ? subqValue > ragValue : subqValue < ragValue;

  return (
    <div className="rounded-lg border border-slate-800/70 bg-slate-950/35 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold text-slate-300">{metric.label}</p>
          <p className="text-[9px] text-slate-600">{metric.hint}</p>
        </div>
        <div className="flex items-center gap-3 text-right">
          <span
            className={`mono text-[10px] font-bold ${subqWins ? "text-cyan-300" : "text-slate-400"}`}
          >
            {metric.format(subqValue)}
          </span>
          <span
            className={`mono text-[10px] font-bold ${!subqWins ? "text-amber-300" : "text-slate-400"}`}
          >
            {metric.format(ragValue)}
          </span>
        </div>
      </div>
      <div className="mt-2 space-y-1">
        <div className="h-1 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-cyan-400"
            style={{ width: `${barWidth(metric, subqValue, values)}%` }}
          />
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-amber-400"
            style={{ width: `${barWidth(metric, ragValue, values)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default function EvalScorecard({ result }: { result: EvalResponse | null }) {
  if (!result) {
    return (
      <section className="panel">
        <div className="panel-header">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-cyan-300" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              A/B Eval Scorecard
            </h2>
          </div>
        </div>
        <div className="p-6 text-center text-xs text-slate-500">
          Run the golden-dataset evaluation to compare SubQ full-context with a
          chunked RAG baseline.
        </div>
      </section>
    );
  }

  const [subq, rag] = result.systems;

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <GitCompareArrows className="h-4 w-4 text-cyan-300" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            A/B Eval Scorecard
          </h2>
        </div>
        <span className="rounded-full border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[9px] font-semibold text-slate-400">
          {result.golden_cases} golden cases
        </span>
      </div>

      <div className="p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-cyan-400/20 bg-cyan-400/5 px-3 py-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-3.5 w-3.5 text-cyan-300" />
            <span className="text-[10px] font-semibold text-cyan-100">
              Winner: {result.winner}
            </span>
          </div>
          <Sparkles className="h-3.5 w-3.5 text-cyan-300/70" />
        </div>

        <div className="mb-2 grid grid-cols-[1fr_auto_auto] items-center gap-3 px-1">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-600">
            Metric
          </span>
          <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
            SubQ
          </span>
          <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-amber-300">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            RAG
          </span>
        </div>

        <div className="space-y-1.5">
          {METRICS.map((metric) => (
            <MetricRow key={metric.key} metric={metric} subq={subq} rag={rag} />
          ))}
        </div>

        <div className="mt-3 space-y-1">
          {result.notes.map((note) => (
            <p key={note} className="flex gap-1.5 text-[9px] leading-relaxed text-slate-500">
              <span className="text-cyan-400/60">›</span>
              {note}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
