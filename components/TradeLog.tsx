"use client";

import { cn } from "@/lib/utils";
import { useSimStore, type SimTrade } from "@/lib/simStore";

type LiveLogItem = {
  id: string;
  market: string;
  side: "BUY" | "SELL";
  betUsd: number;
  fillPrice?: number;
  status: string;
  timestamp: number;
};

function fillCents(p?: number) {
  if (p === undefined || p === null) return "—";
  return `${(p * 100).toFixed(1)}¢`;
}

function formatLogTime(ms: number) {
  const d = new Date(ms);
  const h = d.getHours().toString().padStart(2, "0");
  const m = d.getMinutes().toString().padStart(2, "0");
  const s = d.getSeconds().toString().padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function statusChip(status: string) {
  const s = status.toLowerCase();
  if (s.startsWith("copied") || s === "filled") {
    return <span className="chip chip-filled">Filled</span>;
  }
  if (s.includes("partial")) {
    return <span className="chip chip-partial">Partial</span>;
  }
  if (s.includes("skipped") && (s.includes("paused") || s.includes("bot paused"))) {
    return <span className="chip chip-paused">Paused</span>;
  }
  if (s.includes("skipped")) {
    return <span className="chip chip-skipped">Skipped</span>;
  }
  if (s.includes("error") || s.includes("fail")) {
    return <span className="chip chip-failed">Failed</span>;
  }
  return <span className="chip chip-paused">{status}</span>;
}

function simStatusChip(t: SimTrade) {
  if (t.status === "filled") return <span className="chip chip-filled">Filled</span>;
  if (t.status === "failed") return <span className="chip chip-failed">Failed</span>;
  const reason = t.skipReason ?? "Skipped";
  return (
    <span className="chip chip-skipped max-w-[140px] truncate align-middle" title={reason}>
      {reason}
    </span>
  );
}

function slipColor(slippage: number) {
  const pct = slippage * 100;
  if (pct < 1) return "#00E87A";
  if (pct <= 3) return "#FFB020";
  return "#FF4466";
}

function simSlipCell(t: SimTrade) {
  if (t.status !== "filled" || t.targetTraderOdds <= 0) {
    return <span className="mono text-[12px]" style={{ color: "var(--text-3)" }}>—</span>;
  }
  const pct = t.slippage * 100;
  return (
    <span className="mono text-[12px]" style={{ color: slipColor(t.slippage) }}>
      {pct.toFixed(1)}%
    </span>
  );
}

export default function TradeLog({
  liveItems,
  className,
}: {
  liveItems: LiveLogItem[];
  className?: string;
}) {
  const mode = useSimStore((s) => s.mode);
  const simLog = useSimStore((s) => s.sim.tradeLog);

  if (mode === "sim") {
    return (
      <div className={cn("glass trade-log-panel flex h-full min-h-0 w-full flex-col", className)}>
        <div className="glass-header">
          <span className="panel-label">TRADE LOG</span>
          <span style={{ fontSize: 10, color: "var(--text-3)" }}>Sim session · {simLog.length} entries</span>
        </div>
        <div className="log-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-auto">
          <table className="log-table w-full border-collapse">
            <thead>
              <tr className="log-head-row">
                <th className="log-th w-[64px]">Time</th>
                <th className="log-th min-w-0">Market</th>
                <th className="log-th w-[44px]">Side</th>
                <th className="log-th w-[56px] text-right">Target</th>
                <th className="log-th w-[52px] text-right">Ours</th>
                <th className="log-th w-[48px] text-right">Slip</th>
                <th className="log-th w-[64px] text-right">Bet</th>
                <th className="log-th w-[120px]">Status</th>
              </tr>
            </thead>
            <tbody>
              {simLog.length === 0 ? (
                <tr>
                  <td colSpan={8} className="log-empty">
                    Waiting for trades…
                  </td>
                </tr>
              ) : (
                simLog.map((t) => (
                  <tr key={t.id} className="log-row">
                    <td className="log-td mono w-[64px] text-[12px]" style={{ color: "var(--text-2)" }}>
                      {formatLogTime(t.executedAt)}
                    </td>
                    <td className="log-td max-w-[280px] cursor-default truncate" title={t.marketTitle} style={{ color: "var(--text-1)" }}>
                      {t.marketTitle}
                    </td>
                    <td className={`log-td w-[44px] text-[11px] ${t.side === "BUY" ? "side-buy" : "side-sell"}`}>{t.side}</td>
                    <td className="log-td text-right">
                      <span className="mono text-[12px]" style={{ color: "var(--text-1)" }}>
                        {fillCents(t.targetTraderOdds)}
                      </span>
                    </td>
                    <td className="log-td text-right">
                      <span className="mono text-[12px]" style={{ color: "var(--text-2)" }}>
                        {t.status === "filled" ? fillCents(t.odds) : "—"}
                      </span>
                    </td>
                    <td className="log-td text-right">{simSlipCell(t)}</td>
                    <td className="log-td text-right">
                      <span className="mono text-[12px]" style={{ color: "var(--text-1)" }}>
                        {t.status === "filled" ? `$${t.dollarAmount.toFixed(2)}` : "—"}
                      </span>
                    </td>
                    <td className="log-td w-[120px]">{simStatusChip(t)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("glass trade-log-panel flex h-full min-h-0 w-full flex-col", className)}>
      <div className="glass-header">
        <span className="panel-label">TRADE LOG</span>
        <span style={{ fontSize: 10, color: "var(--text-3)" }}>This session · {liveItems.length} entries</span>
      </div>
      <div className="log-scroll min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-auto">
        <table className="log-table w-full border-collapse">
          <thead>
            <tr className="log-head-row">
              <th className="log-th w-[64px]">Time</th>
              <th className="log-th min-w-0">Market</th>
              <th className="log-th w-[48px]">Side</th>
              <th className="log-th w-[72px] text-right">Bet</th>
              <th className="log-th w-[72px] text-right">Fill</th>
              <th className="log-th w-[88px]">Status</th>
            </tr>
          </thead>
          <tbody>
            {liveItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="log-empty">
                  Waiting for trades…
                </td>
              </tr>
            ) : (
              liveItems.map((i) => (
                <tr key={i.id} className="log-row">
                  <td className="log-td mono w-[64px] text-[12px]" style={{ color: "var(--text-2)" }}>
                    {formatLogTime(i.timestamp)}
                  </td>
                  <td className="log-td max-w-[480px] cursor-default truncate" title={i.market} style={{ color: "var(--text-1)" }}>
                    {i.market}
                  </td>
                  <td className={`log-td w-[48px] text-[11px] ${i.side === "BUY" ? "side-buy" : "side-sell"}`}>{i.side}</td>
                  <td className="log-td text-right">
                    <span className="mono text-[12px]" style={{ color: "var(--text-1)" }}>
                      ${i.betUsd.toFixed(0)}
                    </span>
                  </td>
                  <td className="log-td text-right">
                    <span className="mono text-[12px]" style={{ color: "var(--text-2)" }}>
                      {fillCents(i.fillPrice)}
                    </span>
                  </td>
                  <td className="log-td w-[88px]">{statusChip(i.status)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
