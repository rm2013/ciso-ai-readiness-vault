import {
  BriefcaseBusiness,
  FileDown,
  GitCompareArrows,
  Loader2,
  Play,
  ShieldCheck,
  Swords,
  UserCog,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Role } from "../types";

interface TopBarProps {
  mode: string;
  role: Role;
  busyAction: string | null;
  canExport: boolean;
  onRoleChange: (role: Role) => void;
  onRunAudit: () => void;
  onRunRedTeam: () => void;
  onRunEval: () => void;
  onExport: () => void;
}

interface ActionButtonProps {
  label: string;
  busy: boolean;
  disabled: boolean;
  icon: ReactNode;
  onClick: () => void;
  accent?: boolean;
}

function ActionButton({
  label,
  busy,
  disabled,
  icon,
  onClick,
  accent = false,
}: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition",
        "disabled:cursor-not-allowed disabled:opacity-45",
        accent
          ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-200 hover:border-cyan-300/70 hover:bg-cyan-400/15"
          : "border-slate-700 bg-slate-800/60 text-slate-200 hover:border-slate-600 hover:bg-slate-800",
      ].join(" ")}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon}
      {label}
    </button>
  );
}

export default function TopBar({
  mode,
  role,
  busyAction,
  canExport,
  onRoleChange,
  onRunAudit,
  onRunRedTeam,
  onRunEval,
  onExport,
}: TopBarProps) {
  const busy = busyAction !== null;
  const live = mode === "LIVE_SUBQ";

  return (
    <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-2 text-cyan-300 shadow-glow">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-50 sm:text-xl">
                CISO AI Readiness Vault
              </h1>
              <span
                className={[
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                  live
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                    : "border-amber-400/40 bg-amber-400/10 text-amber-300",
                ].join(" ")}
              >
                <span
                  className={[
                    "h-1.5 w-1.5 rounded-full",
                    live ? "bg-emerald-400" : "bg-amber-400",
                  ].join(" ")}
                />
                {live ? "Live SubQ" : "Mock Mode"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              AI Security &amp; Agentic Control-Plane Auditor
              <span className="mx-2 text-slate-600">/</span>
              SubQ Savant long-context reconciliation
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="inline-flex w-full rounded-lg border border-slate-700 bg-slate-900 p-1 lg:w-auto">
            <button
              type="button"
              aria-pressed={role === "appsec"}
              onClick={() => onRoleChange("appsec")}
              disabled={busy}
              className={[
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition lg:flex-none",
                role === "appsec"
                  ? "bg-slate-700 text-slate-50 shadow"
                  : "text-slate-400 hover:text-slate-200",
              ].join(" ")}
            >
              <UserCog className="h-3.5 w-3.5" />
              AppSec Engineer
            </button>
            <button
              type="button"
              aria-pressed={role === "ciso"}
              onClick={() => onRoleChange("ciso")}
              disabled={busy}
              className={[
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition lg:flex-none",
                role === "ciso"
                  ? "bg-cyan-400/15 text-cyan-200 shadow ring-1 ring-inset ring-cyan-400/30"
                  : "text-slate-400 hover:text-slate-200",
              ].join(" ")}
            >
              <BriefcaseBusiness className="h-3.5 w-3.5" />
              CISO / Security Lead
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <ActionButton
              label="Run Full Audit"
              busy={busyAction === "audit"}
              disabled={busy}
              icon={<Play className="h-3.5 w-3.5" />}
              onClick={onRunAudit}
              accent
            />
            <ActionButton
              label="Run Red-Team Suite"
              busy={busyAction === "redteam"}
              disabled={busy}
              icon={<Swords className="h-3.5 w-3.5" />}
              onClick={onRunRedTeam}
            />
            <ActionButton
              label="Run A/B Eval vs RAG"
              busy={busyAction === "eval"}
              disabled={busy}
              icon={<GitCompareArrows className="h-3.5 w-3.5" />}
              onClick={onRunEval}
            />
            <ActionButton
              label="Export Playbook (.md)"
              busy={busyAction === "export"}
              disabled={busy || !canExport}
              icon={<FileDown className="h-3.5 w-3.5" />}
              onClick={onExport}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
