"use client";

import { SimControls } from "@/components/SimControls";
import { cn } from "@/lib/utils";
import { useSimStore } from "@/lib/simStore";

import type { CopyConfig } from "@/lib/executor";

function pctLabel(v: number) {
  return `${Math.round(v * 100)}%`;
}

function clampUsd(n: number) {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(5000, n);
}

function sliderGradient(value: number, min: number, max: number) {
  if (max === min) return `linear-gradient(to right, #4D9FFF 0%, rgba(255,255,255,0.08) 0%)`;
  const pct = ((value - min) / (max - min)) * 100;
  return `linear-gradient(to right, #4D9FFF ${pct}%, rgba(255,255,255,0.08) ${pct}%)`;
}

function RangeRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="config-slider-row">
      <div className="config-row-top">
        <span className="config-row-label">{label}</span>
        <span className="config-row-value mono">{display}</span>
      </div>
      <input
        type="range"
        className="cc-range-input"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ background: sliderGradient(value, min, max) }}
      />
    </div>
  );
}

export default function ConfigPanel({
  config,
  onChange,
  onSave,
  isDirty,
  className,
}: {
  config: CopyConfig;
  onChange: (next: CopyConfig) => void;
  onSave: () => void;
  isDirty: boolean;
  className?: string;
}) {
  const mode = useSimStore((s) => s.mode);

  return (
    <div className={cn("glass flex h-full min-h-0 flex-col", className)}>
      <div className="glass-header">
        <span className="panel-label">CONFIG</span>
        <span style={{ fontSize: 10, color: "var(--text-3)" }}>{isDirty ? "Unsaved" : "Saved"}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="panel-scrollable" style={{ padding: "14px 16px", flex: 1 }}>
          <div className="config-section-label">Sizing</div>

          <RangeRow
            label="Normal trades"
            value={config.normalPct * 100}
            min={0}
            max={50}
            step={1}
            display={pctLabel(config.normalPct)}
            onChange={(v) => onChange({ ...config, normalPct: v / 100 })}
          />

          <div className="max-input-row">
            <span style={{ fontSize: 12, color: "var(--text-2)" }}>Max</span>
            <div className="flex items-center gap-1">
              <span className="mr-1" style={{ fontSize: 12, color: "var(--text-3)" }}>
                $
              </span>
              <input
                className="glass-input"
                inputMode="numeric"
                value={Math.round(config.normalMaxUsd)}
                onChange={(e) => onChange({ ...config, normalMaxUsd: clampUsd(Number(e.target.value)) })}
              />
            </div>
          </div>

          <div className="config-section-label">Filters</div>

          <RangeRow
            label="Min upside"
            value={config.minUpsidePct * 100}
            min={0}
            max={50}
            step={1}
            display={pctLabel(config.minUpsidePct)}
            onChange={(v) => onChange({ ...config, minUpsidePct: v / 100 })}
          />

          <RangeRow
            label="Max slippage"
            value={config.maxSlippagePct * 100}
            min={0}
            max={5}
            step={0.5}
            display={pctLabel(config.maxSlippagePct)}
            onChange={(v) => onChange({ ...config, maxSlippagePct: v / 100 })}
          />
          <p className="pb-2 text-[12px]" style={{ color: "var(--text-3)" }}>
            Configurable 0–5%.
          </p>

          <RangeRow
            label="Copy within"
            value={config.copyWithinMs / 60_000}
            min={0}
            max={60}
            step={1}
            display={config.copyWithinMs <= 0 ? "Off" : `${Math.round(config.copyWithinMs / 60_000)}m`}
            onChange={(v) => onChange({ ...config, copyWithinMs: v * 60_000 })}
          />
          <p className="pb-2 text-[12px]" style={{ color: "var(--text-3)" }}>
            Max time after we first see a trade to copy it. Off = no limit.
          </p>
        </div>
        <div className="shrink-0 px-4 pb-3 pt-0">
          <button type="button" className="btn-primary" disabled={!isDirty} onClick={onSave}>
            Save Config
          </button>
          {mode === "sim" ? <SimControls /> : null}
        </div>
      </div>
    </div>
  );
}
