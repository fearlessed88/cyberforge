import { Hono } from "hono";
import type { DashboardPayload, LeaderboardEntry, SkillMetric, UserProfile } from "../shared/types";
import {
  buildSessionCookie,
  constantTimeEqualStrings,
  extractSessionToken,
  generateRandomHex,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "./auth";
import {
  MACHINES,
  buildMachineDetail,
  buildMachineSummary,
  getMachineById,
  type ProgressRow,
} from "./machines";

interface UserRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  salt: string;
  role: string;
  specialty: string;
  red_xp: number;
  blue_xp: number;
  streak_days: number;
  created_at: string;
}

type AppContext = {
  Bindings: Env;
  Variables: {
    user: UserRow | null;
  };
};

const app = new Hono<AppContext>();

function toPublicUser(row: UserRow): UserProfile {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    specialty: row.specialty,
    redXp: row.red_xp,
    blueXp: row.blue_xp,
    streakDays: row.streak_days,
    createdAt: row.created_at,
  };
}

async function ensureSeedData(db: D1Database): Promise<void> {
  const countRow = await db.prepare("SELECT COUNT(*) as cnt FROM users").first<{ cnt: number }>();
  if ((countRow?.cnt ?? 0) > 0) return;

  const now = new Date();
  const iso = (minsAgo: number) => new Date(now.getTime() - minsAgo * 60000).toISOString();
  const demoPass = await hashPassword("CyberForge#Seed2026");

  const seedUsers = [
    {
      id: "seed-op-1",
      username: "k1ra_red",
      email: "kira@cyberforge.local",
      specialty: "red-team",
      redXp: 1450,
      blueXp: 480,
      streak: 12,
      createdAt: iso(1440 * 8),
    },
    {
      id: "seed-op-2",
      username: "n0x_sentinel",
      email: "nox@cyberforge.local",
      specialty: "blue-team",
      redXp: 640,
      blueXp: 1180,
      streak: 9,
      createdAt: iso(1440 * 6),
    },
    {
      id: "seed-op-3",
      username: "v3ctor_root",
      email: "vector@cyberforge.local",
      specialty: "red-blue",
      redXp: 980,
      blueXp: 720,
      streak: 5,
      createdAt: iso(1440 * 4),
    },
  ];

  const batch: D1PreparedStatement[] = [];

  for (const u of seedUsers) {
    batch.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO users (id, username, email, password_hash, salt, role, specialty, red_xp, blue_xp, streak_days, created_at)
           VALUES (?, ?, ?, ?, ?, 'operator', ?, ?, ?, ?, ?)`
        )
        .bind(u.id, u.username, u.email, demoPass.hash, demoPass.salt, u.specialty, u.redXp, u.blueXp, u.streak, u.createdAt)
    );
  }

  const seedProgress: Array<[string, string, string, "red" | "blue", number, number]> = [
    ["seed-op-1", "shadow-staging", "recon-port", "red", 100, 120],
    ["seed-op-1", "shadow-staging", "user-flag", "red", 150, 110],
    ["seed-op-1", "shadow-staging", "root-flag", "red", 250, 95],
    ["seed-op-1", "shadow-staging", "patch-shadow-staging", "blue", 200, 80],
    ["seed-op-1", "vault-api", "recon-idor", "red", 120, 70],
    ["seed-op-1", "vault-api", "jwt-forge", "red", 180, 65],
    ["seed-op-1", "vault-api", "vault-root", "red", 260, 50],
    ["seed-op-2", "fincore-portal", "sqli-login", "red", 120, 140],
    ["seed-op-2", "fincore-portal", "patch-fincore-sqli", "blue", 230, 130],
    ["seed-op-2", "nightwatch-soc", "dfir-ip", "red", 120, 45],
    ["seed-op-2", "nightwatch-soc", "dfir-cron", "red", 170, 40],
    ["seed-op-2", "nightwatch-soc", "dfir-c2", "red", 230, 35],
    ["seed-op-2", "nightwatch-soc", "patch-nightwatch-dfir", "blue", 250, 28],
    ["seed-op-3", "shadow-staging", "recon-port", "red", 100, 60],
    ["seed-op-3", "shadow-staging", "user-flag", "red", 150, 55],
    ["seed-op-3", "shadow-staging", "root-flag", "red", 250, 42],
    ["seed-op-3", "shadow-staging", "patch-shadow-staging", "blue", 200, 19],
  ];

  for (const [uid, mid, sid, phase, xp, mins] of seedProgress) {
    batch.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO user_progress (user_id, machine_id, step_id, phase, xp_earned, used_hint, completed_at)
           VALUES (?, ?, ?, ?, ?, 0, ?)`
        )
        .bind(uid, mid, sid, phase, xp, iso(mins))
    );
  }

  const seedEvents: Array<[string, string, string, string, string, number, number]> = [
    ["seed-op-1", "k1ra_red", "vault-api", "VaultPay API", "pwned_root", 260, 50],
    ["seed-op-2", "n0x_sentinel", "nightwatch-soc", "NightWatch DFIR", "patched", 250, 28],
    ["seed-op-3", "v3ctor_root", "shadow-staging", "Shadow Staging", "patched", 200, 19],
    ["seed-op-1", "k1ra_red", "shadow-staging", "Shadow Staging", "pwned_root", 250, 95],
  ];

  for (const [uid, uname, mid, mname, etype, xp, mins] of seedEvents) {
    batch.push(
      db
        .prepare(
          `INSERT INTO activity_feed (user_id, username, machine_id, machine_name, event_type, xp_delta, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(uid, uname, mid, mname, etype, xp, iso(mins))
    );
  }

  await db.batch(batch);
}

async function createSessionForUser(db: D1Database, userId: string): Promise<string> {
  const token = generateRandomHex(32);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await db
    .prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .bind(tokenHash, userId, expiresAt, now.toISOString())
    .run();
  return token;
}

async function getUserProgress(db: D1Database, userId: string): Promise<{ rows: ProgressRow[]; hints: Set<string> }> {
  const [progressRes, hintsRes] = await Promise.all([
    db
      .prepare("SELECT machine_id, step_id, phase, xp_earned, used_hint FROM user_progress WHERE user_id = ?")
      .bind(userId)
      .all<ProgressRow>(),
    db
      .prepare("SELECT machine_id, step_id FROM hint_unlocks WHERE user_id = ?")
      .bind(userId)
      .all<{ machine_id: string; step_id: string }>(),
  ]);

  const hints = new Set<string>(hintsRes.results.map((h) => `${h.machine_id}:${h.step_id}`));
  return { rows: progressRes.results, hints };
}

function computeSkills(progressRows: ProgressRow[]): SkillMetric[] {
  const buckets: Record<string, { score: number; max: number; label: { ru: string; en: string } }> = {
    web: { score: 0, max: 0, label: { ru: "Web & Recon", en: "Web & Recon" } },
    api: { score: 0, max: 0, label: { ru: "API & Auth", en: "API & Auth" } },
    privesc: { score: 0, max: 0, label: { ru: "PrivEsc / Escape", en: "PrivEsc / Escape" } },
    cloud: { score: 0, max: 0, label: { ru: "Cloud & CI/CD", en: "Cloud & CI/CD" } },
    defense: { score: 0, max: 0, label: { ru: "Blue Team & DFIR", en: "Blue Team & DFIR" } },
  };

  const completedSet = new Set(progressRows.map((r) => `${r.machine_id}:${r.step_id}`));

  for (const m of MACHINES) {
    for (const task of m.tasks) {
      const done = completedSet.has(`${m.id}:${task.id}`);
      const targetKey =
        task.stage === "privesc"
          ? "privesc"
          : m.category === "API Security"
            ? "api"
            : m.category === "Cloud / SSRF" || m.category === "DevSecOps"
              ? "cloud"
              : m.category === "Blue Team"
                ? "defense"
                : "web";
      buckets[targetKey].max += task.xp;
      if (done) buckets[targetKey].score += task.xp;
    }
    buckets.defense.max += m.defense.xp;
    if (completedSet.has(`${m.id}:${m.defense.id}`)) {
      buckets.defense.score += m.defense.xp;
    }
  }

  return Object.entries(buckets).map(([key, b]) => ({
    key,
    label: b.label,
    score: b.max > 0 ? Math.min(100, Math.round((b.score / b.max) * 100)) : 0,
  }));
}

function computeMitreMastered(progressRows: ProgressRow[]): string[] {
  const completed = new Set(progressRows.map((r) => `${r.machine_id}:${r.step_id}`));
  const tags = new Set<string>();
  for (const m of MACHINES) {
    for (const task of m.tasks) {
      if (completed.has(`${m.id}:${task.id}`)) tags.add(task.mitreId);
    }
    if (completed.has(`${m.id}:${m.defense.id}`)) {
      tags.add(m.defense.mitreMitigation.split(" ")[0]);
    }
  }
  return Array.from(tags);
}

// Middleware: structured logging + attach authenticated user if valid session exists
app.use("/api/*", async (c, next) => {
  try {
    await ensureSeedData(c.env.DB);
    const token = extractSessionToken(c.req.raw);
    let user: UserRow | null = null;
    if (token) {
      const tokenHash = await sha256Hex(token);
      const session = await c.env.DB.prepare(
        `SELECT u.* FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`
      )
        .bind(tokenHash, new Date().toISOString())
        .first<UserRow>();
      user = session ?? null;
    }
    c.set("user", user);
    await next();
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "api_error",
        path: new URL(c.req.url).pathname,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return c.json({ error: "Internal server error" }, 500);
  }
});

app.get("/api/health", async (c) => {
  const ping = await c.env.DB.prepare("SELECT 1 as ok").first<{ ok: number }>();
  return c.json({ status: "ok", d1: ping?.ok === 1, timestamp: new Date().toISOString() });
});

// =========================================================================
// Auth Endpoints
// =========================================================================
app.post("/api/auth/register", async (c) => {
  const body = await c.req.json<{
    username?: string;
    email?: string;
    password?: string;
    specialty?: string;
  }>();

  const username = (body.username ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const specialty = ["red-team", "blue-team", "red-blue"].includes(body.specialty ?? "")
    ? (body.specialty as string)
    : "red-blue";

  if (!/^[a-zA-Z0-9_-]{3,24}$/.test(username)) {
    return c.json({ error: "Username must be 3-24 chars (letters, digits, _ or -)" }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: "Invalid email address" }, 400);
  }
  if (password.length < 6) {
    return c.json({ error: "Password must be at least 6 characters" }, 400);
  }

  const existing = await c.env.DB.prepare("SELECT id FROM users WHERE username = ? OR email = ?")
    .bind(username, email)
    .first<{ id: string }>();
  if (existing) {
    return c.json({ error: "Username or email is already registered" }, 409);
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const { hash, salt } = await hashPassword(password);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO users (id, username, email, password_hash, salt, role, specialty, red_xp, blue_xp, streak_days, created_at)
       VALUES (?, ?, ?, ?, ?, 'operator', ?, 0, 0, 1, ?)`
    ).bind(userId, username, email, hash, salt, specialty, now),
    c.env.DB.prepare(
      `INSERT INTO activity_feed (user_id, username, machine_id, machine_name, event_type, xp_delta, created_at)
       VALUES (?, ?, 'cyberforge', 'CyberForge Range', 'registered', 0, ?)`
    ).bind(userId, username, now),
  ]);

  const token = await createSessionForUser(c.env.DB, userId);
  const created = await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first<UserRow>();
  if (!created) return c.json({ error: "Failed to load created user" }, 500);

  console.log(JSON.stringify({ message: "user_registered", username }));
  c.header("Set-Cookie", buildSessionCookie(token, c.req.url));
  return c.json({ user: toPublicUser(created) }, 201);
});

app.post("/api/auth/login", async (c) => {
  const body = await c.req.json<{ identifier?: string; password?: string }>();
  const identifier = (body.identifier ?? "").trim();
  const password = body.password ?? "";

  if (!identifier || !password) {
    return c.json({ error: "Missing credentials" }, 400);
  }

  const user = await c.env.DB.prepare("SELECT * FROM users WHERE username = ? OR email = ?")
    .bind(identifier, identifier.toLowerCase())
    .first<UserRow>();

  if (!user || !(await verifyPassword(password, user.password_hash, user.salt))) {
    return c.json({ error: "Invalid username/email or password" }, 401);
  }

  const token = await createSessionForUser(c.env.DB, user.id);
  c.header("Set-Cookie", buildSessionCookie(token, c.req.url));
  return c.json({ user: toPublicUser(user) });
});

app.post("/api/auth/demo", async (c) => {
  const demoId = "demo-operator-01";
  let user = await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(demoId).first<UserRow>();
  if (!user) {
    const now = new Date().toISOString();
    const { hash, salt } = await hashPassword(generateRandomHex(16));
    await c.env.DB.prepare(
      `INSERT INTO users (id, username, email, password_hash, salt, role, specialty, red_xp, blue_xp, streak_days, created_at)
       VALUES (?, 'demo_operator', 'demo@cyberforge.local', ?, ?, 'operator', 'red-blue', 100, 0, 3, ?)`
    )
      .bind(demoId, hash, salt, now)
      .run();
    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO user_progress (user_id, machine_id, step_id, phase, xp_earned, used_hint, completed_at)
       VALUES (?, 'shadow-staging', 'recon-port', 'red', 100, 0, ?)`
    )
      .bind(demoId, now)
      .run();
    user = await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(demoId).first<UserRow>();
  }
  if (!user) return c.json({ error: "Could not initialize demo user" }, 500);

  const token = await createSessionForUser(c.env.DB, user.id);
  c.header("Set-Cookie", buildSessionCookie(token, c.req.url));
  return c.json({ user: toPublicUser(user) });
});

app.post("/api/auth/logout", async (c) => {
  const token = extractSessionToken(c.req.raw);
  if (token) {
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  c.header("Set-Cookie", buildSessionCookie("", c.req.url, true));
  return c.json({ ok: true });
});

app.get("/api/auth/me", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ user: null });
  const { rows } = await getUserProgress(c.env.DB, user.id);
  return c.json({
    user: toPublicUser(user),
    skills: computeSkills(rows),
    mitreMastered: computeMitreMastered(rows),
  });
});

// =========================================================================
// Machines & Interactive Lab Engine
// =========================================================================
app.get("/api/machines", async (c) => {
  const user = c.get("user");
  const progressRows = user ? (await getUserProgress(c.env.DB, user.id)).rows : [];
  const machines = MACHINES.map((m) => buildMachineSummary(m, progressRows));
  return c.json({ machines });
});

app.get("/api/machines/:id", async (c) => {
  const machine = getMachineById(c.req.param("id"));
  if (!machine) return c.json({ error: "Machine not found" }, 404);

  const user = c.get("user");
  const { rows, hints } = user
    ? await getUserProgress(c.env.DB, user.id)
    : { rows: [], hints: new Set<string>() };

  const terminalHistory = user
    ? (
        await c.env.DB.prepare(
          `SELECT command, output, created_at FROM terminal_history
           WHERE user_id = ? AND machine_id = ?
           ORDER BY id DESC LIMIT 25`
        )
          .bind(user.id, machine.id)
          .all<{ command: string; output: string; created_at: string }>()
      ).results.reverse()
    : [];

  return c.json({
    machine: buildMachineDetail(machine, rows, hints),
    terminalHistory,
  });
});

app.post("/api/machines/:id/terminal", async (c) => {
  const machine = getMachineById(c.req.param("id"));
  if (!machine) return c.json({ error: "Machine not found" }, 404);

  const body = await c.req.json<{ command?: string }>();
  const command = (body.command ?? "").trim().slice(0, 400);
  if (!command) return c.json({ error: "Empty command" }, 400);

  const result = machine.handleTerminal(command);
  const timestamp = new Date().toISOString();

  const user = c.get("user");
  if (user) {
    c.executionCtx.waitUntil(
      c.env.DB.prepare(
        "INSERT INTO terminal_history (user_id, machine_id, command, output, created_at) VALUES (?, ?, ?, ?, ?)"
      )
        .bind(user.id, machine.id, command, result.output, timestamp)
        .run()
    );
  }

  return c.json({
    command,
    output: result.output,
    cwd: result.cwd ?? "~",
    userContext: result.userContext ?? "operator@attackbox",
    timestamp,
  });
});

app.post("/api/machines/:id/web-probe", async (c) => {
  const machine = getMachineById(c.req.param("id"));
  if (!machine) return c.json({ error: "Machine not found" }, 404);

  const body = await c.req.json<{
    method?: string;
    path?: string;
    headers?: Record<string, string>;
    body?: string;
  }>();

  const method = (body.method ?? "GET").toUpperCase();
  const path = body.path ?? "/";
  const headers = body.headers ?? {};
  const payload = body.body ?? "";

  const res = machine.handleWebProbe(method, path, headers, payload);
  return c.json(res);
});

app.post("/api/machines/:id/hint", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Authentication required" }, 401);

  const machine = getMachineById(c.req.param("id"));
  if (!machine) return c.json({ error: "Machine not found" }, 404);

  const body = await c.req.json<{ taskId?: string }>();
  const task = machine.tasks.find((t) => t.id === body.taskId);
  if (!task) return c.json({ error: "Task not found" }, 404);

  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO hint_unlocks (user_id, machine_id, step_id, unlocked_at)
     VALUES (?, ?, ?, ?)`
  )
    .bind(user.id, machine.id, task.id, new Date().toISOString())
    .run();

  return c.json({ ok: true, hintText: task.hintText });
});

app.post("/api/machines/:id/submit-flag", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Authentication required" }, 401);

  const machine = getMachineById(c.req.param("id"));
  if (!machine) return c.json({ error: "Machine not found" }, 404);

  const body = await c.req.json<{ taskId?: string; flag?: string }>();
  const task = machine.tasks.find((t) => t.id === body.taskId);
  if (!task) return c.json({ error: "Task not found" }, 404);

  const submitted = (body.flag ?? "").trim();
  const isCorrect = await constantTimeEqualStrings(submitted, task.flag);
  if (!isCorrect) {
    return c.json({ correct: false, message: "Incorrect flag. Keep digging!" }, 400);
  }

  const already = await c.env.DB.prepare(
    "SELECT id FROM user_progress WHERE user_id = ? AND machine_id = ? AND step_id = ?"
  )
    .bind(user.id, machine.id, task.id)
    .first<{ id: number }>();

  if (already) {
    return c.json({ correct: true, alreadyCompleted: true, xpEarned: 0 });
  }

  const hintUsedRow = await c.env.DB.prepare(
    "SELECT id FROM hint_unlocks WHERE user_id = ? AND machine_id = ? AND step_id = ?"
  )
    .bind(user.id, machine.id, task.id)
    .first<{ id: number }>();

  const usedHint = hintUsedRow ? 1 : 0;
  const xpEarned = Math.max(25, task.xp - (usedHint ? task.hintCost : 0));
  const now = new Date().toISOString();
  const eventType = task.stage === "privesc" ? "pwned_root" : "pwned_user";

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO user_progress (user_id, machine_id, step_id, phase, xp_earned, used_hint, completed_at)
       VALUES (?, ?, ?, 'red', ?, ?, ?)`
    ).bind(user.id, machine.id, task.id, xpEarned, usedHint, now),
    c.env.DB.prepare("UPDATE users SET red_xp = red_xp + ? WHERE id = ?").bind(xpEarned, user.id),
    c.env.DB.prepare(
      `INSERT INTO activity_feed (user_id, username, machine_id, machine_name, event_type, xp_delta, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(user.id, user.username, machine.id, machine.name, eventType, xpEarned, now),
  ]);

  console.log(JSON.stringify({ message: "flag_captured", user: user.username, machine: machine.id, task: task.id, xpEarned }));
  return c.json({ correct: true, alreadyCompleted: false, xpEarned });
});

app.post("/api/machines/:id/verify-patch", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Authentication required" }, 401);

  const machine = getMachineById(c.req.param("id"));
  if (!machine) return c.json({ error: "Machine not found" }, 404);

  const body = await c.req.json<{ optionId?: string }>();
  const optionId = (body.optionId ?? "").trim();
  const passed = optionId === machine.defense.correctOptionId;
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    "INSERT INTO defense_attempts (user_id, machine_id, patch_id, passed, created_at) VALUES (?, ?, ?, ?, ?)"
  )
    .bind(user.id, machine.id, optionId, passed ? 1 : 0, now)
    .run();

  if (!passed) {
    return c.json({
      passed: false,
      verificationLog: machine.defense.patchVerificationLog.failure,
    });
  }

  const already = await c.env.DB.prepare(
    "SELECT id FROM user_progress WHERE user_id = ? AND machine_id = ? AND step_id = ?"
  )
    .bind(user.id, machine.id, machine.defense.id)
    .first<{ id: number }>();

  let xpEarned = 0;
  if (!already) {
    xpEarned = machine.defense.xp;
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO user_progress (user_id, machine_id, step_id, phase, xp_earned, used_hint, completed_at)
         VALUES (?, ?, ?, 'blue', ?, 0, ?)`
      ).bind(user.id, machine.id, machine.defense.id, xpEarned, now),
      c.env.DB.prepare("UPDATE users SET blue_xp = blue_xp + ? WHERE id = ?").bind(xpEarned, user.id),
      c.env.DB.prepare(
        `INSERT INTO activity_feed (user_id, username, machine_id, machine_name, event_type, xp_delta, created_at)
         VALUES (?, ?, ?, ?, 'patched', ?, ?)`
      ).bind(user.id, user.username, machine.id, machine.name, xpEarned, now),
    ]);
  }

  console.log(JSON.stringify({ message: "patch_verified", user: user.username, machine: machine.id, xpEarned }));
  return c.json({
    passed: true,
    xpEarned,
    verificationLog: machine.defense.patchVerificationLog.success,
  });
});

// =========================================================================
// Dashboard & Global Leaderboard
// =========================================================================
app.get("/api/dashboard", async (c) => {
  const user = c.get("user");

  const [operatorsRes, flagsRes, patchesRes, leadersRes, feedRes] = await Promise.all([
    c.env.DB.prepare("SELECT COUNT(*) as cnt FROM users").first<{ cnt: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) as cnt FROM user_progress WHERE phase = 'red'").first<{ cnt: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) as cnt FROM user_progress WHERE phase = 'blue'").first<{ cnt: number }>(),
    c.env.DB.prepare(
      `SELECT u.id, u.username, u.specialty, u.red_xp, u.blue_xp,
              (SELECT COUNT(*) FROM user_progress p WHERE p.user_id = u.id AND p.phase = 'red') as red_steps,
              (SELECT COUNT(*) FROM user_progress p WHERE p.user_id = u.id AND p.phase = 'blue') as blue_steps
       FROM users u
       ORDER BY (u.red_xp + u.blue_xp) DESC
       LIMIT 20`
    ).all<{
      id: string;
      username: string;
      specialty: string;
      red_xp: number;
      blue_xp: number;
      red_steps: number;
      blue_steps: number;
    }>(),
    c.env.DB.prepare(
      `SELECT id, username, machine_id, machine_name, event_type, xp_delta, created_at
       FROM activity_feed
       ORDER BY id DESC
       LIMIT 20`
    ).all<{
      id: number;
      username: string;
      machine_id: string;
      machine_name: string;
      event_type: string;
      xp_delta: number;
      created_at: string;
    }>(),
  ]);

  const leaderboard: LeaderboardEntry[] = leadersRes.results.map((r, idx) => ({
    rank: idx + 1,
    username: r.username,
    specialty: r.specialty,
    redXp: r.red_xp,
    blueXp: r.blue_xp,
    totalXp: r.red_xp + r.blue_xp,
    machinesPwned: Math.floor(r.red_steps / 3),
    machinesPatched: r.blue_steps,
  }));

  const progressRows = user ? (await getUserProgress(c.env.DB, user.id)).rows : [];

  const payload: DashboardPayload = {
    stats: {
      totalOperators: operatorsRes?.cnt ?? 0,
      totalFlagsCaptured: flagsRes?.cnt ?? 0,
      totalVulnsPatched: patchesRes?.cnt ?? 0,
      totalMachines: MACHINES.length,
    },
    leaderboard,
    activityFeed: feedRes.results.map((a) => ({
      id: a.id,
      username: a.username,
      machineId: a.machine_id,
      machineName: a.machine_name,
      eventType: a.event_type,
      xpDelta: a.xp_delta,
      createdAt: a.created_at,
    })),
    skills: computeSkills(progressRows),
    mitreMastered: computeMitreMastered(progressRows),
  };

  return c.json(payload);
});

// Fallback to Cloudflare Workers Static Assets (SPA)
app.all("*", (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
