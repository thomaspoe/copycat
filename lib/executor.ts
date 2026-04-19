import { AssetType, OrderType, Side } from "@polymarket/clob-client";
import { getClobClient } from "@/lib/polymarket";
import type { PolyTrade } from "@/lib/watcher";

export interface CopyConfig {
  autoEnabled: boolean;
  normalPct: number;
  normalMaxUsd: number;
  /** Max ms after we first observe an unseen trade to allow copying; 0 = no limit */
  copyWithinMs: number;
  minUpsidePct: number;
  maxSlippagePct: number;
}

export type ExecutionResult =
  | { skipped: true; reason: string }
  | {
      skipped: false;
      orderId?: string;
      filled?: string | number;
      dollarSpent: number;
      marketTitle: string;
      side: "BUY" | "SELL";
      price: number;
      timestamp: number;
      note?: string;
    };

function getBestAsk(asks: Array<{ price: string }>): number {
  // CLOB returns asks sorted high->low; best ask is the minimum price.
  let best = Number.POSITIVE_INFINITY;
  for (const a of asks) best = Math.min(best, Number(a.price));
  return Number.isFinite(best) ? best : 1;
}

function getBestBid(bids: Array<{ price: string }>): number {
  // CLOB returns bids sorted low->high; best bid is the maximum price.
  let best = 0;
  for (const b of bids) best = Math.max(best, Number(b.price));
  return best || 0;
}

export async function getUsdcBalance(): Promise<number> {
  const client = await getClobClient();
  const resp = await client.getBalanceAllowance({ asset_type: AssetType.COLLATERAL });
  return Number(resp.balance);
}

export async function executeCopyTrade(
  trade: PolyTrade,
  walletBalanceUsdc: number,
  config: CopyConfig,
): Promise<ExecutionResult> {
  if (!config.autoEnabled) return { skipped: true, reason: "Bot paused" };

  // 1) Upside filter
  const upside = 1 / trade.price - 1;
  if (upside < config.minUpsidePct) {
    return {
      skipped: true,
      reason: `Upside ${(upside * 100).toFixed(1)}% below min ${(config.minUpsidePct * 100).toFixed(0)}%`,
    };
  }

  // 2) Size calculation (single path — no longshot tier)
  const dollarAmount = Math.min(walletBalanceUsdc * config.normalPct, config.normalMaxUsd);
  if (dollarAmount < 1) return { skipped: true, reason: "Insufficient balance" };

  // 3) Slippage guard
  const client = await getClobClient();
  const book = await client.getOrderBook(trade.tokenId);
  const bestAsk = getBestAsk(book.asks);
  const bestBid = getBestBid(book.bids);

  const refPrice = trade.side === "BUY" ? bestAsk : bestBid || bestAsk;
  const slippage = Math.abs(refPrice - trade.price) / trade.price;
  if (slippage > config.maxSlippagePct) {
    return {
      skipped: true,
      reason: `Slippage ${(slippage * 100).toFixed(1)}% exceeds max ${(config.maxSlippagePct * 100).toFixed(0)}%`,
    };
  }

  // 4) Execute — FAK market order
  const side = trade.side === "BUY" ? Side.BUY : Side.SELL;

  const resp = await client.createAndPostMarketOrder(
    {
      tokenID: trade.tokenId,
      // BUY: USDC to spend. SELL: shares to sell (we handle full-close in cancel route).
      amount: trade.side === "BUY" ? dollarAmount : trade.size,
      side,
      feeRateBps: 0,
      orderType: OrderType.FAK,
    },
    undefined,
    OrderType.FAK,
  );

  const filled = resp?.matched_amount ?? resp?.matchedAmount;
  const orderId = resp?.order_id ?? resp?.orderId ?? resp?.orderID;

  return {
    skipped: false,
    orderId,
    filled,
    dollarSpent: dollarAmount,
    marketTitle: trade.title,
    side: trade.side,
    price: refPrice,
    timestamp: Date.now(),
  };
}

