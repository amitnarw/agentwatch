# BORROWED.md — What agentwatch Takes From Existing Projects

This document records exactly what `agentwatch` borrows from existing open-source
projects, what we skip, and what we write fresh. It exists so we never lose track
of attribution and so we make deliberate (not accidental) design decisions.

Research date: 2026-08-10. Primary source studied: `chenhg5/cc-connect` (cloned to
`D:\amit\research\cc-connect`).

---

## 1. cc-connect (chenhg5) — MIT

Repo: https://github.com/chenhg5/cc-connect
14,815 stars, Go core + Node npm wrapper, active (daily commits).

### Key architectural finding

cc-connect does **NOT** use `hooks.json` for Cursor or OpenCode. It drives those
agents via their **CLIs in headless mode**:

- **Cursor**: `agent --print --output-format stream-json` (drives the Cursor Agent CLI)
- **OpenCode**: `opencode run --format json` (headless mode)
- **Claude Code**: uses the **hooks** mechanism (`PermissionRequest` hook in settings.json)
- **tmux**: watches a tmux pane, sends keystrokes, polls `capture-pane`

This is a critical correction to our earlier plan. We assumed all three tools use
hooks. In reality only Claude Code has a first-class hook mechanism that cc-connect
uses. Cursor and OpenCode are driven via their CLIs.

### What we BORROW (port to TypeScript)

| Pattern | Source file | What we take |
|---------|-------------|--------------|
| Claude Code `PermissionRequest` hook stdin/out protocol | `agent/claudecode/cc_hooks.go` | The exact JSON shape sent to hook stdin (`session_id`, `hook_event_name`, `tool_name`, `tool_input`, `cwd`, `permission_mode`, `transcript_path`) and the decision output format (`hookSpecificOutput.decision.behavior` = allow/deny, plus plain-text "allow"/"deny"/"ask" fallback) |
| Claude Code settings.json merge order | `agent/claudecode/cc_hooks.go` `settingsPaths()` | Read order: `~/.claude/settings.json`, `~/.claude/settings.local.json`, `<workdir>/.claude/settings.json`, `<workdir>/.claude/settings.local.json` |
| JSONC comment stripping | `agent/claudecode/cc_hooks.go` `stripJSONC()` | Claude Code settings.json allows `//` and `/* */` comments; we must strip them before parsing. Port this exact algorithm. |
| Hook matcher logic | `agent/claudecode/cc_hooks.go` `matchHookEntry()` | Empty or `*` matcher matches all; otherwise case-insensitive exact match |
| Hook decision parsing | `agent/claudecode/cc_hooks.go` `parseHookOutput()` | Plain text first ("allow"/"deny"/"ask"), then structured JSON |
| npm binary-download pattern | `npm/install.js`, `npm/run.js` | `postinstall` downloads a platform-specific binary; `run.js` checks version and re-installs if stale. **We likely won't need this** (we're pure TypeScript, no compiled binary) but the version-check pattern is useful. |
| npm package shape | `npm/package.json` | `bin` entry, `files` whitelist, `postinstall` hook |

### What we SKIP

| Pattern | Why we skip |
|---------|-------------|
| Go core | We're TypeScript-only by design |
| 13 chat platforms | We're Telegram-first (then web, then Android) |
| 10+ agents | We're Claude Code + Cursor + OpenCode only |
| Multi-project TOML config | We use simple JSON in `~/.agentwatch/` |
| `/mode yolo` auto-approve | We're always-ask by design |
| Cursor via `agent` CLI | We'll use Cursor's `hooks.json` instead (see below) |
| OpenCode via `opencode run` headless | We'll use OpenCode's permission config instead |
| tmux watcher | Future feature (borrow from Lucarne instead) |
| Voice/STT/TTS | Out of scope for v0.1.0 |
| Scheduled tasks / cron | Out of scope for v0.1.0 |
| Provider switching / model routing | Out of scope for v0.1.0 |

### Design decision: Cursor via hooks.json vs CLI

cc-connect drives Cursor via the `agent` CLI. We choose **Cursor's `hooks.json`**
(`beforeShellExecution`, `beforeMCPExecution`, `beforeReadFile`, `afterFileEdit`,
`preToolUse`, `postToolUse`) instead, because:

1. It's the native, documented mechanism (cursor.com/docs/hooks)
2. It works with the Cursor IDE itself, not just the headless `agent` CLI
3. It matches our "hooks-first" philosophy
4. It's simpler than parsing `stream-json` output

This is a deliberate divergence from cc-connect. We'll verify Cursor's hooks.json
format during Phase 4.

---

## 2. slopus/happy — MIT

Repo: https://github.com/slopus/happy
23,266 stars, TypeScript, mobile + web client for Claude Code/Codex.

### What we BORROW (concept, not code)

| Pattern | What we take |
|---------|--------------|
| Mobile app UX patterns | Their iOS/Android app is the gold standard for "monitor your agent from your phone". We borrow the *concept* for our future Android app (Phase 8). |
| Push notification for permission requests | Their core value prop. We replicate via Telegram. |
| E2E encryption concept | Note for future web/Android surfaces. |

### What we SKIP

| Pattern | Why we skip |
|---------|-------------|
| `happy claude` / `happy codex` wrapper | Requires launching via their wrapper instead of the native tool. We want the user to keep using Claude Code/Cursor natively, with agentwatch as a layer. |
| Their own app (not Telegram) | We're Telegram-first. |
| Their server/relay | We're local-first. |

---

## 3. grinev/opencode-telegram-bot — MIT

Repo: https://github.com/grinev/opencode-telegram-bot
1,015 stars, TypeScript, OpenCode mobile client via Telegram.

### What we BORROW

| Pattern | What we take |
|---------|--------------|
| OpenCode-specific Telegram UX | Their code is TypeScript and directly readable. We study it for OpenCode integration patterns (Phase 5). |
| OpenCode telemetry/session handling | How they wrap OpenCode and surface its state to Telegram. |

### What we SKIP

| Pattern | Why we skip |
|---------|-------------|
| OpenCode-only scope | We're multi-tool. |
| Their bot architecture | We have our own Telegram surface. |

---

## 4. tuchg/Lucarne — MIT

Repo: https://github.com/tuchg/Lucarne
329 stars, Rust, "0-intrusion" tmux watch + Telegram/WeChat/Feishu.

### What we BORROW (concept, future)

| Pattern | What we take |
|---------|--------------|
| "0-intrusion" tmux watcher | For users who refuse to install hooks. Watch the terminal pane for permission prompts, reply via send-keys. **Future feature** — not in v0.1.0. |

### What we SKIP

| Pattern | Why we skip |
|---------|-------------|
| Rust | We're TypeScript-only. |
| WeChat/Feishu | Telegram-first. |
| tmux-only (no hooks) | Hooks are our primary path; tmux is a fallback. |

---

## 5. Our own ai-interceptor code (MIT, ours)

Repo: `D:\amit\ai-interceptor` (deprecated proxy).

### What we BORROW (move into agentwatch)

| Pattern | Source file | What we take |
|---------|-------------|--------------|
| Telegram bot core | `src/telegram/bot.ts` | Long-polling bot, message queue, rate limiting, callback handling, force_reply |
| Telegram commands | `src/telegram/commands.ts` | `/start`, `/away`, `/desk`, `/status`, `/clear`, callback routing |
| Telegram keyboards | `src/telegram/keyboards.ts` | Approval + command inline keyboards |
| Live status pinned message | `src/services/liveStatus.ts` | Single evolving pinned message, throttled edits, `flushId` stale guard |
| Approval orchestration | `src/services/approvalService.ts` | Promise-based approval, timeout, custom input via force_reply |
| Coding conventions | `CLAUDE.md` | No classes, module-level functions, Map-based state |

### What we SKIP

| Pattern | Why we skip |
|---------|-------------|
| HTTP proxy (routes/openai.ts, anthropic.ts) | Deprecated. agentwatch is hooks-first. |
| MiniMax backend | Deprecated. |
| BullMQ / Redis queue | Over-engineered. We use an in-memory Map. |
| SSE parser | Only needed for the proxy path, which we're dropping. |

---

## Summary: What agentwatch is

- **TypeScript-only** (single runtime, no compiled binary)
- **Hooks-first** for Claude Code (native `PermissionRequest` hook)
- **hooks.json** for Cursor (native, documented)
- **Permission config** for OpenCode
- **Telegram-first** surface (then web, then Android)
- **Always-ask** (no auto-approve)
- **Per-project** install
- **Simple JSON config** in `~/.agentwatch/`
- **In-memory Map** approval queue

## Attribution

- Claude Code hook protocol, settings merge, JSONC stripping: **cc-connect** (MIT)
- Telegram bot UX, live status, approval flow: **our own ai-interceptor** (MIT)
- Mobile UX inspiration: **slopus/happy** (MIT)
- OpenCode integration reference: **grinev/opencode-telegram-bot** (MIT)
- tmux fallback concept: **tuchg/Lucarne** (MIT)
