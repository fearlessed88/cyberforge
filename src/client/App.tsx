import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Cpu,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Terminal,
} from "lucide-react";
import { t } from "../shared/i18n";
import type { DashboardPayload, Lang, MachineSummary, UserProfile } from "../shared/types";
import { api } from "./api";
import { AuthModal } from "./components/AuthModal";
import { DashboardView } from "./components/DashboardView";
import { LeaderboardView } from "./components/LeaderboardView";
import { MachineWorkspace } from "./components/MachineWorkspace";
import { Navbar, type RouteView } from "./components/Navbar";

export function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem("cyberforge_lang");
    return saved === "en" ? "en" : "ru";
  });
  const [view, setView] = useState<RouteView>("overview");
  const [selectedMachineId, setSelectedMachineId] = useState<string>("shadow-staging");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [machines, setMachines] = useState<MachineSummary[]>([]);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);

  // Arena filters
  const [searchQuery, setSearchQuery] = useState("");
  const [diffFilter, setDiffFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const txt = t(lang);

  async function refreshAll() {
    const [meRes, machinesRes, dashRes] = await Promise.all([
      api.me().catch(() => ({ user: null })),
      api.listMachines().catch(() => ({ machines: [] })),
      api.getDashboard().catch(() => null),
    ]);
    setUser(meRes.user);
    setMachines(machinesRes.machines);
    if (dashRes) setDashboard(dashRes);
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  function toggleLang() {
    const next: Lang = lang === "ru" ? "en" : "ru";
    setLang(next);
    localStorage.setItem("cyberforge_lang", next);
  }

  function openMachine(id: string) {
    setSelectedMachineId(id);
    setView("workspace");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDemoLogin() {
    const res = await api.demoLogin();
    setUser(res.user);
    await refreshAll();
    setView("machines");
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    await refreshAll();
  }

  const filteredMachines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return machines.filter((m) => {
      if (diffFilter !== "ALL" && m.difficulty !== diffFilter) return false;
      if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.ip.includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.tagline[lang].toLowerCase().includes(q) ||
        m.mitreTags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [machines, diffFilter, statusFilter, searchQuery, lang]);

  const difficultyBadge = (diff: MachineSummary["difficulty"]) => {
    if (diff === "Easy") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-300";
    if (diff === "Medium") return "border-amber-500/40 bg-amber-500/10 text-amber-300";
    return "border-rose-500/40 bg-rose-500/10 text-rose-300";
  };

  const statusBadge = (status: MachineSummary["status"]) => {
    switch (status) {
      case "hardened":
        return { label: txt.machines.hardened, cls: "bg-cyan-500/15 text-cyan-300 border-cyan-500/40" };
      case "pwned":
        return { label: txt.machines.pwned, cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40" };
      case "in_progress":
        return { label: txt.machines.inProgress, cls: "bg-amber-500/15 text-amber-300 border-amber-500/40" };
      default:
        return { label: txt.machines.unsolved, cls: "bg-slate-800 text-slate-400 border-slate-700" };
    }
  };

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100">
      <Navbar
        lang={lang}
        onToggleLang={toggleLang}
        activeView={view}
        onNavigate={(v) => {
          setView(v);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        user={user}
        onOpenAuth={(mode) => setAuthModal(mode)}
        onLogout={handleLogout}
      />

      {/* OVERVIEW / HERO */}
      {view === "overview" && (
        <main>
          <section className="cyber-grid relative overflow-hidden border-b border-slate-800/80">
            <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-emerald-300">
                  <Shield className="h-3.5 w-3.5" />
                  {txt.hero.badge}
                </div>
                <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                  {txt.hero.title}
                </h1>
                <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
                  {txt.hero.subtitle}
                </p>

                <div className="mt-8 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setView("machines")}
                    className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-[0_0_25px_rgba(16,185,129,0.3)] transition hover:bg-emerald-400"
                  >
                    <Terminal className="h-4 w-4" />
                    {txt.hero.ctaStart}
                    <ChevronRight className="h-4 w-4" />
                  </button>

                  {!user && (
                    <>
                      <button
                        type="button"
                        onClick={() => setAuthModal("register")}
                        className="rounded-xl border border-slate-700 bg-slate-900/90 px-5 py-3 text-sm font-semibold text-white transition hover:border-emerald-500/50"
                      >
                        {txt.hero.ctaRegister}
                      </button>
                      <button
                        type="button"
                        onClick={handleDemoLogin}
                        className="flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-5 py-3 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
                      >
                        <Sparkles className="h-4 w-4" />
                        {txt.hero.ctaDemo}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Live D1 Stats Strip */}
              <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border border-slate-800 bg-[#0b111e]/90 p-4">
                  <div className="text-xs text-slate-400">{txt.stats.operators}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {dashboard?.stats.totalOperators ?? "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0b111e]/90 p-4">
                  <div className="text-xs text-slate-400">{txt.stats.flags}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-rose-300">
                    {dashboard?.stats.totalFlagsCaptured ?? "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0b111e]/90 p-4">
                  <div className="text-xs text-slate-400">{txt.stats.patched}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-cyan-300">
                    {dashboard?.stats.totalVulnsPatched ?? "—"}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0b111e]/90 p-4">
                  <div className="text-xs text-slate-400">{txt.stats.machines}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                    {dashboard?.stats.totalMachines ?? machines.length}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Features */}
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
            <h2 className="text-xl font-bold text-white sm:text-2xl">{txt.features.title}</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {txt.features.cards.map((card, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-800 bg-[#0b111e] p-6 transition hover:border-emerald-500/40"
                >
                  <h3 className="text-base font-bold text-emerald-300">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{card.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Quick Preview of Machines */}
          <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">{txt.machines.title}</h2>
              <button
                type="button"
                onClick={() => setView("machines")}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                {txt.hero.ctaStart} →
              </button>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {machines.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  onClick={() => openMachine(m.id)}
                  className="cursor-pointer rounded-2xl border border-slate-800 bg-[#0b111e] p-5 transition hover:-translate-y-0.5 hover:border-emerald-500/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-slate-400">{m.ip}</span>
                    <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${difficultyBadge(m.difficulty)}`}>
                      {m.difficulty}
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-white">{m.name}</h3>
                  <p className="mt-1 text-xs text-slate-400">{m.tagline[lang]}</p>
                  <div className="mt-4 flex items-center justify-between font-mono text-[11px]">
                    <span className="text-rose-300">Red +{m.redXpTotal} XP</span>
                    <span className="text-cyan-300">Blue +{m.blueXpTotal} XP</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {/* MACHINES ARENA */}
      {view === "machines" && (
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">{txt.machines.title}</h1>
            <p className="mt-1 text-sm text-slate-400">{txt.machines.subtitle}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={txt.machines.searchPlaceholder}
                className="w-full rounded-xl border border-slate-800 bg-[#0b111e] py-2 pl-9 pr-3 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <select
              value={diffFilter}
              onChange={(e) => setDiffFilter(e.target.value)}
              className="rounded-xl border border-slate-800 bg-[#0b111e] px-3 py-2 text-sm text-slate-200"
            >
              <option value="ALL">{txt.machines.allDifficulties}</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-800 bg-[#0b111e] px-3 py-2 text-sm text-slate-200"
            >
              <option value="ALL">{txt.machines.allStatuses}</option>
              <option value="unsolved">{txt.machines.unsolved}</option>
              <option value="in_progress">{txt.machines.inProgress}</option>
              <option value="pwned">{txt.machines.pwned}</option>
              <option value="hardened">{txt.machines.hardened}</option>
            </select>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredMachines.map((m) => {
              const st = statusBadge(m.status);
              const pct = Math.round(
                ((m.tasksCompleted + (m.defenseCompleted ? 1 : 0)) / (m.tasksTotal + 1)) * 100
              );
              return (
                <div
                  key={m.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0b111e] p-5 transition hover:border-emerald-500/40"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-mono text-xs text-slate-400">
                        <Server className="h-3.5 w-3.5 text-emerald-400" />
                        {m.ip}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${difficultyBadge(
                          m.difficulty
                        )}`}
                      >
                        {m.difficulty}
                      </span>
                    </div>

                    <h2 className="mt-3 text-lg font-bold text-white">{m.name}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {m.tagline[lang]}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="rounded bg-slate-800/90 px-2 py-0.5 text-[10px] text-slate-300">
                        {m.category}
                      </span>
                      {m.mitreTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-cyan-500/25 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-slate-800/80 pt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${st.cls}`}>
                        {st.label}
                      </span>
                      <div className="flex items-center gap-3 font-mono text-[11px]">
                        <span className="flex items-center gap-1 text-rose-300">
                          <Skull className="h-3.5 w-3.5" />
                          {m.redXpTotal}
                        </span>
                        <span className="flex items-center gap-1 text-cyan-300">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {m.blueXpTotal}
                        </span>
                      </div>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 via-emerald-400 to-cyan-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => openMachine(m.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/15 py-2.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500 hover:text-slate-950"
                    >
                      <Cpu className="h-4 w-4" />
                      {m.tasksCompleted > 0 ? txt.machines.continueRoom : txt.machines.openRoom}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* WORKSPACE */}
      {view === "workspace" && (
        <MachineWorkspace
          lang={lang}
          machineId={selectedMachineId}
          user={user}
          onBack={() => setView("machines")}
          onOpenAuth={(mode) => setAuthModal(mode)}
          onProgressChanged={() => void refreshAll()}
        />
      )}

      {/* DASHBOARD */}
      {view === "dashboard" && (
        <DashboardView
          lang={lang}
          user={user}
          dashboard={dashboard}
          machines={machines}
          onOpenAuth={(mode) => setAuthModal(mode)}
          onSelectMachine={openMachine}
        />
      )}

      {/* LEADERBOARD */}
      {view === "leaderboard" && (
        <LeaderboardView lang={lang} data={dashboard} currentUsername={user?.username} />
      )}

      {authModal && (
        <AuthModal
          lang={lang}
          initialMode={authModal}
          onClose={() => setAuthModal(null)}
          onSuccess={(loggedUser) => {
            setUser(loggedUser);
            void refreshAll();
          }}
        />
      )}
    </div>
  );
}
