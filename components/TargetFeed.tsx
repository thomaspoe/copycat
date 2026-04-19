"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import type { CopyConfig } from "@/lib/executor";
import { estimateOurBetUsd } from "@/lib/estimate-bet";
import type { PolyTrade } from "@/lib/watcher";

function cents(p: number) {
  return `${(p * 100).toFixed(1)}¢`;
}

function usd(v: number) {
  return `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

/** Data API returns unix seconds */
function formatTargetTimeOnly(ts: number) {
  const d = new Date(ts * 1000);
  const h = d.getHours().toString().padStart(2, "0");
  const m = d.getMinutes().toString().padStart(2, "0");
  const s = d.getSeconds().toString().padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function statusCell(
  s: { kind: string; message: string } | undefined,
  autoEnabled: boolean,
) {
  if (!s) {
    if (!autoEnabled) return <span className="status-paused">Paused</span>;
    return (
      <span className="chip chip-pending" title="Awaiting copy for this row">
        Pending
      </span>
    );
  }

  if (s.kind === "copied") {
    return <span className="badge-copied">✓ Filled</span>;
  }
  if (s.kind === "skipped") {
    if (/slippage/i.test(s.message)) {
      return <span className="chip chip-slipped">Slipped</span>;
    }
    if (/paused|bot paused/i.test(s.message)) {
      return <span className="status-paused">Paused</span>;
    }
    const filtered = /upside/i.test(s.message) && /below/i.test(s.message);
    if (filtered) {
      return <span className="badge-filtered">Below filter</span>;
    }
    if (/outside|copy window/i.test(s.message)) {
      return (
        <span className="chip chip-skipped max-w-[72px] truncate align-middle" title={s.message}>
          Window
        </span>
      );
    }
    if (/superseded by newer trade/i.test(s.message)) {
      return (
        <span className="chip chip-skipped max-w-[72px] truncate align-middle" title={s.message}>
          Superseded
        </span>
      );
    }
    return (
      <span className="badge-skipped max-w-[72px] truncate align-middle" title={s.message}>
        {s.message}
      </span>
    );
  }
  if (s.kind === "error") {
    return (
      <span className="badge-error max-w-[72px] truncate align-middle" title={s.message}>
        {s.message}
      </span>
    );
  }
  return <span style={{ color: "var(--text-3)" }}>—</span>;
}

function pollCountdownSecs(lastPollAt: number | null, intervalMs: number, polling: boolean): number | null {
  if (!polling) return null;
  if (lastPollAt === null) return Math.max(0, Math.ceil(intervalMs / 1000));
  return Math.max(0, Math.ceil((lastPollAt + intervalMs - Date.now()) / 1000));
}

export default function TargetFeed({
  trades,
  statuses,
  autoEnabled,
  balanceUsdc,
  config,
  targetWallet,
  lastTargetPollAt,
  pollIntervalMs,
  className,
}: {
  trades: PolyTrade[];
  statuses: Record<string, { kind: string; message: string }>;
  autoEnabled: boolean;
  balanceUsdc: number;
  config: CopyConfig;
  targetWallet: string;
  lastTargetPollAt: number | null;
  pollIntervalMs: number;
  className?: string;
}) {
  const firstHydrate = useRef(true);
  const prevHashesRef = useRef<Set<string>>(new Set());
  const [flashKeys, setFlashKeys] = useState<Set<string>>(new Set());
  const [, setCountdownTick] = useState(0);

  const polling = targetWallet.length > 0;

  useEffect(() => {
    if (!polling) return;
    const id = window.setInterval(() => setCountdownTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [polling]);

  const profileHref =
    targetWallet.length > 0 ? `https://polymarket.com/profile/${targetWallet}` : undefined;

  const pollSecs = pollCountdownSecs(lastTargetPollAt, pollIntervalMs, polling);

  useEffect(() => {
    const nextHashes = trades.map((t) => t.txHash);
    if (firstHydrate.current) {
      firstHydrate.current = false;
      prevHashesRef.current = new Set(nextHashes);
      return;
    }
    const prev = prevHashesRef.current;
    const appeared = nextHashes.filter((h) => !prev.has(h));
    prevHashesRef.current = new Set(nextHashes);
    if (appeared.length === 0) return;

    setFlashKeys((s) => {
      const n = new Set(s);
      appeared.forEach((h) => n.add(h));
      return n;
    });
    const t = window.setTimeout(() => {
      setFlashKeys((s) => {
        const n = new Set(s);
        appeared.forEach((h) => n.delete(h));
        return n;
      });
    }, 3000);
    return () => window.clearTimeout(t);
  }, [trades]);

  const headRow = (
    <tr style={{ borderBottom: "1px solid var(--glass-border)" }}>
      <th className="feed-th feed-th-market">Market</th>
      <th className="feed-th feed-th-time">Time</th>
      <th className="feed-th feed-th-side">Side</th>
      <th className="feed-th feed-th-price">Price</th>
      <th className="feed-th feed-th-size">Size</th>
      <th className="feed-th feed-th-status">Status</th>
    </tr>
  );

  return (
    <div className={cn("glass flex h-full min-h-0 min-w-0 flex-col", className)}>
      <div className="glass-header">
        <span className="panel-label">TARGET FEED</span>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 11, color: "var(--text-3)" }}>{trades.length} trades</span>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: 11,
              color: "var(--green)",
              textShadow: "0 0 8px var(--green-glow)",
            }}
          >
            <span
              style={{
                width: 5,
                height: 5,
                borderRadius: "50%",
                background: "var(--green)",
                boxShadow: "0 0 6px var(--green)",
                animation: "pulse 2s infinite",
              }}
            />
            Live
            {pollSecs !== null ? (
              <span
                className="mono"
                style={{
                  marginLeft: 6,
                  fontSize: 10,
                  fontWeight: 600,
                  color: "var(--text-3)",
                  letterSpacing: "0.04em",
                }}
                title="Next target activity poll"
              >
                · {pollSecs}s
              </span>
            ) : null}
          </span>
          {profileHref ? (
            <a className="profile-link ml-1" href={profileHref} target="_blank" rel="noopener noreferrer">
              View on Polymarket ↗
            </a>
          ) : null}
        </div>
      </div>

      <div className="flex min-h-0 flex-shrink-0 flex-col">
        <table className="feed-table feed-table-head">
          <thead>{headRow}</thead>
        </table>
      </div>

      <div className="feed-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <table className="feed-table">
          <tbody>
            {trades.length === 0 ? (
              <tr>
                <td colSpan={6} className="feed-empty">
                  Waiting for trades…
                </td>
              </tr>
            ) : (
              trades.map((t) => {
                const s = statuses[t.txHash];
                const rowClass = flashKeys.has(t.txHash) ? "row-new" : "";
                const oursUsd = t.side === "BUY" ? estimateOurBetUsd(t, balanceUsdc, config) : null;

                return (
                  <tr key={t.txHash} className={rowClass}>
                    <td className="feed-td feed-td-market" title={t.title}>
                      {t.title}
                    </td>
                    <td className="feed-td feed-td-time mono" title={new Date(t.timestamp * 1000).toISOString()}>
                      {formatTargetTimeOnly(t.timestamp)}
                    </td>
                    <td className={`feed-td feed-td-side ${t.side === "BUY" ? "side-buy" : "side-sell"}`}>
                      {t.side}
                    </td>
                    <td className="feed-td feed-td-price text-right">
                      <span className="mono text-[12px]" style={{ color: "var(--text-1)" }}>
                        {cents(t.price)}
                      </span>
                    </td>
                    <td className="feed-td feed-td-size text-right">
                      <div className="mono text-[12px]" style={{ color: "var(--text-1)" }}>
                        {usd(t.usdcSize)}
                      </div>
                      <div className="mt-0.5 text-[10px]" style={{ color: "var(--text-3)" }}>
                        {oursUsd === null
                          ? "ours: —"
                          : `ours: ~$${Math.max(0, Math.floor(oursUsd)).toLocaleString()}`}
                      </div>
                    </td>
                    <td className="feed-td feed-td-status">{statusCell(s, autoEnabled)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
