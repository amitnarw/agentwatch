import http, { IncomingMessage, ServerResponse } from 'http';
import { getDaemonPort, loadConfig } from '../config/index.js';
import { enqueueApproval, resolveApproval, getPendingCount, generateRequestId } from '../core/queue.js';
import { ApprovalRequest, ApprovalDecision, ToolSource } from '../core/types.js';
import { startSurfaces, stopSurfaces } from '../surfaces/registry.js';

let server: http.Server | null = null;

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 10 * 1024 * 1024) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

async function handleApprove(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = await readBody(req);
  let parsed: Partial<ApprovalRequest> & { source?: ToolSource };
  try {
    parsed = JSON.parse(body);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON body' });
    return;
  }

  const request: ApprovalRequest = {
    requestId: parsed.requestId ?? generateRequestId(),
    source: parsed.source ?? 'claude-code',
    toolName: parsed.toolName ?? 'unknown',
    toolInput: parsed.toolInput ?? {},
    context: {
      cwd: parsed.context?.cwd,
      sessionId: parsed.context?.sessionId,
      timestamp: Date.now(),
    },
  };

  const decision = await enqueueApproval(request);
  sendJson(res, 200, decision);
}

async function handleResolve(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = await readBody(req);
  let parsed: { requestId?: string; decision?: ApprovalDecision };
  try {
    parsed = JSON.parse(body);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON body' });
    return;
  }

  if (!parsed.requestId || !parsed.decision) {
    sendJson(res, 400, { error: 'requestId and decision are required' });
    return;
  }

  const ok = resolveApproval(parsed.requestId, parsed.decision);
  if (!ok) {
    sendJson(res, 404, { error: 'No pending approval for requestId' });
    return;
  }
  sendJson(res, 200, { ok: true });
}

function handleHealth(_req: IncomingMessage, res: ServerResponse): void {
  sendJson(res, 200, {
    status: 'ok',
    pendingApprovals: getPendingCount(),
    timestamp: new Date().toISOString(),
  });
}

function route(req: IncomingMessage, res: ServerResponse): void {
  const url = req.url ?? '/';
  const method = req.method ?? 'GET';

  if (method === 'GET' && url === '/health') {
    handleHealth(req, res);
    return;
  }

  if (method === 'POST' && url === '/approve') {
    handleApprove(req, res).catch((err) => {
      console.error('[Daemon] /approve error:', err);
      sendJson(res, 500, { error: 'Internal error' });
    });
    return;
  }

  if (method === 'POST' && url === '/resolve') {
    handleResolve(req, res).catch((err) => {
      console.error('[Daemon] /resolve error:', err);
      sendJson(res, 500, { error: 'Internal error' });
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
}

export async function startDaemon(): Promise<void> {
  if (server) {
    return;
  }
  const port = getDaemonPort();
  server = http.createServer(route);
  await new Promise<void>((resolve) => {
    server!.listen(port, () => {
      console.log(`[Daemon] Listening on http://localhost:${port}`);
      resolve();
    });
  });

  const config = loadConfig();
  await startSurfaces(config.surfaces);
}

export async function stopDaemon(): Promise<void> {
  await stopSurfaces();
  if (!server) {
    return;
  }
  await new Promise<void>((resolve) => {
    server!.close(() => resolve());
  });
  server = null;
  console.log('[Daemon] Stopped');
}
