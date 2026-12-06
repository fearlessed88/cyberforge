import type {
  DashboardPayload,
  LocalizedText,
  MachineDetail,
  MachineSummary,
  TerminalResult,
  UserProfile,
  WebProbeResult,
} from "../shared/types";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json()) as T & { error?: string; message?: string };
  if (!res.ok) {
    throw new Error(data.error || data.message || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  me: () =>
    requestJson<{ user: UserProfile | null }>("/api/auth/me"),

  register: (payload: { username: string; email: string; password: string; specialty: string }) =>
    requestJson<{ user: UserProfile }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { identifier: string; password: string }) =>
    requestJson<{ user: UserProfile }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  demoLogin: () =>
    requestJson<{ user: UserProfile }>("/api/auth/demo", {
      method: "POST",
    }),

  logout: () =>
    requestJson<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
    }),

  listMachines: () =>
    requestJson<{ machines: MachineSummary[] }>("/api/machines"),

  getMachine: (id: string) =>
    requestJson<{
      machine: MachineDetail;
      terminalHistory: Array<{ command: string; output: string; created_at: string }>;
    }>(`/api/machines/${encodeURIComponent(id)}`),

  runTerminal: (machineId: string, command: string) =>
    requestJson<TerminalResult>(`/api/machines/${encodeURIComponent(machineId)}/terminal`, {
      method: "POST",
      body: JSON.stringify({ command }),
    }),

  runWebProbe: (
    machineId: string,
    payload: { method: string; path: string; headers: Record<string, string>; body: string }
  ) =>
    requestJson<WebProbeResult>(`/api/machines/${encodeURIComponent(machineId)}/web-probe`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  unlockHint: (machineId: string, taskId: string) =>
    requestJson<{ ok: boolean; hintText: LocalizedText }>(`/api/machines/${encodeURIComponent(machineId)}/hint`, {
      method: "POST",
      body: JSON.stringify({ taskId }),
    }),

  submitFlag: (machineId: string, taskId: string, flag: string) =>
    requestJson<{ correct: boolean; alreadyCompleted: boolean; xpEarned: number }>(
      `/api/machines/${encodeURIComponent(machineId)}/submit-flag`,
      {
        method: "POST",
        body: JSON.stringify({ taskId, flag }),
      }
    ),

  verifyPatch: (machineId: string, optionId: string) =>
    requestJson<{ passed: boolean; xpEarned?: number; verificationLog: string }>(
      `/api/machines/${encodeURIComponent(machineId)}/verify-patch`,
      {
        method: "POST",
        body: JSON.stringify({ optionId }),
      }
    ),

  getDashboard: () => requestJson<DashboardPayload>("/api/dashboard"),
};
