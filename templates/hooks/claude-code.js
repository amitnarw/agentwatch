#!/usr/bin/env node
// agentwatch Claude Code PermissionRequest hook.
// Reads the hook event JSON from stdin, forwards it to the agentwatch daemon,
// and writes the decision to stdout in Claude Code's expected format.
//
// Claude Code hook output format:
//   - Plain text: "allow" | "deny" | "ask"
//   - Structured: {"hookSpecificOutput":{"decision":{"behavior":"allow|deny","message":"..."}}}
//
// This script has NO dependencies — it must run in Claude Code's restricted env.

"use strict";

const DAEMON_PORT = process.env.AGENTWATCH_PORT || "7842";
const DAEMON_URL = `http://localhost:${DAEMON_PORT}/approve`;

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

function buildRequest(input) {
  return {
    source: "claude-code",
    toolName: input.tool_name || "unknown",
    toolInput: input.tool_input || {},
    context: {
      cwd: input.cwd,
      sessionId: input.session_id,
      timestamp: Date.now(),
    },
  };
}

function toHookOutput(decision) {
  if (decision.decision === "approve") {
    return JSON.stringify({
      hookSpecificOutput: { decision: { behavior: "allow" } },
    });
  }
  if (decision.decision === "reject") {
    return JSON.stringify({
      hookSpecificOutput: {
        decision: { behavior: "deny", message: decision.reason || "Rejected by user" },
      },
    });
  }
  // modify or unknown -> ask (fall through to Claude Code's own prompt)
  return "ask";
}

async function main() {
  const raw = await readStdin();
  let input = {};
  try {
    input = JSON.parse(raw);
  } catch {
    // Not JSON — fall through to ask
    process.stdout.write("ask");
    return;
  }

  const request = buildRequest(input);

  try {
    const response = await fetch(DAEMON_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(600000), // 10 min, matches daemon timeout
    });
    const decision = await response.json();
    process.stdout.write(toHookOutput(decision));
  } catch (err) {
    // Daemon unreachable — fall through to Claude Code's own prompt
    console.error(`[agentwatch] Daemon unreachable: ${err.message}`);
    process.stdout.write("ask");
  }
}

main().catch(() => {
  process.stdout.write("ask");
});
