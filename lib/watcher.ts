import type { TradeSide } from "@/lib/types";
import { isValidTargetAddress } from "@/lib/parse-polymarket-target";

const DATA_API_URL = process.env.DATA_API_URL ?? "https://data-api.polymarket.com";

export interface PolyTrade {
  txHash: string;
  conditionId: string;
  tokenId: string;
  side: TradeSide;
  price: number;
  size: number;
  usdcSize: number;
  outcome: string;
  title: string;
  timestamp: number;
}

type RawActivity = {
  transactionHash: string;
  conditionId: string;
  asset: string;
  side: TradeSide;
  price: number;
  size: number;
  usdcSize: number;
  outcome: string;
  title: string;
  timestamp: number;
};

function normalise(a: RawActivity): PolyTrade {
  return {
    txHash: a.transactionHash,
    conditionId: a.conditionId,
    tokenId: a.asset,
    side: a.side,
    price: Number(a.price),
    size: Number(a.size),
    usdcSize: Number(a.usdcSize),
    outcome: a.outcome,
    title: a.title,
    timestamp: Number(a.timestamp),
  };
}

// Seen-trade dedup store (per server process).
const seenTxHashes = new Set<string>();
/** First time we observed this tx in the feed while it was still unseen (for copy window). */
const firstSeenAt = new Map<string, number>();
let activeTargetWallet: string | null = null;

export function getSeenTxHashesCount() {
  return seenTxHashes.size;
}

export function markSeen(txHash: string) {
  seenTxHashes.add(txHash);
  firstSeenAt.delete(txHash);
}

export function isSeen(txHash: string) {
  return seenTxHashes.has(txHash);
}

function formatCopyWindowLabel(copyWithinMs: number): string {
  if (copyWithinMs < 60_000) return `${Math.round(copyWithinMs / 1000)}s`;
  const m = copyWithinMs / 60_000;
  return Number.isInteger(m) ? `${m}m` : `${m.toFixed(1)}m`;
}

/**
 * Trades we have not copied yet. If copyWithinMs > 0, only those still inside the window from first observation.
 * Trades past the window are marked seen and returned in windowExpired for UI / logs.
 */
export function collectTradesWithinCopyWindow(
  trades: PolyTrade[],
  copyWithinMs: number,
): {
  eligible: PolyTrade[];
  windowExpired: Record<string, { kind: "skipped"; message: string }>;
} {
  const windowExpired: Record<string, { kind: "skipped"; message: string }> = {};

  if (copyWithinMs <= 0) {
    firstSeenAt.clear();
    const eligible = trades.filter((t) => !isSeen(t.txHash));
    return { eligible, windowExpired };
  }

  const now = Date.now();
  const inFeed = new Set(trades.map((t) => t.txHash));

  for (const h of Array.from(firstSeenAt.keys())) {
    if (!inFeed.has(h) && !isSeen(h)) firstSeenAt.delete(h);
  }

  const eligible: PolyTrade[] = [];
  const label = formatCopyWindowLabel(copyWithinMs);

  for (const t of trades) {
    if (isSeen(t.txHash)) continue;

    if (!firstSeenAt.has(t.txHash)) {
      firstSeenAt.set(t.txHash, now);
    }

    const seenMs = firstSeenAt.get(t.txHash)!;
    if (now - seenMs > copyWithinMs) {
      markSeen(t.txHash);
      windowExpired[t.txHash] = {
        kind: "skipped",
        message: `Outside ${label} copy window`,
      };
      continue;
    }

    eligible.push(t);
  }

  return { eligible, windowExpired };
}

export async function fetchTargetTrades(userAddress: string): Promise<PolyTrade[]> {
  const user = userAddress.trim().toLowerCase();
  if (!isValidTargetAddress(user)) throw new Error("Invalid target wallet address");

  if (activeTargetWallet !== user) {
    seenTxHashes.clear();
    firstSeenAt.clear();
    activeTargetWallet = user;
  }

  const url =
    `${DATA_API_URL}/activity` +
    `?user=${user}` +
    `&type=TRADE` +
    `&sortBy=TIMESTAMP` +
    `&sortDirection=DESC` +
    `&limit=20`;

  const res = await fetch(url, { next: { revalidate: 0 } });
  if (!res.ok) throw new Error(`Data API error: ${res.status}`);

  const data = (await res.json()) as RawActivity[];
  return data.map(normalise);
}
