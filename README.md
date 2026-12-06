# CyberForge — Attack & Defense Cyber Range

Интерактивная платформа кибербезопасности в стиле TryHackMe с фокусом на **эксплойтинг уязвимых машин (Red Team)** и **анализ логов + устранение уязвимостей (Blue Team)** на базе Cloudflare Workers + Cloudflare D1 (SQL) + React.

## Возможности
- **6 полноценных машин:** `Shadow Staging`, `VaultPay API`, `FinCore Portal`, `PipeBreak CI/CD`, `Phantom Metadata`, `NightWatch DFIR` (Web, API/JWT, SQLi, Docker Escape, Cloud SSRF, DFIR).
- **Встроенный AttackBox-терминал и Web / API Probe** прямо в браузере.
- **Dual-Phase Attack & Defense:** после взлома доступна фаза Blue Team (анализ `access.log` / `auth.log`, сравнение *Hacker vs SOC*, проверка патча повторной атакой).
- **Визуальный дашборд:** Red/Blue XP, SVG-радар навыков, матрица техник MITRE ATT&CK, глобальный рейтинг и печатная карточка сертификата.
- **Двуязычный интерфейс:** переключатель `RU / EN`.

## Локальный запуск
```bash
npm install
npm run db:migrate:local
npm run dev
```

## Тесты и сборка
```bash
npm run typecheck
npm test
npm run build
```

## Деплой на Cloudflare + GitHub
1. Создайте D1 базу данных:
   ```bash
   npx wrangler d1 create cyberforge-db
   ```
   Вставьте полученный `database_id` в `wrangler.jsonc`.
2. Примените SQL-миграцию к удалённой D1 базе:
   ```bash
   npm run db:migrate:remote
   ```
3. Задеплойте приложение:
   ```bash
   npm run deploy
   ```
4. Подключите репозиторий к GitHub (`git remote add origin ... && git push -u origin main`) — и вы также можете настроить авто-деплой через Cloudflare Workers Builds из GitHub.
