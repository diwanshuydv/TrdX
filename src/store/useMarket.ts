"use client";

import { useMemo } from "react";
import { getMarket, type MarketConfig } from "@/lib/market/config";
import { formatMoney, type MoneyOptions } from "@/lib/market/format";
import { useAppStore } from "./useAppStore";

export interface MarketView extends MarketConfig {
  money: (value: number, opts?: MoneyOptions) => string;
  proPrice: (period: "monthly" | "annual") => number;
}

/** Current market configuration plus currency-aware formatters. */
export function useMarket(): MarketView {
  const mode = useAppStore((s) => s.mode);
  return useMemo(() => {
    const m = getMarket(mode);
    return {
      ...m,
      money: (value: number, opts?: MoneyOptions) => formatMoney(value, m.currency, opts),
      proPrice: (period) => (period === "monthly" ? m.pro.monthly : m.pro.annualPerMonth),
    };
  }, [mode]);
}
