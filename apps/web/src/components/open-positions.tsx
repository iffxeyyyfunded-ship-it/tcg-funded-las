"use client";

import { useState, useEffect } from "react";
import { tradingApi } from "@/lib/api";
import { useAccountsStore } from "@/stores/account";
import toast from "react-hot-toast";

interface Position {
  id: string;
  symbol: string;
  direction: string;
  lots: number;
  openPrice: number;
  currentPrice: number;
  sl: number | null;
  tp: number | null;
  pnl: number;
  openTime: string;
}

interface OpenPositionsProps {
  onRefresh?: () => void;
}

export function OpenPositions({ onRefresh }: OpenPositionsProps) {
  const { selectedAccountId } = useAccountsStore();
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedAccountId) {
      fetchPositions();
    }
  }, [selectedAccountId]);

  const fetchPositions = async () => {
    if (!selectedAccountId) return;

    setLoading(true);
    try {
      const response = await tradingApi.getOpenPositions(selectedAccountId);
      setPositions(response.data);
    } catch (error) {
      console.error("Failed to fetch positions:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleClosePosition = async (tradeId: string) => {
    try {
      await tradingApi.closePosition(tradeId);
      toast.success("Position closed");
      fetchPositions();
      onRefresh?.();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to close position");
    }
  };

  const handleModifyPosition = async (
    tradeId: string,
    data: { sl?: number; tp?: number },
  ) => {
    try {
      await tradingApi.modifyPosition(tradeId, data);
      toast.success("Position updated");
      fetchPositions();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to update position");
    }
  };

  if (!selectedAccountId) {
    return (
      <div className="glass p-4 rounded-xl">
        <h3 className="text-white font-semibold mb-4">Open Positions</h3>
        <p className="text-gray-400 text-sm">
          Select an account to view positions
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="glass p-4 rounded-xl">
        <h3 className="text-white font-semibold mb-4">Open Positions</h3>
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass p-4 rounded-xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-semibold">Open Positions</h3>
        <button
          onClick={fetchPositions}
          className="text-primary-400 hover:text-primary-300 text-sm"
        >
          Refresh
        </button>
      </div>

      {positions.length === 0 ? (
        <p className="text-gray-400 text-sm text-center py-8">
          No open positions
        </p>
      ) : (
        <div className="space-y-3">
          {positions.map((position) => (
            <div
              key={position.id}
              className="bg-gray-800/50 p-3 rounded-lg border border-gray-700"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm font-medium ${
                      position.direction === "buy"
                        ? "text-success-400"
                        : "text-danger-400"
                    }`}
                  >
                    {position.direction.toUpperCase()}
                  </span>
                  <span className="text-white font-medium">
                    {position.symbol}
                  </span>
                  <span className="text-gray-400 text-sm">
                    {position.lots} lot
                  </span>
                </div>
                <span
                  className={`text-sm font-medium ${
                    position.pnl >= 0 ? "text-success-400" : "text-danger-400"
                  }`}
                >
                  {position.pnl >= 0 ? "+" : ""}${position.pnl.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm text-gray-400 mb-3">
                <div>
                  <span className="text-gray-500">Open:</span> $
                  {position.openPrice.toFixed(2)}
                </div>
                <div>
                  <span className="text-gray-500">Current:</span> $
                  {position.currentPrice.toFixed(2)}
                </div>
                {position.sl && (
                  <div>
                    <span className="text-gray-500">SL:</span> $
                    {position.sl.toFixed(2)}
                  </div>
                )}
                {position.tp && (
                  <div>
                    <span className="text-gray-500">TP:</span> $
                    {position.tp.toFixed(2)}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleClosePosition(position.id)}
                  className="flex-1 py-1.5 bg-danger-600/20 text-danger-400 hover:bg-danger-600/30 rounded text-sm transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    const newSl = prompt(
                      "Enter new Stop Loss:",
                      position.sl?.toString() || "",
                    );
                    if (newSl)
                      handleModifyPosition(position.id, {
                        sl: parseFloat(newSl),
                      });
                  }}
                  className="flex-1 py-1.5 bg-gray-700 text-gray-300 hover:bg-gray-600 rounded text-sm transition-colors"
                >
                  Modify SL
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
