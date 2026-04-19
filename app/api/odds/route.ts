import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const tokenId = searchParams.get("tokenId");
  if (!tokenId) return NextResponse.json({ error: "Missing tokenId" }, { status: 400 });

  const res = await fetch(`https://clob.polymarket.com/midpoint?token_id=${encodeURIComponent(tokenId)}`);
  if (!res.ok) return NextResponse.json({ error: "CLOB error" }, { status: 502 });

  const data = (await res.json()) as { mid?: string };
  const mid = data.mid;
  if (mid === undefined || mid === null) return NextResponse.json({ error: "No midpoint" }, { status: 502 });

  return NextResponse.json({ midpoint: parseFloat(mid) });
}
