import { Activity, Award, ShieldCheck, Skull, Trophy, UserPlus } from "lucide-react";
import { t } from "../../shared/i18n";
import type { DashboardPayload, Lang } from "../../shared/types";

interface LeaderboardViewProps {
  lang: Lang;
  data: DashboardPayload | null;
  currentUsername?: string;
}

export function LeaderboardView({ lang, data, currentUsername }: LeaderboardViewProps) {
  const txt = t(lang).leaderboard;

  const eventLabel = (eventType: string) => {
    switch (eventType) {
      case "pwned_root":
        return lang === "ru" ? "захватил root-флаг на" : "captured root on";
      case "pwned_user":
        return lang === "ru" ? "прошёл этап атаки на" : "captured flag on";
      case "patched":
        return lang === "ru" ? "закрыл уязвимость на" : "patched vulnerability on";
      case "registered":
        return lang === "ru" ? "присоединился к полигону" : "joined CyberForge";
      default:
        return eventType;
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
          <Trophy className="h-7 w-7 text-amber-400" />
          {txt.title}
        </h1>
        <p className="mt-1 text-sm text-slate-400">{txt.subtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b111e] lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900/70 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">{txt.rank}</th>
                  <th className="px-4 py-3">{txt.operator}</th>
                  <th className="px-4 py-3">{txt.specialty}</th>
                  <th className="px-4 py-3 text-rose-400">{txt.redXp}</th>
                  <th className="px-4 py-3 text-cyan-400">{txt.blueXp}</th>
                  <th className="px-4 py-3">{txt.pwned}</th>
                  <th className="px-4 py-3">{txt.patched}</th>
                  <th className="px-4 py-3 text-emerald-400">{txt.total}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(data?.leaderboard ?? []).map((row) => {
                  const isMe = row.username === currentUsername;
                  return (
                    <tr
                      key={row.username}
                      className={`transition hover:bg-slate-800/30 ${
                        isMe ? "bg-emerald-500/10" : ""
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-bold text-slate-300">
                        {row.rank <= 3 ? (
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <Award className="h-4 w-4" />
                            {row.rank}
                          </span>
                        ) : (
                          row.rank
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-white">
                        {row.username}
                        {isMe && (
                          <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                            YOU
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">{row.specialty}</td>
                      <td className="px-4 py-3 font-mono text-rose-300">{row.redXp}</td>
                      <td className="px-4 py-3 font-mono text-cyan-300">{row.blueXp}</td>
                      <td className="px-4 py-3 font-mono text-slate-300">{row.machinesPwned}</td>
                      <td className="px-4 py-3 font-mono text-slate-300">{row.machinesPatched}</td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-300">{row.totalXp}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0b111e] p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-300">
            <Activity className="h-4 w-4 text-emerald-400" />
            {txt.feedTitle}
          </h2>
          <div className="mt-4 space-y-3">
            {(data?.activityFeed ?? []).map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs"
              >
                <div className="mt-0.5">
                  {ev.eventType === "patched" ? (
                    <ShieldCheck className="h-4 w-4 text-cyan-400" />
                  ) : ev.eventType === "registered" ? (
                    <UserPlus className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Skull className="h-4 w-4 text-rose-400" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-slate-200">
                    <span className="font-mono font-semibold text-white">{ev.username}</span>{" "}
                    <span className="text-slate-400">{eventLabel(ev.eventType)}</span>{" "}
                    <span className="font-medium text-emerald-300">{ev.machineName}</span>
                  </p>
                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-500">
                    <span>{ev.createdAt.replace("T", " ").slice(0, 16)}</span>
                    {ev.xpDelta > 0 && (
                      <span className="text-emerald-400">+{ev.xpDelta} XP</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
