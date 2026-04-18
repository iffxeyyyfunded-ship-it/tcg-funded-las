"use client";

import Link from "next/link";

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        <div className="glass p-8 rounded-xl">
          <div className="text-6xl mb-6">📧</div>
          <h1 className="text-2xl font-bold text-white mb-4">
            Check your email
          </h1>
          <p className="text-gray-400 mb-6">
            We've sent a verification link to your email address. Click the link
            to verify your account.
          </p>
          <p className="text-gray-500 text-sm">
            Didn't receive the email? Check your spam folder or{" "}
            <button className="text-primary-400 hover:text-primary-300">
              request a new one
            </button>
          </p>
        </div>
        <p className="text-gray-400 mt-6">
          <Link
            href="/auth/login"
            className="text-primary-400 hover:text-primary-300"
          >
            Back to login
          </Link>
        </p>
      </div>
    </div>
  );
}
