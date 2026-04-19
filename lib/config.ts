import type { CopyConfig } from "@/lib/executor";

export const DEFAULT_CONFIG: CopyConfig = {
  autoEnabled: false,
  normalPct: 0.15,
  normalMaxUsd: 2000,
  copyWithinMs: 0,
  minUpsidePct: 0.02,
  maxSlippagePct: 0.01,
};

let _config: CopyConfig = { ...DEFAULT_CONFIG };

export function getRuntimeConfig(): CopyConfig {
  return _config;
}

export function setRuntimeConfig(next: CopyConfig) {
  _config = next;
}

