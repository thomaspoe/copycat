import { NextResponse } from "next/server";

import type { ApiResponse } from "@/lib/types";
import { getUsdcBalance } from "@/lib/executor";

export async function GET() {
  try {
    const balance = await getUsdcBalance();
    const payload: ApiResponse<{ balance: number }> = { success: true, data: { balance } };
    return NextResponse.json(payload);
  } catch (e) {
    const payload: ApiResponse<never> = {
      success: false,
      error: e instanceof Error ? e.message : "Failed to fetch balance",
    };
    return NextResponse.json(payload, { status: 500 });
  }
}

