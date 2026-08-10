import { describe, it, expect, vi } from 'vitest';
import {
  enqueueApproval,
  resolveApproval,
  getPendingCount,
  hasPendingApprovals,
  generateRequestId,
} from '../src/core/queue.js';
import { ApprovalRequest } from '../src/core/types.js';

function makeRequest(overrides: Partial<ApprovalRequest> = {}): ApprovalRequest {
  return {
    requestId: generateRequestId(),
    source: 'claude-code',
    toolName: 'Bash',
    toolInput: { command: 'ls' },
    context: { cwd: '/tmp', timestamp: Date.now() },
    ...overrides,
  };
}

describe('approval queue', () => {
  it('resolves an approval with the decision', async () => {
    const req = makeRequest();
    const promise = enqueueApproval(req);
    const ok = resolveApproval(req.requestId, { decision: 'approve' });
    expect(ok).toBe(true);
    const decision = await promise;
    expect(decision.decision).toBe('approve');
  });

  it('returns false when resolving an unknown request', () => {
    const ok = resolveApproval('nonexistent', { decision: 'reject' });
    expect(ok).toBe(false);
  });

  it('returns false when resolving an already-resolved request', async () => {
    const req = makeRequest();
    const promise = enqueueApproval(req);
    resolveApproval(req.requestId, { decision: 'approve' });
    const second = resolveApproval(req.requestId, { decision: 'reject' });
    expect(second).toBe(false);
    await promise;
  });

  it('auto-rejects on timeout', async () => {
    vi.useFakeTimers();
    const req = makeRequest();
    const promise = enqueueApproval(req, 1000);
    vi.advanceTimersByTime(1001);
    const decision = await promise;
    expect(decision.decision).toBe('reject');
    expect(decision.reason).toBe('timeout');
    vi.useRealTimers();
  });

  it('tracks pending count', async () => {
    const req1 = makeRequest();
    const req2 = makeRequest();
    enqueueApproval(req1);
    enqueueApproval(req2);
    expect(getPendingCount()).toBe(2);
    expect(hasPendingApprovals()).toBe(true);
    resolveApproval(req1.requestId, { decision: 'approve' });
    expect(getPendingCount()).toBe(1);
    resolveApproval(req2.requestId, { decision: 'reject' });
    expect(getPendingCount()).toBe(0);
    expect(hasPendingApprovals()).toBe(false);
  });
});
