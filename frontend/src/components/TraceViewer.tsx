import { useState } from "react";
import {
  Activity,
  Braces,
  ChevronDown,
  Clock3,
  Workflow,
} from "lucide-react";
import type { TraceStep } from "../types";

export default function TraceViewer({
  trace,
  mode,
}: {
  trace: TraceStep[];
  mode: string;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const totalLatency = trace.reduce((sum, step) => sum + step.latency_ms, 0);

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <Workflow className="h-4 w-4 text-cyan-300" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Observability &amp; Tool Trace
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[9px] font-semibold text-slate-400">
            {mode}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[9px] font-semibold text-slate-400">
            <Clock3 className="h-2.5 w-2.5" />
            {totalLatency.toFixed(0)} ms
          </span>
        </div>
      </div>

      <div className="p-3.5">
        {trace.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Activity className="h-7 w-7 text-slate-600" />
            <p className="mt-2 text-xs text-slate-500">
              Run an audit to see the orchestration trace.
            </p>
          </div>
        ) : (
          <ol className="relative space-y-1.5">
            {trace.map((step, index) => {
              const open = openIndex === index;
              return (
                <li key={`${step.step}-${index}`} className="relative pl-6">
                  {index < trace.length - 1 ? (
                    <span className="absolute left-[7px] top-5 h-[calc(100%+2px)] w-px bg-slate-800" />
                  ) : null}
                  <span className="absolute left-0 top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-slate-700 bg-slate-900">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(open ? null : index)}
                    className="w-full rounded-lg border border-slate-800 bg-slate-950/40 px-2.5 py-2 text-left transition hover:border-slate-700"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mono text-[10px] font-semibold text-slate-200">
                        {step.step}
                      </span>
                      <span className="rounded border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-slate-400">
                        {step.engine}
                      </span>
                      <span className="rounded border border-emerald-400/20 bg-emerald-400/5 px-1.5 py-0.5 text-[8px] font-bold text-emerald-300">
                        {step.status}
                      </span>
                      <span className="mono ml-auto text-[9px] text-slate-500">
                        {step.latency_ms.toFixed(1)} ms
                      </span>
                      <ChevronDown
                        className={`h-3 w-3 text-slate-500 transition ${open ? "rotate-180" : ""}`}
                      />
                    </div>
                    {open ? (
                      <div className="mt-2 rounded border border-slate-800 bg-slate-950/80 p-2">
                        <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider text-slate-600">
                          <Braces className="h-2.5 w-2.5" />
                          JSON payload
                        </div>
                        <pre className="mt-1.5 max-h-52 overflow-auto whitespace-pre-wrap break-words font-mono text-[9px] leading-relaxed text-cyan-100/70">
                          {JSON.stringify(step.payload, null, 2)}
                        </pre>
                      </div>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
