import type { CopyConfig } from "@/lib/executor";
import type { PolyTrade } from "@/lib/watcher";

/** Mirrors sizing in `executeCopyTrade` (no slippage / book check). */
export function estimateOurBetUsd(trade: PolyTrade, walletBalanceUsdc: number, config: CopyConfig): number {
  const upside = 1 / trade.price - 1;
  if (upside < config.minUpsidePct) return 0;
  return Math.min(walletBalanceUsdc * config.normalPct, config.normalMaxUsd);
}
