# agentwatch

Watch your AI agents. Approve their actions. From anywhere.

`agentwatch` lets you monitor and approve AI agent actions (file writes, shell
commands, file reads, MCP calls) from Telegram — with a local web UI and Android
app on the roadmap. It works via **native hooks** for Claude Code and Cursor, and
permission config for OpenCode, so it works with any subscription tier
(Pro/Max/Free) — no base URL changes required. It is installed per-project.

## Status

Early development (v0.1.0). Foundation, daemon, approval queue, Telegram surface,
and source adapters (Claude Code, Cursor, OpenCode) are in place.

## Install

```bash
npm install -g agentwatch
```

## Usage

```bash
agentwatch init       # Interactive setup (bot token, chat ID)
agentwatch install    # Install hooks into the current project
agentwatch start      # Start the daemon (foreground, Ctrl+C to stop)
agentwatch status     # Show status
agentwatch uninstall  # Remove hooks from the current project
```

## How it works

```
AI tool (Claude Code / Cursor / OpenCode)
        │  native hook fires
        ▼
  hook script ──POST──▶ agentwatch daemon (localhost:7842)
                              │
                              ▼
                        approval queue
                              │
                              ▼
                        Telegram surface
```

- **Claude Code**: uses the `PermissionRequest` hook in `.claude/settings.json`
- **Cursor**: uses `hooks.json` events (`beforeShellExecution`, `beforeMCPExecution`, etc.)
- **OpenCode**: has no hook mechanism, so it's configured to `ask` for dangerous tools in its own TUI

## Architecture

```
src/
├── core/
│   ├── types.ts            # ApprovalRequest, ApprovalDecision, Surface, SourceAdapter
│   ├── queue.ts            # In-memory approval queue
│   └── mode.ts             # desk/away mode
├── surfaces/
│   ├── registry.ts
│   └── telegram/           # Telegram bot + keyboards
├── sourceAdapters/
│   ├── registry.ts
│   ├── claudeCode.ts       # Claude Code PermissionRequest hook
│   ├── cursor.ts           # Cursor hooks.json
│   ├── opencode.ts         # OpenCode permission config
│   └── jsonc.ts            # JSONC comment stripping
├── daemon/
│   └── server.ts           # Local HTTP API on port 7842
├── cli/
│   └── init.ts             # Setup wizard
└── cli.ts                  # CLI entry point
```

## License

MIT
