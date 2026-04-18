import { create } from "zustand";

interface PriceData {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  timestamp: number;
}

interface PricesState {
  prices: Map<string, PriceData>;
  lastUpdate: number | null;
  setPrices: (prices: PriceData[]) => void;
  updatePrice: (symbol: string, price: number) => void;
}

export const usePricesStore = create<PricesState>((set) => ({
  prices: new Map(),
  lastUpdate: null,
  setPrices: (prices) => {
    const priceMap = new Map<string, PriceData>();
    prices.forEach((p) => priceMap.set(p.symbol, p));
    set({ prices: priceMap, lastUpdate: Date.now() });
  },
  updatePrice: (symbol, price) =>
    set((state) => {
      const existing = state.prices.get(symbol);
      if (!existing) return state;
      const change = price - existing.price;
      const changePercent = (change / existing.price) * 100;
      const newPrices = new Map(state.prices);
      newPrices.set(symbol, {
        ...existing,
        price,
        change,
        changePercent,
        timestamp: Date.now(),
      });
      return { prices: newPrices, lastUpdate: Date.now() };
    }),
}));
