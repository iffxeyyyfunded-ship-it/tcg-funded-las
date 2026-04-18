"use client";

import { useEffect, useState } from "react";
import { payoutsApi } from "@/lib/api";
import toast from "react-hot-toast";

interface Payout {
  id: string;
  amount: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
}

export default function PayoutsPage() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CRYPTO_USDT");
  const [walletAddress, setWalletAddress] = useState("");

  useEffect(() => {
    fetchPayouts();
  }, []);

  const fetchPayouts = async () => {
    setLoading(true);
    try {
      const response = await payoutsApi.getAll();
      setPayouts(response.data);
    } catch (error) {
      console.error("Failed to fetch payouts:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await payoutsApi.request({
        accountId: selectedAccount,
        amount: parseFloat(amount),
        paymentMethod,
        walletAddress:
          paymentMethod === "CRYPTO_USDT" ? walletAddress : undefined,
      });
      toast.success("Payout requested successfully");
      setShowRequestModal(false);
      fetchPayouts();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to request payout");
    }
  };

  const handleCancelPayout = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this payout request?"))
      return;

    try {
      await payoutsApi.cancel(id);
      toast.success("Payout cancelled");
      fetchPayouts();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to cancel payout");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Payouts</h2>
          <p className="text-gray-400">Request and track your withdrawals</p>
        </div>
        <button
          onClick={() => setShowRequestModal(true)}
          className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors"
        >
          Request Payout
        </button>
      </div>

      {/* Payouts List */}
      <div className="glass p-6 rounded-xl">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          </div>
        ) : payouts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 mb-4">No payout requests yet</p>
            <button
              onClick={() => setShowRequestModal(true)}
              className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors"
            >
              Request Your First Payout
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-gray-400 text-sm border-b border-gray-800">
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium">Amount</th>
                  <th className="pb-3 font-medium">Method</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((payout) => (
                  <tr key={payout.id} className="border-b border-gray-800/50">
                    <td className="py-4 text-gray-300">
                      {new Date(payout.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 text-white font-medium">
                      ${payout.amount.toLocaleString()}
                    </td>
                    <td className="py-4 text-gray-300">
                      {payout.paymentMethod.replace("_", " ")}
                    </td>
                    <td className="py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          payout.status === "PAID"
                            ? "bg-success-500/20 text-success-400"
                            : payout.status === "PENDING"
                              ? "bg-warning-500/20 text-warning-400"
                              : payout.status === "REJECTED"
                                ? "bg-danger-500/20 text-danger-400"
                                : "bg-gray-500/20 text-gray-400"
                        }`}
                      >
                        {payout.status}
                      </span>
                    </td>
                    <td className="py-4">
                      {payout.status === "PENDING" && (
                        <button
                          onClick={() => handleCancelPayout(payout.id)}
                          className="text-danger-400 hover:text-danger-300 text-sm"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Request Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="glass p-6 rounded-xl w-full max-w-md">
            <h3 className="text-xl font-bold text-white mb-4">
              Request Payout
            </h3>
            <form onSubmit={handleRequestPayout} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">
                  Account
                </label>
                <select
                  value={selectedAccount}
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white"
                  required
                >
                  <option value="">Select account</option>
                  <option value="acc_1">$25,000 - FUNDED</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">
                  Amount ($)
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white"
                  placeholder="Enter amount"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white"
                >
                  <option value="CRYPTO_USDT">Crypto (USDT TRC20)</option>
                  <option value="BANK_WIRE">Bank Wire</option>
                </select>
              </div>
              {paymentMethod === "CRYPTO_USDT" && (
                <div>
                  <label className="block text-sm text-gray-400 mb-1">
                    Wallet Address
                  </label>
                  <input
                    type="text"
                    value={walletAddress}
                    onChange={(e) => setWalletAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white"
                    placeholder="Enter USDT TRC20 address"
                    required
                  />
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="flex-1 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
