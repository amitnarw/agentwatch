#!/usr/bin/env node
// agentwatch Cursor hook.
// Reads the hook event JSON from stdin, forwards it to the agentwatch daemon,
// and writes the decision to stdout in Cursor's expected format.
//
// Cursor hook output format (for permission-gating events):
//   {"permission": "allow" | "deny" | "ask"}
//
// This script has NO dependencies — it must run in Cursor's restricted env.

"use strict";

const DAEMON_PORT = process.env.AGENTWATCH_PORT || "7842";
const DAEMON_URL = `http://localhost:${DAEMON_PORT}/approve`;

// Events that gate permission. Others (postToolUse, afterFileEdit, etc.)
// are informational and should pass through without blocking.
const GATING_EVENTS = new Set([
  "beforeShellExecution",
  "beforeMCPExecution",
  "beforeReadFile",
  "preToolUse",
]);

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
    source: "cursor",
    toolName: input.toolName || input.tool || input.eventName || "unknown",
    toolInput: input.toolInput || input.args || input.command || {},
    context: {
      cwd: input.cwd || input.workspace,
      sessionId: input.sessionId,
      timestamp: Date.now(),
    },
  };
}

function toHookOutput(decision) {
  if (decision.decision === "approve") {
    return JSON.stringify({ permission: "allow" });
  }
  if (decision.decision === "reject") {
    return JSON.stringify({ permission: "deny" });
  }
  return JSON.stringify({ permission: "ask" });
}

async function main() {
  const raw = await readStdin();
  let input = {};
  try {
    input = JSON.parse(raw);
  } catch {
    process.stdout.write(JSON.stringify({ permission: "ask" }));
    return;
  }

  const eventName = input.eventName || input.event || "";
  if (!GATING_EVENTS.has(eventName)) {
    // Non-gating event — pass through
    process.stdout.write(JSON.stringify({ permission: "allow" }));
    return;
  }

  const request = buildRequest(input);

  try {
    const response = await fetch(DAEMON_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(600000), // 10 min
    });
    const decision = await response.json();
    process.stdout.write(toHookOutput(decision));
  } catch (err) {
    console.error(`[agentwatch] Daemon unreachable: ${err.message}`);
    process.stdout.write(JSON.stringify({ permission: "ask" }));
  }
}

main().catch(() => {
  process.stdout.write(JSON.stringify({ permission: "ask" }));
});
