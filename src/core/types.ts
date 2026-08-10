export type ToolSource =
  | 'claude-code'
  | 'cursor'
  | 'opencode';

export type ApprovalDecisionValue = 'approve' | 'reject' | 'modify';

export interface ApprovalRequest {
  requestId: string;
  source: ToolSource;
  toolName: string;
  toolInput: unknown;
  context: {
    cwd?: string;
    sessionId?: string;
    timestamp: number;
  };
}

export interface ApprovalDecision {
  decision: ApprovalDecisionValue;
  modifiedInput?: unknown;
  reason?: string;
}

export interface Surface {
  id: string;
  start(): Promise<void>;
  stop(): Promise<void>;
  present(req: ApprovalRequest): Promise<ApprovalDecision>;
}

export interface SourceAdapter {
  id: ToolSource;
  detect(): Promise<boolean>;
  install(targetPath: string): Promise<void>;
  uninstall(targetPath: string): Promise<void>;
}
