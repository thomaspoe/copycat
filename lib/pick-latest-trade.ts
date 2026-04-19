import type { PolyTrade } from "@/lib/watcher";

/**
 * When several unseen trades arrive in one poll, only the newest (by API timestamp) may be copied.
 * Older ones are returned as `others` for mark-seen + skip without hitting the CLOB / sim sizing.
 */
export function pickLatestEligibleTrade(trades: PolyTrade[]): { latest: PolyTrade | null; others: PolyTrade[] } {
  if (trades.length === 0) return { latest: null, others: [] };
  const sorted = [...trades].sort((a, b) => b.timestamp - a.timestamp);
  return { latest: sorted[0]!, others: sorted.slice(1) };
}
