import { ApprovalRequest, ApprovalDecision } from './types.js';

interface PendingApproval {
  request: ApprovalRequest;
  resolve: (decision: ApprovalDecision) => void;
  timeout: ReturnType<typeof setTimeout>;
  startTime: number;
  resolved: boolean;
}

const pendingApprovals: Map<string, PendingApproval> = new Map();

const DEFAULT_TIMEOUT_MS = 600000; // 10 minutes

export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export function enqueueApproval(
  request: ApprovalRequest,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<ApprovalDecision> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      const pending = pendingApprovals.get(request.requestId);
      if (pending && !pending.resolved) {
        pending.resolved = true;
        pendingApprovals.delete(request.requestId);
        resolve({ decision: 'reject', reason: 'timeout' });
      }
    }, timeoutMs);

    pendingApprovals.set(request.requestId, {
      request,
      resolve,
      timeout,
      startTime: Date.now(),
      resolved: false,
    });
  });
}

export function resolveApproval(
  requestId: string,
  decision: ApprovalDecision
): boolean {
  const pending = pendingApprovals.get(requestId);
  if (!pending || pending.resolved) {
    return false;
  }
  pending.resolved = true;
  clearTimeout(pending.timeout);
  pendingApprovals.delete(requestId);
  pending.resolve(decision);
  return true;
}

export function getPendingCount(): number {
  return pendingApprovals.size;
}

export function hasPendingApprovals(): boolean {
  return pendingApprovals.size > 0;
}

export function getPendingRequest(requestId: string): ApprovalRequest | null {
  return pendingApprovals.get(requestId)?.request ?? null;
}
