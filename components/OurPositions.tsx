"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/lib/types";
import { useSimStore, type SimPosition } from "@/lib/simStore";

type LivePositionRow = {
  conditionId: string;
  tokenId: string;
  size: number;
  avgPrice: number;
  currentValue: number;
  initialValue: number;
  title: string;
  outcome: string;
  curPrice: number;
};

function cents(v: number) {
  return `${(v * 100).toFixed(1)}¢`;
}

function fmtPnl(n: number) {
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  return `${sign}$${Math.abs(n).toFixed(2)}`;
}

function WalletIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect x="2" y="8" width="28" height="20" rx="4" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
      <path d="M2 13h28" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
      <circle cx="24" cy="20" r="2" fill="rgba(255,255,255,0.2)" />
    </svg>
  );
}

export default function OurPositions({
  livePositions,
  onClosed,
  onError,
  className,
}: {
  livePositions: LivePositionRow[];
  onClosed: () => Promise<void> | void;
  onError: (message: string) => void;
  className?: string;
}) {
  const mode = useSimStore((s) => s.mode);
  const simPositions = useSimStore((s) => s.sim.positions);
  const simClose = useSimStore((s) => s.simClose);

  const [closing, setClosing] = useState<Record<string, boolean>>({});
  const [oddsByToken, setOddsByToken] = useState<Record<string, number>>({});

  const openSim = useMemo(
    () => simPositions.filter((p) => p.status === "open"),
    [simPositions],
  );

  const refreshSimOdds = useCallback(async () => {
    if (mode !== "sim") return;
    const list = useSimStore.getState().sim.positions.filter((p) => p.status === "open");
    if (list.length === 0) {
      setOddsByToken({});
      return;
    }
    const next: Record<string, number> = {};
    await Promise.all(
      list.map(async (p) => {
        try {
          const res = await fetch(`/api/odds?tokenId=${encodeURIComponent(p.tokenId)}`);
          if (!res.ok) return;
          const data = (await res.json()) as { midpoint?: number };
          if (typeof data.midpoint === "number" && Number.isFinite(data.midpoint)) {
            next[p.tokenId] = data.midpoint;
          }
        } catch {
          /* ignore */
        }
      }),
    );
    setOddsByToken(next);
  }, [mode]);

  useEffect(() => {
    if (mode !== "sim") return;
    void refreshSimOdds();
    const id = window.setInterval(() => void refreshSimOdds(), 30_000);
    return () => window.clearInterval(id);
  }, [mode, refreshSimOdds]);

  const closeLive = async (conditionId: string) => {
    try {
      setClosing((m) => ({ ...m, [conditionId]: true }));
      const res = await fetch("/api/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conditionId }),
      });
      const json = (await res.json()) as ApiResponse<{ orderId?: string }>;
      if (!json.success) throw new Error(json.error);
      await onClosed();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Close failed");
    } finally {
      setClosing((m) => ({ ...m, [conditionId]: false }));
    }
  };

  const closeSim = async (pos: SimPosition) => {
    try {
      setClosing((m) => ({ ...m, [pos.id]: true }));
      const res = await fetch(`/api/odds?tokenId=${encodeURIComponent(pos.tokenId)}`);
      const data = (await res.json()) as { midpoint?: number };
      const mid =
        typeof data.midpoint === "number" && Number.isFinite(data.midpoint) ? data.midpoint : pos.entryOdds;
      simClose(pos.id, mid);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Close failed");
    } finally {
      setClosing((m) => ({ ...m, [pos.id]: false }));
    }
  };

  const positions =
    mode === "sim"
      ? openSim.map((p) => {
          const cur = oddsByToken[p.tokenId] ?? p.entryOdds;
          const currentValue = p.shares * cur;
          const unrealised = currentValue - p.costBasis;
          return {
            key: p.id,
            title: p.marketTitle,
            outcome: p.outcome,
            avgPrice: p.entryOdds,
            curPrice: cur,
            pnl: unrealised,
            onClose: () => closeSim(p),
            closingKey: p.id,
            isSim: true as const,
          };
        })
      : livePositions.map((p) => ({
          key: p.conditionId,
          title: p.title,
          outcome: p.outcome,
          avgPrice: p.avgPrice,
          curPrice: p.curPrice,
          pnl: p.currentValue - p.initialValue,
          onClose: () => closeLive(p.conditionId),
          closingKey: p.conditionId,
          isSim: false as const,
        }));

  return (
    <div className={cn("glass flex h-full min-h-0 flex-col", className)}>
      <div className="glass-header">
        <span className="panel-label">OUR POSITIONS</span>
      </div>
      {positions.length === 0 ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "calc(100% - 44px)",
            gap: 8,
            padding: 24,
          }}
        >
          <WalletIcon />
          <p style={{ color: "var(--text-3)", fontSize: 13, margin: 0, fontWeight: 500 }}>No open positions</p>
          <p
            style={{
              color: "var(--text-3)",
              fontSize: 11,
              margin: 0,
              textAlign: "center",
              lineHeight: 1.5,
            }}
          >
            Enable auto-trading to
            <br />
            start copying trades
          </p>
        </div>
      ) : (
        <div className="panel-scrollable min-h-0 flex-1 px-[14px] pb-3 pt-2">
          <table className="positions-table w-full border-collapse text-[12px]">
            <thead>
              <tr className="positions-head-row">
                <th className="positions-th">Market</th>
                <th className="positions-th w-[52px]">Side</th>
                <th className="positions-th w-[72px] text-right">Entry</th>
                <th className="positions-th w-[72px] text-right">Current</th>
                <th className="positions-th w-[88px] text-right">{mode === "sim" ? "Unrl PnL" : "PnL"}</th>
                <th className="positions-th w-[72px] text-right" />
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => {
                const pnlClass = p.pnl >= 0 ? "pnl-pos" : "pnl-neg";
                const sideCls =
                  p.outcome.toLowerCase() === "yes"
                    ? "side-buy"
                    : p.outcome.toLowerCase() === "no"
                      ? "side-sell"
                      : "mono text-[11px] text-[var(--text-2)]";
                return (
                  <tr key={p.key} className="position-row">
                    <td className="position-td max-w-[200px] cursor-default truncate" title={p.title}>
                      {p.title}
                    </td>
                    <td className={`position-td text-[11px] ${sideCls}`}>{p.outcome}</td>
                    <td className="position-td text-right">
                      <span className="mono text-[12px]" style={{ color: "var(--text-1)" }}>
                        {cents(p.avgPrice)}
                      </span>
                    </td>
                    <td className="position-td text-right">
                      <span className="mono text-[12px]" style={{ color: "var(--text-1)" }}>
                        {cents(p.curPrice)}
                      </span>
                    </td>
                    <td className={`position-td text-right mono text-[12px] ${pnlClass}`}>{fmtPnl(p.pnl)}</td>
                    <td className="position-td text-right">
                      <button
                        type="button"
                        className="btn-close"
                        disabled={closing[p.closingKey]}
                        onClick={() => void p.onClose()}
                      >
                        Close
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
