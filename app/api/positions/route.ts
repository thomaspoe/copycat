import { NextResponse } from "next/server";

import type { ApiResponse } from "@/lib/types";

type RawPosition = {
  conditionId: string;
  asset: string;
  size: number;
  avgPrice: number;
  initialValue: number;
  currentValue: number;
  curPrice: number;
  title: string;
  outcome: string;
};

export async function GET() {
  try {
    const funder = process.env.POLYMARKET_FUNDER_ADDRESS;
    const dataApi = process.env.DATA_API_URL ?? "https://data-api.polymarket.com";
    if (!funder) throw new Error("Missing POLYMARKET_FUNDER_ADDRESS");

    const url = `${dataApi}/positions?user=${funder}&sizeThreshold=0.01`;
    const res = await fetch(url, { next: { revalidate: 0 } });
    if (!res.ok) throw new Error(`Data API error: ${res.status}`);

    const raw = (await res.json()) as RawPosition[];
    const positions = raw.map((p) => ({
      conditionId: p.conditionId,
      tokenId: p.asset,
      size: Number(p.size),
      avgPrice: Number(p.avgPrice),
      initialValue: Number(p.initialValue),
      currentValue: Number(p.currentValue),
      title: p.title,
      outcome: p.outcome,
      curPrice: Number(p.curPrice),
    }));

    const payload: ApiResponse<{ positions: typeof positions }> = { success: true, data: { positions } };
    return NextResponse.json(payload);
  } catch (e) {
    const payload: ApiResponse<never> = {
      success: false,
      error: e instanceof Error ? e.message : "Failed to fetch positions",
    };
    return NextResponse.json(payload, { status: 500 });
  }
}

