"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { accountsApi } from "@/lib/api";
import { useAccountsStore } from "@/stores/account";
import { useAuthStore } from "@/stores/auth";

interface AccountSummary {
  totalAccounts: number;
  activeAccounts: number;
  totalEquity: number;
  totalProfit: number;
}

export default function DashboardOverview() {
  const { user } = useAuthStore();
  const { accounts, setAccounts, isLoading, setLoading } = useAccountsStore();
  const [summary, setSummary] = useState<AccountSummary | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [accountsRes, summaryRes] = await Promise.all([
          accountsApi.getAll(),
          accountsApi.getSummary(),
        ]);
        setAccounts(accountsRes.data);
        setSummary(summaryRes.data);
      } catch (error) {
        console.error("Failed to fetch accounts:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [setAccounts, setLoading]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="glass p-6 rounded-xl">
        <h2 className="text-2xl font-bold text-white mb-2">
          Welcome back, {user?.fullName || "Trader"}!
        </h2>
        <p className="text-gray-400">
          Here's an overview of your trading accounts.
        </p>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="glass p-6 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Total Accounts</p>
            <p className="text-2xl font-bold text-white">
              {summary.totalAccounts}
            </p>
          </div>
          <div className="glass p-6 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Active Challenges</p>
            <p className="text-2xl font-bold text-primary-400">
              {summary.activeAccounts}
            </p>
          </div>
          <div className="glass p-6 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Total Equity</p>
            <p className="text-2xl font-bold text-white">
              ${summary.totalEquity.toLocaleString()}
            </p>
          </div>
          <div className="glass p-6 rounded-xl">
            <p className="text-gray-400 text-sm mb-1">Total Profit</p>
            <p
              className={`text-2xl font-bold ${summary.totalProfit >= 0 ? "text-success-400" : "text-danger-400"}`}
            >
              {summary.totalProfit >= 0 ? "+" : ""}$
              {summary.totalProfit.toLocaleString()}
            </p>
          </div>
        </div>
      )}

      {/* Accounts List */}
      <div className="glass p-6 rounded-xl">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-white">Your Accounts</h3>
          <Link
            href="/challenge/purchase"
            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Get New Challenge
          </Link>
        </div>

        {accounts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 mb-4">No trading accounts yet</p>
            <Link
              href="/challenge/purchase"
              className="inline-block px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors"
            >
              Start Your First Challenge
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-gray-400 text-sm border-b border-gray-800">
                  <th className="pb-3 font-medium">Account</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Equity</th>
                  <th className="pb-3 font-medium">Profit</th>
                  <th className="pb-3 font-medium">Daily DD</th>
                  <th className="pb-3 font-medium">Total DD</th>
                  <th className="pb-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id} className="border-b border-gray-800/50">
                    <td className="py-4">
                      <div>
                        <p className="text-white font-medium">
                          ${account.initialBalance.toLocaleString()}
                        </p>
                        <p className="text-gray-500 text-sm">
                          {account.accountType}
                        </p>
                      </div>
                    </td>
                    <td className="py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          account.status === "FUNDED"
                            ? "bg-success-500/20 text-success-400"
                            : account.status === "CHALLENGE_PHASE1" ||
                                account.status === "CHALLENGE_PHASE2"
                              ? "bg-primary-500/20 text-primary-400"
                              : account.status === "FAILED"
                                ? "bg-danger-500/20 text-danger-400"
                                : "bg-gray-500/20 text-gray-400"
                        }`}
                      >
                        {account.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-4 text-white">
                      ${account.currentEquity.toLocaleString()}
                    </td>
                    <td
                      className={`py-4 font-medium ${
                        account.currentProfit >= 0
                          ? "text-success-400"
                          : "text-danger-400"
                      }`}
                    >
                      {account.currentProfit >= 0 ? "+" : ""}$
                      {account.currentProfit.toLocaleString()}
                    </td>
                    <td className="py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              account.currentDailyDD /
                                account.dailyDrawdownLimit >
                              0.8
                                ? "bg-danger-500"
                                : "bg-primary-500"
                            }`}
                            style={{
                              width: `${(account.currentDailyDD / account.dailyDrawdownLimit) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="text-gray-400 text-sm">
                          {account.currentDailyDD.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              account.currentTotalDD /
                                account.totalDrawdownLimit >
                              0.8
                                ? "bg-danger-500"
                                : "bg-primary-500"
                            }`}
                            style={{
                              width: `${(account.currentTotalDD / account.totalDrawdownLimit) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="text-gray-400 text-sm">
                          {account.currentTotalDD.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-4">
                      <Link
                        href={`/dashboard/terminal?account=${account.id}`}
                        className="text-primary-400 hover:text-primary-300 text-sm font-medium"
                      >
                        Trade →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/dashboard/analytics"
          className="glass p-6 rounded-xl hover:border-primary-500/50 transition-colors"
        >
          <div className="text-2xl mb-2">📊</div>
          <h4 className="text-white font-medium mb-1">View Analytics</h4>
          <p className="text-gray-400 text-sm">Track your performance</p>
        </Link>
        <Link
          href="/dashboard/payouts"
          className="glass p-6 rounded-xl hover:border-primary-500/50 transition-colors"
        >
          <div className="text-2xl mb-2">💰</div>
          <h4 className="text-white font-medium mb-1">Request Payout</h4>
          <p className="text-gray-400 text-sm">Withdraw your profits</p>
        </Link>
        <Link
          href="/dashboard/kyc"
          className="glass p-6 rounded-xl hover:border-primary-500/50 transition-colors"
        >
          <div className="text-2xl mb-2">🪪</div>
          <h4 className="text-white font-medium mb-1">Complete KYC</h4>
          <p className="text-gray-400 text-sm">Verify your identity</p>
        </Link>
      </div>
    </div>
  );
}
