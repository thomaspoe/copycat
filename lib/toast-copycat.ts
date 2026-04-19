import { toast } from "sonner";

function mapErrorMessage(raw: string): string {
  const m = raw.trim();
  if (/failed to fetch|networkerror|load failed/i.test(m)) {
    return "Can't reach Polymarket API — check connection";
  }
  if (/invalid signature|l1|l2 auth/i.test(m)) {
    return "Wallet auth error — check .env.local";
  }
  if (/not enough balance|allowance|insufficient/i.test(m)) {
    return "USDC balance or allowance too low";
  }
  if (/geoblock|geo-?block|restricted/i.test(m)) {
    return "Polymarket may be restricted in your region";
  }
  return m;
}

export function toastCopycatError(err: unknown) {
  const raw = err instanceof Error ? err.message : String(err);
  toast.error(mapErrorMessage(raw), {
    duration: 5000,
    className: "toast-error",
  });
}
