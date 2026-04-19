"use client";

import { useSimStore } from "@/lib/simStore";

export function ModePill() {
  const mode = useSimStore((s) => s.mode);
  const setMode = useSimStore((s) => s.setMode);

  return (
    <button
      type="button"
      onClick={() => setMode(mode === "sim" ? "live" : "sim")}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 6,
        border:
          mode === "sim" ? "1px solid rgba(245,166,35,0.3)" : "1px solid rgba(255,255,255,0.1)",
        background: mode === "sim" ? "rgba(245,166,35,0.1)" : "transparent",
        color: mode === "sim" ? "#FFB020" : "var(--text-3)",
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.06em",
        cursor: "pointer",
        transition: "all 0.15s",
      }}
    >
      {mode === "sim" ? "⬡ SIM" : "⬡ LIVE"}
    </button>
  );
}
