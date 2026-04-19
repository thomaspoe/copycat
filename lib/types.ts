export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export type TradeSide = "BUY" | "SELL";
