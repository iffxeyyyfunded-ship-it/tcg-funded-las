"use client";

import { useState } from "react";
import { useAccountsStore } from "@/stores/account";
import { tradingApi } from "@/lib/api";
import toast from "react-hot-toast";

interface OrderTicketProps {
  symbol: string;
  currentPrice: number;
  onOrderPlaced?: () => void;
}

export function OrderTicket({
  symbol,
  currentPrice,
  onOrderPlaced,
}: OrderTicketProps) {
  const { selectedAccountId, accounts } = useAccountsStore();
  const [direction, setDirection] = useState<"buy" | "sell">("buy");
  const [orderType, setOrderType] = useState<"market" | "limit" | "stop">(
    "market",
  );
  const [lots, setLots] = useState(1);
  const [limitPrice, setLimitPrice] = useState(currentPrice);
  const [stopPrice, setStopPrice] = useState(currentPrice);
  const [sl, setSl] = useState<number | "">("");
  const [tp, setTp] = useState<number | "">("");
  const [loading, setLoading] = useState(false);

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedAccountId) {
      toast.error("Please select an account");
      return;
    }

    setLoading(true);

    try {
      const orderData: any = {
        accountId: selectedAccountId,
        symbol,
        direction,
        lots,
      };

      if (orderType === "limit") {
        orderData.limitPrice = limitPrice;
      } else if (orderType === "stop") {
        orderData.stopPrice = stopPrice;
      }

      if (sl) orderData.sl = sl;
      if (tp) orderData.tp = tp;

      if (orderType === "market") {
        await tradingApi.placeMarketOrder(orderData);
      } else if (orderType === "limit") {
        await tradingApi.placeLimitOrder(orderData);
      } else if (orderType === "stop") {
        await tradingApi.placeStopOrder(orderData);
      }

      toast.success(`${direction.toUpperCase()} order placed successfully`);
      onOrderPlaced?.();

      // Reset form
      setLots(1);
      setSl("");
      setTp("");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to place order");
    } finally {
      setLoading(false);
    }
  };

  const estimatedValue =
    lots * (selectedAccount?.initialBalance || 10000) * 0.01; // 1 lot = 1% of account

  return (
    <form onSubmit={handleSubmit} className="glass p-4 rounded-xl space-y-4">
      <h3 className="text-white font-semibold">Order Ticket</h3>

      {/* Account selector */}
      <div>
        <label className="block text-sm text-gray-400 mb-1">Account</label>
        <select
          value={selectedAccountId || ""}
          onChange={(e) =>
            useAccountsStore.getState().setSelectedAccount(e.target.value)
          }
          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm"
        >
          <option value="">Select account</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              ${account.initialBalance.toLocaleString()} - {account.status}
            </option>
          ))}
        </select>
      </div>

      {/* Direction */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setDirection("buy")}
          className={`py-2 rounded-lg font-medium transition-colors ${
            direction === "buy"
              ? "bg-success-600 text-white"
              : "bg-gray-800 text-gray-400 hover:bg-gray-700"
          }`}
        >
          BUY
        </button>
        <button
          type="button"
          onClick={() => setDirection("sell")}
          className={`py-2 rounded-lg font-medium transition-colors ${
            direction === "sell"
              ? "bg-danger-600 text-white"
              : "bg-gray-800 text-gray-400 hover:bg-gray-700"
          }`}
        >
          SELL
        </button>
      </div>

      {/* Order type */}
      <div>
        <label className="block text-sm text-gray-400 mb-1">Order Type</label>
        <select
          value={orderType}
          onChange={(e) => setOrderType(e.target.value as any)}
          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm"
        >
          <option value="market">Market</option>
          <option value="limit">Limit</option>
          <option value="stop">Stop</option>
        </select>
      </div>

      {/* Price (for limit/stop) */}
      {orderType !== "market" && (
        <div>
          <label className="block text-sm text-gray-400 mb-1">
            {orderType === "limit" ? "Limit Price" : "Stop Price"}
          </label>
          <input
            type="number"
            step="0.01"
            value={orderType === "limit" ? limitPrice : stopPrice}
            onChange={(e) => {
              const value = parseFloat(e.target.value);
              if (orderType === "limit") setLimitPrice(value);
              else setStopPrice(value);
            }}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm"
          />
        </div>
      )}

      {/* Lots */}
      <div>
        <label className="block text-sm text-gray-400 mb-1">Lots</label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLots(Math.max(0.1, lots - 0.1))}
            className="px-3 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700"
          >
            -
          </button>
          <input
            type="number"
            step="0.1"
            min="0.1"
            value={lots}
            onChange={(e) => setLots(parseFloat(e.target.value) || 0.1)}
            className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-center"
          />
          <button
            type="button"
            onClick={() => setLots(lots + 0.1)}
            className="px-3 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700"
          >
            +
          </button>
        </div>
      </div>

      {/* SL/TP */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-sm text-gray-400 mb-1">Stop Loss</label>
          <input
            type="number"
            step="0.01"
            value={sl}
            onChange={(e) =>
              setSl(e.target.value ? parseFloat(e.target.value) : "")
            }
            placeholder="Optional"
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">
            Take Profit
          </label>
          <input
            type="number"
            step="0.01"
            value={tp}
            onChange={(e) =>
              setTp(e.target.value ? parseFloat(e.target.value) : "")
            }
            placeholder="Optional"
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm"
          />
        </div>
      </div>

      {/* Estimated value */}
      <div className="text-sm text-gray-400">
        Estimated value:{" "}
        <span className="text-white">${estimatedValue.toFixed(2)}</span>
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={loading || !selectedAccountId}
        className={`w-full py-3 rounded-lg font-semibold transition-colors disabled:opacity-50 ${
          direction === "buy"
            ? "bg-success-600 hover:bg-success-700 text-white"
            : "bg-danger-600 hover:bg-danger-700 text-white"
        }`}
      >
        {loading ? "Placing Order..." : `${direction.toUpperCase()} ${symbol}`}
      </button>
    </form>
  );
}
