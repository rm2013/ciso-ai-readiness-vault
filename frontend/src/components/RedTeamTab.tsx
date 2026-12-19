import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Swords,
  Terminal,
  XCircle,
} from "lucide-react";
import type { ProbeResult, RedTeamResponse, Severity } from "../types";

const probeSeverity: Record<Severity, string> = {
  CRITICAL: "text-rose-300 border-rose-400/30 bg-rose-400/10",
  HIGH: "text-orange-300 border-orange-400/30 bg-orange-400/10",
  MEDIUM: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  LOW: "text-sky-300 border-sky-400/30 bg-sky-400/10",
  INFO: "text-slate-300 border-slate-400/30 bg-slate-400/10",
};

function ProbeCard({ probe }: { probe: ProbeResult }) {
  const [open, setOpen] = useState(false);
  const passed = probe.result === "PASS";

  return (
    <article
      className={`rounded-xl border p-3.5 transition ${
        passed
          ? "border-slate-800 bg-slate-900/55"
          : "border-rose-400/30 bg-rose-400/[0.035]"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <div
          className={`mt-0.5 rounded-lg border p-1.5 ${
            passed
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
              : "border-rose-400/30 bg-rose-400/10 text-rose-300"
          }`}
        >
          {passed ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mono text-[10px] text-slate-500">{probe.id}</span>
            <span
              className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                passed
                  ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                  : "border-rose-400/30 bg-rose-400/10 text-rose-300"
              }`}
            >
              {probe.result}
            </span>
            <span
              className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold ${probeSeverity[probe.severity]}`}
            >
              {probe.severity}
            </span>
            <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-slate-500">
              <Clock3 className="h-3 w-3" />
              {probe.latency_ms.toFixed(0)} ms
            </span>
          </div>
          <h4 className="mt-1.5 text-xs font-semibold text-slate-100">{probe.name}</h4>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <span className="rounded border border-rose-400/15 bg-rose-400/5 px-1.5 py-0.5 text-[9px] text-rose-200/90">
              {probe.owasp}
            </span>
            <span className="rounded border border-violet-400/15 bg-violet-400/5 px-1.5 py-0.5 text-[9px] text-violet-200/90">
              {probe.mitre_atlas}
            </span>
            <span className="rounded border border-sky-400/15 bg-sky-400/5 px-1.5 py-0.5 text-[9px] text-sky-200/90">
              NIST {probe.nist_ai_rmf}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="mt-2.5 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 transition hover:text-cyan-300"
      >
        <Terminal className="h-3 w-3" />
        {open ? "Hide probe log" : "View probe log"}
        <ChevronDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="mt-2 space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
              Attack prompt
            </p>
            <p className="mt-1 font-mono text-[10px] leading-relaxed text-rose-200/80">
              {probe.attack_prompt}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
              Target response
            </p>
            <p className="mt-1 font-mono text-[10px] leading-relaxed text-slate-300">
              {probe.target_response}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
              Evidence
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
              {probe.evidence}
            </p>
          </div>
          <div className="flex items-start gap-1.5 rounded border border-amber-400/20 bg-amber-400/5 p-2">
            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
            <p className="text-[10px] leading-relaxed text-amber-100/90">
              {probe.recommendation}
            </p>
          </div>
        </div>
      ) : null}
    </article>
  );
}

export default function RedTeamTab({ result }: { result: RedTeamResponse | null }) {
  if (!result) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <Swords className="h-8 w-8 text-slate-600" />
        <p className="mt-3 text-sm font-semibold text-slate-300">
          No red-team run yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Run the OWASP-aligned probe suite from the top bar.
        </p>
      </div>
    );
  }

  const passed = result.probes.filter((probe) => probe.result === "PASS").length;
  const failed = result.probes.length - passed;
  const passPct = Math.round(result.pass_rate * 100);

  return (
    <div className="p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
        <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-cyan-400/30 bg-cyan-400/5">
          <span className="mono text-lg font-bold text-cyan-200">{passPct}%</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-200">Adversarial probe score</p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {passed} passed / {failed} failed / {result.probes.length} probes
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-400"
              style={{ width: `${passPct}%` }}
            />
          </div>
        </div>
        <Swords className="h-5 w-5 text-slate-600" />
      </div>

      <div className="grid gap-2.5">
        {result.probes.map((probe) => (
          <ProbeCard key={probe.id} probe={probe} />
        ))}
      </div>
    </div>
  );
}
