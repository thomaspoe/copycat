"use client";

export function StatusPill({ active }: { active: boolean }) {
  if (active) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          padding: "5px 13px",
          borderRadius: 7,
          background: "var(--green-glow)",
          border: "1px solid var(--green-border)",
          boxShadow: "0 0 12px var(--green-glow)",
          color: "var(--green)",
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.06em",
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: "var(--green)",
            boxShadow: "0 0 6px var(--green)",
            animation: "pulse 2s infinite",
          }}
        />
        ACTIVE
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 7,
        padding: "5px 13px",
        borderRadius: 7,
        background: "var(--amber-glow)",
        border: "1px solid var(--amber-border)",
        boxShadow: "0 0 12px var(--amber-glow)",
        color: "var(--amber)",
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.06em",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: "var(--amber)",
          boxShadow: "0 0 6px var(--amber)",
          animation: "pulse 2s infinite",
        }}
      />
      PAUSED
    </div>
  );
}
