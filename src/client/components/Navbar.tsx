import { Flame, Globe, LogOut, Shield, Terminal, Trophy, UserCheck, LayoutDashboard } from "lucide-react";
import { t } from "../../shared/i18n";
import type { Lang, UserProfile } from "../../shared/types";

export type RouteView = "overview" | "machines" | "workspace" | "dashboard" | "leaderboard";

interface NavbarProps {
  lang: Lang;
  onToggleLang: () => void;
  activeView: RouteView;
  onNavigate: (view: RouteView) => void;
  user: UserProfile | null;
  onOpenAuth: (mode: "login" | "register") => void;
  onLogout: () => void;
}

export function Navbar({
  lang,
  onToggleLang,
  activeView,
  onNavigate,
  user,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const txt = t(lang);

  const navItems: Array<{ id: RouteView; label: string; icon: typeof Terminal }> = [
    { id: "overview", label: txt.nav.overview, icon: Shield },
    { id: "machines", label: txt.nav.machines, icon: Terminal },
    { id: "dashboard", label: txt.nav.dashboard, icon: LayoutDashboard },
    { id: "leaderboard", label: txt.nav.leaderboard, icon: Trophy },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070b12]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate("overview")}
          className="flex items-center gap-3 text-left transition hover:opacity-90"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 font-mono text-base font-bold tracking-tight text-white">
              CyberForge
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                v2.6
              </span>
            </div>
            <div className="text-[11px] text-slate-400">{txt.brandSub}</div>
          </div>
        </button>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id || (item.id === "machines" && activeView === "workspace");
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
            title="Switch language RU / EN"
          >
            <Globe className="h-3.5 w-3.5 text-emerald-400" />
            {lang.toUpperCase()}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs sm:flex">
                <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span className="font-mono font-semibold text-white">{user.username}</span>
                <span className="text-rose-400 font-mono">R:{user.redXp}</span>
                <span className="text-cyan-400 font-mono">B:{user.blueXp}</span>
                <span className="flex items-center gap-0.5 text-amber-400 font-mono">
                  <Flame className="h-3 w-3" />
                  {user.streakDays}d
                </span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{txt.nav.logout}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500"
              >
                {txt.nav.login}
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth("register")}
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                {txt.nav.register}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex items-center justify-around border-t border-slate-800/70 px-2 py-1.5 md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id || (item.id === "machines" && activeView === "workspace");
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                isActive ? "bg-emerald-500/15 text-emerald-300" : "text-slate-400"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
