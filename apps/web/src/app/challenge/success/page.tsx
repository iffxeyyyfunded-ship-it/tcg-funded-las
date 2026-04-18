"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import confetti from "canvas-confetti";

export default function ChallengeSuccessPage() {
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    // Trigger confetti
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });

    // Countdown redirect
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center">
        <div className="text-8xl mb-6">🎉</div>
        <h1 className="text-4xl font-bold text-white mb-4">
          Payment <span className="text-success-400">Successful!</span>
        </h1>
        <p className="text-gray-400 text-lg mb-8">
          Your challenge has been activated. Check your email for details.
        </p>

        <div className="glass p-6 rounded-xl max-w-md mx-auto mb-8">
          <h3 className="text-white font-semibold mb-4">What's Next?</h3>
          <ul className="text-left text-gray-300 space-y-3">
            <li className="flex items-center gap-3">
              <span className="text-success-400">✓</span>
              Check your email for login credentials
            </li>
            <li className="flex items-center gap-3">
              <span className="text-success-400">✓</span>
              Complete your profile setup
            </li>
            <li className="flex items-center gap-3">
              <span className="text-success-400">✓</span>
              Start trading on your challenge account
            </li>
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/dashboard"
            className="px-8 py-3 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition-colors"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/challenge/accounts"
            className="px-8 py-3 glass hover:bg-gray-800 text-white font-semibold rounded-lg transition-colors"
          >
            View My Accounts
          </Link>
        </div>

        <p className="text-gray-500 mt-6">
          Redirecting in {countdown} seconds...
        </p>
      </div>
    </div>
  );
}
