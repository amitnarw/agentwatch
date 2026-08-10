# agentwatch Roadmap

## v0.1.0 (current) — Foundation

- [x] Package scaffold (TypeScript, ESM, MIT)
- [x] Core types (`ApprovalRequest`, `ApprovalDecision`, `Surface`, `SourceAdapter`)
- [x] In-memory approval queue
- [x] Daemon with local HTTP API (port 7842)
- [x] Telegram surface (bot, keyboards, approval flow)
- [x] Claude Code `PermissionRequest` hook adapter
- [x] Cursor `hooks.json` adapter
- [x] OpenCode permission config adapter
- [x] CLI: `init`, `start`, `status`, `install`, `uninstall`
- [x] JSONC comment stripping (ported from cc-connect)

## v0.2.0 — Polish & hardening

- [ ] `agentwatch init` chat ID auto-detection polish
- [ ] Custom feedback (✏️ Custom button) via force_reply
- [ ] Live status pinned message (evolving single message)
- [ ] Better error handling / daemon crash recovery
- [ ] More tests (daemon, adapters, hook scripts)
- [ ] CI (GitHub Actions: typecheck, lint, test)

## v0.3.0 — Web surface

- [ ] Local web UI at `http://localhost:7842/ui`
- [ ] WebSocket for live updates
- [ ] Approve/reject from browser

## v1.0.0 — Stable

- [ ] Android app (Capacitor or native)
- [ ] npm publish
- [ ] Documentation site

## Future ideas

- [ ] tmux watcher fallback (borrow from Lucarne) for users who refuse hooks
- [ ] MCP Elicitation surface
- [ ] Multi-project config
- [ ] Voice approvals (Telegram voice → Whisper)
