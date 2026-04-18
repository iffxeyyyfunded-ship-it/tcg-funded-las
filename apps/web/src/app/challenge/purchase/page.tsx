"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { paymentsApi } from "@/lib/api";
import toast from "react-hot-toast";

const CHALLENGES = [
  {
    id: "one_step_10k",
    accountType: "ONE_STEP",
    accountSize: 10000,
    priceUSD: 99,
    priceINR: 8200,
    popular: false,
  },
  {
    id: "one_step_25k",
    accountType: "ONE_STEP",
    accountSize: 25000,
    priceUSD: 199,
    priceINR: 16500,
    popular: true,
  },
  {
    id: "one_step_50k",
    accountType: "ONE_STEP",
    accountSize: 50000,
    priceUSD: 349,
    priceINR: 29000,
    popular: false,
  },
  {
    id: "one_step_100k",
    accountType: "ONE_STEP",
    accountSize: 100000,
    priceUSD: 549,
    priceINR: 45700,
    popular: false,
  },
  {
    id: "two_step_25k",
    accountType: "TWO_STEP",
    accountSize: 25000,
    priceUSD: 149,
    priceINR: 12400,
    popular: false,
  },
  {
    id: "two_step_50k",
    accountType: "TWO_STEP",
    accountSize: 50000,
    priceUSD: 249,
    priceINR: 20700,
    popular: false,
  },
  {
    id: "two_step_100k",
    accountType: "TWO_STEP",
    accountSize: 100000,
    priceUSD: 449,
    priceINR: 37400,
    popular: false,
  },
];

export default function ChallengePurchasePage() {
  const router = useRouter();
  const [selectedChallenge, setSelectedChallenge] = useState<
    (typeof CHALLENGES)[0] | null
  >(null);
  const [paymentMethod, setPaymentMethod] = useState<"stripe" | "razorpay">(
    "stripe",
  );
  const [couponCode, setCouponCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handlePurchase = async () => {
    if (!selectedChallenge) {
      toast.error("Please select a challenge");
      return;
    }

    setLoading(true);
    try {
      if (paymentMethod === "stripe") {
        const response = await paymentsApi.createStripeSession({
          accountType: selectedChallenge.accountType,
          accountSize: selectedChallenge.accountSize,
          couponCode: couponCode || undefined,
        });

        // In real app, redirect to Stripe
        if (response.data.url) {
          window.location.href = response.data.url;
        } else {
          toast.success("Stripe session created! Redirecting...");
          router.push("/challenge/success");
        }
      } else {
        const response = await paymentsApi.createRazorpayOrder({
          accountType: selectedChallenge.accountType,
          accountSize: selectedChallenge.accountSize,
          couponCode: couponCode || undefined,
        });

        // In real app, open Razorpay checkout
        toast.success("Razorpay order created!");
        router.push("/challenge/success");
      }
    } catch (error: any) {
      toast.error(
        error.response?.data?.message || "Failed to create payment session",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-12">
      <div className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">
            Choose Your <span className="text-primary-500">Challenge</span>
          </h1>
          <p className="text-gray-400 text-lg">
            Select an account size and start your journey to becoming a funded
            trader
          </p>
        </div>

        {/* Challenge Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {CHALLENGES.map((challenge) => (
            <div
              key={challenge.id}
              onClick={() => setSelectedChallenge(challenge)}
              className={`glass p-6 rounded-xl cursor-pointer transition-all ${
                selectedChallenge?.id === challenge.id
                  ? "border-primary-500 ring-2 ring-primary-500/20"
                  : "hover:border-gray-600"
              }`}
            >
              {challenge.popular && (
                <div className="text-xs font-semibold text-primary-400 mb-2">
                  MOST POPULAR
                </div>
              )}
              <div className="text-3xl font-bold text-white mb-1">
                ${challenge.accountSize.toLocaleString()}
              </div>
              <div className="text-gray-400 text-sm mb-4">
                {challenge.accountType.replace("_", " ")}
              </div>
              <div className="text-2xl font-semibold text-primary-400 mb-4">
                ${challenge.priceUSD}
                <span className="text-gray-500 text-sm font-normal">
                  {" "}
                  / ₹{challenge.priceINR}
                </span>
              </div>
              <ul className="text-gray-400 text-sm space-y-2">
                <li>✓ 5% Daily Drawdown</li>
                <li>✓ 10% Total Drawdown</li>
                <li>✓ 5% Profit Target</li>
                <li>✓ 5 Min Trading Days</li>
                <li>✓ 80% Profit Split</li>
              </ul>
            </div>
          ))}
        </div>

        {/* Payment Section */}
        {selectedChallenge && (
          <div className="glass p-8 rounded-xl max-w-2xl mx-auto">
            <h3 className="text-xl font-semibold text-white mb-6">
              Complete Purchase
            </h3>

            <div className="mb-6">
              <p className="text-gray-400 mb-2">
                Selected:{" "}
                <span className="text-white font-medium">
                  ${selectedChallenge.accountSize.toLocaleString()}{" "}
                  {selectedChallenge.accountType.replace("_", " ")}
                </span>
              </p>
              <p className="text-2xl font-bold text-primary-400">
                ${selectedChallenge.priceUSD}
              </p>
            </div>

            <div className="mb-6">
              <label className="block text-sm text-gray-400 mb-2">
                Payment Method
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setPaymentMethod("stripe")}
                  className={`p-4 rounded-lg border transition-colors ${
                    paymentMethod === "stripe"
                      ? "border-primary-500 bg-primary-500/10"
                      : "border-gray-700 bg-gray-800"
                  }`}
                >
                  <div className="text-white font-medium">Card</div>
                  <div className="text-gray-400 text-sm">Visa, Mastercard</div>
                </button>
                <button
                  onClick={() => setPaymentMethod("razorpay")}
                  className={`p-4 rounded-lg border transition-colors ${
                    paymentMethod === "razorpay"
                      ? "border-primary-500 bg-primary-500/10"
                      : "border-gray-700 bg-gray-800"
                  }`}
                >
                  <div className="text-white font-medium">UPI</div>
                  <div className="text-gray-400 text-sm">Pay with UPI</div>
                </button>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm text-gray-400 mb-2">
                Coupon Code (optional)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Enter code"
                  className="flex-1 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white"
                />
                <button className="px-4 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700">
                  Apply
                </button>
              </div>
            </div>

            <button
              onClick={handlePurchase}
              disabled={loading}
              className="w-full py-4 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition-all disabled:opacity-50"
            >
              {loading ? "Processing..." : `Pay $${selectedChallenge.priceUSD}`}
            </button>

            <p className="text-gray-500 text-sm text-center mt-4">
              By purchasing, you agree to our{" "}
              <Link href="#" className="text-primary-400">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="#" className="text-primary-400">
                Refund Policy
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
