import { NextResponse } from "next/server";

import type { ApiResponse } from "@/lib/types";
import { pickLatestEligibleTrade } from "@/lib/pick-latest-trade";
import {
  collectTradesWithinCopyWindow,
  fetchTargetTrades,
  markSeen,
  type PolyTrade,
} from "@/lib/watcher";
import { executeCopyTrade, getUsdcBalance, type CopyConfig } from "@/lib/executor";
import { getRuntimeConfig, setRuntimeConfig } from "@/lib/config";
import { appendExecutionLog, getExecutionLog } from "@/lib/session-store";
import { isValidTargetAddress, parsePolymarketProfileInput } from "@/lib/parse-polymarket-target";

function resolveTargetWallet(req: Request): string {
  const headerRaw = req.headers.get("X-Copycat-Target")?.trim();
  if (headerRaw) {
    const fromUrl = parsePolymarketProfileInput(headerRaw);
    const addr = fromUrl ?? (isValidTargetAddress(headerRaw) ? headerRaw.toLowerCase() : null);
    if (addr) return addr;
  }
  const env = process.env.NEXT_PUBLIC_TARGET_WALLET?.trim();
  if (env && isValidTargetAddress(env)) return env.toLowerCase();
  throw new Error("Set a copy target (paste profile link in the app) or NEXT_PUBLIC_TARGET_WALLET in .env");
}

function classifyResult(
  r:
    | { skipped: true; reason: string }
    | { skipped: false; dollarSpent: number; price: number; marketTitle: string; side: "BUY" | "SELL" },
) {
  if (r.skipped) return { kind: "skipped" as const, message: r.reason };
  return { kind: "copied" as const, message: "Copied" };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { config?: CopyConfig };
    if (!body.config) throw new Error("Missing config");
    setRuntimeConfig(body.config);
    const payload: ApiResponse<{ ok: true }> = { success: true, data: { ok: true } };
    return NextResponse.json(payload);
  } catch (e) {
    const payload: ApiResponse<never> = {
      success: false,
      error: e instanceof Error ? e.message : "Failed to set config",
    };
    return NextResponse.json(payload, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const mode = req.headers.get("X-Copycat-Mode") === "sim" ? "sim" : "live";
    const config = getRuntimeConfig();
    const targetWallet = resolveTargetWallet(req);
    const trades = await fetchTargetTrades(targetWallet);

    const { eligible: eligibleTrades, windowExpired } = collectTradesWithinCopyWindow(trades, config.copyWithinMs);
    const { latest, others: olderTrades } = pickLatestEligibleTrade(eligibleTrades);
    const newTrades: PolyTrade[] = latest ? [latest] : [];

    const supersededMsg = "Superseded by newer trade";
    const statuses: Record<
      string,
      {
        kind: "copied" | "skipped" | "error";
        message: string;
      }
    > = { ...windowExpired };

    for (const t of olderTrades) {
      markSeen(t.txHash);
      statuses[t.txHash] = { kind: "skipped", message: supersededMsg };
    }

    if (mode === "live") {
      for (const txHash of Object.keys(windowExpired)) {
        const t = trades.find((x) => x.txHash === txHash);
        if (!t) continue;
        appendExecutionLog({
          id: txHash,
          market: t.title,
          side: t.side,
          betUsd: t.usdcSize,
          status: `Skipped: ${windowExpired[txHash].message}`,
          timestamp: Date.now(),
        });
      }
      for (const t of olderTrades) {
        appendExecutionLog({
          id: t.txHash,
          market: t.title,
          side: t.side,
          betUsd: t.usdcSize,
          status: `Skipped: ${supersededMsg}`,
          timestamp: Date.now(),
        });
      }
    }

    if (newTrades.length > 0) {
      if (mode === "sim") {
        for (const t of newTrades) {
          markSeen(t.txHash);
        }
      } else {
        const balance = await getUsdcBalance();
        for (const t of newTrades) {
          markSeen(t.txHash);
          try {
            const result = await executeCopyTrade(t, balance, config);

            const classified = classifyResult(result);
            statuses[t.txHash] = classified;

            appendExecutionLog({
              id: t.txHash,
              market: t.title,
              side: t.side,
              betUsd: t.usdcSize,
              fillPrice: result.skipped ? undefined : result.price,
              status: result.skipped ? `Skipped: ${result.reason}` : "Copied",
              timestamp: Date.now(),
            });
          } catch (e) {
            statuses[t.txHash] = {
              kind: "error",
              message: e instanceof Error ? e.message : "Execution failed",
            };
            appendExecutionLog({
              id: t.txHash,
              market: t.title,
              side: t.side,
              betUsd: t.usdcSize,
              status: `Error: ${e instanceof Error ? e.message : "Execution failed"}`,
              timestamp: Date.now(),
            });
          }
        }
      }
    }

    const payload: ApiResponse<{
      trades: PolyTrade[];
      newTrades: PolyTrade[];
      statuses: typeof statuses;
      executionLog: ReturnType<typeof getExecutionLog>;
      config: CopyConfig;
    }> = {
      success: true,
      data: {
        trades,
        newTrades,
        statuses,
        executionLog: getExecutionLog(),
        config,
      },
    };

    return NextResponse.json(payload);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to fetch target activity";
    const hint =
      msg.toLowerCase().includes("allowance") || msg.toLowerCase().includes("not enough allowance")
        ? "Not enough allowance. Run `npx ts-node scripts/setup-allowances.ts` once."
        : msg;

    const payload: ApiResponse<never> = { success: false, error: hint };
    return NextResponse.json(payload, { status: 500 });
  }
}

