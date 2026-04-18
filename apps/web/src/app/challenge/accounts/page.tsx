"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { accountsApi } from "@/lib/api";

interface Account {
  id: string;
  accountType: string;
  accountSize: number;
  status: string;
  currentEquity: number;
  currentProfit: number;
  createdAt: string;
}

export default function ChallengeAccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    accountsApi
      .getAll()
      .then((res) => {
        setAccounts(res.data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12">
      <div className="max-w-4xl mx-auto px-4">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-white mb-4">
            My Challenge Accounts
          </h1>
          <p className="text-gray-400">View and manage your trading accounts</p>
        </div>

        {accounts.length === 0 ? (
          <div className="glass p-12 rounded-xl text-center">
            <p className="text-gray-400 mb-6">
              You don't have any challenge accounts yet
            </p>
            <Link
              href="/challenge/purchase"
              className="inline-block px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors"
            >
              Purchase Your First Challenge
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {accounts.map((account) => (
              <div key={account.id} className="glass p-6 rounded-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-xl font-bold text-white">
                        ${account.accountSize.toLocaleString()}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          account.status === "FUNDED"
                            ? "bg-success-500/20 text-success-400"
                            : account.status === "CHALLENGE_PHASE1" ||
                                account.status === "CHALLENGE_PHASE2"
                              ? "bg-primary-500/20 text-primary-400"
                              : "bg-gray-500/20 text-gray-400"
                        }`}
                      >
                        {account.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-gray-400 text-sm">
                      {account.accountType.replace("_", " ")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-gray-400 text-sm">Current Equity</p>
                    <p className="text-2xl font-bold text-white">
                      ${account.currentEquity.toLocaleString()}
                    </p>
                    <p
                      className={`text-sm ${account.currentProfit >= 0 ? "text-success-400" : "text-danger-400"}`}
                    >
                      {account.currentProfit >= 0 ? "+" : ""}$
                      {account.currentProfit.toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-800 flex gap-3">
                  <Link
                    href={`/dashboard/terminal?account=${account.id}`}
                    className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium rounded-lg transition-colors"
                  >
                    Trade
                  </Link>
                  <Link
                    href={`/dashboard/analytics?account=${account.id}`}
                    className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium rounded-lg transition-colors"
                  >
                    Analytics
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="text-center mt-8">
          <Link
            href="/challenge/purchase"
            className="text-primary-400 hover:text-primary-300"
          >
            + Purchase another challenge
          </Link>
        </div>
      </div>
    </div>
  );
}
