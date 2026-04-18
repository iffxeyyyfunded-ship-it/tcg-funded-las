"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { TradingChart, generateSampleData } from "@/components/trading-chart";
import { OrderTicket } from "@/components/order-ticket";
import { OpenPositions } from "@/components/open-positions";
import { marketApi } from "@/lib/api";
import { useAccountsStore } from "@/stores/account";
import { usePricesStore } from "@/stores/price";

const SYMBOLS = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "EURGBP",
  "BTCUSD",
  "XAUUSD",
  "NAS100",
];

function TerminalContent() {
  const searchParams = useSearchParams();
  const accountId = searchParams.get("account");

  const { accounts, setAccounts, setSelectedAccount } = useAccountsStore();
  const { prices } = usePricesStore();

  const [selectedSymbol, setSelectedSymbol] = useState("EURUSD");
  const [chartData, setChartData] = useState(generateSampleData);
  const [currentPrice, setCurrentPrice] = useState(1.085);

  useEffect(() => {
    // Fetch accounts if not loaded
    if (accounts.length === 0) {
      accountsApi.getAll().then((res) => {
        setAccounts(res.data);
        if (accountId) {
          setSelectedAccount(accountId);
        } else if (res.data.length > 0) {
          setSelectedAccount(res.data[0].id);
        }
      });
    } else if (accountId) {
      setSelectedAccount(accountId);
    } else if (
      !useAccountsStore.getState().selectedAccountId &&
      accounts.length > 0
    ) {
      setSelectedAccount(accounts[0].id);
    }
  }, [accounts, accountId, setAccounts, setSelectedAccount]);

  useEffect(() => {
    // Fetch chart data when symbol changes
    const fetchChartData = async () => {
      try {
        const response = await marketApi.getCandles(selectedSymbol, "1day");
        if (response.data && response.data.length > 0) {
          setChartData(response.data);
        }
      } catch (error) {
        console.error("Failed to fetch chart data:", error);
      }
    };

    fetchChartData();
  }, [selectedSymbol]);

  useEffect(() => {
    // Get current price from store or use default
    const priceData = prices.get(selectedSymbol);
    if (priceData) {
      setCurrentPrice(priceData.price);
    }
  }, [selectedSymbol, prices]);

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col">
      {/* Symbol selector */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2">
        {SYMBOLS.map((symbol) => (
          <button
            key={symbol}
            onClick={() => setSelectedSymbol(symbol)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              selectedSymbol === symbol
                ? "bg-primary-600 text-white"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white"
            }`}
          >
            {symbol}
          </button>
        ))}
      </div>

      {/* Main content */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-4 min-h-0">
        {/* Chart */}
        <div className="lg:col-span-3 glass rounded-xl overflow-hidden min-h-[400px]">
          <TradingChart data={chartData} symbol={selectedSymbol} />
        </div>

        {/* Sidebar */}
        <div className="space-y-4 overflow-y-auto">
          <OrderTicket
            symbol={selectedSymbol}
            currentPrice={currentPrice}
            onOrderPlaced={() => {}}
          />
          <OpenPositions />
        </div>
      </div>
    </div>
  );
}

export default function TerminalPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
        </div>
      }
    >
      <TerminalContent />
    </Suspense>
  );
}

// Need to import accountsApi
import { accountsApi } from "@/lib/api";
