"use client";

import { useEffect, useState } from "react";
import { useAccountsStore } from "@/stores/account";
import { analyticsApi } from "@/lib/api";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface EquityPoint {
  date: string;
  equity: number;
}

interface Stats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  profitFactor: number;
  largestWin: number;
  largestLoss: number;
  avgHoldingTime: number;
}

export default function AnalyticsPage() {
  const { selectedAccountId, accounts } = useAccountsStore();
  const [equityCurve, setEquityCurve] = useState<EquityPoint[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedAccountId) {
      fetchAnalytics();
    }
  }, [selectedAccountId]);

  const fetchAnalytics = async () => {
    if (!selectedAccountId) return;

    setLoading(true);
    try {
      const [equityRes, statsRes] = await Promise.all([
        analyticsApi.getEquityCurve(selectedAccountId),
        analyticsApi.getStats(selectedAccountId),
      ]);
      setEquityCurve(equityRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error("Failed to fetch analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  if (!selectedAccountId) {
    return (
      <div className="glass p-8 rounded-xl text-center">
        <p className="text-gray-400">Select an account to view analytics</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Account selector */}
      <div className="glass p-4 rounded-xl">
        <label className="block text-sm text-gray-400 mb-2">
          Select Account
        </label>
        <select
          value={selectedAccountId || ""}
          onChange={(e) =>
            useAccountsStore.getState().setSelectedAccount(e.target.value)
          }
          className="w-full max-w-xs px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white"
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              ${account.initialBalance.toLocaleString()} - {account.status}
            </option>
          ))}
        </select>
      </div>

      {/* Equity Curve */}
      <div className="glass p-6 rounded-xl">
        <h3 className="text-white font-semibold mb-4">Equity Curve</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={equityCurve}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="date" stroke="#6b7280" fontSize={12} />
              <YAxis stroke="#6b7280" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1e293b",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                }}
                labelStyle={{ color: "#fff" }}
              />
              <Line
                type="monotone"
                dataKey="equity"
                stroke="#0ea5e9"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="glass p-4 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Win Rate</p>
            <p className="text-2xl font-bold text-white">
              {stats.winRate.toFixed(1)}%
            </p>
          </div>
          <div className="glass p-4 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Profit Factor</p>
            <p className="text-2xl font-bold text-white">
              {stats.profitFactor.toFixed(2)}
            </p>
          </div>
          <div className="glass p-4 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Total Trades</p>
            <p className="text-2xl font-bold text-white">{stats.totalTrades}</p>
          </div>
          <div className="glass p-4 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Win/Loss</p>
            <p className="text-2xl font-bold text-success-400">
              {stats.winningTrades}/{stats.losingTrades}
            </p>
          </div>
          <div className="glass p-4 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Avg Win</p>
            <p className="text-2xl font-bold text-success-400">
              +${stats.avgWin.toFixed(2)}
            </p>
          </div>
          <div className="glass p-4 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Avg Loss</p>
            <p className="text-2xl font-bold text-danger-400">
              -${stats.avgLoss.toFixed(2)}
            </p>
          </div>
          <div className="glass p-4 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Largest Win</p>
            <p className="text-2xl font-bold text-success-400">
              +${stats.largestWin.toFixed(2)}
            </p>
          </div>
          <div className="glass p-4 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Largest Loss</p>
            <p className="text-2xl font-bold text-danger-400">
              -${stats.largestLoss.toFixed(2)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
