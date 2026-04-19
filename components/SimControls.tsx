"use client";

import { useEffect, useState } from "react";

import { useSimStore } from "@/lib/simStore";

function formatDuration(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return "0m";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function SimStat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div
        style={{
          fontSize: 9,
          color: "var(--text-3)",
          letterSpacing: "0.07em",
          marginBottom: 2,
        }}
      >
        {label.toUpperCase()}
      </div>
      <div
        style={{
          fontFamily: "var(--mono)",
          fontSize: 13,
          fontWeight: 500,
          color: color ?? "var(--text-1)",
        }}
      >
        {value}
      </div>
    </div>
  );
}

export function SimControls() {
  const sim = useSimStore((s) => s.sim);
  const simReset = useSimStore((s) => s.simReset);
  const simSetBalance = useSimStore((s) => s.simSetBalance);
  const [editBalance, setEditBalance] = useState(false);
  const [balanceInput, setBalanceInput] = useState(sim.startBalance.toString());

  useEffect(() => {
    if (!editBalance) setBalanceInput(sim.startBalance.toString());
  }, [sim.startBalance, editBalance]);

  const totalPL = sim.balance - sim.startBalance;
  const openPositions = sim.positions.filter((p) => p.status === "open");
  const sessionDuration = formatDuration(Date.now() - sim.createdAt);

  return (
    <div
      style={{
        marginTop: 16,
        padding: "12px 14px",
        background: "rgba(245,166,35,0.06)",
        border: "1px solid rgba(245,166,35,0.15)",
        borderRadius: 8,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "#FFB020" }}>
          SIM SESSION
        </span>
        <span style={{ fontSize: 10, color: "var(--text-3)" }}>{sessionDuration}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 12 }}>
        <SimStat label="Balance" value={`$${sim.balance.toFixed(2)}`} />
        <SimStat
          label="P&L"
          value={`${totalPL >= 0 ? "+" : ""}$${totalPL.toFixed(2)}`}
          color={totalPL >= 0 ? "#00E87A" : "#FF4466"}
        />
        <SimStat label="Open" value={openPositions.length.toString()} />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <span style={{ fontSize: 11, color: "var(--text-2)", flex: 1 }}>Starting balance</span>
        {editBalance ? (
          <>
            <input
              value={balanceInput}
              onChange={(e) => setBalanceInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  simSetBalance(parseFloat(balanceInput) || 200);
                  setEditBalance(false);
                }
              }}
              style={{
                width: 72,
                padding: "3px 8px",
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(245,166,35,0.4)",
                borderRadius: 5,
                color: "#FFB020",
                fontFamily: "var(--mono)",
                fontSize: 12,
                textAlign: "right",
              }}
              autoFocus
            />
            <button
              type="button"
              onClick={() => {
                simSetBalance(parseFloat(balanceInput) || 200);
                setEditBalance(false);
              }}
              style={{ fontSize: 11, color: "#FFB020", background: "none", border: "none", cursor: "pointer" }}
            >
              Set
            </button>
          </>
        ) : (
          <>
            <span style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-1)" }}>
              ${sim.startBalance.toFixed(0)}
            </span>
            <button
              type="button"
              onClick={() => setEditBalance(true)}
              style={{ fontSize: 10, color: "var(--text-3)", background: "none", border: "none", cursor: "pointer" }}
            >
              Edit
            </button>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          if (confirm("Reset sim? This clears all positions and trade history.")) {
            simReset(parseFloat(balanceInput) || sim.startBalance);
          }
        }}
        style={{
          width: "100%",
          padding: "7px",
          background: "transparent",
          border: "1px solid rgba(245,166,35,0.25)",
          borderRadius: 6,
          color: "#FFB020",
          fontSize: 12,
          fontWeight: 600,
          cursor: "pointer",
          transition: "all 0.15s",
        }}
        onMouseOver={(e) => {
          e.currentTarget.style.background = "rgba(245,166,35,0.1)";
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.background = "transparent";
        }}
      >
        Reset Sim
      </button>
    </div>
  );
}
