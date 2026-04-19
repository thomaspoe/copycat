import type { CopyConfig } from "@/lib/executor";
import type { PolyTrade } from "@/lib/watcher";
import { useSimStore } from "@/lib/simStore";

const EMULATION_DELAY_MS = 300;

function delay(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

export type SimExecutionResult =
  | { skipped: true; reason: string }
  | { skipped: false; dollarAmount: number; shares: number; entryOdds: number };

async function fetchCurrentOdds(tokenId: string): Promise<number | null> {
  try {
    const res = await fetch(`/api/odds?tokenId=${encodeURIComponent(tokenId)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { midpoint?: number };
    return typeof data.midpoint === "number" && Number.isFinite(data.midpoint) ? data.midpoint : null;
  } catch {
    return null;
  }
}

export async function simExecuteTrade(trade: PolyTrade, config: CopyConfig): Promise<SimExecutionResult> {
  await delay(EMULATION_DELAY_MS);
  try {
    const { sim } = useSimStore.getState();
    const wallet = sim.balance;

    if (!config.autoEnabled) {
      useSimStore.getState().simExecute({
        status: "skipped",
        skipReason: "Bot paused",
        marketTitle: trade.title,
        conditionId: trade.conditionId,
        tokenId: trade.tokenId,
        side: trade.side,
        outcome: trade.outcome,
        odds: trade.price,
        dollarAmount: 0,
        shares: 0,
        targetTraderOdds: trade.price,
        slippage: 0,
      });
      return { skipped: true, reason: "Bot paused" };
    }

    const upside = 1 / trade.price - 1;
    if (upside < config.minUpsidePct) {
      useSimStore.getState().simExecute({
        status: "skipped",
        skipReason: `Upside ${(upside * 100).toFixed(1)}% below min ${(config.minUpsidePct * 100).toFixed(0)}%`,
        marketTitle: trade.title,
        conditionId: trade.conditionId,
        tokenId: trade.tokenId,
        side: trade.side,
        outcome: trade.outcome,
        odds: trade.price,
        dollarAmount: 0,
        shares: 0,
        targetTraderOdds: trade.price,
        slippage: 0,
      });
      return { skipped: true, reason: "Below upside filter" };
    }

    const dollarAmount = Math.min(wallet * config.normalPct, config.normalMaxUsd);

    if (dollarAmount < 1) {
      useSimStore.getState().simExecute({
        status: "skipped",
        skipReason: "Insufficient balance",
        marketTitle: trade.title,
        conditionId: trade.conditionId,
        tokenId: trade.tokenId,
        side: trade.side,
        outcome: trade.outcome,
        odds: trade.price,
        dollarAmount: 0,
        shares: 0,
        targetTraderOdds: trade.price,
        slippage: 0,
      });
      return { skipped: true, reason: "Insufficient balance" };
    }

    const currentBook = await fetchCurrentOdds(trade.tokenId);
    const simEntryOdds = currentBook ?? trade.price;
    const slippage = Math.abs(simEntryOdds - trade.price) / trade.price;

    if (slippage > config.maxSlippagePct) {
      useSimStore.getState().simExecute({
        status: "skipped",
        skipReason: `Slippage ${(slippage * 100).toFixed(1)}% exceeds max`,
        marketTitle: trade.title,
        conditionId: trade.conditionId,
        tokenId: trade.tokenId,
        side: trade.side,
        outcome: trade.outcome,
        odds: simEntryOdds,
        dollarAmount: 0,
        shares: 0,
        targetTraderOdds: trade.price,
        slippage,
      });
      return { skipped: true, reason: "Slippage too high" };
    }

    if (trade.side === "BUY") {
      const shares = dollarAmount / simEntryOdds;
      useSimStore.getState().simExecute({
        status: "filled",
        marketTitle: trade.title,
        conditionId: trade.conditionId,
        tokenId: trade.tokenId,
        side: trade.side,
        outcome: trade.outcome,
        odds: simEntryOdds,
        dollarAmount,
        shares,
        targetTraderOdds: trade.price,
        slippage,
      });
      return { skipped: false, dollarAmount, shares, entryOdds: simEntryOdds };
    }

    const pos = useSimStore.getState().sim.positions.find((p) => p.tokenId === trade.tokenId && p.status === "open");
    if (!pos) {
      useSimStore.getState().simExecute({
        status: "skipped",
        skipReason: "No open sim position for this token",
        marketTitle: trade.title,
        conditionId: trade.conditionId,
        tokenId: trade.tokenId,
        side: trade.side,
        outcome: trade.outcome,
        odds: simEntryOdds,
        dollarAmount: 0,
        shares: 0,
        targetTraderOdds: trade.price,
        slippage,
      });
      return { skipped: true, reason: "No position to sell" };
    }

    const sellShares = Math.min(trade.size, pos.shares);
    const proceeds = sellShares * simEntryOdds;

    useSimStore.getState().simExecute({
      status: "filled",
      marketTitle: trade.title,
      conditionId: trade.conditionId,
      tokenId: trade.tokenId,
      side: trade.side,
      outcome: trade.outcome,
      odds: simEntryOdds,
      dollarAmount: proceeds,
      shares: sellShares,
      targetTraderOdds: trade.price,
      slippage,
    });

    return { skipped: false, dollarAmount: proceeds, shares: sellShares, entryOdds: simEntryOdds };
  } finally {
    await delay(EMULATION_DELAY_MS);
  }
}
