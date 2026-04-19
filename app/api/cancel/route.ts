import { NextResponse } from "next/server";

import { OrderType, Side } from "@polymarket/clob-client";

import type { ApiResponse } from "@/lib/types";
import { getClobClient } from "@/lib/polymarket";

type RawPosition = {
  conditionId: string;
  asset: string;
  size: number;
  title: string;
};

export async function POST(req: Request) {
  try {
    const { conditionId } = (await req.json()) as { conditionId?: string };
    if (!conditionId) throw new Error("Missing conditionId");

    const funder = process.env.POLYMARKET_FUNDER_ADDRESS;
    const dataApi = process.env.DATA_API_URL ?? "https://data-api.polymarket.com";
    if (!funder) throw new Error("Missing POLYMARKET_FUNDER_ADDRESS");

    const url = `${dataApi}/positions?user=${funder}&sizeThreshold=0.01`;
    const res = await fetch(url, { next: { revalidate: 0 } });
    if (!res.ok) throw new Error(`Data API error: ${res.status}`);

    const raw = (await res.json()) as RawPosition[];
    const pos = raw.find((p) => p.conditionId === conditionId);
    if (!pos) throw new Error("No position found for this market");
    if (Number(pos.size) <= 0) throw new Error("Position size is zero");

    const client = await getClobClient();
    const resp = await client.createAndPostMarketOrder(
      {
        tokenID: pos.asset,
        amount: Number(pos.size), // shares to sell
        side: Side.SELL,
        feeRateBps: 0,
        orderType: OrderType.FAK,
      },
      undefined,
      OrderType.FAK,
    );

    const orderId = resp?.order_id ?? resp?.orderId ?? resp?.orderID;
    const payload: ApiResponse<{ orderId?: string }> = { success: true, data: { orderId } };
    return NextResponse.json(payload);
  } catch (e) {
    const payload: ApiResponse<never> = {
      success: false,
      error: e instanceof Error ? e.message : "Cancel failed",
    };
    return NextResponse.json(payload, { status: 500 });
  }
}

