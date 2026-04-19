const ADDR = /^0x[a-fA-F0-9]{40}$/;

/** Polymarket profile URL or raw checksummed / lowercase 0x address */
export function isValidTargetAddress(s: string): boolean {
  return ADDR.test(s.trim());
}

/** Extract 0x address from profile URL or return normalized address if already valid */
export function parsePolymarketProfileInput(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  if (ADDR.test(raw)) return raw.toLowerCase();

  const profileMatch = raw.match(
    /(?:https?:\/\/)?(?:www\.)?polymarket\.com\/profile\/(0x[a-fA-F0-9]{40})\b/i,
  );
  if (profileMatch?.[1] && ADDR.test(profileMatch[1])) return profileMatch[1].toLowerCase();

  return null;
}
