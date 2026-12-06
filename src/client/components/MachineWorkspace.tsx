import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Flag,
  Globe,
  HelpCircle,
  Lock,
  Send,
  ShieldAlert,
  ShieldCheck,
  Terminal as TerminalIcon,
  Trash2,
} from "lucide-react";
import { t } from "../../shared/i18n";
import type { Lang, MachineDetail, UserProfile, WebProbeResult } from "../../shared/types";
import { api } from "../api";

interface MachineWorkspaceProps {
  lang: Lang;
  machineId: string;
  user: UserProfile | null;
  onBack: () => void;
  onOpenAuth: (mode: "login" | "register") => void;
  onProgressChanged: () => void;
}

interface TermLine {
  id: string;
  prompt: string;
  command: string;
  output: string;
}

export function MachineWorkspace({
  lang,
  machineId,
  user,
  onBack,
  onOpenAuth,
  onProgressChanged,
}: MachineWorkspaceProps) {
  const txt = t(lang).workspace;
  const [machine, setMachine] = useState<MachineDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"terminal" | "web" | "blue">("terminal");

  // Terminal state
  const [termLines, setTermLines] = useState<TermLine[]>([]);
  const [cmdInput, setCmdInput] = useState("");
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [userCtx, setUserCtx] = useState("operator@attackbox");
  const [cwd, setCwd] = useState("~");
  const [termBusy, setTermBusy] = useState(false);
  const termEndRef = useRef<HTMLDivElement>(null);

  // Web Probe state
  const [webMethod, setWebMethod] = useState<"GET" | "POST">("GET");
  const [webPath, setWebPath] = useState("/");
  const [webHeaders, setWebHeaders] = useState("{}");
  const [webBody, setWebBody] = useState("");
  const [webResult, setWebResult] = useState<WebProbeResult | null>(null);
  const [liveSocLines, setLiveSocLines] = useState<string[]>([]);

  // Flag & Defense state
  const [flagInputs, setFlagInputs] = useState<Record<string, string>>({});
  const [taskFeedback, setTaskFeedback] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [selectedPatch, setSelectedPatch] = useState<string>("");
  const [patchResult, setPatchResult] = useState<{ passed: boolean; log: string } | null>(null);

  async function loadMachine() {
    setLoading(true);
    try {
      const data = await api.getMachine(machineId);
      setMachine(data.machine);
      if (data.machine.webEndpoints.length > 0) {
        const first = data.machine.webEndpoints[0];
        setWebMethod(first.method);
        setWebPath(first.path);
        setWebHeaders(JSON.stringify(first.sampleHeaders ?? {}, null, 2));
        setWebBody(first.sampleBody ?? "");
      }
      if (data.terminalHistory.length > 0) {
        setTermLines(
          data.terminalHistory.map((h, i) => ({
            id: `hist-${i}`,
            prompt: "operator@attackbox:~",
            command: h.command,
            output: h.output,
          }))
        );
      } else {
        setTermLines([
          {
            id: "boot",
            prompt: "system",
            command: `connect --target ${data.machine.ip}`,
            output: `Connected to ${data.machine.name} (${data.machine.ip} · ${data.machine.os}). Type 'help' to list AttackBox commands.`,
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMachine();
    setPatchResult(null);
    setSelectedPatch("");
    setWebResult(null);
    setLiveSocLines([]);
    setTaskFeedback({});
  }, [machineId, user?.id]);

  useEffect(() => {
    termEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [termLines]);

  async function executeCommand(rawCmd: string) {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;
    if (trimmed === "clear") {
      setTermLines([]);
      setCmdInput("");
      return;
    }

    setCmdHistory((prev) => [trimmed, ...prev].slice(0, 40));
    setHistoryIdx(-1);
    setCmdInput("");
    setTermBusy(true);
    try {
      const res = await api.runTerminal(machineId, trimmed);
      const promptStr = `${userCtx}:${cwd}`;
      if (res.userContext) setUserCtx(res.userContext);
      if (res.cwd) setCwd(res.cwd);
      setTermLines((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          prompt: promptStr,
          command: trimmed,
          output: res.output,
        },
      ]);
    } finally {
      setTermBusy(false);
    }
  }

  function handleTerminalKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.min(historyIdx + 1, cmdHistory.length - 1);
      if (cmdHistory[next] !== undefined) {
        setHistoryIdx(next);
        setCmdInput(cmdHistory[next]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = historyIdx - 1;
      if (next < 0) {
        setHistoryIdx(-1);
        setCmdInput("");
      } else {
        setHistoryIdx(next);
        setCmdInput(cmdHistory[next] ?? "");
      }
    }
  }

  async function handleWebProbeSubmit(e: FormEvent) {
    e.preventDefault();
    let parsedHeaders: Record<string, string> = {};
    try {
      parsedHeaders = JSON.parse(webHeaders || "{}") as Record<string, string>;
    } catch {
      parsedHeaders = {};
    }
    const res = await api.runWebProbe(machineId, {
      method: webMethod,
      path: webPath,
      headers: parsedHeaders,
      body: webBody,
    });
    setWebResult(res);
    setLiveSocLines((prev) => [res.socLogLine, ...prev].slice(0, 12));
  }

  async function handleFlagSubmit(taskId: string) {
    if (!user) {
      onOpenAuth("login");
      return;
    }
    const flag = (flagInputs[taskId] ?? "").trim();
    if (!flag) return;
    try {
      const res = await api.submitFlag(machineId, taskId, flag);
      setTaskFeedback((prev) => ({
        ...prev,
        [taskId]: {
          ok: true,
          msg: res.alreadyCompleted
            ? txt.completed
            : `+${res.xpEarned} Red XP!`,
        },
      }));
      await loadMachine();
      onProgressChanged();
    } catch (err) {
      setTaskFeedback((prev) => ({
        ...prev,
        [taskId]: {
          ok: false,
          msg: err instanceof Error ? err.message : "Wrong flag",
        },
      }));
    }
  }

  async function handleUnlockHint(taskId: string) {
    if (!user) {
      onOpenAuth("login");
      return;
    }
    await api.unlockHint(machineId, taskId);
    await loadMachine();
  }

  async function handleVerifyPatch() {
    if (!user) {
      onOpenAuth("login");
      return;
    }
    if (!selectedPatch) return;
    const res = await api.verifyPatch(machineId, selectedPatch);
    setPatchResult({ passed: res.passed, log: res.verificationLog });
    if (res.passed) {
      await loadMachine();
      onProgressChanged();
    }
  }

  if (loading || !machine) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 font-mono text-sm text-slate-400">
        Initializing AttackBox & Target Environment...
      </div>
    );
  }

  const stageDone = {
    recon: machine.tasks.some((tk) => tk.stage === "recon" && tk.completed),
    foothold: machine.tasks.some((tk) => tk.stage === "foothold" && tk.completed),
    privesc: machine.tasks.some((tk) => tk.stage === "privesc" && tk.completed),
    defense: machine.defense.completed,
  };

  const killChainSteps = [
    { key: "recon", label: txt.stages.recon, done: stageDone.recon, color: "emerald" },
    { key: "foothold", label: txt.stages.foothold, done: stageDone.foothold, color: "amber" },
    { key: "privesc", label: txt.stages.privesc, done: stageDone.privesc, color: "rose" },
    { key: "defense", label: txt.stages.defense, done: stageDone.defense, color: "cyan" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {txt.back}
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white sm:text-2xl">{machine.name}</h1>
              <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-xs text-emerald-300">
                {machine.ip}
              </span>
              <span className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-xs text-slate-300">
                {machine.difficulty}
              </span>
            </div>
            <p className="text-xs text-slate-400">{machine.tagline[lang]}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {machine.mitreTags.map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] text-cyan-300"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Visual Kill Chain Progress */}
      <div className="rounded-2xl border border-slate-800 bg-[#0b111e] p-4">
        <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {txt.killChain}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {killChainSteps.map((step, i) => (
            <div
              key={step.key}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                step.done
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                  : "border-slate-800 bg-slate-950/60 text-slate-400"
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] ${
                  step.done ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-400"
                }`}
              >
                {step.done ? "✓" : i + 1}
              </span>
              <span>{step.label}</span>
            </div>
          ))}
        </div>
      </div>

      {!user && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-amber-400" />
            {txt.authRequired}
          </span>
          <button
            type="button"
            onClick={() => onOpenAuth("login")}
            className="rounded-lg bg-amber-400 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-300"
          >
            {t(lang).nav.login}
          </button>
        </div>
      )}

      {/* Main Split Workbench */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Briefing, Tasks & Hacker vs SOC */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0b111e] p-5">
            <p className="text-sm leading-relaxed text-slate-300">{machine.briefing[lang]}</p>
            <div className="mt-4 space-y-1.5 border-t border-slate-800 pt-3">
              {machine.objectives.map((obj, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-400">
                  <span className="mt-0.5 font-mono text-emerald-400">›</span>
                  <span>{obj[lang]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Attack Tasks & Flags */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0b111e] p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-200">
              <Flag className="h-4 w-4 text-rose-400" />
              {txt.tasksTitle}
            </h2>

            {machine.tasks.map((task) => {
              const fb = taskFeedback[task.id];
              return (
                <div
                  key={task.id}
                  className={`rounded-xl border p-4 transition ${
                    task.completed
                      ? "border-emerald-500/40 bg-emerald-500/5"
                      : "border-slate-800 bg-slate-950/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-emerald-400">#{task.order}</span>
                        <h3 className="text-sm font-semibold text-white">{task.title[lang]}</h3>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{task.prompt[lang]}</p>
                    </div>
                    <span className="shrink-0 rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
                      +{task.xp} XP
                    </span>
                  </div>

                  {task.hintUnlocked && task.hintText ? (
                    <div className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                      <span className="font-semibold">Hint:</span> {task.hintText[lang]}
                    </div>
                  ) : (
                    !task.completed && (
                      <button
                        type="button"
                        onClick={() => handleUnlockHint(task.id)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                        {txt.hintBtn} (-{task.hintCost} XP)
                      </button>
                    )
                  )}

                  {task.completed ? (
                    <div className="mt-3 flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      {txt.completed} ({task.mitreId})
                    </div>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={flagInputs[task.id] ?? ""}
                        onChange={(e) =>
                          setFlagInputs((prev) => ({ ...prev, [task.id]: e.target.value }))
                        }
                        placeholder={txt.flagPlaceholder}
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleFlagSubmit(task.id)}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                      >
                        {txt.submitFlag}
                      </button>
                    </div>
                  )}

                  {fb && (
                    <div
                      className={`mt-2 text-xs font-medium ${
                        fb.ok ? "text-emerald-300" : "text-rose-400"
                      }`}
                    >
                      {fb.msg}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Hacker View vs SOC Telemetry */}
          <div className="rounded-2xl border border-slate-800 bg-[#0b111e] p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-200">
              <Eye className="h-4 w-4 text-cyan-400" />
              {txt.hackerVsSocTitle}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3">
                <div className="font-mono text-[11px] font-bold uppercase text-rose-300">
                  {txt.hackerLabel}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {machine.defense.hackerVsSoc.hackerAction[lang]}
                </p>
              </div>
              <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3">
                <div className="font-mono text-[11px] font-bold uppercase text-cyan-300">
                  {txt.socLabel}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {machine.defense.hackerVsSoc.socTelemetry[lang]}
                </p>
              </div>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] text-cyan-300">
              {machine.defense.hackerVsSoc.detectionRule}
            </pre>
          </div>
        </div>

        {/* Right Column: Interactive Terminal, Web Probe, Blue Team Patch */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b111e]">
            {/* Workbench Tabs */}
            <div className="flex flex-wrap border-b border-slate-800 bg-slate-900/70">
              <button
                type="button"
                onClick={() => setActiveTab("terminal")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold transition ${
                  activeTab === "terminal"
                    ? "border-b-2 border-emerald-400 bg-slate-950/60 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <TerminalIcon className="h-4 w-4" />
                {txt.tabs.terminal}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("web")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold transition ${
                  activeTab === "web"
                    ? "border-b-2 border-amber-400 bg-slate-950/60 text-amber-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Globe className="h-4 w-4" />
                {txt.tabs.webProbe}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("blue")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold transition ${
                  activeTab === "blue"
                    ? "border-b-2 border-cyan-400 bg-slate-950/60 text-cyan-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                {txt.tabs.blueTeam}
                {machine.defense.completed && (
                  <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] text-cyan-300">
                    ✓
                  </span>
                )}
              </button>
            </div>

            {/* TAB 1: TERMINAL */}
            {activeTab === "terminal" && (
              <div className="flex h-[620px] flex-col bg-[#05080f]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/80 px-3 py-2">
                  <div className="flex flex-wrap gap-1.5">
                    {machine.quickCommands.map((qCmd) => (
                      <button
                        key={qCmd}
                        type="button"
                        onClick={() => executeCommand(qCmd)}
                        className="rounded border border-slate-700/80 bg-slate-900 px-2 py-1 font-mono text-[11px] text-emerald-300 transition hover:border-emerald-500/50 hover:bg-slate-800"
                      >
                        {qCmd.length > 38 ? `${qCmd.slice(0, 38)}...` : qCmd}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTermLines([])}
                    className="flex items-center gap-1 rounded border border-slate-800 px-2 py-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                    {txt.clearTerm}
                  </button>
                </div>

                <div className="terminal-scroll flex-1 space-y-3 overflow-y-auto p-4 font-mono text-xs">
                  {termLines.map((line) => (
                    <div key={line.id} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            line.prompt.startsWith("root")
                              ? "font-bold text-rose-400"
                              : "text-emerald-400"
                          }
                        >
                          {line.prompt}$
                        </span>
                        <span className="text-white">{line.command}</span>
                      </div>
                      {line.output && (
                        <pre className="whitespace-pre-wrap break-words pl-3 text-slate-300">
                          {line.output}
                        </pre>
                      )}
                    </div>
                  ))}
                  <div ref={termEndRef} />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void executeCommand(cmdInput);
                  }}
                  className="flex items-center gap-2 border-t border-slate-800 bg-slate-950 px-3 py-2.5"
                >
                  <span
                    className={`font-mono text-xs font-semibold ${
                      userCtx.startsWith("root") ? "text-rose-400" : "text-emerald-400"
                    }`}
                  >
                    {userCtx}:{cwd}$
                  </span>
                  <input
                    type="text"
                    value={cmdInput}
                    disabled={termBusy}
                    onKeyDown={handleTerminalKeyDown}
                    onChange={(e) => setCmdInput(e.target.value)}
                    placeholder={txt.terminalHelp}
                    className="flex-1 bg-transparent font-mono text-xs text-white placeholder:text-slate-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={termBusy}
                    className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {txt.sendCmd}
                  </button>
                </form>
              </div>
            )}

            {/* TAB 2: WEB / API PROBE */}
            {activeTab === "web" && (
              <div className="space-y-4 p-5">
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {txt.quickPresets}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {machine.webEndpoints.map((ep, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setWebMethod(ep.method);
                          setWebPath(ep.path);
                          setWebHeaders(JSON.stringify(ep.sampleHeaders ?? {}, null, 2));
                          setWebBody(ep.sampleBody ?? "");
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-left font-mono text-[11px] text-amber-300 hover:border-amber-500/50"
                      >
                        <span className="mr-1.5 font-bold text-white">{ep.method}</span>
                        {ep.path}
                        <div className="font-sans text-[10px] text-slate-400">
                          {ep.description[lang]}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleWebProbeSubmit} className="space-y-3">
                  <div className="flex gap-2">
                    <select
                      value={webMethod}
                      onChange={(e) => setWebMethod(e.target.value as "GET" | "POST")}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs font-bold text-white"
                    >
                      <option value="GET">GET</option>
                      <option value="POST">POST</option>
                    </select>
                    <input
                      type="text"
                      value={webPath}
                      onChange={(e) => setWebPath(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                    >
                      {txt.sendRequest}
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">{txt.webHeaders}</label>
                      <textarea
                        rows={3}
                        value={webHeaders}
                        onChange={(e) => setWebHeaders(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[11px] text-slate-200 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">{txt.webBody}</label>
                      <textarea
                        rows={3}
                        value={webBody}
                        onChange={(e) => setWebBody(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[11px] text-slate-200 focus:outline-none"
                      />
                    </div>
                  </div>
                </form>

                {webResult && (
                  <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span
                        className={`rounded px-2 py-0.5 font-bold ${
                          webResult.status < 300
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        HTTP {webResult.status} {webResult.statusText}
                      </span>
                      <span className="text-[11px] text-slate-500">Target: {machine.ip}</span>
                    </div>
                    <pre className="max-h-60 overflow-auto rounded-lg bg-[#05080f] p-3 font-mono text-xs text-emerald-200">
                      {webResult.body}
                    </pre>
                  </div>
                )}

                {liveSocLines.length > 0 && (
                  <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 p-3">
                    <div className="font-mono text-[11px] font-semibold text-cyan-300">
                      LIVE SOC TELEMETRY:
                    </div>
                    <div className="mt-1 space-y-1 font-mono text-[11px] text-cyan-100/80">
                      {liveSocLines.map((l, idx) => (
                        <div key={idx}>{l}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SOC LOGS & BLUE TEAM DEFENSE */}
            {activeTab === "blue" && (
              <div className="space-y-5 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white">{machine.defense.title[lang]}</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      {machine.defense.description[lang]}
                    </p>
                  </div>
                  <span className="shrink-0 rounded bg-cyan-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-cyan-300">
                    +{machine.defense.xp} Blue XP
                  </span>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-300">{txt.socLogsTitle}</div>
                  <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-[#05080f] p-3 font-mono text-[11px] leading-relaxed text-amber-200">
                    {machine.defense.socLogs.join("\n")}
                  </pre>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span>{txt.vulnCodeTitle}</span>
                    <span className="font-mono text-[11px] text-rose-300">
                      {machine.defense.vulnerableFile}
                    </span>
                  </div>
                  <pre className="overflow-x-auto rounded-xl border border-rose-500/30 bg-[#05080f] p-3 font-mono text-[11px] text-rose-200">
                    {machine.defense.vulnerableCode}
                  </pre>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-200">{txt.choosePatchTitle}</div>
                  {machine.defense.options.map((opt) => {
                    const active = selectedPatch === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedPatch(opt.id);
                          setPatchResult(null);
                        }}
                        className={`w-full rounded-xl border p-3.5 text-left transition ${
                          active
                            ? "border-cyan-400 bg-cyan-500/10"
                            : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                        }`}
                      >
                        <div className="text-xs font-semibold text-white">{opt.label[lang]}</div>
                        <pre className="mt-2 overflow-x-auto rounded-lg bg-[#05080f] p-2 font-mono text-[11px] text-cyan-200">
                          {opt.codePreview}
                        </pre>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={!selectedPatch}
                    onClick={handleVerifyPatch}
                    className="flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-40"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {txt.verifyPatch}
                  </button>
                  <span className="font-mono text-[11px] text-slate-400">
                    {machine.defense.mitreMitigation}
                  </span>
                </div>

                {patchResult && (
                  <div
                    className={`rounded-xl border p-4 text-xs ${
                      patchResult.passed
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                        : "border-rose-500/40 bg-rose-500/10 text-rose-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      {patchResult.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="h-4 w-4 text-rose-400" />
                      )}
                      <span>{patchResult.passed ? txt.patchSuccess : txt.patchFailed}</span>
                    </div>
                    <div className="mt-2 font-mono text-[11px] opacity-90">{patchResult.log}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
