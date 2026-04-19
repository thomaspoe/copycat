import type { ExecutionResult } from "@/lib/executor";

export type FeedStatus =
  | { kind: "pending" }
  | { kind: "copied"; result: ExecutionResult & { skipped: false } }
  | { kind: "skipped"; reason: string }
  | { kind: "error"; error: string };

const executionLog: Array<{
  id: string;
  market: string;
  side: "BUY" | "SELL";
  betUsd: number;
  fillPrice?: number;
  status: string;
  timestamp: number;
}> = [];

export function appendExecutionLog(entry: (typeof executionLog)[number]) {
  executionLog.unshift(entry);
  if (executionLog.length > 200) executionLog.length = 200;
}

export function getExecutionLog() {
  return executionLog;
}

