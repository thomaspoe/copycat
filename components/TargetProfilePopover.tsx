"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { parsePolymarketProfileInput } from "@/lib/parse-polymarket-target";

export function TargetProfilePopover({ onApply }: { onApply: (normalizedAddress: string) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function apply() {
    const addr = parsePolymarketProfileInput(draft);
    if (!addr) {
      toast.error("Use a profile link like polymarket.com/profile/0x… or paste the 0x wallet.");
      return;
    }
    onApply(addr);
    setDraft("");
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="target-profile-popover-anchor" style={{ position: "relative", zIndex: 1 }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{
          fontSize: 10,
          fontWeight: 600,
          letterSpacing: "0.06em",
          color: "var(--blue)",
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "2px 0",
          textDecoration: "underline",
          textUnderlineOffset: 2,
        }}
      >
        Change
      </button>
      {open ? (
        <div
          style={{
            position: "absolute",
            right: 0,
            top: "100%",
            marginTop: 8,
            width: 320,
            maxWidth: "85vw",
            padding: 12,
            borderRadius: 10,
            border: "1px solid var(--glass-border)",
            background: "rgba(22, 24, 28, 0.98)",
            boxShadow: "0 12px 40px rgba(0,0,0,0.55)",
            zIndex: 5000,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <span style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.4 }}>
            Paste a Polymarket profile URL (must include the <span className="mono">0x</span> wallet in the path) or
            paste the wallet address.
          </span>
          <input
            className="glass-input"
            style={{ width: "100%", fontSize: 12 }}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") apply();
            }}
            placeholder="https://polymarket.com/profile/0x…"
            autoFocus
          />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                fontSize: 12,
                color: "var(--text-3)",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button type="button" className="btn-primary" style={{ padding: "6px 14px", fontSize: 12 }} onClick={apply}>
              Apply
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
