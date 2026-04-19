"use client";

import { Logo } from "@/components/Logo";
import { ModePill } from "@/components/ModePill";
import { TargetProfilePopover } from "@/components/TargetProfilePopover";
import { StatusPill } from "@/components/StatusPill";
import { Switch } from "@/components/ui/switch";
import { useSimStore } from "@/lib/simStore";

import type { CopyConfig } from "@/lib/executor";

function shortAddr(addr: string) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function Stat({
  label,
  value,
  valueColor,
  mono,
}: {
  label: string;
  value: string;
  valueColor: string;
  mono?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
      <span
        style={{
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: "0.09em",
          color: "var(--text-3)",
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: 14,
          fontWeight: 500,
          color: valueColor,
          fontFamily: mono ? "var(--mono)" : "var(--sans)",
        }}
      >
        {value}
      </span>
    </div>
  );
}

export default function Header({
  status,
  config,
  onToggle,
  balance,
  targetWallet,
  onTargetWalletChange,
}: {
  status: "active" | "paused";
  config: CopyConfig;
  onToggle: (enabled: boolean) => void;
  balance: number | null;
  targetWallet: string;
  onTargetWalletChange: (normalizedAddress: string) => void;
}) {
  const mode = useSimStore((s) => s.mode);
  const simBalance = useSimStore((s) => s.sim.balance);

  const active = status === "active";
  const usdc = mode === "sim" ? simBalance : balance === null ? 0 : balance;
  const usdcStr = `$${usdc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <header className="header shrink-0">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Logo className="shrink-0 text-[var(--blue)]" />
        <span
          style={{
            fontSize: 15,
            fontWeight: 600,
            letterSpacing: "-0.03em",
            color: "var(--text-1)",
          }}
        >
          Copycat
        </span>
        <ModePill />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center" }}>
        <StatusPill active={active} />
        <span style={{ fontSize: 12, color: "var(--text-2)" }}>Auto-trading</span>
        <Switch checked={config.autoEnabled} onCheckedChange={onToggle} className="pc-kill-switch border" />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 20, justifyContent: "flex-end" }}>
        <Stat
          label={mode === "sim" ? "SIM USDC" : "USDC"}
          value={usdcStr}
          valueColor={mode === "sim" ? "#FFB020" : "var(--text-1)"}
          mono
        />
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10 }}>
          <Stat label="TARGET" value={shortAddr(targetWallet) || "—"} valueColor="var(--text-2)" mono />
          <TargetProfilePopover onApply={onTargetWalletChange} />
        </div>
      </div>
    </header>
  );
}
