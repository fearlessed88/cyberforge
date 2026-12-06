import { Award, Cpu, Flame, Printer, Shield, ShieldCheck, Skull, Target } from "lucide-react";
import { t } from "../../shared/i18n";
import type { DashboardPayload, Lang, MachineSummary, UserProfile } from "../../shared/types";
import { SkillRadar } from "./SkillRadar";

interface DashboardViewProps {
  lang: Lang;
  user: UserProfile | null;
  dashboard: DashboardPayload | null;
  machines: MachineSummary[];
  onOpenAuth: (mode: "login" | "register") => void;
  onSelectMachine: (id: string) => void;
}

const ALL_MITRE_TECHNIQUES: Array<{ id: string; name: string }> = [
  { id: "T1595", name: "Active Scanning" },
  { id: "T1552.001", name: "Credentials in Files" },
  { id: "T1552.005", name: "Cloud Instance Metadata" },
  { id: "T1190", name: "Exploit Public-Facing App" },
  { id: "T1548.003", name: "Sudo & Sudo Caching" },
  { id: "T1550.001", name: "Application Access Token" },
  { id: "T1078", name: "Valid Accounts" },
  { id: "T1005", name: "Data from Local System" },
  { id: "T1087", name: "Account Discovery" },
  { id: "T1611", name: "Escape to Host" },
  { id: "T1059", name: "Command & Scripting" },
  { id: "T1110", name: "Brute Force" },
  { id: "T1053.003", name: "Cron Persistence" },
  { id: "T1041", name: "Exfiltration Over C2" },
  { id: "M1026", name: "Privileged Account Mgmt" },
  { id: "M1050", name: "Exploit Protection" },
];

function computeRank(totalXp: number, lang: Lang): string {
  if (totalXp >= 2200) return lang === "ru" ? "Архитектор CyberForge" : "CyberForge Architect";
  if (totalXp >= 1200) return lang === "ru" ? "Старший Red/Blue Инженер" : "Senior Purple Operator";
  if (totalXp >= 500) return lang === "ru" ? "Боевой Пентестер" : "Field Pentester";
  if (totalXp >= 100) return lang === "ru" ? "Младший Аналитик" : "Junior Analyst";
  return lang === "ru" ? "Стажёр Полигона" : "Range Recruit";
}

export function DashboardView({
  lang,
  user,
  dashboard,
  machines,
  onOpenAuth,
  onSelectMachine,
}: DashboardViewProps) {
  const txt = t(lang).dashboard;

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-slate-800 bg-[#0b111e] p-10">
          <Shield className="mx-auto h-12 w-12 text-emerald-400" />
          <h1 className="mt-4 text-2xl font-bold text-white">{txt.title}</h1>
          <p className="mt-2 text-sm text-slate-400">{t(lang).workspace.authRequired}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              {t(lang).nav.register}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:border-slate-500"
            >
              {t(lang).nav.login}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalXp = user.redXp + user.blueXp;
  const rankTitle = computeRank(totalXp, lang);
  const masteredSet = new Set(dashboard?.mitreMastered ?? []);
  const pwnedCount = machines.filter((m) => m.status === "pwned" || m.status === "hardened").length;
  const hardenedCount = machines.filter((m) => m.status === "hardened").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">{txt.title}</h1>
          <p className="mt-1 text-sm text-slate-400">{txt.subtitle}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 font-mono text-xs text-emerald-300">
          OPERATOR: <span className="font-bold text-white">{user.username}</span> · {user.specialty}
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-rose-500/25 bg-[#0b111e] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{txt.redScore}</span>
            <Skull className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-rose-300">{user.redXp} XP</div>
          <div className="mt-1 text-xs text-slate-500">
            {pwnedCount} / {machines.length} {lang === "ru" ? "машин взломано" : "machines pwned"}
          </div>
        </div>

        <div className="rounded-2xl border border-cyan-500/25 bg-[#0b111e] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{txt.blueScore}</span>
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-cyan-300">{user.blueXp} XP</div>
          <div className="mt-1 text-xs text-slate-500">
            {hardenedCount} / {machines.length} {lang === "ru" ? "защищено" : "hardened"}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/25 bg-[#0b111e] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{txt.totalRank}</span>
            <Award className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-lg font-bold text-white">{rankTitle}</div>
          <div className="mt-1 font-mono text-xs text-emerald-300">{totalXp} Total XP</div>
        </div>

        <div className="rounded-2xl border border-amber-500/25 bg-[#0b111e] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{txt.streak}</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-amber-300">{user.streakDays}d</div>
          <div className="mt-1 text-xs text-slate-500">
            {masteredSet.size} MITRE {lang === "ru" ? "техник" : "techniques"}
          </div>
        </div>
      </div>

      {/* Radar + MITRE ATT&CK Matrix */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0b111e] p-6 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-300">
            <Target className="h-4 w-4 text-emerald-400" />
            {txt.radarTitle}
          </h2>
          <div className="mt-4">
            <SkillRadar skills={dashboard?.skills ?? []} lang={lang} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b111e] p-6 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-300">
              <Cpu className="h-4 w-4 text-cyan-400" />
              {txt.mitreTitle}
            </h2>
            <span className="font-mono text-xs text-emerald-300">
              {masteredSet.size} / {ALL_MITRE_TECHNIQUES.length}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {ALL_MITRE_TECHNIQUES.map((tech) => {
              const active = masteredSet.has(tech.id);
              return (
                <div
                  key={tech.id}
                  className={`rounded-xl border p-2.5 transition ${
                    active
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200 shadow-[0_0_15px_rgba(16,185,129,0.12)]"
                      : "border-slate-800 bg-slate-950/60 text-slate-500"
                  }`}
                >
                  <div className="font-mono text-xs font-bold">{tech.id}</div>
                  <div className="mt-0.5 truncate text-[11px]">{tech.name}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Machine Progress Grid + Printable Operator Card */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-[#0b111e] p-6 lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            {txt.machinesProgress}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {machines.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMachine(m.id)}
                className="flex flex-col rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-left transition hover:border-emerald-500/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{m.name}</span>
                  <span className="font-mono text-[11px] text-slate-400">{m.ip}</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 via-emerald-400 to-cyan-400"
                    style={{
                      width: `${Math.round(
                        ((m.tasksCompleted + (m.defenseCompleted ? 1 : 0)) / (m.tasksTotal + 1)) * 100
                      )}%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-400">
                  <span>
                    Red: {m.tasksCompleted}/{m.tasksTotal}
                  </span>
                  <span className={m.defenseCompleted ? "text-cyan-300" : "text-slate-500"}>
                    Blue: {m.defenseCompleted ? "PATCHED" : "OPEN"}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#0d192b] to-[#08101c] p-6">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-400">
                CyberForge Certified
              </span>
              <Shield className="h-5 w-5 text-emerald-400" />
            </div>
            <h3 className="mt-3 text-lg font-bold text-white">{txt.certificateTitle}</h3>
            <div className="mt-4 space-y-2 rounded-xl border border-slate-700/70 bg-slate-950/70 p-4 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">OPERATOR:</span>
                <span className="font-bold text-white">{user.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">RANK:</span>
                <span className="text-emerald-300">{rankTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">RED / BLUE XP:</span>
                <span className="text-cyan-300">
                  {user.redXp} / {user.blueXp}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">MITRE COVERED:</span>
                <span className="text-amber-300">{masteredSet.size} TTPs</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
          >
            <Printer className="h-4 w-4" />
            {txt.printCert}
          </button>
        </div>
      </div>
    </div>
  );
}
