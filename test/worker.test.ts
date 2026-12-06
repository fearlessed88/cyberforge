import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";

interface TestEnv extends Env {
  TEST_MIGRATIONS: D1Migration[];
}

describe("CyberForge Worker & D1 Integration", () => {
  beforeAll(async () => {
    const testEnv = env as TestEnv;
    await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);
  });

  it("returns healthy D1 status on /api/health", async () => {
    const res = await exports.default.fetch("http://localhost/api/health");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; d1: boolean };
    expect(body.status).toBe("ok");
    expect(body.d1).toBe(true);
  });

  it("lists all 6 attack/defense machines and dashboard seed data", async () => {
    const res = await exports.default.fetch("http://localhost/api/machines");
    expect(res.status).toBe(200);
    const data = (await res.json()) as { machines: Array<{ id: string }> };
    expect(data.machines).toHaveLength(6);

    const dashRes = await exports.default.fetch("http://localhost/api/dashboard");
    expect(dashRes.status).toBe(200);
    const dash = (await dashRes.json()) as { leaderboard: Array<{ username: string }> };
    expect(dash.leaderboard.length).toBeGreaterThanOrEqual(3);
  });

  it("registers an operator, runs terminal/web probe, submits flags, and verifies Blue Team patch", async () => {
    const regRes = await exports.default.fetch("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "test_hacker",
        email: "test_hacker@cyberforge.local",
        password: "Password123!",
        specialty: "red-blue",
      }),
    });
    expect(regRes.status).toBe(201);
    const setCookie = regRes.headers.get("Set-Cookie");
    expect(setCookie).toBeTruthy();
    const cookieHeader = setCookie!.split(";")[0];

    // Run terminal recon command
    const termRes = await exports.default.fetch("http://localhost/api/machines/shadow-staging/terminal", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ command: "curl http://10.10.14.22/.env.backup" }),
    });
    expect(termRes.status).toBe(200);
    const termBody = (await termRes.json()) as { output: string };
    expect(termBody.output).toContain("CF{staging_env_exposed_2026}");

    // Submit wrong flag -> 400
    const badFlagRes = await exports.default.fetch("http://localhost/api/machines/shadow-staging/submit-flag", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ taskId: "recon-port", flag: "CF{wrong}" }),
    });
    expect(badFlagRes.status).toBe(400);

    // Submit correct flag -> 200 & Red XP awarded
    const goodFlagRes = await exports.default.fetch("http://localhost/api/machines/shadow-staging/submit-flag", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ taskId: "recon-port", flag: "CF{staging_env_exposed_2026}" }),
    });
    expect(goodFlagRes.status).toBe(200);
    const flagJson = (await goodFlagRes.json()) as { correct: boolean; xpEarned: number };
    expect(flagJson.correct).toBe(true);
    expect(flagJson.xpEarned).toBe(100);

    // Verify wrong Blue Team patch fails
    const badPatch = await exports.default.fetch("http://localhost/api/machines/shadow-staging/verify-patch", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ optionId: "opt-1" }),
    });
    expect(badPatch.status).toBe(200);
    expect(((await badPatch.json()) as { passed: boolean }).passed).toBe(false);

    // Verify correct Blue Team patch passes & awards Blue XP
    const goodPatch = await exports.default.fetch("http://localhost/api/machines/shadow-staging/verify-patch", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ optionId: "opt-2" }),
    });
    expect(goodPatch.status).toBe(200);
    const patchJson = (await goodPatch.json()) as { passed: boolean; xpEarned: number };
    expect(patchJson.passed).toBe(true);
    expect(patchJson.xpEarned).toBe(200);

    // Confirm updated Red + Blue XP persisted in D1
    const meRes = await exports.default.fetch("http://localhost/api/auth/me", {
      headers: { Cookie: cookieHeader },
    });
    const meJson = (await meRes.json()) as { user: { redXp: number; blueXp: number } };
    expect(meJson.user.redXp).toBe(100);
    expect(meJson.user.blueXp).toBe(200);
  });
});
