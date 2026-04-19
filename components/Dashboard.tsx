"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import Header from "@/components/Header";
import ConfigPanel from "@/components/ConfigPanel";
import TargetFeed from "@/components/TargetFeed";
import OurPositions from "@/components/OurPositions";
import TradeLog from "@/components/TradeLog";

import { DEFAULT_CONFIG } from "@/lib/config";
import type { CopyConfig } from "@/lib/executor";
import { isValidTargetAddress } from "@/lib/parse-polymarket-target";
import { COPYCAT_TARGET_STORAGE_KEY } from "@/lib/target-wallet-storage";
import type { ApiResponse } from "@/lib/types";
import type { PolyTrade } from "@/lib/watcher";
import { useSimStore } from "@/lib/simStore";
import { toastCopycatError } from "@/lib/toast-copycat";
import { usePoller, type TargetPollResponse, TARGET_POLL_INTERVAL_MS } from "@/hooks/usePoller";

type PositionRow = {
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

/** Read saved config from localStorage (client only — not for SSR initial state). */
function loadConfig(): CopyConfig {
  try {
    const raw = window.localStorage.getItem("polycopy.config");
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      ...DEFAULT_CONFIG,
      autoEnabled: typeof parsed.autoEnabled === "boolean" ? parsed.autoEnabled : DEFAULT_CONFIG.autoEnabled,
      normalPct: typeof parsed.normalPct === "number" ? parsed.normalPct : DEFAULT_CONFIG.normalPct,
      normalMaxUsd: typeof parsed.normalMaxUsd === "number" ? parsed.normalMaxUsd : DEFAULT_CONFIG.normalMaxUsd,
      copyWithinMs: typeof parsed.copyWithinMs === "number" ? parsed.copyWithinMs : DEFAULT_CONFIG.copyWithinMs,
      minUpsidePct: typeof parsed.minUpsidePct === "number" ? parsed.minUpsidePct : DEFAULT_CONFIG.minUpsidePct,
      maxSlippagePct: typeof parsed.maxSlippagePct === "number" ? parsed.maxSlippagePct : DEFAULT_CONFIG.maxSlippagePct,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function readTargetFromStorage(): string {
  if (typeof window === "undefined") return "";
  const stored = window.localStorage.getItem(COPYCAT_TARGET_STORAGE_KEY)?.trim();
  if (stored && isValidTargetAddress(stored)) return stored.toLowerCase();
  const env = (process.env.NEXT_PUBLIC_TARGET_WALLET ?? "").trim();
  return env && isValidTargetAddress(env) ? env.toLowerCase() : "";
}

export default function Dashboard() {
  const [configDraft, setConfigDraft] = useState<CopyConfig>(DEFAULT_CONFIG);
  const [config, setConfig] = useState<CopyConfig>(DEFAULT_CONFIG);

  const mode = useSimStore((s) => s.mode);
  const simBalance = useSimStore((s) => s.sim.balance);
  const simStart = useSimStore((s) => s.sim.startBalance);

  const pollerConfig = useMemo(
    () => ({ ...config, autoEnabled: configDraft.autoEnabled }),
    [config, configDraft.autoEnabled],
  );

  const [balance, setBalance] = useState<number | null>(null);
  const [trades, setTrades] = useState<PolyTrade[]>([]);
  const [statuses, setStatuses] = useState<Record<string, { kind: string; message: string }>>({});
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [executionLog, setExecutionLog] = useState<TargetPollResponse["executionLog"]>([]);
  const [lastTargetPollAt, setLastTargetPollAt] = useState<number | null>(null);

  const [targetWallet, setTargetWallet] = useState("");

  useLayoutEffect(() => {
    const next = loadConfig();
    setConfigDraft(next);
    setConfig(next);
    setTargetWallet(readTargetFromStorage());
  }, []);

  const applyTargetWallet = useCallback((addr: string) => {
    setTargetWallet(addr);
    window.localStorage.setItem(COPYCAT_TARGET_STORAGE_KEY, addr);
    setTrades([]);
    setStatuses({});
    setLastTargetPollAt(null);
    toast.success("Copy target updated");
  }, []);

  const balanceUsdc = mode === "sim" ? simBalance : balance === null ? 0 : balance;

  const isDirty = useMemo(() => JSON.stringify(configDraft) !== JSON.stringify(config), [configDraft, config]);

  const refreshBalance = useCallback(async () => {
    const res = await fetch("/api/balance", { cache: "no-store" });
    const json = (await res.json()) as ApiResponse<{ balance: number }>;
    if (!json.success) throw new Error(json.error);
    setBalance(json.data.balance);
  }, []);

  const refreshPositions = useCallback(async () => {
    const res = await fetch("/api/positions", { cache: "no-store" });
    const json = (await res.json()) as ApiResponse<{ positions: PositionRow[] }>;
    if (!json.success) throw new Error(json.error);
    setPositions(json.data.positions);
  }, []);

  const onTick = useCallback((payload: TargetPollResponse) => {
    setLastTargetPollAt(Date.now());
    setTrades(payload.trades);
    setStatuses(payload.statuses);
    setExecutionLog(payload.executionLog);
  }, []);

  useEffect(() => {
    if (!targetWallet) setLastTargetPollAt(null);
  }, [targetWallet]);

  usePoller({ config: pollerConfig, onTick, targetWallet });

  useEffect(() => {
    if (mode === "sim") return;
    const tick = async () => {
      try {
        await Promise.all([refreshBalance(), refreshPositions()]);
      } catch (e) {
        toastCopycatError(e);
      }
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [mode, refreshBalance, refreshPositions]);

  const onSaveConfig = useCallback(() => {
    setConfig(configDraft);
    window.localStorage.setItem("polycopy.config", JSON.stringify(configDraft));
    toast.success("Config saved");
  }, [configDraft]);

  const headerStatus = configDraft.autoEnabled ? "active" : "paused";

  return (
    <div className="app-shell">
      <div className="app-shell-top">
        <Header
          status={headerStatus}
          config={configDraft}
          onToggle={(enabled) => setConfigDraft((c) => ({ ...c, autoEnabled: enabled }))}
          balance={balance}
          targetWallet={targetWallet}
          onTargetWalletChange={applyTargetWallet}
        />

        {mode === "sim" ? (
          <div className="sim-banner">
            <span style={{ fontWeight: 700 }}>SIM MODE</span>
            <span style={{ opacity: 0.7 }}>
              Paper trading only — no real funds at risk · Balance: ${simBalance.toFixed(2)} · P&L:{" "}
              {simBalance - simStart >= 0 ? "+" : ""}${(simBalance - simStart).toFixed(2)}
            </span>
          </div>
        ) : null}
      </div>

      <div className="main-row">
        <ConfigPanel
          className="panel-config min-h-0"
          config={configDraft}
          onChange={setConfigDraft}
          onSave={onSaveConfig}
          isDirty={isDirty}
        />

        <TargetFeed
          className="panel-feed min-h-0"
          trades={trades}
          statuses={statuses}
          autoEnabled={configDraft.autoEnabled}
          balanceUsdc={balanceUsdc}
          config={configDraft}
          targetWallet={targetWallet}
          lastTargetPollAt={lastTargetPollAt}
          pollIntervalMs={TARGET_POLL_INTERVAL_MS}
        />

        <OurPositions
          className="panel-positions min-h-0"
          livePositions={positions}
          onClosed={refreshPositions}
          onError={(m) => toastCopycatError(new Error(m))}
        />
      </div>

      <div className="trade-log-dock">
        <TradeLog className="panel-log trade-log-panel" liveItems={executionLog} />
      </div>
    </div>
  );
}
