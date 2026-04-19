import { create } from "zustand";
import { persist } from "zustand/middleware";

const DEFAULT_BALANCE = 200;
const TRADE_LOG_CAP = 500;

export interface SimPosition {
  id: string;
  conditionId: string;
  tokenId: string;
  marketTitle: string;
  side: "BUY" | "SELL";
  outcome: string;
  entryOdds: number;
  shares: number;
  costBasis: number;
  openedAt: number;
  status: "open" | "closed" | "resolved";
  exitOdds?: number;
  exitValue?: number;
  closedAt?: number;
  pnl?: number;
}

export interface SimTrade {
  id: string;
  executedAt: number;
  marketTitle: string;
  conditionId: string;
  tokenId: string;
  side: "BUY" | "SELL";
  outcome: string;
  odds: number;
  dollarAmount: number;
  shares: number;
  status: "filled" | "skipped" | "failed";
  skipReason?: string;
  targetTraderOdds: number;
  slippage: number;
}

export interface SimState {
  balance: number;
  startBalance: number;
  positions: SimPosition[];
  tradeLog: SimTrade[];
  createdAt: number;
  lastResetAt: number;
}

function pushTradeLog(sim: SimState, entry: SimTrade): SimTrade[] {
  return [entry, ...sim.tradeLog].slice(0, TRADE_LOG_CAP);
}

export type SimStore = {
  mode: "sim" | "live";
  sim: SimState;
  setMode: (mode: "sim" | "live") => void;
  simExecute: (trade: Omit<SimTrade, "id" | "executedAt">) => void;
  simClose: (positionId: string, currentOdds: number) => void;
  simResolve: (conditionId: string, won: boolean) => void;
  simReset: (newBalance?: number) => void;
  simSetBalance: (balance: number) => void;
};

export const useSimStore = create<SimStore>()(
  persist(
    (set, get) => ({
      mode: "sim",
      sim: {
        balance: DEFAULT_BALANCE,
        startBalance: DEFAULT_BALANCE,
        positions: [] as SimPosition[],
        tradeLog: [] as SimTrade[],
        createdAt: Date.now(),
        lastResetAt: Date.now(),
      },

      setMode: (mode: "sim" | "live") => set({ mode }),

      simExecute: (trade: Omit<SimTrade, "id" | "executedAt">) => {
        const state = get();
        const sim = state.sim;
        const id = crypto.randomUUID();
        const newTrade: SimTrade = { ...trade, id, executedAt: Date.now() };

        if (trade.status !== "filled") {
          set({ sim: { ...sim, tradeLog: pushTradeLog(sim, newTrade) } });
          return;
        }

        if (trade.side === "BUY") {
          const newBalance = sim.balance - trade.dollarAmount;
          const newPosition: SimPosition = {
            id,
            conditionId: trade.conditionId,
            tokenId: trade.tokenId,
            marketTitle: trade.marketTitle,
            side: trade.side,
            outcome: trade.outcome,
            entryOdds: trade.odds,
            shares: trade.shares,
            costBasis: trade.dollarAmount,
            openedAt: Date.now(),
            status: "open",
          };
          set({
            sim: {
              ...sim,
              balance: newBalance,
              positions: [newPosition, ...sim.positions],
              tradeLog: pushTradeLog(sim, newTrade),
            },
          });
          return;
        }

        // SELL: reduce / close matching open position
        const posIdx = sim.positions.findIndex((p) => p.tokenId === trade.tokenId && p.status === "open");
        if (posIdx < 0) {
          const skipped: SimTrade = {
            ...newTrade,
            status: "skipped",
            skipReason: "No open sim position for this token",
            dollarAmount: 0,
            shares: 0,
          };
          set({ sim: { ...sim, tradeLog: pushTradeLog(sim, skipped) } });
          return;
        }

        const pos = sim.positions[posIdx]!;
        const sellShares = Math.min(trade.shares, pos.shares);
        const proceeds = sellShares * trade.odds;
        const costPortion = pos.costBasis * (sellShares / pos.shares);
        const newBalance = sim.balance + proceeds;
        const remaining = pos.shares - sellShares;

        let positions: SimPosition[];
        if (remaining <= 1e-9) {
          const exitValue = proceeds;
          const pnl = exitValue - pos.costBasis;
          const closed: SimPosition = {
            ...pos,
            shares: 0,
            costBasis: 0,
            status: "closed",
            exitOdds: trade.odds,
            exitValue,
            closedAt: Date.now(),
            pnl,
          };
          positions = sim.positions.map((p, i) => (i === posIdx ? closed : p));
        } else {
          const updated: SimPosition = {
            ...pos,
            shares: remaining,
            costBasis: pos.costBasis - costPortion,
          };
          positions = sim.positions.map((p, i) => (i === posIdx ? updated : p));
        }

        set({
          sim: {
            ...sim,
            balance: newBalance,
            positions,
            tradeLog: pushTradeLog(sim, newTrade),
          },
        });
      },

      simClose: (positionId: string, currentOdds: number) => {
        const sim = get().sim;
        const pos = sim.positions.find((p) => p.id === positionId);
        if (!pos || pos.status !== "open") return;

        const exitValue = pos.shares * currentOdds;
        const pnl = exitValue - pos.costBasis;

        const updated = sim.positions.map((p) =>
          p.id === positionId
            ? {
                ...p,
                status: "closed" as const,
                exitOdds: currentOdds,
                exitValue,
                closedAt: Date.now(),
                pnl,
              }
            : p,
        );

        set({
          sim: {
            ...sim,
            balance: sim.balance + exitValue,
            positions: updated,
          },
        });
      },

      simResolve: (conditionId: string, won: boolean) => {
        const sim = get().sim;
        const updated = sim.positions.map((p) => {
          if (p.conditionId !== conditionId || p.status !== "open") return p;
          const exitValue = won ? p.shares * 1.0 : 0;
          const pnl = exitValue - p.costBasis;
          return {
            ...p,
            status: "resolved" as const,
            exitValue,
            pnl,
            closedAt: Date.now(),
          };
        });
        const resolvedPnl = updated
          .filter((p) => p.conditionId === conditionId && p.status === "resolved")
          .reduce((sum, p) => sum + (p.exitValue ?? 0), 0);
        set({
          sim: {
            ...sim,
            balance: sim.balance + resolvedPnl,
            positions: updated,
          },
        });
      },

      simReset: (newBalance?: number) => {
        const bal = newBalance ?? DEFAULT_BALANCE;
        set({
          sim: {
            balance: bal,
            startBalance: bal,
            positions: [],
            tradeLog: [],
            createdAt: Date.now(),
            lastResetAt: Date.now(),
          },
        });
      },

      simSetBalance: (balance: number) => {
        set({ sim: { ...get().sim, balance, startBalance: balance } });
      },
    }),
    {
      name: "copycat_sim_v1",
      partialize: (state: SimStore) => ({
        mode: state.mode,
        sim: state.sim,
      }),
    },
  ),
);
