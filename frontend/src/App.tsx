import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ListChecks,
  Swords,
  UserCheck,
  X,
} from "lucide-react";
import {
  exportPlaybook,
  getHealth,
  recordDecision,
  runAudit,
  runEval,
  runRedTeam,
} from "./api";
import type {
  AuditResponse,
  Decision,
  EvalResponse,
  HealthResponse,
  LeftTab,
  RedTeamResponse,
  Role,
} from "./types";
import TopBar from "./components/TopBar";
import FindingsPane, { KpiStrip } from "./components/FindingsPane";
import RedTeamTab from "./components/RedTeamTab";
import EvalScorecard from "./components/EvalScorecard";
import TraceViewer from "./components/TraceViewer";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected request failure.";
}

function downloadText(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [redTeam, setRedTeam] = useState<RedTeamResponse | null>(null);
  const [evalResult, setEvalResult] = useState<EvalResponse | null>(null);
  const [role, setRole] = useState<Role>("appsec");
  const [activeTab, setActiveTab] = useState<LeftTab>("all");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [decisionBusyId, setDecisionBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const boot = async () => {
      setBusyAction("boot");
      try {
        const [healthData, auditData, redTeamData, evalData] = await Promise.all([
          getHealth(),
          runAudit("appsec"),
          runRedTeam(),
          runEval(),
        ]);
        if (!active) return;
        setHealth(healthData);
        setAudit(auditData);
        setRedTeam(redTeamData);
        setEvalResult(evalData);
      } catch (bootError) {
        if (active) setError(errorMessage(bootError));
      } finally {
        if (active) setBusyAction(null);
      }
    };
    void boot();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const executeAudit = async (nextRole: Role) => {
    setRole(nextRole);
    setBusyAction("audit");
    setError(null);
    try {
      const result = await runAudit(nextRole);
      setAudit(result);
    } catch (auditError) {
      setError(errorMessage(auditError));
    } finally {
      setBusyAction(null);
    }
  };

  const executeRedTeam = async () => {
    setBusyAction("redteam");
    setError(null);
    try {
      const result = await runRedTeam();
      setRedTeam(result);
      setToast(`Red-team suite complete: ${Math.round(result.pass_rate * 100)}% pass rate.`);
    } catch (redTeamError) {
      setError(errorMessage(redTeamError));
    } finally {
      setBusyAction(null);
    }
  };

  const executeEval = async () => {
    setBusyAction("eval");
    setError(null);
    try {
      const result = await runEval();
      setEvalResult(result);
      setToast("A/B evaluation refreshed.");
    } catch (evalError) {
      setError(errorMessage(evalError));
    } finally {
      setBusyAction(null);
    }
  };

  const executeExport = async () => {
    setBusyAction("export");
    setError(null);
    try {
      const result = await exportPlaybook("markdown");
      downloadText(result.filename, result.content, "text/markdown;charset=utf-8");
      setToast(`Playbook exported: ${result.filename}`);
    } catch (exportError) {
      setError(errorMessage(exportError));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDecision = async (
    findingId: string,
    decision: Decision,
    note?: string,
  ) => {
    setDecisionBusyId(findingId);
    setError(null);
    try {
      const result = await recordDecision(findingId, decision, note);
      setAudit((current) => {
        if (!current) return current;
        const findings = current.findings.map((finding) =>
          finding.id === findingId ? result.finding : finding,
        );
        return {
          ...current,
          findings,
          summary: {
            ...current.summary,
            hitl_pending: findings.filter(
              (finding) => finding.hitl_status === "PENDING_REVIEW",
            ).length,
          },
        };
      });
      setToast(result.message);
    } catch (decisionError) {
      setError(errorMessage(decisionError));
    } finally {
      setDecisionBusyId(null);
    }
  };

  const hitlCount =
    audit?.findings.filter((finding) => finding.hitl_status === "PENDING_REVIEW")
      .length ?? 0;
  const mode = health?.mode ?? audit?.mode ?? "MOCK";
  const tabs: Array<{ id: LeftTab; label: string; count?: number; icon: typeof ListChecks }> = [
    { id: "all", label: "All Findings", count: audit?.findings.length, icon: ListChecks },
    { id: "hitl", label: "HITL Review Queue", count: hitlCount, icon: UserCheck },
    { id: "redteam", label: "Red-Team Probes", count: redTeam?.probes.length, icon: Swords },
  ];

  return (
    <div className="app-grid min-h-screen bg-slate-950 text-slate-100">
      <TopBar
        mode={mode}
        role={role}
        busyAction={busyAction}
        canExport={Boolean(audit?.findings.length)}
        onRoleChange={(nextRole) => void executeAudit(nextRole)}
        onRunAudit={() => void executeAudit(role)}
        onRunRedTeam={() => void executeRedTeam()}
        onRunEval={() => void executeEval()}
        onExport={() => void executeExport()}
      />

      {error ? (
        <div className="mx-auto mt-3 flex max-w-[1600px] items-start gap-2 rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="rounded p-0.5 text-rose-300 transition hover:bg-rose-400/10"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <main className="mx-auto grid max-w-[1600px] gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(360px,0.8fr)]">
        <section className="panel overflow-hidden">
          <KpiStrip
            summary={audit?.summary ?? null}
            redTeamPassRate={redTeam?.pass_rate ?? null}
          />

          <div className="flex flex-wrap items-center gap-1 border-b border-slate-800/80 px-3 py-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? "bg-slate-800 text-slate-100 shadow"
                      : "text-slate-500 hover:bg-slate-900 hover:text-slate-300"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                  {typeof tab.count === "number" ? (
                    <span
                      className={`mono rounded px-1.5 py-0.5 text-[9px] ${
                        active ? "bg-slate-700 text-slate-200" : "bg-slate-900 text-slate-500"
                      }`}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}

            <div className="mono ml-auto hidden items-center gap-2 text-[9px] text-slate-600 sm:flex">
              <span>{health?.corpus_docs ?? "–"} docs</span>
              <span>·</span>
              <span>{(health?.estimated_tokens ?? 0).toLocaleString()} est. tokens</span>
              <span>·</span>
              <span>{role === "ciso" ? "Executive view" : "Engineering view"}</span>
            </div>
          </div>

          {activeTab === "redteam" ? (
            <RedTeamTab result={redTeam} />
          ) : (
            <FindingsPane
              findings={audit?.findings ?? []}
              mode={activeTab === "hitl" ? "hitl" : "all"}
              decisionBusyId={decisionBusyId}
              onDecision={(findingId, decision, note) =>
                void handleDecision(findingId, decision, note)
              }
            />
          )}
        </section>

        <aside className="space-y-4">
          <EvalScorecard result={evalResult} />
          <TraceViewer trace={audit?.trace ?? []} mode={mode} />
        </aside>
      </main>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-2 rounded-lg border border-emerald-400/30 bg-slate-900/95 px-3.5 py-2.5 text-xs text-emerald-100 shadow-panel backdrop-blur">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
          {toast}
        </div>
      ) : null}
    </div>
  );
}
