"use client";

import { useEffect, useRef } from "react";
import type { CopyConfig } from "@/lib/executor";
import { simExecuteTrade } from "@/lib/simExecutor";
import { useSimStore } from "@/lib/simStore";
import { toastCopycatError } from "@/lib/toast-copycat";
import type { PolyTrade } from "@/lib/watcher";
import type { ApiResponse } from "@/lib/types";

/** Interval between target activity polls (GET /api/target). */
export const TARGET_POLL_INTERVAL_MS = 30_000;

export type TargetPollResponse = {
  trades: PolyTrade[];
  newTrades: PolyTrade[];
  statuses: Record<string, { kind: "copied" | "skipped" | "error"; message: string }>;
  executionLog: Array<{
    id: string;
    market: string;
    side: "BUY" | "SELL";
    betUsd: number;
    fillPrice?: number;
    status: string;
    timestamp: number;
  }>;
};

export function usePoller({
  config,
  onTick,
  targetWallet,
}: {
  config: CopyConfig;
  onTick: (payload: TargetPollResponse) => void;
  targetWallet: string;
}) {
  const lastConfigRef = useRef<string>("");
  const mode = useSimStore((s) => s.mode);

  useEffect(() => {
    const tick = async () => {
      try {
        if (!targetWallet) return;

        // Keep server-side runtime config in sync (in-memory).
        const configJson = JSON.stringify(config);
        if (configJson !== lastConfigRef.current) {
          lastConfigRef.current = configJson;
          const setRes = await fetch("/api/target", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "X-Copycat-Mode": mode,
              "X-Copycat-Target": targetWallet,
            },
            body: JSON.stringify({ config }),
          });
          const setJson = (await setRes.json()) as ApiResponse<unknown>;
          if (!setJson.success) throw new Error(setJson.error);
        }

        const res = await fetch("/api/target", {
          cache: "no-store",
          headers: { "X-Copycat-Mode": mode, "X-Copycat-Target": targetWallet },
        });
        const json = (await res.json()) as ApiResponse<TargetPollResponse>;
        if (!json.success) throw new Error(json.error);

        let data = json.data;
        if (mode === "sim" && data.newTrades.length > 0) {
          const merged = { ...data.statuses };
          for (const t of data.newTrades) {
            const result = await simExecuteTrade(t, config);
            merged[t.txHash] = result.skipped
              ? { kind: "skipped" as const, message: result.reason }
              : { kind: "copied" as const, message: "Copied" };
          }
          data = { ...data, statuses: merged };
        }

        onTick(data);
      } catch (e) {
        toastCopycatError(e);
      }
    };

    tick();
    const id = setInterval(tick, TARGET_POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [config, mode, onTick, targetWallet]);
}

