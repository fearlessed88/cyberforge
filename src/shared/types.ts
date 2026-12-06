export type Lang = "ru" | "en";

export type Difficulty = "Easy" | "Medium" | "Hard";

export type Category = "Web + Linux" | "API Security" | "SQLi + Forensics" | "DevSecOps" | "Cloud / SSRF" | "Blue Team";

export interface LocalizedText {
  ru: string;
  en: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  role: string;
  specialty: string;
  redXp: number;
  blueXp: number;
  streakDays: number;
  createdAt: string;
}

export interface AttackTaskPublic {
  id: string;
  order: number;
  phase: "red";
  stage: "recon" | "foothold" | "privesc";
  title: LocalizedText;
  prompt: LocalizedText;
  xp: number;
  hintCost: number;
  mitreId: string;
  completed: boolean;
  hintUnlocked: boolean;
  hintText?: LocalizedText;
  usedHint?: boolean;
}

export interface DefenseOptionPublic {
  id: string;
  label: LocalizedText;
  codePreview: string;
}

export interface DefenseChallengePublic {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  xp: number;
  mitreMitigation: string;
  vulnerableFile: string;
  vulnerableCode: string;
  socLogs: string[];
  hackerVsSoc: {
    hackerAction: LocalizedText;
    socTelemetry: LocalizedText;
    detectionRule: string;
  };
  options: DefenseOptionPublic[];
  completed: boolean;
}

export interface WebEndpointHint {
  method: "GET" | "POST";
  path: string;
  description: LocalizedText;
  sampleBody?: string;
  sampleHeaders?: Record<string, string>;
}

export interface MachineSummary {
  id: string;
  name: string;
  tagline: LocalizedText;
  difficulty: Difficulty;
  category: Category;
  os: string;
  ip: string;
  mitreTags: string[];
  redXpTotal: number;
  blueXpTotal: number;
  tasksTotal: number;
  tasksCompleted: number;
  defenseCompleted: boolean;
  status: "unsolved" | "in_progress" | "pwned" | "hardened";
}

export interface MachineDetail extends MachineSummary {
  briefing: LocalizedText;
  objectives: LocalizedText[];
  quickCommands: string[];
  webEndpoints: WebEndpointHint[];
  tasks: AttackTaskPublic[];
  defense: DefenseChallengePublic;
}

export interface TerminalResult {
  command: string;
  output: string;
  cwd: string;
  userContext: string;
  timestamp: string;
}

export interface WebProbeResult {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  socLogLine: string;
}

export interface SkillMetric {
  key: string;
  label: LocalizedText;
  score: number;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  specialty: string;
  redXp: number;
  blueXp: number;
  totalXp: number;
  machinesPwned: number;
  machinesPatched: number;
}

export interface ActivityItem {
  id: number;
  username: string;
  machineId: string;
  machineName: string;
  eventType: string;
  xpDelta: number;
  createdAt: string;
}

export interface DashboardPayload {
  stats: {
    totalOperators: number;
    totalFlagsCaptured: number;
    totalVulnsPatched: number;
    totalMachines: number;
  };
  leaderboard: LeaderboardEntry[];
  activityFeed: ActivityItem[];
  skills: SkillMetric[];
  mitreMastered: string[];
}
